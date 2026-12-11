#!/usr/bin/env python3
"""FabGUI - web-based GUI wrapper around FabCLI."""

import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

APP_DIR = Path(__file__).resolve().parent
UI_STATE_PATH = APP_DIR / "ui-state.json"
# Browser-side view state mirrored on the server, so a new browser profile (FabGUI's own app window) starts with the
# same look. Only these localStorage keys, each a JSON string; nothing else is accepted.
UI_STATE_KEYS = ("fabgui.appearance.v4", "fabgui.libraryView.v1")
UI_STATE_MAX = 512 * 1024
SETTINGS_PATH = APP_DIR / "settings.json"
STATIC_DIR = APP_DIR / "static"
BACKGROUNDS_DIR = STATIC_DIR / "backgrounds"
USER_VIDEO_PATH = APP_DIR / "user-video.mp4"
LEGACY_VIDEO_PATH = BACKGROUNDS_DIR / USER_VIDEO_PATH.name
MAX_VIDEO_UPLOAD = 512 * 1024 * 1024
DEFAULT_DOWNLOAD_DIR = str(Path.home() / "Downloads")
DEFAULT_FABCLI = os.environ.get("FABGUI_FABCLI", "fabcli")
DEFAULTS = {"fabcli_path": DEFAULT_FABCLI, "download_dir": DEFAULT_DOWNLOAD_DIR}
SETTINGS = dict(DEFAULTS)

JOBS = {}
JOBS_LOCK = threading.Lock()
DOWNLOAD_HISTORY = []
HISTORY_LOCK = threading.Lock()


def _expand_home_env(text):
    home = str(Path.home())
    user = os.environ.get("USER") or Path.home().name
    replacements = {
        "~": home,
        "$HOME": home,
        "${HOME}": home,
        "$USER": user,
        "${USER}": user,
    }
    for key, val in replacements.items():
        if text == key:
            return val
        if text.startswith(key + "/"):
            return val + text[len(key):]
        if text.startswith(key + os.sep):
            return val + text[len(key):]
    return text


def resolve_download_dir(value=None):
    text = str(value or SETTINGS.get("download_dir") or DEFAULT_DOWNLOAD_DIR).strip()
    text = _expand_home_env(text)
    if text.startswith("~/"):
        text = str(Path.home()) + text[1:]
    return str(Path(text).expanduser().resolve())


def validate_download_dir(path):
    """Return None if `path` (already resolved) is an acceptable download location, else the reason it is not.

    Allowed: a folder inside the home directory (or inside an extra root listed under `extra_download_roots` in
    settings.json, which the HTTP API cannot change), but not the home directory or a root itself, not inside a dot
    folder (~/.config, ~/.ssh, ~/.local/share/applications, ...), and not an Unreal project folder.
    """
    target = Path(path)
    roots = [Path.home().resolve()]
    for extra in SETTINGS.get("extra_download_roots") or []:
        try:
            roots.append(Path(_expand_home_env(str(extra))).expanduser().resolve())
        except Exception:
            continue
    inside = None
    for root in roots:
        try:
            inside = (root, target.relative_to(root))
            break
        except ValueError:
            continue
    if inside is None:
        return f"{target} is outside your home folder"
    root, relative = inside
    if not relative.parts:
        return f"{target} is the top of {root}; pick a folder inside it"
    if any(part.startswith(".") for part in relative.parts):
        return f"{target} is inside a hidden (dot) folder"
    if target.is_dir() and any(child.suffix == ".uproject" for child in target.iterdir() if child.is_file()):
        return f"{target} is an Unreal project folder"
    return None


def load_settings():
    global SETTINGS
    SETTINGS = dict(DEFAULTS)
    try:
        saved = json.loads(SETTINGS_PATH.read_text())
        if isinstance(saved, dict):
            if saved.get("fabcli_path"):
                SETTINGS["fabcli_path"] = str(saved["fabcli_path"])
            if saved.get("download_dir"):
                SETTINGS["download_dir"] = resolve_download_dir(saved["download_dir"])
            if isinstance(saved.get("extra_download_roots"), list):
                SETTINGS["extra_download_roots"] = [str(root) for root in saved["extra_download_roots"]]
    except Exception:
        pass


def load_ui_state():
    try:
        saved = json.loads(UI_STATE_PATH.read_text())
        return {key: saved[key] for key in UI_STATE_KEYS if isinstance(saved.get(key), str)}
    except Exception:
        return {}


