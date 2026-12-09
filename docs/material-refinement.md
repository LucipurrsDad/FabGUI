# JadeGL and PatinaGL refinement, settings audit, text contrast

December 8, 2026. Before and after captures are in [`docs/materials/`](materials/), taken from the [material demo](../demo/) with `?swatch&material=jade` and `?swatch&material=patina`.

| | Before | After |
| --- | --- | --- |
| PatinaGL | ![before](materials/patina-before.jpg) | ![after](materials/patina-after.jpg) |
| JadeGL | ![before](materials/jade-before.jpg) | ![after](materials/jade-after.jpg) |

The reference photographs named in the hand-off were not available. Both materials were built from its written description; compare them against the photographs before calling them finished.

## What was wrong

- **PatinaGL** mixed a copper colour and a green colour by one smooth noise value. Two octaves and a soft threshold gave large blurred patches with no boundary shape, no grain and no difference in surface between metal and deposit.
- **JadeGL** mixed two pale greens by one stretched noise value. A luminance floor shared with the other pale stones then lifted every dark value by adding grey, which removed any chance of dark inclusions and left a haze.
- Both ignored the per-surface seed, so every card showed the same pattern.

## PatinaGL now

- **Oxidation field:** domain-warped four-octave noise for the large connected regions, a ridge field for branching fingers and a finer octave for eroded edges. A threshold set by coverage cuts it; boundary sharpness sets the width of the cut.
- **Blots:** irregular small deposits on bare metal and small islands of copper inside the patina, more common near the main boundary.
- **Copper:** reddish-brown to bright salmon by its own noise, fine brushed scratches, and a dark tarnish halo where oxidation is starting.
- **Verdigris:** teal body, turquoise where the deposit is thick, pale chalky deposits, darker crevices along a ridge field, and mineral grain that fades out before it can alias.
- **Relief:** the deposit is lit from the top left using the slope of its height.
- **Surface:** copper reflects, patina is matte; each has its own control.

Controls (15): patina coverage, large-scale pattern size, boundary sharpness, boundary complexity, surface relief, patina color, pale mineral deposits, fine grain intensity, grain scale, patina roughness, copper color, copper reflectivity, material opacity, background refraction, frost.

## JadeGL now

- **Green body:** mint where thin, emerald, then forest green where dense.
- **Milky regions:** a crisp core with a soft halo, so the boundary is defined in places and melts into the green in others.
- **Veins:** pale threads along a ridge field.
- **Inclusions at two depths:** dark green clusters, branching inclusions, suspended particles and fine speckle. The far layer is larger, softer and shifts with the view.
- **Light:** dense milk and inclusions hold the light; clear green lets the backdrop through with scattering. A broad soft highlight crosses the polished face.
- **Luminance floor:** lower than the other pale stones and applied by scaling, so dark inclusions stay deep green.

Controls (17): primary green hue, green saturation, milky white color, white mineral coverage, mineral boundary sharpness, vein intensity, dark inclusion color, inclusion density, inclusion size, inclusion complexity, internal depth, translucency, light scattering, surface polish, material opacity, refraction, frost.

Neither material has an animation speed: both are static and repaint only when something changes.

## Settings audit

| Material | Controls | Finding |
| --- | --- | --- |
| LiquidGL | 11 | All reach their uniforms. |
| OpalGL | 11 | Five values were hardcoded in the renderer: index of refraction, mineral complexity, internal parallax, surface reflectivity, edge highlight. They are now settings with the old values as defaults. Bevel width (18 px) is still fixed. |
| All minerals | 2 | Refraction and view angle were fixed at 1 and 0. They are now settings. Jade and Patina use their own refraction control instead. |
| SapphireGL, RubyGL | 4 each (+1 Ruby) | Grain size, randomness, iridescence, inclusions; Ruby transparency. All wired. |
| AmberGL | 3 | Inclusion density, size, depth. All wired. |
| JadeGL | 17 | New. |
| PatinaGL | 15 | New. |
| LabradoriteGL, ObsidianGL, FluoriteGL, AgateGL | 0 of their own | **Gap.** No material-specific controls, and no opacity or frost. |
| SlimeGL | 11 + 3 switches + rate | All wired. |
| RiptideGL | 29 + 4 switches + rate | All wired. |
| RetroGL | 11 + 1 switch + rate | All wired. |

Shared properties: opacity, refraction and frost exist on LiquidGL, JadeGL, PatinaGL, SlimeGL, RiptideGL and RetroGL (frost only on the first three). The other minerals and OpalGL have refraction only.

Checked by changing the value and reading pixels under a card: Patina coverage, color, grain, opacity, frost; Jade white coverage, inclusion density, saturation, opacity, hue. The other new controls were not checked one by one. Persistence, presets and reset use the same code path as every existing slider and were not re-tested per control.

mineralGL for KDE has the same Jade and Patina parameters in its settings module. Its OpalGL already exposed all eleven values.

## Per-material memory

Most materials have controls of their own, so their tuning already survived a switch. Two groups were shared: OpalGL's controls between Milky and Black Opal, and the general mineral controls (refraction, view angle) between Sapphire, Ruby, Amber, Labradorite, Obsidian, Fluorite and Agate. Each of those surfaces now keeps its own copy (`tuning` in the saved appearance): leaving one stores its values, returning brings them back, and a surface not tuned yet starts from what is on screen. Checked in Chromium for Sapphire/Agate and Milky/Black Opal, including after a reload.

## Text contrast

The text colour used to follow the material's name. It now follows the frame: twice a second the composited canvas is reduced to 24×24 and the luminance under the text area of the visible cards is averaged. The colour only flips after that average has clearly crossed over (above 0.60 for dark text, below 0.44 for light), so video and animated materials do not make it flicker. A material starts from its nominal colour. **Appearance → Text contrast** offers Automatic (default), Always light and Always dark.

Checked: Jade, Agate and Fluorite settle on dark text; Patina, Obsidian, Ruby and Amber on light text; the override forces dark text on Amber.

Limit: only the cards are sampled. The header and filter bar are separate layers and follow the cards' result.

## Video background

Symptom: with a video background the material appears on the cards and filter bar for a moment after launch, then disappears, while the header keeps it. It happened in the everyday browser profile and not in a private window or a clean profile.

Cause (read from the extension's code; the material stays in the affected profile now that the extension is out of the way): a video-upscaler extension finds every `<video>` in the page and mounts its own canvas next to it. FabGUI's clip is only a texture source and sits inside the background stage, so that canvas covered the stage canvas, which is where the cards and filter bar are drawn. The header draws into its own canvas above the stage and was not covered.

Change: the clip now lives in a shadow root (`#videoHost`), where `document.querySelectorAll("video")` does not reach it, and the stage hides any child that is not one of FabGUI's own layers. The video still plays and the material and scheduler are unchanged.

Checked in Chromium: the clip plays from the shadow root, frames keep uploading, the page reports no `<video>` to outside scripts, and an element injected into the stage is not displayed. Not confirmed: whether this change alone is enough with the extension still enabled for the site.

## Not done

- Rendering cost was not measured. Patina evaluates about 60 noise lookups per pixel and Jade about 75; both ran smoothly at 1724×1225 here, which is an observation, not a measurement.
- No comparison against the reference photographs.
- Controls for Labradorite, Obsidian, Fluorite and Agate.
