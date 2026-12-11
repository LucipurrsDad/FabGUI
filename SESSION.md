# Session Tracker — FabGUI

## 2026-12-10 — Desktop window in its own browser process

- **Bug:** the Plasma taskbar preview of the browser-installed FabGUI app showed the YouTube video playing in Brave. Cause (checked over D-Bus): Brave publishes one MPRIS player per browser process and Plasma attaches it to every window of that process; FabGUI and the YouTube app were both PWAs in the same Brave process.
- **Fix:** `fabgui-app` opens FabGUI with `--app` in a private profile (`~/.local/share/fabgui/app-profile`), i.e. its own process, with the media session service off. `install.sh` installs it plus `fabgui.desktop` (StartupWMClass = Wayland app id `<browser>-127.0.0.1__-Default`) and the icon.
- **Settings carry over:** `static/ui-state.js` (loaded first) mirrors `fabgui.appearance.v4` and `fabgui.libraryView.v1` to `POST/GET /api/ui-state` (`ui-state.json`, validated keys, guarded like the other POSTs). A fresh profile is filled before appearance.js reads localStorage; an older profile seeds the server once.
- **Verified:** new window in its own process with no MPRIS player; owner confirmed the taskbar preview shows FabGUI; the fresh profile came up with the owner's look (mineral, video wallpaper, 2 presets, UE 5.6 filter); cross-origin and unknown-key writes refused.

## Current build stage

JadeGL and PatinaGL were rebuilt (see `docs/material-refinement.md`): new
procedural stone and oxidation, 32 controls, per-surface variation. OpalGL and
the minerals gained the controls that were hardcoded. Text contrast follows the
rendered frame with hysteresis and a manual override. Installed locally. The
video-background defect was not reproduced. Reference photographs were not
available; the materials still need comparing against them.


RetroGL is merged to `main` and installed locally. `demo/` is a static page
that draws eight invented library cards with the app's renderer and shader
files from `static/`, with a dropdown for all fifteen materials. Checked in
Chromium with no console errors (LiquidGL, Milky Opal, SlimeGL, RetroGL).


RetroGL is FabGUI profile 11 on branch `retrogl` (not pushed, not installed):
eight self-playing games simulated in `retro-games.js`, a portable CRT core in
`retro.glsl`, eleven controls and four presets. The games ran 4,500 steps each
in Node and the WebGL fragment compiled offline; it has not been opened in a
browser yet. mineralGL for KDE runs the same two files. Next: check it in
FabGUI, capture stills, then merge and run `update.sh`.

## Previous stage

RiptideGL is FabGUI profile 10 with five ocean presets, tunable waves and
optics, underwater effects, and weather. It shares SlimeGL's frame scheduling
and optical compositor. The README links the five stills and labeled motion
reel. KDE integration awaits visual approval in FabGUI.

## RiptideGL verification

- Brave/ANGLE on the RX 9070 XT compiled and ran RiptideGL and SlimeGL.
  Offline validation passed for both WebGL wrappers and the portable
  RiptideGL core compiled to SPIR-V.
- Verified independent optical controls and caustic/current phases, a single
  wildlife host, hidden and reduced-motion suspension, frozen rendering,
  preset reload, all existing profiles, scrolling and resizing, and fixture
  library refresh, sorting, filtering, and download controls.
- Captured all five presets in FabGUI using a fixture library.

## SlimeGL release

SlimeGL is implemented in the FabGUI Mineral picker as profile 9. It shares
the browser renderer and preserves existing profiles and presets. The header
hosts the only eye pair; refraction defaults to off and animation to 30 Hz.
The screenshots and motion demo use a fixture library and are linked from the
README. Standalone MineralGL, OpalGL, and the local KDE install were not changed.

## SlimeGL verification

- Brave/ANGLE on the RX 9070 XT compiled the shaders and exercised all materials,
  legacy settings, custom presets, library refresh/sort/filter/download,
  animation suspension, a single eye host, rounded surfaces, scroll, and resize.
- At a 4K viewport, SlimeGL with all layers measured 0.32 ms median GPU draw
  time with refraction off and 0.34 ms at 65%. Maximum settings ran for two
  minutes without new renderer resources or WebGL errors.