def save_ui_state(update):
    """Merge validated keys into ui-state.json (atomic replace). Returns an error message or None."""
    if not isinstance(update, dict) or not update:
        return "expected an object of view-state keys"
    state = load_ui_state()
    for key, value in update.items():
        if key not in UI_STATE_KEYS:
            return f"unknown view-state key {key!r}"
        if not isinstance(value, str) or len(value) > UI_STATE_MAX:
            return f"{key} must be a JSON string under {UI_STATE_MAX} bytes"
        try:
            json.loads(value)
        except ValueError:
            return f"{key} is not valid JSON"
        state[key] = value
    tmp = UI_STATE_PATH.with_suffix(".tmp")
    try:
        tmp.write_text(json.dumps(state))
        os.replace(tmp, UI_STATE_PATH)
    except OSError:
        return "failed to write ui-state.json"
    return None


def save_settings():
    try:
        SETTINGS_PATH.write_text(json.dumps(SETTINGS, indent=2) + "\n")
        return True
    except Exception:
        return False


def systemd_display_env():
    """Read desktop variables exported after an older FabGUI service started."""
    try:
        result = subprocess.run(
            ["systemctl", "--user", "show-environment"], capture_output=True,
            text=True, check=True, timeout=2,
        )
    except (OSError, subprocess.SubprocessError):
        return {}

    allowed = {"DISPLAY", "WAYLAND_DISPLAY", "XAUTHORITY", "XDG_RUNTIME_DIR",
               "XDG_SESSION_TYPE", "DBUS_SESSION_BUS_ADDRESS"}
    display_env = {}
    for line in result.stdout.splitlines():
        name, _, value = line.partition("=")
        if name not in allowed or not value:
            continue
        try:
            words = shlex.split(value)
        except ValueError:
            continue
        if len(words) == 1 and words[0]:
            display_env[name] = words[0]
    return display_env


def fabcli_env():
    env = dict(os.environ)
    env["FABCLI_LIBRARY_CACHE"] = "1"
    env["FABCLI_NO_TIPS"] = "1"
    env["FABCLI_NO_UPDATE_CHECK"] = "1"
    # Do not prepend ~/.local/lib: it can shadow system shared libraries and
    # make FabCLI load an incompatible runtime.
    env.pop("LD_LIBRARY_PATH", None)
    return env


def fabcli_bin():
    return shutil.which(SETTINGS["fabcli_path"]) or SETTINGS["fabcli_path"]


def fabcli_proc(args):
    return subprocess.Popen([fabcli_bin()] + args, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, text=True, env=fabcli_env())


def open_login_terminal():
    """Start FabCLI's manual login with the terminal owning its interactive I/O."""
    binary = shutil.which(SETTINGS["fabcli_path"])
    if binary is None:
        raise RuntimeError("The configured FabCLI executable was not found.")

    env = fabcli_env()
    if not (env.get("DISPLAY") or env.get("WAYLAND_DISPLAY")):
        for name, value in systemd_display_env().items():
            if not env.get(name):
                env[name] = value
    if not (env.get("DISPLAY") or env.get("WAYLAND_DISPLAY")):
        raise RuntimeError("FabGUI cannot reach a desktop display.")

    terminals = [
        ("xdg-terminal-exec", []),
        ("konsole", ["--separate", "-e"]),
        ("gnome-terminal", ["--wait", "--"]),
        ("xfce4-terminal", ["--disable-server", "-x"]),
        ("x-terminal-emulator", ["-e"]),
        ("alacritty", ["-e"]),
        ("xterm", ["-e"]),
    ]
    for name, options in terminals:
        terminal = shutil.which(name)
        if terminal:
            command = [terminal, *options, sys.executable, str(Path(__file__).resolve()),
                       "--terminal-login", os.path.abspath(binary)]
            try:
                process = subprocess.Popen(command, env=env, stdin=subprocess.DEVNULL)
            except OSError:
                continue
            threading.Thread(target=process.wait, daemon=True, name="fabgui-login-terminal").start()
            return
    raise RuntimeError("FabGUI could not open a supported terminal.")


