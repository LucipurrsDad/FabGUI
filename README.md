# <img src="static/icons/fabgui-192.png" width="42" height="42" alt=""> FabGUI

Browse and download your owned Epic Games / Fab library on Linux. FabGUI pairs [FabCLI](https://github.com/zirklerite/FabCLI) with a searchable card grid, refractive glass and opal materials, and an installable desktop window that launches from KDE Plasma.

**[Try the materials in your browser ↗](https://lucipurrsdad.github.io/FabGUI/demo/)** · sample library cards drawn by FabGUI's own renderer, with a dropdown for every glass, opal and mineral material. No Fab account or backend is involved.


![Ten-second loop showing Crystal, Prism and Aurora glass over moving colored contours](docs/demos/fabgui-showcase.webp)

**Crystal → Prism → Aurora.** Watch the same rounded pane go from polished glass to deep bevels with 86% chromatic dispersion, then to soft frost, aurora, and caustic shimmer. The wide pane and the small mode bar both use FabGUI’s production WebGL shader.

Run the [QML showcase](docs/demos/FabGUIShowcase.qml) from the checkout with Qt 6 Quick and Qt WebEngine (WebGL 2 required):

```bash
qml6 docs/demos/FabGUIShowcase.qml
```

Press **Space** to pause or resume and **R** to replay. No Fab account or backend is required. The [four-second low-frost loop](docs/screenshots/fabgui-glass-demo.gif) is also available.

<details>
<summary>Run the showcase on a virtual display</summary>

If Qt WebEngine blocks WebGL 2 on a virtual display, the bundled local demo can run with software OpenGL:

```bash
LIBGL_ALWAYS_SOFTWARE=1 QTWEBENGINE_CHROMIUM_FLAGS=--ignore-gpu-blocklist qml6 docs/demos/FabGUIShowcase.qml
```

</details>

<details>
<summary>Earlier library and appearance screenshots</summary>

<img width="3840" height="2160" alt="FabGUI library and glass interface" src="https://github.com/user-attachments/assets/f52e16d5-d8d3-4936-bfd2-1851ffdeb57a" />
<img width="3840" height="2160" alt="FabGUI appearance and glass controls" src="https://github.com/user-attachments/assets/ff2c2258-0f5c-400e-b221-59b829dc13d7" />

</details>

## Features

- **Owned library** — browse thumbnails, categories, distribution formats, and listed engine versions. Search your library, filter by engine, format, category, or platform, and sort by **Latest engine**, **Newest obtained**, or **A–Z**. With FabCLI 0.2.0 or newer, FabGUI also includes website-only listings and lets you search by seller, listing type, or file format. Website-only cards open on Fab for downloads. **Newest obtained** uses Fab's acquisition order and falls back to approximate library order where acquisition data is unavailable. FabGUI remembers your view.
- **Complete Projects, Code Plugins, and Asset Packs** — download listings from your owned library. Pick an engine version and compatible target platform in the download dialog. The progress pane stays docked during downloads and for **10 seconds** after the last job finishes, so you can see **Done! · 100%**.
- **Standalone desktop app** — install from Brave, Chrome, or another Chromium-compatible browser and launch it from your app menu with the translucent graphite FAB icon.
- **Tunable optical materials** — choose solid surfaces, regular glass, OpalGL, or one of twelve materials in the Mineral picker, including RubyGL, SlimeGL, RiptideGL, and RetroGL. The refractive materials work with wallpaper, video, and procedural backgrounds. Save your own appearance presets. Notifications dismiss after **8 seconds**.
- **Copy listing UID** — right-click a card to copy its Fab listing UID.
- **Authentication** — sign in through a terminal and your regular browser, sign out, or view Epic/Fab session and account status (auth panel at the bottom of the page).

Use the **Format** filter for Unreal distribution types such as Complete Projects, Code Plugins, and Asset Packs, or for file formats such as FBX, OBJ, and glTF when Fab supplies them.

## Platform support

FabGUI requires Python 3.8+ (standard library only), [FabCLI](https://github.com/zirklerite/FabCLI), and a systemd user session for the installer-managed service. The installer checks `/etc/os-release` and the distro's package manager.

For the full library, use [FabCLI v0.2.2 or newer](https://github.com/zirklerite/FabCLI/releases/latest). FabCLI v0.1.0 still shows the Launcher library. To upgrade from v0.1.0, follow the upstream release's manual install instructions; the old `fabcli update` cannot install the current archive layout.

| Linux family | Manager | Runtime packages |
| --- | --- | --- |
| Arch, CachyOS, and compatible derivatives | `pacman` | `python`, `webkit2gtk-4.1`, `ffmpeg` |
| Debian, Ubuntu, and compatible derivatives | `apt-get` | `python3`, `libwebkit2gtk-4.1-0`, `ffmpeg` |
| Fedora and compatible DNF-based RPM distributions | `dnf` / `dnf5` | `python3`, `webkit2gtk4.1`, `ffmpeg-free` or an existing FFmpeg package |

WebKitGTK brings in the GTK and WebView libraries FabCLI links against. FFmpeg converts uploaded background videos to muted H.264 MP4. FabGUI uses x264 when available and OpenH264 with Fedora’s stock `ffmpeg-free`. DNF resolves the package providing `/usr/bin/ffmpeg`; an existing full FFmpeg installation is reused. The installer does not add repositories or swap installed FFmpeg packages. Derivatives must provide the listed packages; on Ubuntu, FFmpeg may require the `universe` repository.

The desktop install and launcher were tested on CachyOS with KDE Plasma. Package installation was tested in Ubuntu 24.04 and Fedora 44 containers.

Verify FabCLI is discoverable and its linked libraries resolve:

```bash
export PATH="$HOME/.local/bin:$PATH"
fabcli --help
fabcli --version
ldd "$(command -v fabcli)" | grep 'not found' || true
```

## Fresh install

Install FabCLI first, then clone and install FabGUI as your normal user:

```bash
git clone https://github.com/LucipurrsDad/FabGUI.git
cd FabGUI
bash install.sh
```

The installer checks the required packages and uses `sudo` only when system packages are missing. It copies FabGUI to `~/.local/share/fabgui`, then starts `fabgui.service` and enables it for the graphical session so the Epic sign-in WebView can use your display. It preserves an existing `settings.json` and saved background video. Run it as your regular desktop user.

If your desktop does not activate systemd's `graphical-session.target`, run `systemctl --user start fabgui.service` from your desktop terminal after logging in.

Open <http://127.0.0.1:8000> after installation.

### FabGUI desktop window

The installer adds **FabGUI** to your application menu (`~/.local/share/applications/fabgui.desktop`, launcher `~/.local/share/fabgui/fabgui-app`). It opens FabGUI as an app window in Brave, Chromium or Chrome, in its own browser process with a private profile (`~/.local/share/fabgui/app-profile`). On KDE Plasma, pin it to your panel if you want. The [graphite FAB icon](static/icons/fabgui.svg) ships with the app. Set `FABGUI_BROWSER` to choose the browser.

Why its own process: KDE Plasma attaches a browser's media player to the taskbar previews of all windows of that browser process. As a regular browser-installed web app, FabGUI's preview showed whatever that browser was playing (for example a YouTube video or the YouTube app). The private profile also keeps browser extensions away from FabGUI.

Appearance settings and library filters are kept on the local server (`~/.local/share/fabgui/ui-state.json`) as well as in the browser, so the FabGUI window and any browser tab show the same look. If you installed FabGUI from the browser before, open that old app once after updating so it copies its settings to the server, then remove it from the browser's app menu and use the new **FabGUI** entry.

The desktop app still uses the local `fabgui.service` and FabCLI. Fab downloads require the local backend and an internet connection. The service worker does not cache files or handle API requests.

In **Authentication**, click **Sign in with Epic / Fab in terminal**, then follow the FabCLI prompts to complete Epic sign-in in your regular browser. The terminal stays open to show the result. When it says sign-in is complete, you can close it or press Enter. Return to FabGUI and click **Refresh sign-in status** to reload your account and library. If FabGUI cannot open a terminal, run `fabcli auth login --manual` yourself.

## Updating

No Git checkout is needed to update an existing installation. Run this as the account that owns FabGUI (not with `sudo`):

```bash
curl -fsSL https://raw.githubusercontent.com/LucipurrsDad/FabGUI/main/update.sh | bash
```

The updater downloads the latest public `main` archive, replaces the installed `server.py` and `static/`, preserves settings and saved video, and restarts the `fabgui.service` user unit if present. To use a non-default install directory, set `FABGUI_DIR` before running the updater. To install the version in a local checkout instead, run `bash install.sh` from that checkout.

If your service was installed before graphical-session startup was added, rerun `bash install.sh` once to move it from user-manager startup to graphical login. The updated server can also pick up the display variables from systemd before opening the sign-in terminal if the old service started before the desktop.

## Run and troubleshoot

Manage the service from your regular desktop-user terminal. **Do not prefix `systemctl --user` with `sudo`**; `sudo` changes users and loses the desktop user's D-Bus session connection. If you have some interesting errors or warnings pertaining to the fabgui.service or the FabGUI web app please open an issue ticket.

```bash 
systemctl --user status fabgui.service
systemctl --user restart fabgui.service
journalctl --user -u fabgui.service -n 100 --no-pager
```

The service serves the installed copy at `~/.local/share/fabgui/server.py`. If you previously launched FabGUI manually from a source checkout, that old process may still own port 8000 and serve the old page while systemd repeatedly fails to bind the port. Check the listener and service:

```bash
sudo ss -ltnp 'sport = :8000'
systemctl --user status fabgui.service
```

If the listener is a manually started FabGUI process, stop that specific process (for example, press Ctrl+C in the terminal where it was launched, or terminate its confirmed PID), then start the managed unit:

```bash
systemctl --user reset-failed fabgui.service
systemctl --user start fabgui.service
```

Confirm the service is running and that it serves the updated header markup:

```bash
systemctl --user show fabgui.service -p MainPID
curl -fsS http://127.0.0.1:8000/ | grep -n 'header-sort-tabs'
```

To run without systemd, use `python3 ~/.local/share/fabgui/server.py` and make sure no other process is already listening on port 8000.

To uninstall, remove `~/.local/share/applications/fabgui.desktop` (and any browser-installed FabGUI app from the browser's app menu). Run `systemctl --user disable --now fabgui.service`, remove `~/.config/systemd/user/fabgui.service`, and run `systemctl --user daemon-reload`. You can then remove `~/.local/share/fabgui` if you no longer need the server files, settings, saved look, window profile or saved video. FabCLI and your downloaded assets are separate.

## Appearance settings

Click **Appearance** in the header. The panel opens to **Background**; use the tabs to switch sections. Choices are saved in this browser.

- **Glass** — choose **Regular** (LiquidGL), **Opal** (OpalGL), or **Mineral** (MineralGL). Uncheck **Enable glass** for solid surfaces; enabling it again restores your chosen glass type. Regular glass has tint, frost, refraction, bevel, dispersion, specular, caustic, and ambient-bleed controls. Frost defaults to 6 px; set it to 0 for clear glass. An index of `1.00` gives no bending.
- **Background** — choose **Lines**, **Video**, **Gold-Gate Dark**, **Gold-Gate Light**, or **40th Anniversary**. Select **Video** to upload a clip and manage playback, looping, and speed in the same place. The local server stores one video clip at a time. Wallpapers preview as you select them. Effects include dimming, bloom, procedural aurora, particles, film grain, and vignette.
- **Motion** — control line and effects animation and scroll parallax. Decorative animation respects the browser's reduced-motion preference.
- **Presets** — select **Clear Glass**, **Soft Frost**, or **Aurora Glow** for LiquidGL, or **Classic Ectoplasm**, **Radioactive Ooze**, **Lazy Slime**, or **Extremely Suspicious Slime** for SlimeGL. Built-ins keep your wallpaper or video. **Save custom preset** saves the current appearance under a name. **Reset to defaults** keeps your custom presets and uploaded video. **Restore saved appearance** applies the last custom preset you saved.

The WebGL 2 renderer adapts the optics from [NaughtyDuk's liquidGL](https://github.com/naughtyduk/liquidGL) (MIT) and uses Snell's law to sample the viewport backdrop in CSS-pixel units. If WebGL 2 or offscreen compositing is unavailable, Appearance reports the missing graphics support and shows solid surfaces. FabGUI does not request a WebGPU adapter. A synchronous XHR warning from AdGuard's `content-script-start.js` belongs to the extension.

### OpalGL

Choose **Appearance → Glass → Opal**. **Day** uses Milky Opal, a bright pearlescent substrate with dark text. **Night** uses Black Opal, a charcoal substrate with electric blue, violet, cyan, emerald, and occasional amber mineral pockets and light text. **Automatic** follows the system color scheme reported by your browser. Variant changes interpolate the same shader’s parameters over 1.5 seconds, or switch immediately with reduced motion enabled.

Refraction strength, substrate density, internal scattering, spectral intensity, mineral scale, and internal depth update live. **Reset material defaults** resets these controls and returns the variant to Automatic; it keeps the current wallpaper and your LiquidGL settings. The built-in wallpapers and video stay visible through the material. For a clear comparison, choose a wallpaper with distinct edges and move **Refraction strength** between zero and its default.

OpalGL uses the existing viewport backdrop in one material pass. Up to three samples provide refraction and scattering through the mineral body. Small, irregular facets cluster at three apparent depths; selected facets have luminous cores softened by a faint mineral haze. A narrow specular highlight follows the rounded edge. The pattern is anchored in logical pixels and has no independent animation. The renderer stops repainting after the backdrop and material settle.

#### Native Qt Quick preview

The packaged FabGUI app uses Chromium. To try the same [OpalGL shader core](static/opalGL/opal.glsl) natively, run the preview from the checkout with Qt 6.5+ and Qt Quick Controls:

```bash
qml6 qt/opalGL/Preview.qml
```

Drag the reference slider to move a bright line behind the pane. [`OpalMaterial.qml`](qt/opalGL/OpalMaterial.qml) takes a shared, opaque texture provider (such as `ShaderEffectSource`) and the pane’s `backdropOrigin` in its logical pixel coordinates. Supply the texture once per scene and share it across panes. The browser samples FabGUI’s own backdrop; the native component samples the texture supplied by the host. Reading windows or wallpaper behind the application would require a compositor-provided texture; this preview does not integrate with KWin.

After editing `opal.glsl` or the Qt fragment stage, regenerate the bundled shader with Qt Shader Tools (`qsb`, installed under `/usr/lib/qt6/bin/` on CachyOS):

```bash
qsb --qsbversion 64 --glsl '300 es,150' --hlsl 50 --msl 12 \
  -o qt/opalGL/opal.frag.qsb qt/opalGL/opal.frag
```

### MineralGL

Choose **Appearance → Glass → Mineral**, then pick **JadeGL**, **PatinaGL**, **SapphireGL**, **AmberGL**, **LabradoriteGL**, **ObsidianGL**, **FluoriteGL**, **AgateGL**, **RubyGL**, **SlimeGL**, **RiptideGL**, or **RetroGL**. Each has its own optics and material structure. Profiles can be saved with an appearance preset.

### Gemstone update

RubyGL joins MineralGL with polished corundum, burgundy depth, scarlet facets, and its own **Transparency** slider. RubyGL, SapphireGL, Milky Opal, and Black Opal each remember **Grain Size**, **Grain Size Randomness**, **Iridescence**, and **Inclusions** independently. A zero iridescence setting retains the base crystal and opal colors; zero inclusions removes the embedded mineral fragments. Existing appearance presets load with defaults for the added controls.

[RubyGL screenshot](docs/screenshots/gemstones-ruby.jpg) · [Milky Opal screenshot](docs/screenshots/gemstones-milky-opal.jpg)

**AmberGL** exposes **Inclusion density**, **Inclusion size**, and **Inclusion depth**. Set density to **Off** for clear resin. Twigs, insects, mineral fragments, air bubbles, and plant debris stay fixed in the amber as the backdrop moves.

The standalone `mineralGL` project documents a small Qt Quick preview for the nine crystal and resin profiles with moving reference lines. FabGUI vendors its `shaders/mineral.glsl` and extends its profile list in `static/mineralGL/`.

### SlimeGL — Living Ectoplasm

Pick **Appearance → Glass → Mineral → SlimeGL — Living Ectoplasm**. Emerald folds slowly circulate into acidic lime highlights. Bulbous drips sag from pane edges, and air pockets rise, merge, or pop. The header houses the only pair of eyes; leave **Cursor Awareness** off and the eyes will still wander, blink, or stare by themselves.

**Classic Ectoplasm** starts with translucent, non-refractive slime at 30 Hz. **Radioactive Ooze** adds faster circulation, denser inclusions, and refraction. Set **Slime Motion** to zero to hold the swirls, or turn off **Animate SlimeGL** to freeze the entire material. Pick 15, 30, 60 Hz or the browser's native animation cadence independently of how the rest of the app updates.

[Screenshot](docs/screenshots/slimegl-library.jpg) · [Appearance controls](docs/screenshots/slimegl-controls.jpg) · [Motion demo](docs/demos/slimegl.mp4) · [Material and performance details](docs/slimegl.md)

### RiptideGL — Living Ocean

Pick **Appearance → Glass → Mineral → RiptideGL — Living Ocean** for rolling water, underwater caustics, and whitecaps. **Tropical Lagoon**, **Open Ocean**, **Midnight Ocean**, **Raging Riptide**, and **Glassy Sea** set five different conditions. Expand the four control groups to adjust the water, waves, underwater life, or weather, then save your own preset. Refraction is optional, and fish are confined to the header.

[All five looks and the motion reel](docs/riptidegl.md)

### RetroGL — An Arcade Inside

Pick **Appearance → Glass → Mineral → RetroGL — An Arcade Inside** and the panels show miniature games that play themselves: space shooter, platformer, racing, dungeon crawler, pong, survivors-like, city builder and artillery. They are simulations, not recordings. Choose one game or rotate through all, set 1-bit or 2-bit color, one of four palettes, pixel size, speed and entity density, and add scanlines, phosphor persistence and screen curvature. **Pocket Arcade**, **Amber Mainframe**, **Frantic Cabinet**, and **Mosaic Lens** are the presets.

[Controls and renderer](docs/retrogl.md)

## Security

FabGUI's API only accepts requests from the FabGUI page itself. The server listens on `127.0.0.1` only, and every
`/api/` request must be addressed to `127.0.0.1:<port>` or `localhost:<port>` (this blocks DNS-rebinding pages). Every
POST must come from the FabGUI page's own origin and, apart from the video upload, be sent as `application/json`, so
browsers have to ask permission first, which FabGUI never grants. The FabCLI program path (`fabcli_path`) cannot be
changed over the API at all: edit `settings.json` while FabGUI is stopped.

Downloads only go to a folder inside your home directory (not the home folder itself, not a hidden dot folder such as
`~/.config`, and never a folder containing a `.uproject`). To allow another drive, list it in `settings.json` while
FabGUI is stopped, e.g. `"extra_download_roots": ["/mnt/games"]`; the API cannot change this list. Other websites open in your browser therefore cannot
change settings, start downloads, or read your library through FabGUI.

## Layout

- `server.py` — Python HTTP server and FabCLI wrapper.
- `static/index.html` — page structure, header, download modal, auth panel, background lines.
- `static/app.js` — library loading, search, filters, sorting, card behavior, download flow, auth UI.
- `static/style.css` — shared styling.
- `static/appearance.css` and `static/appearance.js` — appearance settings, media controls, and surface styling.
- `static/liquidGL/` — optical shader and viewport compositor.
- `static/mineralGL/` — MineralGL shader and profile list.
- `static/opalGL/opal.glsl` — shared OpalGL material shader for the browser and Qt Quick.
- `qt/opalGL/` — reusable Qt Quick OpalGL component, compiled shader, and native preview.
- `static/engine-sort.js` — engine-cap filter/sort overrides.
- `static/LIQUIDGL-NOTICE.txt` — liquidGL attribution and license notice.
- `fabgui-app` — opens the FabGUI desktop window in its own browser process.
- `static/ui-state.js` — mirrors appearance and filters on the server so every browser profile shows the same FabGUI.
- `static/manifest.json`, `static/install-app.js`, `static/service-worker.js`, and `static/icons/` — browser install support and icons.
- `static/backgrounds/` — Gold-Gate and 40th Anniversary wallpapers.
- `backgrounds/` — project source wallpapers (synced to static/backgrounds/).
- `settings.json` — runtime settings.
- `install.sh` — userspace installer for Arch/pacman, Debian/Ubuntu/apt, and Fedora/DNF systems.
- `update.sh` — updater for the latest public `main` version.

## License

AGPL-3.0-or-later. Versions published before December 8, 2026 were released under GPL-3.0 and remain available under it. The liquid glass optics adapt NaughtyDuk's liquidGL, which is MIT-licensed.