- GLSL ES compilation and standalone GLSL 450/SPIR-V compilation passed.
  Captured a 12-second FabGUI demo and two stills.

## Gemstone release

The gemstone update adds RubyGL and four independent, persistent controls for
RubyGL, SapphireGL, Milky Opal, and Black Opal. The existing source installer
and public `main` updater carry the revised shaders and PWA navigation worker.

## Gemstone verification

- Brave/ANGLE on an RX 9070 XT rendered all four materials at default and
  combined minimum and maximum settings. Each slider independently changed
  pixels; returning to defaults reproduced identical pixels.
- Verified Ruby transparency, preset save and restore, an older Amber preset,
  the Agate palette, Milky/Black foreground polarity, reload, scrolling, and
  resizing on the app served by the loopback backend with a fixture library.
- Captured RubyGL and Milky Opal in the Glass tab.

The combined library from the v0.2.2 preview is on `main` and in the
installed app at <http://127.0.0.1:8000>. The separate preview checkout is
`~/projects/FabGUI-v0.2.2-preview`.

OpalGL and the Regular/Opal picker are on `origin/main`. MineralGL's eight
profiles are implemented in the checkout and deployed to the live FabGUI
frontend at <http://127.0.0.1:8000>, including the AmberGL redesign. The live
service starts with KDE's graphical session and serves library refresh and
Newest obtained sorting. The installed app uses its own FabCLI v0.2.2 binary.

## What was done

- Combined the paginated Fab website library with the Launcher library by
  listing UID. Launcher cards retain their Unreal download options. Website-only
  cards open the Fab listing page. Added seller and file-format search and Fab
  listing-type filtering.
- Added the **Newest obtained** sort. It orders the existing asset cards by
  Fab's acquisition order using results from `fabcli library --sort newest`.
  Unmatched cards follow ranked cards. FabGUI handles both old and new FabCLI
  auth status formats so token-mode sessions display correctly.
- FabGUI displays the cached owned library at startup, then runs
  `fabcli library --refresh` in the background. Refresh library and Refresh
  sign-in status use the same refresh function. The library shows “Syncing…”
  during the request and keeps the displayed assets if the refresh fails.
- Replaced embedded WebView sign-in with a terminal launch of
  `fabcli auth login --manual` after Epic's CAPTCHA failed inside WebKit.
  The auth panel also shows the command and can refresh the session and library.
- Kept the sign-in terminal open after FabCLI exits so the user can read the
  result. Successful sign-in says it's OK to close the terminal.
- Moved the user service from `default.target` to `graphical-session.target`.
  Reinstalling migrates the existing enablement. A server updated in place on
  an older unit can recover the desktop variables from systemd when opening
  the sign-in terminal.
- Redesigned AmberGL with two layers of anchored fossil inclusions and
  exposed persistent density, size, and depth controls only for AmberGL.
  Bubbles bend the same backdrop as the surrounding resin.
- Added MineralGL as a third glass type with eight optical profiles, persistent
  selection and preset support, and automatic text contrast for pale minerals.
  The standalone `~/projects/mineralGL` project supplies the shader and profile
  IDs; `~/projects/opalGL` hosts an independent OpalGL component and demo.
- Put the Regular (LiquidGL) and Opal (OpalGL) choices in the Glass tab. The
  separate Enable glass checkbox preserves the chosen type when switching to
  solid surfaces. OpalGL's Milky and Black profiles use one shader and 1.5-second
  parameter transitions. Both optical materials share FabGUI's viewport
  backdrop and support its existing wallpapers and video.
- Added a reusable Qt Quick OpalGL component, QSB pack, and native preview.
  The browser and Qt wrap the same GLSL source. Updated the README with usage,
  shader build instructions, and the native backdrop texture contract.
- Replaced broad OpalGL color ribbons with small, irregular facets at three
  apparent depths. Soft mineral haze surrounds the blue, violet, cyan, green
  and rare amber pockets, with brighter cores in selected facets. Sharpened
  the narrow specular rim and lowered absorption in both variants. The preview
  retains its movable backdrop reference.
- Compared the checked-in LiquidGL integration with the local reference demos.
  Replaced the capped, DOM-snapshot lens lifecycle with one viewport WebGL 2
  renderer. Glass uses Snell's law, CSS-pixel bevels, and a reused backdrop
  texture. The renderer idles for static scenes and updates video from decoded
  frames. LiquidGL's former adapter probe caused the WebGPU warning. The sync
  XHR warning comes from AdGuard's content script.