def terminal_login(binary):
    """Run in the terminal's foreground and keep the result visible."""
    try:
        code = subprocess.run([binary, "auth", "login", "--manual"]).returncode
    except KeyboardInterrupt:
        print("\nSign-in cancelled.")
        code = 130
    except OSError as error:
        print(f"\nCould not run FabCLI: {error}")
        code = 1
    else:
        if code == 0:
            print("\nSign-in complete. It's OK to close this terminal.")
            print("Return to FabGUI and click Refresh sign-in status.")
        else:
            print(f"\nFabCLI sign-in did not complete (exit code {code}).")

    try:
        input("Press Enter to close this terminal, or close the window.")
    except (EOFError, KeyboardInterrupt):
        pass
    return code


def collect_proc(proc, timeout=None):
    out = err = ""
    timed_out = False
    try:
        out, err = proc.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        timed_out = True
        try:
            proc.kill()
        except Exception:
            pass
        try:
            out, err = proc.communicate(timeout=10)
        except Exception:
            out, err = "", ""
    return {"ok": bool(proc.returncode == 0 and not timed_out), "code": proc.returncode,
            "timed_out": timed_out, "stdout": out or "", "stderr": err or ""}


def run_fab(args):
    try:
        return collect_proc(fabcli_proc(args))
    except Exception as exc:
        return {"ok": False, "code": -1, "timed_out": False, "stdout": "",
                "stderr": f"failed to run fabcli: {exc}"}


def parse_fab_result(res):
    data = None
    try:
        data = json.loads((res.get("stdout") or "").strip())
    except Exception:
        data = None
    error = None
    if not res.get("ok"):
        raw_err = (res.get("stderr") or "").strip()
        err_obj = None
        if raw_err:
            try:
                err_obj = json.loads(raw_err).get("error")
            except Exception:
                err_obj = None
        error = err_obj or {"kind": "generic", "message": raw_err or f"fabcli exited with code {res.get('code')}"}
    return {"ok": bool(res.get("ok") and error is None), "code": res.get("code"),
            "kind": (error or {}).get("kind"), "message": (error or {}).get("message"),
            "data": data if error is None else None, "timed_out": bool(res.get("timed_out"))}


FABCLI_BOOKKEEPING = {".fabcli-asset.json", ".fabcli-chunks"}


def flatten_download(staging_dir, output_dir):
    """Move a finished download from its private staging folder into output_dir without touching existing data.

    FabCLI wrote into `staging_dir` (a fresh folder FabGUI created inside output_dir). Its files sit under
    `content/` (or directly in the folder). They are moved up only if none of them already exists in output_dir;
    otherwise everything stays in the staging folder and the returned message says where. Nothing is ever
    deleted or overwritten in output_dir. Returns None on success, else a message for the user.
    """
    source = os.path.join(staging_dir, "content")
    if not os.path.isdir(source):
        source = staging_dir
    entries = [entry for entry in os.listdir(source)
               if not (source == staging_dir and entry in FABCLI_BOOKKEEPING)]
    clashes = [entry for entry in entries if os.path.lexists(os.path.join(output_dir, entry))]
    if clashes:
        shown = ", ".join(os.path.join(output_dir, entry) for entry in clashes[:5])
        more = f" and {len(clashes) - 5} more" if len(clashes) > 5 else ""
        return (f"Download finished, but {shown}{more} already exists, so nothing was moved. "
                f"The downloaded files are in {source}.")
    for entry in entries:
        shutil.move(os.path.join(source, entry), os.path.join(output_dir, entry))
    # The staging folder now holds only FabCLI bookkeeping that FabGUI's own download created.
    shutil.rmtree(staging_dir, ignore_errors=True)
    return None


def cleanup_cache(output_dir):
    if not output_dir:
        return
    cache_file = os.path.join(output_dir, ".fabcli-asset.json")
    try:
        if os.path.isfile(cache_file):
            os.remove(cache_file)
    except OSError:
        pass


