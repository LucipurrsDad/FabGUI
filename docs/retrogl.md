# RetroGL — An Arcade Inside

Profile `11` is appended after RiptideGL; existing profiles and presets keep their IDs. Select it under **Appearance → Glass → Mineral → RetroGL**.

Eight miniature games play themselves inside the glass: space shooter, platformer, racing, dungeon crawler, pong, survivors-like, city builder and artillery. They are simulations, not recordings. Nothing reads the keyboard or the pointer.

## Controls

| Control | Range | Default |
| --- | --- | --- |
| Game | one of the eight, or rotate through all | Rotate |
| Color depth | 1-bit monochrome, 2-bit four tones | 2-bit |
| Palette | Handheld green, Amber terminal, Ice, Paper white | Handheld green |
| Pixel size | 2–8 px | 3 px |
| Simulation speed | 0.25×–3× | 1× |
| Entity density | 0–100% | 50% |
| Scanlines | 0–100% | 35% |
| Phosphor persistence | 0–100% | 40% |
| Screen curvature | 0–100% | 0% |
| Transparency | 0–100% | 35% |
| Refraction | 0–100% | 0% |
| Run the games | on/off | on |
| Animation update rate | 15, 30, 60 Hz, native | 30 Hz |

Presets: Pocket Arcade, Amber Mainframe, Frantic Cabinet, Mosaic Lens.

## Renderer

[`retro-games.js`](../static/mineralGL/retro-games.js) runs the games at a fixed 15 steps per second of game time and draws them into one 160×90 two-bit frame. It is plain ECMAScript with no browser APIs, so mineralGL for KDE runs the same file in Qt's JavaScript engine. The frame is uploaded as an RGBA texture only when it changed: red carries the palette index and green a decaying trail of lit pixels.

The [portable shader core](../static/mineralGL/retro.glsl) has no sampler. `retroCell()` tells the host which texel to read; `shadeRetro()` applies the palette, pixel gaps, scanlines, phosphor trail, tube shading and transparency. The field repeats sideways, with a different starting column per surface, and its bottom row sits on the bottom of the surface. Refraction reads the backdrop once per virtual pixel, which turns the page behind into a mosaic.

RetroGL shares the animation scheduler, visibility and reduced-motion handling, rounded clipping and compositing with SlimeGL and RiptideGL. In rotation a game runs for 40 seconds of game time.

## Verification

- All eight games ran 4,500 steps each in Node without errors; a step costs 0.03–0.07 ms.
- The WebGL fragment compiled offline with `glslangValidator`.
- The same core and game file rendered in mineralGL's Qt Quick module on an RX 9070 XT.
- FabGUI's WebGL renderer drew RetroGL in Chromium with no console errors, through the mineralGL demo page that uses the same renderer file. The FabGUI settings pane itself has not been exercised.