- Simplified Appearance into Background, Glass, Motion, and Presets tabs.
  Video upload and playback share one panel. Added the 40th Anniversary
  wallpaper, optional effects, custom presets, and a 6 px default frost.
  Existing browser settings and the installed wallpaper video were preserved.
- Added the Chromium PWA install prompt, branded launcher icons, and a
  network-only service worker. Fixed running-job serialization and completion
  percentages; private API responses and video use `no-store`. All notification
  toasts use the shared optics and dismiss automatically after eight seconds.
- Expanded the installer to pacman and apt, and kept the public-main update
  flow while preserving installed settings and video.
- Added Fedora/DNF package detection and installation with `webkit2gtk4.1`
  and an RPM provider of `/usr/bin/ffmpeg`. Video wallpaper conversion uses
  Fedora's OpenH264 when x264 is unavailable and keeps the same H.264 MP4 path.
- Added a four-second README loop rendered by the production WebGL shader
  with 2 px frost and 15% edge curvature. The shareable 720p H.264 export is
  `~/Videos/FabGUI-glass-demo-720p.mp4`.
- Created a translucent graphite FAB icon for the app header, browser tab,
  PWA manifest, and installed Brave launcher in KDE.
- Kept the download progress pane docked for ten seconds after the last
  download finishes, so its final status stays visible.
- Updated the README showcase with the graphite icon, standalone KDE launcher,
  download formats and status timing, and verified Linux test coverage.
- Added a ten-second Qt Quick showcase cycling Crystal, Prism, and Aurora
  through the production WebGL renderer. The README embeds the recorded loop
  and links the runnable example.

## Verification

- The preview showed 738 cards from 609 Launcher and 717 website entries,
  with 588 shared listing UIDs. **Newest obtained** showed all five construction
  listings reported missing. Exercised seller search, type and OBJ filtering,
  website links, and the Launcher download dialog in Chromium.
- The installed app showed the same 738 cards after deployment. Verified all
  five construction cards, the Unreal download dialog, and Fab token status
  with the existing sign-in.
- The preview downloaded the owned Simple Noise Generators plugin for
  UE 5.1 through `/api/download` (73,832,728 bytes). v0.2.2 reported a healthy
  Fab token session; v0.1.0 still loaded the cached Launcher library and
  reported its legacy session status. CLI marketplace search returned 26
  results across two pages.
- On the live app, 603 of 609 cards matched Fab's acquisition order. Verified
  newest-first rendering, search, persistence across reloads, both existing
  sorts, the download options dialog, and v0.2.2 sign-in status.
- Verified cache-first startup against the installed FabCLI: 609 assets were
  visible while the forced refresh was running. Exercised manual refresh,
  overlapping triggers, failed refreshes, and filter preservation.
- The user completed Epic sign-in manually in a regular browser. On KDE,
  exercised the new browser button with a separate test executable in Konsole:
  the process received `auth login --manual`, with interactive stdin, stdout,
  and stderr. Refresh showed its test session and reloaded the library.
  Cross-origin launch requests were rejected. Retested the terminal after
  the CLI exited: the Konsole session stayed open, and pseudo-terminal probes
  confirmed the prompt waits for Enter on success and failure.
- On CachyOS/KDE, reproduced GTK initialization failure with the original
  service environment. Reinstalled the updated unit and verified the old
  enablement link was removed. The Sign in button started WebKit both on the
  live service and on a test unit with display variables stripped from its
  server process. Stopped before completing Epic sign-in. Installed settings,
  background video, and FabCLI binary hashes were unchanged.
- Verified AmberGL on the live frontend with Chromium. The Amber-only
  sliders persisted across reloads and presets without rebuilding the backdrop.
  All seven other profiles matched the previous shader pixel-for-pixel in a
  white-backdrop test, where AmberGL's interior retained at least 4.74:1
  contrast against white text at Off, default and maximum settings.
- Verified all eight minerals in Chromium and native Qt Quick. Chromium
  switched profiles in one shader program, restored them across reloads and
  presets, and left the Regular and Opal choices working. Measured
  0.078–0.102 ms for isolated 1080p mineral draws on an RX 9070 XT.