def start_job(name, args_fn, meta=None):
    jid = uuid.uuid4().hex[:12]
    job = {"id": jid, "name": name, "state": "running", "created_at": time.time(),
            "updated_at": time.time(), "started_at": time.time(), "result": None,
            "error": None, "meta": meta or {}}
    with JOBS_LOCK:
        JOBS[jid] = job

    def runner():
        output_dir = job["meta"].get("output_dir")
        staging_dir = job["meta"].get("staging_dir")
        try:
            proc = fabcli_proc(args_fn())
            res = collect_proc(proc)
        except Exception as exc:
            res = {"ok": False, "code": -1, "timed_out": False, "stdout": "",
                   "stderr": f"failed to run fabcli: {exc}"}
        parsed = parse_fab_result(res)

        if not parsed["ok"] and parsed.get("kind") == "output_collision" and job["name"] == "download":
            cleanup_cache(staging_dir or output_dir)
            try:
                proc = fabcli_proc(args_fn())
                res = collect_proc(proc)
            except Exception as exc:
                res = {"ok": False, "code": -1, "timed_out": False, "stdout": "",
                       "stderr": f"failed to run fabcli: {exc}"}
            parsed = parse_fab_result(res)

        if staging_dir and output_dir:
            if parsed["ok"]:
                try:
                    problem = flatten_download(staging_dir, output_dir)
                except OSError as exc:
                    problem = f"Download finished but could not be moved into {output_dir}: {exc}. Files are in {staging_dir}."
                if problem:
                    parsed = dict(parsed, ok=False, kind="output_collision", message=problem)
            else:
                # A failed download leaves only partial files in FabGUI's own staging folder.
                shutil.rmtree(staging_dir, ignore_errors=True)

        with JOBS_LOCK:
            job["state"] = "error" if not parsed["ok"] else "success"
            job["result"] = parsed
            job["error"] = parsed if not parsed["ok"] else None
            job["updated_at"] = time.time()
            if job["name"] == "download":
                with HISTORY_LOCK:
                    DOWNLOAD_HISTORY.insert(0, {"id": jid, "uid": job["meta"].get("uid"),
                                                "output_dir": output_dir,
                                                "started_at": job["started_at"],
                                                "finished_at": job["updated_at"],
                                                "ok": parsed["ok"], "result": parsed})
                    del DOWNLOAD_HISTORY[50:]

    threading.Thread(target=runner, daemon=True, name=f"fabgui-job-{jid}").start()
    return jid


def cmd_library(params):
    args = ["library"]
    if str(params.get("clear") or "").lower() in ("1", "true", "yes", "on"):
        args.append("--clear")
    elif str(params.get("refresh") or "").lower() in ("1", "true", "yes", "on"):
        args.append("--refresh")
    res = parse_fab_result(run_fab(args))
    return {"ok": res["ok"], "kind": res.get("kind"), "message": res.get("message"),
            "data": res.get("data"), "code": res.get("code")}


def fab_listing_summary(listing):
    publisher = listing["publisher"] if isinstance(listing.get("publisher"), dict) else {}
    formats = {}
    for asset_format in listing.get("assetFormats") or []:
        format_type = asset_format.get("assetFormatType") if isinstance(asset_format, dict) else None
        if isinstance(format_type, dict) and isinstance(format_type.get("code"), str):
            code = format_type["code"]
            name = format_type.get("name")
            formats[code] = name if isinstance(name, str) and name else code

    thumbnail = ""
    for media in listing.get("thumbnails") or []:
        if not isinstance(media, dict):
            continue
        small = next((image.get("url") for image in media.get("images") or []
                      if isinstance(image, dict) and image.get("width") == 320 and image.get("url")), None)
        url = small or media.get("mediaUrl")
        if isinstance(url, str) and url.startswith("https://"):
            thumbnail = url
            break

    listing_type = listing.get("listingType")
    seller = publisher.get("sellerName")
    title = listing.get("title")
    return {
        "title": title.strip() if isinstance(title, str) else "",
        "type": listing_type.strip() if isinstance(listing_type, str) else "",
        "seller": seller.strip() if isinstance(seller, str) else "",
        "thumbnail": thumbnail,
        "formats": formats,
    }


def cmd_library_acquired():
    res = parse_fab_result(run_fab(["library", "--sort", "newest", "--limit", "10000"]))
    data = res["data"]
    if not res["ok"] or not isinstance(data, dict) or not isinstance(data.get("results"), list):
        return {"ok": False, "message": res["message"] or "FabCLI did not return acquisition order."}
    listings = {}
    for row in data["results"]:
        uid = row.get("uid") if isinstance(row, dict) else None
        if not isinstance(uid, str) or not uid or uid in listings:
            continue
        listing = row["listing"] if isinstance(row.get("listing"), dict) else {}
        listings[uid] = fab_listing_summary(listing)
    return {"ok": True, "uids": list(listings), "listings": listings}


