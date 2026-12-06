# RiptideGL — Living Ocean

Choose **Appearance → Glass → Mineral → RiptideGL — Living Ocean**. Profile `10` is appended after SlimeGL; existing profiles and presets keep their IDs. RiptideGL runs in FabGUI's WebGL renderer.

## Presets

| Preset | Look |
| --- | --- |
| [Tropical Lagoon](screenshots/riptide-tropical-lagoon.jpg) | Clear turquoise shallows, animated caustics, and sunlight |
| [Open Ocean](screenshots/riptide-open-ocean.jpg) | Blue water, broad swells, and occasional whitecaps |
| [Midnight Ocean](screenshots/riptide-midnight-ocean.jpg) | Indigo water, moonlight, and cyan plankton |
| [Raging Riptide](screenshots/riptide-raging-riptide.jpg) | Turbulent dark water and broken lines of foam; enables optional storm illumination and refraction |
| [Glassy Sea](screenshots/riptide-glassy-sea.jpg) | Long, shallow waves with broad sky reflections and no foam |

[Motion reel — all five presets](demos/riptidegl.mp4)

## Controls

- **Water Optics:** Transparency controls how much backdrop remains visible. Refraction bends that visible backdrop and does not sample it at zero. Depth controls absorption; clarity controls how much underwater detail and backdrop survive. Water Color moves from turquoise to indigo. Reflection Strength controls the procedural sky; Surface Roughness widens and softens highlights.
- **Wave Behavior:** Ocean Motion sets the overall speed; zero holds the water. Height, scale, and steepness control separate aspects of the wave shape. Current Speed and Direction advect the floor, foam, and plankton. Turbulence warps the wave systems and reduces caustics. Ripples add smaller wave components. The same scheduler as SlimeGL supports 15, 30, 60 Hz, native, and a separate freeze switch.
- **Underwater Effects:** Caustic Intensity, Scale, and Motion adjust the light pattern; the pattern also responds to waves and currents. Wildlife density changes the school on the header. Bioluminescence has separate density and glow controls. Both layers can be toggled independently.
- **Environmental Effects:** Foam Density changes the crest threshold; Foam Intensity changes the brightness and coverage of formed whitecaps. Sunlight, moonlight, and light direction set the lighting. Lightning is off by default, apart from the storm preset. It uses isolated pulses with a smooth onset and decay, and pauses under reduced motion or when animation is frozen.

## Renderer

The [portable shader core](../static/mineralGL/riptide.glsl) combines five directional analytic waves and their derivatives. It uses local logical pixels and stable seeds, so resizing and scrolling don't reseed the water. The painted surface and controls keep their existing rounded geometry. The shader derives the surface normal, attenuates wavelengths by apparent depth, and adds two planes of caustic light attenuated by depth, clarity, and turbulence. Foam breaks into patches at steep crests. Wildlife and plankton are procedural, with no separate UI elements.

SlimeGL and RiptideGL share the animation scheduler, visibility and reduced-motion handling, rounded clipping, and final optical compositing. RiptideGL uses the existing wallpaper/video texture for refraction. Its Fresnel reflections are a procedural sky approximation, not reflections of the desktop or nearby UI. The GLSL core can be reused with a Qt wrapper, but no KDE component is included.