- Deployed the six updated frontend files to `~/.local/share/fabgui/static`
  and confirmed the live responses match the checkout. Verified the picker
  against the running service in Chromium. The server process, settings file,
  and background video were preserved.
- Chromium: checked the Regular/Opal picker, settings on both sides, disable
  and re-enable across reloads, presets, and migration from the old selector.
- OpalGL: Chromium exercised mode switching, system appearance, transitions
  and idle, reduced motion, tuning/reset, shader-load recovery, persistence,
  legacy LiquidGL settings, and scrolling and resizing at fractional DPRs.
  Material-only changes reused the existing backdrop.
- OpalGL: Qt 6.12.1 QML lint and SPIR-V validation passed. Captures on Qt Quick
  Vulkan and OpenGL showed both variants and confirmed the change in background
  distortion at zero versus default refraction. The software backend displayed
  the solid fallback.
- For the faceted shader, checked both Qt captures, confirmed visible
  refraction with on/off pixel comparisons, and confirmed that adjusting the
  native slider moves the backdrop reference. The updated WebGL shader passed
  the Chromium appearance and fallback checks again.
- OpalGL: WebGL GPU timer queries on the RX 9070 XT measured median material
  draw times of 0.284 ms for faceted OpalGL and 0.049 ms for LiquidGL at 1920×1080
  (40 samples per material; isolated draw, excluding backdrop and presentation).
- Chromium: 604-card library, repeated bidirectional scroll with 55 cards in
  view, live smooth scrolling in both directions, resize/DPR changes, matching
  bevel pixel samples on narrow and wide panes, no idle repaint with a static
  backdrop, filtering, sorting, refresh, presets, and settings migration.
- Chromium: MP4 upload, playback, pause, restart, rate and loop settings,
  removal, and playback of the existing installed wallpaper clip.
- On the live service, error, loading, success, and info toasts each rendered
  the rounded optical backdrop and dismissed in about eight seconds.
- Chrome native PWA installation generated a Linux `.desktop` launcher;
  launching it opened the live service in standalone mode. A stopped-backend
  test confirmed the offline message and an empty Cache Storage.
- Live FabCLI: Complete Project, Code Plugin and Asset Pack downloads completed,
  including a retest of the updated 100% progress display. Account and session
  checks succeeded on the existing login.
- CachyOS: real package detection and service reinstall, with settings and video
  preserved. Ubuntu 24.04 container: actual apt installation of all three
  package dependencies and skip-on-reinstall; systemd was stubbed in the container.
  A local archive fixture verified the updater's asset replacement, preservation,
  and service restart request.
- Fedora 44 container: DNF resolved and installed Python, WebKitGTK 4.1, and
  stock `ffmpeg-free`; a second install skipped packages. An H.264 upload
  converted, streamed, and deleted as muted MP4 via OpenH264. The same test on
  CachyOS used x264. Ubuntu 24.04's apt install and reinstall passed again.
- Demo media: decoded all 56 distinct GIF frames and verified the 1280×720,
  30 fps MP4. Both exports use the same four-second sequence.
- The live service serves the new SVG and all three manifest icons. The
  existing Brave launcher and desktop shortcut resolve the `fabgui` icon from
  the user's KDE icon lookup and keep their app ID. The Plasma shell refreshed
  with the existing pin intact and without restarting KWin or FabGUI.
- On the live page, Chromium kept the dock visible for ten seconds after the
  latest completion and reset the timer for a new job started during the wait.
- The user confirmed the installed Brave PWA, download behavior, and KDE icon
  on their desktop.
- The QML showcase rendered all three modes in Qt WebEngine, and its native
  pause, resume, and replay shortcuts worked in the test window. Qt WebEngine
  decoded the embedded animated WebP, verified at 160 frames and 10,000 ms.

## Next steps

- Review RiptideGL in FabGUI with the published updater. Consider a Qt/KDE
  port only after the FabGUI look and motion have been approved.
- Verify a fresh manual Epic sign-in from the regular app.
- Review the experimental material on other GPUs and against real compositor
  textures before considering a Plasma integration.
- Review the Fedora follow-up before publishing. Fedora desktop service
  activation and interactive Epic sign-in were not exercised in the container.