def cmd_download(body):
    uid = str(body.get("uid") or "").strip()
    if not uid:
        return {"ok": False, "kind": "invalid_args", "message": "download requires a Fab listing UID",
                "data": None, "code": 6}

    output_dir = resolve_download_dir(body.get("output_dir"))
    problem = validate_download_dir(output_dir)
    if problem:
        return {"ok": False, "kind": "invalid_args", "message": f"Refusing to download there: {problem}.",
                "data": None, "code": 6}
    if body.get("into_empty") and os.path.isdir(output_dir) and \
            any(entry not in FABCLI_BOOKKEEPING for entry in os.listdir(output_dir)):
        return {"ok": False, "kind": "output_collision", "message": f"{output_dir} is not empty.",
                "data": None, "code": 6}
    # FabCLI downloads into a fresh private folder; finished files are moved into output_dir only if nothing
    # there would be replaced. So --force can only mean "download again", never "overwrite my files".
    staging_dir = os.path.join(output_dir, f"fabgui-download-{uuid.uuid4().hex[:8]}")
    try:
        os.makedirs(output_dir, exist_ok=True)
        os.makedirs(staging_dir)
    except OSError as exc:
        return {"ok": False, "kind": "permission_denied",
                "message": f"cannot create download directory {output_dir}: {exc}",
                "data": None, "code": 13}

    args = ["download", "--uid", uid, "--output", staging_dir]
    engine = str(body.get("engine") or "").strip()
    platform = str(body.get("platform") or "").strip()
    if engine:
        args += ["--engine", engine]
    if platform:
        args += ["--platform", platform]
    args += ["--jobs", str(int(body.get("jobs") or 8))]
    if body.get("force"):
        args.append("--force")

    jid = start_job("download", lambda: list(args), {"uid": uid, "output_dir": output_dir, "staging_dir": staging_dir})
    return {"ok": True, "job_id": jid}


MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
        ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
        ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif",
        ".svg": "image/svg+xml", ".ico": "image/x-icon", ".woff": "font/woff",
        ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf",
        ".txt": "text/plain; charset=utf-8", ".mp4": "video/mp4",
        ".m4v": "video/mp4", ".webm": "video/webm", ".ogv": "video/ogg",
        ".mov": "video/quicktime", ".mkv": "video/x-matroska",
        ".map": "application/json"}


class FabGuiHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    # Endpoints whose POST body is not JSON (they keep their own content type).
    RAW_BODY_POSTS = {"/api/backgrounds/video"}

    def _local_hosts(self):
        port = self.server.server_port
        return {f"127.0.0.1:{port}", f"localhost:{port}"}

    def _reject(self, code, message):
        """Refuse a request and drop the connection (no CORS headers, ever)."""
        self.close_connection = True
        # Discard any unread body so the refusal is not mistaken for a pipelined request.
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except Exception:
            length = 0
        if 0 < length <= 1024 * 1024:
            try:
                self.rfile.read(length)
            except Exception:
                pass
        self._send_json(code, {"ok": False, "message": message})
        return False

    def _guard_api(self, path, method):
        """Only the FabGUI page itself may use the API.

        - Host must be the loopback address we listen on (blocks DNS rebinding).
        - POST must come from our own origin (blocks cross-site requests from other pages).
        - JSON POSTs must declare application/json, which forces a CORS preflight the server never approves.
        """
        if not path.startswith("/api/"):
            return True
        if (self.headers.get("Host") or "").strip().lower() not in self._local_hosts():
            return self._reject(403, "FabGUI only answers requests addressed to its local address.")
        if method != "POST":
            return True
        port = self.server.server_port
        origin = self.headers.get("Origin")
        if origin is not None:
            if origin not in {f"http://127.0.0.1:{port}", f"http://localhost:{port}"}:
                return self._reject(403, "Requests must come from the local FabGUI page.")
        elif (self.headers.get("Sec-Fetch-Site") or "") != "same-origin":
            return self._reject(403, "Requests must come from the local FabGUI page.")
        if path in self.RAW_BODY_POSTS and not self.headers.get("X-Filename"):
            # The custom header makes browsers preflight the upload, whatever its content type.
            return self._reject(400, "Video uploads must include an X-Filename header.")
        if path not in self.RAW_BODY_POSTS:
            content_type = (self.headers.get("Content-Type") or "").split(";", 1)[0].strip().lower()
            if content_type != "application/json":
                return self._reject(415, "FabGUI API requests must be sent as application/json.")
        return True

    def log_message(self, fmt, *args):
        print(f"[fabgui] {self.address_string()} - {fmt % args}", flush=True)

    def _send_json(self, code, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _send_file(self, code, path, cache_control="no-cache", content_type=None):
        try:
            size = path.stat().st_size
        except OSError:
            return self._send_json(404, {"ok": False, "message": "not found"})
        content_type = content_type or MIME.get(path.suffix.lower(), "application/octet-stream")
        start, end = 0, max(0, size - 1)
        partial = False
        range_header = (self.headers.get("Range") or "").strip()
        if range_header:
            match = re.fullmatch(r"bytes=(\d*)-(\d*)", range_header)
            if match:
                first, last = match.group(1), match.group(2)
                if first:
                    start = int(first)
                    end = int(last) if last else size - 1
                elif last:
                    start = max(0, size - int(last))
                    end = size - 1
                if start >= size or start > end:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
                end = min(end, size - 1)
                partial = True
        length = end - start + 1
        self.send_response(206 if partial else code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(length))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", cache_control)
        if partial:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        with path.open("rb") as handle:
            handle.seek(start)
            remaining = length
            while remaining > 0:
                chunk = handle.read(min(1024 * 1024, remaining))
                if not chunk:
                    break
                self.wfile.write(chunk)
                remaining -= len(chunk)

    def _handle_video_upload(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except Exception:
            length = 0
        if length <= 0:
            return self._send_json(400, {"ok": False, "message": "empty upload"})
        if length > MAX_VIDEO_UPLOAD:
            return self._send_json(413, {"ok": False, "message": "video is larger than 512 MB"})
        ffmpeg = shutil.which("ffmpeg")
        if not ffmpeg:
            return self._send_json(500, {"ok": False, "message": "FFmpeg is not installed. Install ffmpeg (ffmpeg-free on Fedora)."})

        raw_name = unquote(self.headers.get("X-Filename") or "background-video")
        suffix = Path(raw_name).suffix.lower()
        if suffix not in (".mp4", ".m4v", ".webm", ".ogv", ".mov", ".mkv", ".avi"):
            suffix = ".bin"
        temp_path = APP_DIR / f".upload-{uuid.uuid4().hex}{suffix}"
        temp_output = None
        try:
            remaining = length
            with temp_path.open("wb") as handle:
                while remaining > 0:
                    chunk = self.rfile.read(min(1024 * 1024, remaining))
                    if not chunk:
                        break
                    handle.write(chunk)
                    remaining -= len(chunk)
            if remaining > 0:
                return self._send_json(400, {"ok": False, "message": "upload ended early"})

            encoder_list = subprocess.run(
                [ffmpeg, "-hide_banner", "-encoders"],
                capture_output=True, text=True, check=True, timeout=10,
            ).stdout
            encoders = set(re.findall(r"^\s*V\S{5}\s+(\S+)", encoder_list, re.MULTILINE))
            if "libx264" in encoders:
                video_options = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23"]
            elif "libopenh264" in encoders:
                # Fedora's ffmpeg-free provides OpenH264 in place of x264.
                video_options = ["-c:v", "libopenh264", "-b:v", "5M"]
            else:
                return self._send_json(500, {"ok": False, "message": "FFmpeg needs libx264 or libopenh264 to save a video wallpaper."})

            temp_output = APP_DIR / f".user-video-{uuid.uuid4().hex}.mp4"
            command = [
                ffmpeg, "-hide_banner", "-loglevel", "error", "-y",
                "-i", str(temp_path),
                "-an",
                "-vf", "scale=1920:1080:force_original_aspect_ratio=decrease:force_divisible_by=2",
                *video_options,
                "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                str(temp_output),
            ]
            result = subprocess.run(command, capture_output=True, text=True, timeout=600)
            if result.returncode != 0:
                detail = (result.stderr or "ffmpeg failed").strip()[-800:]
                return self._send_json(500, {"ok": False, "message": f"ffmpeg could not convert this video: {detail}"})
            temp_output.replace(USER_VIDEO_PATH)
            url = f"/static/backgrounds/user-video.mp4?v={int(time.time())}"
            return self._send_json(200, {"ok": True, "url": url})
        except subprocess.TimeoutExpired:
            return self._send_json(500, {"ok": False, "message": "ffmpeg timed out while converting the video"})
        except Exception as exc:
            return self._send_json(500, {"ok": False, "message": str(exc)})
        finally:
            try:
                temp_path.unlink()
            except OSError:
                pass
            if temp_output is not None:
                try:
                    temp_output.unlink()
                except OSError:
                    pass

    def _read_body(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except Exception:
            length = 0
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        try:
            parsed = json.loads(raw.decode("utf-8"))
            return parsed if isinstance(parsed, dict) else {}
        except Exception:
            return {}

    def _job_progress_sse(self, jid):
        """Server-sent events stream that polls a job and emits progress ticks."""
        with JOBS_LOCK:
            job = JOBS.get(jid)
        if job is None:
            return self._send_json(404, {"ok": False, "message": "job not found"})

        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        self.close_connection = True
        self.end_headers()

        def send(event, data):
            try:
                self.wfile.write(f"event: {event}\ndata: {json.dumps(data)}\n\n".encode("utf-8"))
                self.wfile.flush()
            except Exception:
                return False
            return True

        last_state = None
        ticks = 0
        try:
            while True:
                with JOBS_LOCK:
                    job = JOBS.get(jid)
                if job is None:
                    send("error", {"message": "job not found"})
                    break
                state = job.get("state")
                result = job.get("result") or {}
                error = job.get("error") or {}
                progress_pct = None
                if isinstance(result, dict):
                    progress_pct = result.get("progress")
                # Emit a tick every ~1s so the UI can animate the progress bar.
                ticks += 1
                changed = state != last_state or (ticks % 10 == 0)
                last_state = state
                if changed:
                    sent = send("progress", {
                        "job_id": jid,
                        "state": state,
                        "progress": progress_pct,
                        "ok": result.get("ok") if isinstance(result, dict) else None,
                        "message": result.get("message") if isinstance(result, dict) else None,
                        "error": error.get("message") if isinstance(error, dict) else None,
                    })
                    if not sent:
                        break
                if state in ("success", "error"):
                    break
                time.sleep(0.1)
        except (BrokenPipeError, ConnectionResetError):
            pass
        finally:
            try:
                self.wfile.flush()
            except Exception:
                pass

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path or "/"
        query = {key: values[-1] for key, values in parse_qs(parsed.query).items()}
        if not self._guard_api(path, "GET"):
            return

        if path == "/api/health":
            return self._send_json(200, {"ok": True, "fabcli": SETTINGS["fabcli_path"],
                                        "download_dir": resolve_download_dir(),
                                        "ffmpeg": bool(shutil.which("ffmpeg")),
                                        "time": time.time()})
        if path == "/api/settings":
            return self._send_json(200, dict(SETTINGS))
        if path == "/api/ui-state":
            return self._send_json(200, {"ok": True, "state": load_ui_state()})
        if path == "/api/auth/status":
            res = parse_fab_result(run_fab(["auth", "status"]))
            data = res.get("data") or {}
            return self._send_json(200, {"ok": res["ok"], "authenticated": bool(data.get("authenticated")),
                                        "expires_at": data.get("expires_at"), "fab": data.get("fab")})
        if path == "/api/auth/whoami":
            res = parse_fab_result(run_fab(["auth", "whoami"]))
            data = res.get("data") or {}
            return self._send_json(200, {"ok": res["ok"], "data": data})
        if path == "/api/library":
            return self._send_json(200, cmd_library(query))
        if path == "/api/library/acquired":
            return self._send_json(200, cmd_library_acquired())
        if path == "/api/listing":
            res = parse_fab_result(run_fab(["listing", query.get("uid") or ""]))
            return self._send_json(200, {"ok": res["ok"], "kind": res.get("kind"),
                                        "message": res.get("message"), "data": res.get("data")})
        if path == "/api/jobs":
            with JOBS_LOCK:
                jobs = sorted((job.copy() for job in JOBS.values()), key=lambda item: item["created_at"], reverse=True)
            return self._send_json(200, {"jobs": jobs[:30]})
        if path.startswith("/api/jobs/"):
            rest = path[len("/api/jobs/"):].strip("/")
            if rest.endswith("/progress"):
                jid = rest[:-len("/progress")].lstrip("/")
                return self._job_progress_sse(jid)
            jid = rest
            with JOBS_LOCK:
                job = JOBS[jid].copy() if jid in JOBS else None
            if job is None:
                return self._send_json(404, {"ok": False, "message": "job not found"})
            return self._send_json(200, job)
        if path == "/api/downloads":
            with HISTORY_LOCK:
                history = list(DOWNLOAD_HISTORY)
            return self._send_json(200, {"history": history})
        if path in ("/", "/index.html"):
            return self._send_file(200, STATIC_DIR / "index.html")
        if path == "/service-worker.js":
            return self._send_file(200, STATIC_DIR / "service-worker.js")
        if path == "/static/manifest.json":
            return self._send_file(200, STATIC_DIR / "manifest.json", content_type="application/manifest+json")
        if path == "/static/backgrounds/user-video.mp4":
            clip = USER_VIDEO_PATH if USER_VIDEO_PATH.is_file() else LEGACY_VIDEO_PATH
            return self._send_file(200, clip, cache_control="no-store")
        if path.startswith("/static/"):
            rel = path[len("/static/"):]
            file_path = (STATIC_DIR / rel).resolve()
            try:
                file_path.relative_to(STATIC_DIR.resolve())
            except Exception:
                return self._send_json(404, {"ok": False, "message": "not found"})
            if not file_path.is_file():
                return self._send_json(404, {"ok": False, "message": "not found"})
            return self._send_file(200, file_path)
        return self._send_json(404, {"ok": False, "message": "not found"})

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path or "/"
        if not path.startswith("/api/"):
            return self._reject(404, "not found")
        if not self._guard_api(path, "POST"):
            return
        if path == "/api/backgrounds/video":
            return self._handle_video_upload()
        if path == "/api/backgrounds/video/delete":
            removed = 0
            for candidate in (USER_VIDEO_PATH, *BACKGROUNDS_DIR.glob("user-video*.mp4")):
                try:
                    candidate.unlink()
                    removed += 1
                except OSError:
                    pass
            return self._send_json(200, {"ok": True, "removed": removed})
        if path == "/api/auth/login":
            self._read_body()
            try:
                open_login_terminal()
            except RuntimeError as error:
                return self._send_json(503, {"ok": False, "message": str(error)})
            return self._send_json(200, {"ok": True})
        body = self._read_body()
        if path == "/api/ui-state":
            problem = save_ui_state(body)
            if problem:
                return self._send_json(400, {"ok": False, "message": problem})
            return self._send_json(200, {"ok": True})
        if path == "/api/auth/logout":
            res = parse_fab_result(run_fab(["auth", "logout"]))
            return self._send_json(200, {"ok": res["ok"], "kind": res.get("kind"),
                                        "message": res.get("message")})
        if path == "/api/download":
            return self._send_json(200, cmd_download(body))
        if path == "/api/settings":
            if "fabcli_path" in body:
                # The program FabGUI runs for every job is never settable over HTTP; edit settings.json instead.
                return self._send_json(400, {"ok": False, "message": "fabcli_path can only be changed by editing "
                                             f"{SETTINGS_PATH} while FabGUI is stopped."})
            if body.get("download_dir"):
                wanted = resolve_download_dir(body.get("download_dir"))
                problem = validate_download_dir(wanted)
                if problem:
                    return self._send_json(400, {"ok": False, "message": f"Download folder not changed: {problem}."})
                SETTINGS["download_dir"] = wanted
            if "extra_download_roots" in body:
                return self._send_json(400, {"ok": False, "message": "extra_download_roots can only be changed by "
                                             f"editing {SETTINGS_PATH} while FabGUI is stopped."})
            if not save_settings():
                return self._send_json(500, {"ok": False, "message": "failed to write settings.json"})
            return self._send_json(200, {"ok": True, **SETTINGS})
        return self._send_json(404, {"ok": False, "message": "not found"})


def main():
    load_settings()
    port = int(os.environ.get("FABGUI_PORT", "8000"))
    server = ThreadingHTTPServer(("127.0.0.1", port), FabGuiHandler)
    server.daemon_threads = True
    print(f"FabGUI server starting at http://127.0.0.1:{port}", flush=True)
    print(f"FabCLI binary: {SETTINGS['fabcli_path']}", flush=True)
    print(f"Download directory: {resolve_download_dir()}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--terminal-login":
        sys.exit(terminal_login(sys.argv[2]))
    main()
