# File Tree — FabGUI

```text
FabGUI/
├── .gitignore                         Ignore caches and local video files
├── FILETREE.md                        Repository layout and file purposes
├── LICENSE                            GNU Affero GPL v3
├── README.md                          Installation, PWA, appearance and troubleshooting
├── SESSION.md                         Local release progress and verification
├── Screenshot_20261126_030158.png      Existing UI screenshot
├── Screenshot_20261126_030433.png      Existing UI screenshot
├── install.sh                         Userspace installer for pacman, apt, and DNF distributions
├── fabgui-app                         Desktop window launcher: FabGUI in its own browser process (private profile)
├── server.py                          Loopback HTTP service, FabCLI jobs, background videos and saved view state (ui-state.json)
├── settings.json                      Default local FabCLI and download directory settings
├── update.sh                          Updater for the latest public main archive
├── demo/
│   ├── index.html                     Live material demo page (GitHub Pages)
│   └── demo.js                        Sample cards and material dropdown on the app's renderer
├── backgrounds/
│   ├── Gold-Gate-wallpaper-dark.png     Dark Gold-Gate source wallpaper
│   ├── Gold-Gate-wallpaper.png          Light Gold-Gate source wallpaper
│   └── zelda40th.jpg                    40th Anniversary source wallpaper
├── docs/
│   ├── demos/
│   │   ├── FabGUIShowcase.qml          Qt Quick window and ten-second playback controls
│   │   ├── fabgui-showcase.webp        Recorded showcase loop embedded in the README
│   │   ├── glass-showcase.html         Crystal, Prism and Aurora scene using the app shader
│   │   ├── riptidegl.mp4               Motion reel of the five RiptideGL presets
│   │   └── slimegl.mp4                 SlimeGL motion demonstration
│   ├── screenshots/
│   │   ├── fabgui-glass-demo.gif        Looping liquid-glass demo for the README
│   │   ├── fabgui-pre-liquid-glass.png  Screenshot of the original UI
│   │   ├── gemstones-milky-opal.jpg     Milky Opal and its Glass controls
│   │   ├── gemstones-ruby.jpg           RubyGL and its Glass controls
│   │   ├── riptide-glassy-sea.jpg       Glassy Sea in the library
│   │   ├── riptide-midnight-ocean.jpg   Midnight Ocean in the library
│   │   ├── riptide-open-ocean.jpg       Open Ocean in the library
│   │   ├── riptide-raging-riptide.jpg   Raging Riptide in the library
│   │   ├── riptide-tropical-lagoon.jpg  Tropical Lagoon in the library
│   │   ├── slimegl-controls.jpg         SlimeGL's Appearance controls
│   │   └── slimegl-library.jpg          SlimeGL through the FabGUI library
│   ├── riptidegl.md                    RiptideGL controls, rendering and media
│   └── slimegl.md                      SlimeGL controls, rendering and performance
├── qt/
│   └── opalGL/
│       ├── OpalMaterial.qml           Reusable Qt Quick material and appearance transition
│       ├── Preview.qml                Native preview with a movable backdrop reference
│       ├── opal.frag                  Qt fragment stage using the shared optical shader
│       └── opal.frag.qsb              Compiled Qt shader pack
└── static/
    ├── LIQUIDGL-NOTICE.txt             Attribution for the adapted LiquidGL optics
    ├── ui-state.js                    Mirrors appearance and filters on the server; loads first
    ├── app.js                         Library, filters, jobs, downloads and authentication UI
    ├── appearance.css                 Optical layers and tabbed appearance panel styling
    ├── appearance.js                  Appearance controls, settings migration and presets
    ├── engine-sort.js                 Library engine range and sorting integration
    ├── fab.jpeg                       FabGUI branding artwork
    ├── index.html                     App shell, dialogs, appearance panel and line artwork
    ├── install-app.js                 Browser installation prompt control
    ├── manifest.json                  PWA identity, launch scope, display mode and icons
    ├── service-worker.js              Network-only PWA navigation and backend error response
    ├── style.css                      Shared UI styling
    ├── backgrounds/
    │   ├── Gold-Gate-wallpaper-dark.png Bundled dark wallpaper
    │   ├── Gold-Gate-wallpaper.png      Bundled light wallpaper
    │   └── zelda40th.jpg                Bundled 40th Anniversary wallpaper
    ├── icons/
    │   ├── fabgui-192.png               192 px application icon
    │   ├── fabgui-512.png               512 px application icon
    │   ├── fabgui-maskable-512.png      512 px maskable application icon
    │   └── fabgui.svg                  Translucent graphite FabGUI icon source
    ├── liquidGL/
    │   ├── LICENSE                     LiquidGL's MIT license
    │   ├── fabgui-glass.js              Shared WebGL 2 shaders and optical passes
    │   └── glass-scene.js               Viewport geometry, backdrop, video and invalidation
    ├── mineralGL/
    │   ├── mineral.glsl                 MineralGL shader shared with the standalone project
    │   ├── profiles.js                  Names and stable profile IDs for the Glass picker
    │   ├── riptide-settings.js          RiptideGL control ranges, switches, and five presets
    │   ├── retro.glsl              RetroGL pixel grid, palette and CRT core
    │   ├── retro-games.js          Eight self-playing games drawing a 160×90 frame
    │   ├── retro-settings.js       RetroGL ranges, switch and presets
    │   ├── mineral-detail-settings.js  JadeGL and PatinaGL ranges and uniform packing
    │   ├── riptide.glsl                 Portable wave, caustic, foam, and wildlife shading
    │   ├── slime-eyes.js                Deterministic gaze, rest, and blink poses for one pair
    │   └── slime.glsl                   Portable procedural flow, drips, bubbles and eye shading
    └── opalGL/
        └── opal.glsl                    Shared OpalGL refraction, scattering and spectral shader
```

The installed service reads `server.py`, `static/`, `settings.json`, and the
optional `user-video.mp4` from `~/.local/share/fabgui`.
