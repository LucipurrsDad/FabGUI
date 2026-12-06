# SlimeGL — Living Ectoplasm

SlimeGL is profile **9** in FabGUI’s Mineral picker. The nine existing profile IDs and the three original built-in preset IDs are unchanged. SlimeGL is a FabGUI material; the Qt and KDE builds do not ship it.

## Appearance

| Control | What changes |
| --- | --- |
| Transparency | How much of the wallpaper or underlying scene shows through; denser folds stay more opaque |
| Refraction | Bends the existing wallpaper or video behind the gel; zero uses ordinary translucent compositing |
| Slime Motion | Speed of the internal flow; zero holds the current folds |
| Swirl Strength | How far the internal currents warp and curl the color fields |
| Viscosity | Broader folds, slower and thicker drips, and more temporarily trapped bubbles at higher settings |
| Drips | Number and prominence of sagging strands; zero skips the layer |
| Bubbles | Density of both depth layers; zero skips both |
| Bubble Size | Average bubble radius |
| Bubble Size Randomness | Size spread without moving the seeded bubble cells |
| Glow | Acid-yellow color and wet internal highlights |
| Living Eyes | The two eyes on the header |
| Eye Activity | Gaze, movement, and blink cadence |
| Cursor Awareness | Lets the eyes occasionally glance toward the cursor |
| Animate SlimeGL | Pauses all SlimeGL clocks without resetting their phases |
| Animation update rate | 15 Hz, 30 Hz (default), 60 Hz, or browser refresh cadence |

SlimeGL respects reduced motion. Its clock pauses when the page or material surfaces are hidden, or when another material is selected. Resuming does not replay missed frames. Wallpaper, video, and application input are independent of the SlimeGL clock.

## Renderer

The [shader core](../static/mineralGL/slime.glsl) uses logical panel pixels. Two differently evolving noise fields warp the folds. Drips use smooth unions of a tapering strand and bulb. Bubbles reuse AmberGL's stable local-cell and depth-layer approach, with analytic motion, highlights and deformation. Each surface has a stable seed derived from its role or listing UID. The refraction wrapper adds a single read from FabGUI's existing composed backdrop whenever both refraction and transparency are above zero. It bends the wallpaper or video, not other UI elements.

The [eye poses](../static/mineralGL/slime-eyes.js) are deterministic and computed once for the header pair. The shader handles the eyeball shading, lids, and clipping. The header and other existing optical plates stay behind interactive elements. A desktop port can reuse the GLSL core with its own time source, texture/compositing wrapper and eye host; continuously repainting a compositor has a different cost from repainting this app.

## Validation and performance

Brave compiled and linked the WebGL 2 shader on an AMD Radeon RX 9070 XT (Mesa radeonsi through ANGLE). The fragment shader also passed `glslangValidator`; the portable core compiled to SPIR-V through a minimal GLSL 450 wrapper. This does not validate any Qt or KDE integration.

The 4K benchmark used a 3840×2160 browser viewport at 175% scale, a static wallpaper, and a 121-item fixture library with 55 visible cards. FabGUI's existing resolution cap kept the material canvas at 2486×1407. WebGL disjoint timer queries counted the viewport copy and material/plate draws, excluding wallpaper preparation and browser presentation. The static RubyGL and frozen SlimeGL rows were forced redraws; both normally idle once the viewport settles.

| Material | GPU median per paint | GPU p95 per paint | Measured animation rate |
| --- | ---: | ---: | ---: |
| RubyGL | 0.22 ms | 0.23 ms | Idle |
| Frozen SlimeGL, all layers | 0.29 ms | 0.29 ms | Idle |
| Flow only | 0.20 ms | 0.20 ms | 30 Hz |
| Flow, drips and bubbles | 0.32 ms | 0.34 ms | 30 Hz |
| All layers and eyes | 0.32 ms | 0.33 ms | 30 Hz |
| All layers and eyes, 65% refraction | 0.34 ms | 0.44 ms | 30 Hz |
| All layers, 15 Hz setting | 0.32 ms | 0.43 ms | 15 Hz |
| All layers, 60 Hz setting | 0.32 ms | 0.32 ms | 60 Hz |
| All layers, native setting | 0.32 ms | 0.32 ms | 60 Hz |
| Maximum settings, including refraction | 0.38 ms | 0.39 ms | 30 Hz |

The animated 30 Hz cases took 1.8–1.9 ms median CPU time inside the renderer's paint call. Browser animation callbacks stayed at 60 Hz, including while scrolling at maximum SlimeGL settings (16.7 ms p95 callback gap). Native followed the test browser’s 60 Hz cadence; 120 Hz and power draw were not measured. At maximum settings, a two-minute run produced 3,603 SlimeGL updates with no new programs, textures, buffers, framebuffers, or plate elements, no backdrop recomposition, and no WebGL errors.

Browser checks covered independent sliders, a single eye host, paused and hidden animation, reduced motion, preset restoration after reload, resizing, all legacy profiles, and library refresh, acquisition sorting, filtering and download controls against the fixture. A shader motion probe tracked a drip 123 px downward and a bubble 55 px upward; eye pose checks observed blinks, independent timing, cursor glances and cross-eyed expressions.
