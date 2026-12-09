import { createGlassScene } from "./liquidGL/glass-scene.js";
import { minerals, mineralByKey, materialRenderer, amberInclusionDefaults } from "./mineralGL/profiles.js";
import { riptideRanges, riptideChecks, riptidePresets } from "./mineralGL/riptide-settings.js";
import { retroRanges, retroChecks, retroPresets } from "./mineralGL/retro-settings.js";
import { jadeRanges, patinaRanges } from "./mineralGL/mineral-detail-settings.js";

const STORAGE_KEY = "fabgui.appearance.v4";
const WALLPAPERS = {
  "dark-bg": ["backgrounds/Gold-Gate-wallpaper-dark.png", "Dark Gold-Gate wallpaper"],
  "light-bg": ["backgrounds/Gold-Gate-wallpaper.png", "Light Gold-Gate wallpaper"],
  anniversary: ["backgrounds/zelda40th.jpg", "40th Anniversary"],
};
const percent = (value) => `${Math.round(value * 100)}%`;
const pixels = (value) => `${value.toFixed(1)} px`;
const automaticNight = matchMedia("(prefers-color-scheme: dark)");
const gemstoneRanges = [
  ["grainSize", "gemGrainSize", "Grain Size", .5, 1.5, .01, 1, percent],
  ["grainSizeRandomness", "gemGrainRandomness", "Grain Size Randomness", 0, 1, .01, 0, percent],
  ["iridescence", "gemIridescence", "Iridescence", 0, 1, .01, 0, percent],
  ["inclusions", "gemInclusions", "Inclusions", 0, 1, .01, 0, percent],
];
const standardGemstone = Object.fromEntries(gemstoneRanges.map(([key, , , , , , initial]) => [key, initial]));
const gemstoneDefaults = {
  sapphire: { ...standardGemstone },
  ruby: { ...standardGemstone, grainSizeRandomness: .25, iridescence: .35, inclusions: .44 },
  "milky-opal": { ...standardGemstone, iridescence: .35 },
  "black-opal": { ...standardGemstone, iridescence: .35 },
};
const ranges = {
  glassOptics: [
    ["tint", "glassTint", "Glass tint", 0, 75, 1, 24, (value) => `${value}%`],
    ["glassFrost", "glassFrost", "Glass frost", 0, 8, .1, 6, pixels],
    ["refractionIndex", "glassIndex", "Refractive index", 1, 2.5, .01, 1.5, (value) => value.toFixed(2)],
    ["refractionStrength", "glassStrength", "Refraction strength", 0, 1, .01, .65, percent],
    ["thickness", "glassThickness", "Glass thickness", 2, 48, .5, 24, pixels],
    ["bevelWidth", "glassBevel", "Edge bevel width", .05, .4, .01, .18, (value) => pixels(value * 80)],
    ["curvature", "glassCurvature", "Edge curvature", 0, 1, .01, .68, percent],
    ["dispersion", "glassDispersion", "Chromatic dispersion", 0, 1, .01, 0, percent],
    ["specular", "glassSpecular", "Specular highlights", 0, 1, .01, .8, percent],
    ["caustics", "glassCaustics", "Caustic shimmer", 0, 1, .01, 0, percent],
    ["colorBleed", "glassBleed", "Ambient color bleed", 0, 1, .01, 0, percent],
  ],
  opalOptics: [
    ["opalRefraction", "opalRefraction", "Refraction strength", 0, 1.5, .01, .86, percent],
    ["opalDensity", "opalDensity", "Substrate density", .25, 1.8, .01, 1, percent],
    ["opalScattering", "opalScattering", "Internal scattering", 0, 1, .01, .48, percent],
    ["opalSpectrum", "opalSpectrum", "Spectral intensity", 0, 1.5, .01, .84, percent],
    ["opalScale", "opalScale", "Mineral scale", 16, 160, 1, 62, pixels],
    ["opalDepth", "opalDepth", "Internal depth", .15, 2, .01, 1, percent],
    ["opalIor", "opalIor", "Index of refraction", 1, 2, .01, 1.45, (value) => value.toFixed(2)],
    ["opalComplexity", "opalComplexity", "Mineral complexity", 0, 1, .01, .78, percent],
    ["opalParallax", "opalParallax", "Internal parallax", 0, 1.5, .01, .8, percent],
    ["opalReflectivity", "opalReflectivity", "Surface reflectivity", 0, 1.5, .01, .8, percent],
    ["opalHighlight", "opalHighlight", "Edge highlight", 0, 2, .01, .88, percent],
  ],
  amberOptics: [
    ["amberInclusionDensity", "amberInclusionDensity", "Inclusion density", 0, 2, .01, amberInclusionDefaults.density,
      (value) => value === 0 ? "Off" : percent(value)],
    ["amberInclusionSize", "amberInclusionSize", "Inclusion size", .5, 1.55, .01, amberInclusionDefaults.size, percent],
    ["amberInclusionDepth", "amberInclusionDepth", "Inclusion depth", 0, 1, .01, amberInclusionDefaults.depth, percent],
  ],
  mineralOptics: [
    ["mineralRefraction", "mineralRefraction", "Refraction", 0, 2, .01, 1, percent],
    ["mineralViewAngle", "mineralViewAngle", "View angle", -1, 1, .01, 0, (value) => value.toFixed(2)],
  ],
  rubyOptics: [
    ["rubyTransparency", "rubyTransparency", "Transparency", 0, 1, .01, 0, percent],
  ],
  slimeOptics: [
    ["slimeTransparency", "slimeTransparency", "Transparency", 0, 1, .01, .30, percent],
    ["slimeRefraction", "slimeRefraction", "Refraction", 0, 1, .01, 0, percent],
    ["slimeMotion", "slimeMotion", "Slime Motion", 0, 2, .01, .65, percent],
    ["slimeSwirl", "slimeSwirl", "Swirl Strength", 0, 1, .01, .63, percent],
    ["slimeViscosity", "slimeViscosity", "Viscosity", 0, 1, .01, .69, percent],
    ["slimeDrips", "slimeDrips", "Drips", 0, 1, .01, .55, percent],
    ["slimeBubbles", "slimeBubbles", "Bubbles", 0, 1, .01, .62, percent],
    ["slimeBubbleSize", "slimeBubbleSize", "Bubble Size", .5, 1.6, .01, 1, percent],
    ["slimeBubbleRandomness", "slimeBubbleRandomness", "Bubble Size Randomness", 0, 1, .01, .74, percent],
    ["slimeGlow", "slimeGlow", "Glow", 0, 1, .01, .57, percent],
    ["slimeEyeActivity", "slimeEyeActivity", "Eye Activity", 0, 1, .01, .52, percent],
  ],
  ...jadeRanges,
  ...patinaRanges,
  ...riptideRanges,
  ...retroRanges,
  backgroundEffects: [
    ["dim", "wallpaperDim", "Background dimming", 0, 70, 1, 24, (value) => `${value}%`],
    ["bloom", "wallpaperBloom", "Background bloom", 0, 1, .01, 0, percent],
    ["aurora", "wallpaperAurora", "Procedural aurora", 0, 1, .01, 0, percent],
    ["particles", "wallpaperParticles", "Atmospheric particles", 0, 1, .01, 0, percent],
    ["grain", "wallpaperGrain", "Film grain", 0, 1, .01, 0, percent],
    ["vignette", "wallpaperVignette", "Vignette", 0, 1, .01, 0, percent],
  ],
  motionEffects: [
    ["parallax", "wallpaperParallax", "Scroll parallax", 0, 1, .01, 0, percent],
  ],
  videoEffects: [
    ["videoSpeed", "videoSpeed", "Video speed", .25, 2, .25, 1, (value) => `${value}×`],
  ],
};
const slimeChecks = { slimeAnimated: true, slimeEyes: true, slimeCursor: false };
const materialControls = {
  slime: { ranges: ranges.slimeOptics, checks: slimeChecks },
  riptide: { ranges: Object.values(riptideRanges).flat(), checks: riptideChecks },
  retro: { ranges: Object.values(retroRanges).flat(), checks: retroChecks },
};
const animatedProfiles = Object.keys(materialControls);
const checks = ["wallpaperEnabled", "effectsMotion", "videoPlay", "videoLoop", "glassEnabled",
  ...Object.keys(slimeChecks), ...Object.keys(riptideChecks), ...Object.keys(retroChecks)];
const animationRates = ["15", "30", "60", "native"];
const defaults = {
  wallpaperKind: "lines", videoSrc: "", material: "liquid", opalMode: "automatic", mineralProfile: "jade",
  inkMode: "automatic",
  ...Object.fromEntries(checks.map((key) => [key, true])),
  ...slimeChecks,
  ...riptideChecks,
  ...retroChecks,
  ...Object.fromEntries(animatedProfiles.map((profile) => [`${profile}Rate`, "30"])),
  ...Object.fromEntries(Object.values(ranges).flat().map(([key, , , , , , initial]) => [key, initial])),
  gemstones: gemstoneDefaults,
  tuning: {},
};
const presets = [
  ["Clear Glass", { tint: 16, glassFrost: 0, dispersion: .16 }],
  ["Soft Frost", { tint: 31, glassFrost: 7, specular: .55, refractionStrength: .38 }],
  ["Aurora Glow", { tint: 29, dispersion: .35, colorBleed: .45, bloom: .30, aurora: .75, caustics: .25, vignette: .4 }],
  ["Classic Ectoplasm", { mineralProfile: "slime" }],
  ["Radioactive Ooze", { mineralProfile: "slime", slimeTransparency: .22, slimeRefraction: .36, slimeMotion: 1.2,
    slimeSwirl: .95, slimeViscosity: .48, slimeDrips: .92, slimeBubbles: .96, slimeBubbleSize: 1.23,
    slimeBubbleRandomness: .9, slimeGlow: 1, slimeEyeActivity: .81 }],
  ["Lazy Slime", { mineralProfile: "slime", slimeTransparency: .42, slimeMotion: .24, slimeSwirl: .29,
    slimeViscosity: .94, slimeDrips: .28, slimeBubbles: .34, slimeGlow: .38, slimeEyeActivity: .19, slimeRate: "15" }],
  ["Extremely Suspicious Slime", { mineralProfile: "slime", slimeTransparency: .25, slimeMotion: .42,
    slimeViscosity: .83, slimeEyeActivity: .94, slimeCursor: true }],
  ...riptidePresets,
  ...retroPresets,
];
const $ = (selector) => document.querySelector(selector);
const byId = (id) => document.getElementById(id);
const status = (message) => { byId("wallpaperStatus").textContent = message; };

const detailProfiles = ["jade", "patina", ...animatedProfiles];
const tuningRanges = (slot) => slot.endsWith("-opal") ? ranges.opalOptics : ranges.mineralOptics;

function normalize(stored = {}) {
  const settings = { ...defaults };
  for (const [key, , , min, max] of Object.values(ranges).flat()) {
    const value = Number(stored[key]);
    if (stored[key] != null && Number.isFinite(value)) settings[key] = Math.min(max, Math.max(min, value));
  }
  for (const key of checks) {
    if (typeof stored[key] === "boolean") settings[key] = stored[key];
  }
  if (["lines", "video", ...Object.keys(WALLPAPERS)].includes(stored.wallpaperKind)) settings.wallpaperKind = stored.wallpaperKind;
  if (typeof stored.videoSrc === "string") settings.videoSrc = stored.videoSrc;
  if (stored.material === "standard") settings.glassEnabled = false;
  if (["liquid", "opal", "mineral"].includes(stored.material)) settings.material = stored.material;
  if (["automatic", "day", "night"].includes(stored.opalMode)) settings.opalMode = stored.opalMode;
  if (["automatic", "light", "dark"].includes(stored.inkMode)) settings.inkMode = stored.inkMode;
  if (mineralByKey.has(stored.mineralProfile)) settings.mineralProfile = stored.mineralProfile;
  for (const profile of animatedProfiles) {
    const key = `${profile}Rate`;
    if (animationRates.includes(stored[key])) settings[key] = stored[key];
  }
  settings.gemstones = Object.fromEntries(Object.entries(gemstoneDefaults).map(([profile, initial]) => {
    const values = { ...initial };
    for (const [key, , , min, max] of gemstoneRanges) {
      const value = stored.gemstones?.[profile]?.[key];
      if (Number.isFinite(value)) values[key] = Math.min(max, Math.max(min, value));
    }
    return [profile, values];
  }));
  settings.tuning = {};
  for (const [slot, values] of Object.entries(stored.tuning ?? {})) {
    if (!slot.endsWith("-opal") && (!mineralByKey.has(slot) || detailProfiles.includes(slot)) || !values) continue;
    settings.tuning[slot] = Object.fromEntries(tuningRanges(slot).map(([key, , , min, max, , initial]) =>
      [key, Number.isFinite(values[key]) ? Math.min(max, Math.max(min, values[key])) : initial]));
  }
  return settings;
}

function gemstoneProfile(settings) {
  if (!settings.glassEnabled) return null;
  if (settings.material === "opal") {
    return settings.opalMode === "night" || settings.opalMode === "automatic" && automaticNight.matches
      ? "black-opal" : "milky-opal";
  }
  return settings.material === "mineral" && Object.hasOwn(gemstoneDefaults, settings.mineralProfile)
    ? settings.mineralProfile : null;
}

function readStorage(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

function loadAppearance() {
  const stored = readStorage(STORAGE_KEY);
  const legacy = stored?.current ? null : [3, 2, 1].map((version) => readStorage(`fabgui.appearance.v${version}`))
    .find((value) => value && Object.keys(value).length);
  return {
    current: normalize(stored?.current || legacy),
    saved: stored?.saved ? normalize(stored.saved) : null,
    custom: Array.isArray(stored?.custom) ? stored.custom
      .filter((entry) => entry && typeof entry.name === "string" && entry.settings)
      .map((entry) => ({ name: entry.name, settings: normalize(entry.settings) })) : [],
  };
}

const appearance = loadAppearance();
let storageWarned = false;
let videoBusy = false;
const video = (() => {
  const host = byId("videoHost");
  let root = host.shadowRoot;
  if (!root) {
    // No declarative shadow DOM: build the same tree by hand.
    const template = host.querySelector("template");
    root = host.attachShadow({ mode: "open" });
    root.append(document.importNode(template.content, true));
    template.remove();
  }
  return root.getElementById("videoWallpaper");
})();
const image = byId("wallpaperImage");
const picker = byId("appearancePresets");
const backdropInputs = document.querySelectorAll('input[name="wallpaperKind"]');
const glassTypeInputs = document.querySelectorAll('input[name="glassType"]');
const scene = createGlassScene({
  canvas: byId("glassViewport"), image, video,
  grid: byId("resultsGrid"), paths: document.querySelectorAll("#lineArtwork path"),
  onFailure(error) { console.error("FabGUI optical rendering:", error); },
  onShaderFailure(material, error) {
    byId(`${material}Unavailable`).hidden = !error;
    if (error) console.error(`FabGUI ${material} shader:`, error);
  },
});
Object.defineProperty(window, "__fabguiGlass", { get: () => scene.stats });

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance));
  } catch (error) {
    if (!storageWarned) {
      console.warn("FabGUI could not save appearance in this browser", error);
      storageWarned = true;
    }
    byId("appearanceFeedback").textContent = "This browser could not save the settings.";
  }
}

function updateVideo() {
  const { wallpaperKind, videoSrc, videoLoop, videoSpeed, videoPlay } = appearance.current;
  if (wallpaperKind !== "video" || !videoSrc || document.hidden) {
    video.pause();
    return;
  }
  if (video.getAttribute("src") !== videoSrc) video.src = videoSrc;
  video.loop = videoLoop;
  if (video.playbackRate !== videoSpeed) video.playbackRate = videoSpeed;
  if (!videoPlay) {
    video.pause();
  } else if (video.paused && !video.ended) {
    video.play().catch((error) => {
      if (error.name !== "AbortError" && appearance.current.wallpaperKind === "video") {
        status("Video playback could not start. Check the saved clip or try Restart video.");
      }
    });
  }
}

function updateWallpaper() {
  const { wallpaperKind, wallpaperEnabled, videoSrc, videoPlay } = appearance.current;
  const wallpaper = WALLPAPERS[wallpaperKind];
  if (wallpaper) {
    const source = new URL(wallpaper[0], import.meta.url).href;
    if (image.src !== source) image.src = source;
  } else if (image.hasAttribute("src")) {
    image.removeAttribute("src");
  }
  if (!videoSrc && video.hasAttribute("src")) {
    video.removeAttribute("src");
    video.load();
  }
  if (!videoBusy) {
    if (wallpaper) status(wallpaper[1]);
    else if (wallpaperKind === "video") {
      status(videoSrc ? (videoPlay ? "Video background selected" : "Video paused") : "Choose a clip to preview it here.");
    }
    else status(wallpaperEnabled ? "Slow flowing glass lines" : "Glass lines paused");
  }
  byId("removeVideo").disabled = videoBusy || !videoSrc;
  byId("restartVideo").disabled = videoBusy || !videoSrc || wallpaperKind !== "video";
  byId("chooseVideo").textContent = videoSrc ? "Replace video…" : "Choose video…";
  byId("videoSettings").hidden = wallpaperKind !== "video";
  byId("videoPlayback").hidden = !videoSrc;
  updateVideo();
}

function renderSettings() {
  const settings = appearance.current;
  const material = settings.glassEnabled ? settings.material : "standard";
  const renderer = materialRenderer({ ...settings, material });
  document.documentElement.dataset.material = renderer;
  byId("glassType").disabled = !settings.glassEnabled;
  glassTypeInputs.forEach((input) => { input.checked = input.value === settings.material; });
  byId("opalMode").value = settings.opalMode;
  byId("mineralProfile").value = settings.mineralProfile;
  byId("liquidSettings").hidden = material !== "liquid";
  byId("opalSettings").hidden = material !== "opal";
  byId("mineralSettings").hidden = material !== "mineral";
  byId("amberOptics").hidden = settings.mineralProfile !== "amber";
  byId("rubyOptics").hidden = settings.mineralProfile !== "ruby";
  // Jade and Patina carry their own refraction control.
  byId("mineralOptics").hidden = ["jade", "patina"].includes(settings.mineralProfile) || animatedProfiles.includes(settings.mineralProfile);
  byId("inkMode").value = settings.inkMode;
  byId("jadeSettings").hidden = settings.mineralProfile !== "jade";
  byId("patinaSettings").hidden = settings.mineralProfile !== "patina";
  for (const profile of animatedProfiles) {
    byId(`${profile}Settings`).hidden = renderer !== profile;
    byId(`${profile}Rate`).value = settings[`${profile}Rate`];
  }
  byId("slimeCursor").disabled = !settings.slimeEyes;
  byId("slimeEyeActivity").disabled = !settings.slimeEyes;
  byId("oceanWildlifeSettings").disabled = !settings.oceanWildlife;
  byId("oceanPlankton").disabled = !settings.oceanBioluminescence;
  byId("oceanLightningSettings").disabled = !settings.oceanLightning;
  const gemstone = settings.gemstones[gemstoneProfile(settings)];
  byId("gemstoneOptics").hidden = !gemstone;
  if (gemstone) {
    for (const [key, id, , , , , , format] of gemstoneRanges) {
      byId(id).value = gemstone[key];
      byId(`${id}Value`).value = format(gemstone[key]);
    }
  }
  for (const [key, id, , , , , , format] of Object.values(ranges).flat()) {
    byId(id).value = settings[key];
    byId(`${id}Value`).value = format(settings[key]);
  }
  for (const key of checks) byId(key).checked = settings[key];
  backdropInputs.forEach((input) => { input.checked = input.value === settings.wallpaperKind; });
  byId("restoreAppearance").disabled = !appearance.saved;
  updateWallpaper();
  scene.update({ ...settings, material });
  persist();
}

// Opal's controls serve both Milky and Black Opal, and the general mineral
// controls serve seven stones. Each of those surfaces keeps its own copy:
// leaving one stores its values, returning to it brings them back. Every
// other material already has controls of its own.
function tuningSlot(settings, night = automaticNight.matches) {
  if (settings.material === "opal") {
    return settings.opalMode === "night" || settings.opalMode === "automatic" && night ? "black-opal" : "milky-opal";
  }
  return settings.material === "mineral" && !detailProfiles.includes(settings.mineralProfile) ? settings.mineralProfile : null;
}
function swapTuning(before, after) {
  if (before === after) return;
  const settings = appearance.current;
  const tuning = { ...settings.tuning };
  if (before) tuning[before] = Object.fromEntries(tuningRanges(before).map(([key]) => [key, settings[key]]));
  if (after && tuning[after]) Object.assign(settings, tuning[after]);
  settings.tuning = tuning;
}

function edit(key, value) {
  const before = tuningSlot(appearance.current);
  appearance.current[key] = value;
  swapTuning(before, tuningSlot(appearance.current));
  picker.value = "";
  renderSettings();
}

function addRanges() {
  for (const [group, controls] of Object.entries({ ...ranges, gemstoneOptics: gemstoneRanges })) {
    for (const [key, id, label, min, max, step] of controls) {
      const title = document.createElement("label");
      title.className = "appearance-range-label";
      title.htmlFor = id;
      const caption = document.createElement("span");
      caption.textContent = label;
      const value = document.createElement("output");
      value.id = `${id}Value`;
      value.htmlFor = id;
      title.append(caption, value);
      const input = document.createElement("input");
      Object.assign(input, { id, type: "range", min, max, step, className: "appearance-range" });
      input.addEventListener("input", () => {
        if (group !== "gemstoneOptics") {
          edit(key, input.valueAsNumber);
          return;
        }
        const { current } = appearance;
        const profile = gemstoneProfile(current);
        if (profile) edit("gemstones", {
          ...current.gemstones,
          [profile]: { ...current.gemstones[profile], [key]: input.valueAsNumber },
        });
      });
      byId(group).append(title, input);
    }
  }
}

function renderPresets() {
  picker.replaceChildren(new Option("Choose a preset…", ""));
  const included = document.createElement("optgroup");
  included.label = "Built-in presets";
  presets.forEach(([name], index) => included.append(new Option(name, `built-in:${index}`)));
  picker.append(included);
  if (appearance.custom.length) {
    const custom = document.createElement("optgroup");
    custom.label = "Custom presets";
    appearance.custom.forEach(({ name }, index) => custom.append(new Option(name, `custom:${index}`)));
    picker.append(custom);
  }
}

function restoreSettings(settings) {
  appearance.current = { ...settings, videoSrc: appearance.current.videoSrc };
  renderSettings();
}

function setVideoBusy(busy) {
  videoBusy = busy;
  byId("videoFile").disabled = busy;
  byId("chooseVideo").disabled = busy;
  updateWallpaper();
}

async function updateSavedVideo(file) {
  if (videoBusy) return;
  setVideoBusy(true);
  status(file ? `Converting ${file.name} with ffmpeg…` : "Removing background video…");
  let message;
  try {
    const response = await fetch(file ? "/api/backgrounds/video" : "/api/backgrounds/video/delete", {
      method: "POST",
      ...(file ? {
        headers: { "Content-Type": file.type || "application/octet-stream", "X-Filename": encodeURIComponent(file.name) },
        body: file,
      } : {
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(result.message || "Video update failed");
    if (file) {
      appearance.current.videoSrc = result.url;
      edit("wallpaperKind", "video");
    } else {
      edit("videoSrc", "");
    }
    message = file ? "Video background ready" : "Video background removed";
    window.toast?.(message, "success");
  } catch (error) {
    message = `Video update failed: ${error.message}`;
    window.toast?.(message, "error");
  } finally {
    setVideoBusy(false);
    status(message);
    byId("videoFile").value = "";
  }
}

addRanges();
renderPresets();
byId("mineralProfile").replaceChildren(...minerals.map(({ key, name, variant }) => new Option(`${name} — ${variant}`, key)));
glassTypeInputs.forEach((input) => input.addEventListener("change", () => edit("material", input.value)));
byId("opalMode").addEventListener("change", ({ target }) => edit("opalMode", target.value));
byId("inkMode").addEventListener("change", ({ target }) => edit("inkMode", target.value));
byId("mineralProfile").addEventListener("change", ({ target }) => edit("mineralProfile", target.value));
for (const profile of animatedProfiles) {
  const key = `${profile}Rate`;
  byId(key).addEventListener("change", ({ target }) => edit(key, target.value));
}
automaticNight.addEventListener("change", () => {
  if (appearance.current.material !== "opal" || appearance.current.opalMode !== "automatic") return;
  swapTuning(tuningSlot(appearance.current, !automaticNight.matches), tuningSlot(appearance.current));
  renderSettings();
});
byId("resetOpal").addEventListener("click", () => {
  for (const [key] of ranges.opalOptics) appearance.current[key] = defaults[key];
  const { "milky-opal": milky, "black-opal": black, ...tuning } = appearance.current.tuning ?? {};
  appearance.current.tuning = tuning;
  appearance.current.gemstones = {
    ...appearance.current.gemstones,
    "milky-opal": gemstoneDefaults["milky-opal"],
    "black-opal": gemstoneDefaults["black-opal"],
  };
  edit("opalMode", defaults.opalMode);
});
for (const key of checks) byId(key).addEventListener("change", (event) => edit(key, event.target.checked));
backdropInputs.forEach((input) => input.addEventListener("change", () => edit("wallpaperKind", input.value)));
byId("chooseVideo").addEventListener("click", () => byId("videoFile").click());
byId("videoFile").addEventListener("change", ({ target }) => {
  if (target.files[0]) updateSavedVideo(target.files[0]);
});
byId("removeVideo").addEventListener("click", () => updateSavedVideo(null));
byId("restartVideo").addEventListener("click", () => {
  if (video.readyState) video.currentTime = 0;
  edit("videoPlay", true);
});
video.addEventListener("error", () => status("Saved video could not be played. Upload it again."));
image.addEventListener("error", () => status("The wallpaper image could not be loaded."));
document.addEventListener("visibilitychange", updateVideo);

const feedback = byId("appearanceFeedback");
picker.addEventListener("change", () => {
  if (!picker.value) return;
  const [type, index] = picker.value.split(":");
  if (type === "custom") {
    restoreSettings(appearance.custom[index].settings);
  } else {
    const preset = presets[index][1];
    const profile = preset.mineralProfile;
    const animated = materialControls[profile];
    const controls = animated?.ranges ?? [...ranges.glassOptics, ...ranges.backgroundEffects];
    const visualDefaults = Object.fromEntries(controls.map(([key]) => [key, defaults[key]]));
    if (animated) Object.assign(visualDefaults, animated.checks, { [`${profile}Rate`]: defaults[`${profile}Rate`] });
    restoreSettings({ ...appearance.current, ...visualDefaults, ...preset, material: animated ? "mineral" : "liquid", glassEnabled: true });
  }
});
byId("saveAppearancePreset").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = byId("appearancePresetName");
  const name = input.value.trim();
  if (!name) {
    feedback.textContent = "Enter a name for your preset.";
    return;
  }
  const settings = { ...appearance.current };
  const existing = appearance.custom.findIndex((preset) => preset.name === name);
  const index = existing < 0 ? appearance.custom.length : existing;
  appearance.custom[index] = { name, settings };
  appearance.saved = settings;
  renderPresets();
  picker.value = `custom:${index}`;
  input.value = "";
  feedback.textContent = `Saved “${name}”.`;
  renderSettings();
});
byId("resetAppearance").addEventListener("click", () => {
  picker.value = "";
  feedback.textContent = "Restored default appearance.";
  restoreSettings(defaults);
});
byId("restoreAppearance").addEventListener("click", () => {
  picker.value = "";
  feedback.textContent = "Restored your last saved appearance.";
  restoreSettings(appearance.saved);
});

const menu = byId("appearanceMenu");
const appearanceTabs = [...menu.querySelectorAll('[role="tab"]')];
function selectAppearanceTab(tab) {
  for (const item of appearanceTabs) {
    const selected = item === tab;
    item.setAttribute("aria-selected", String(selected));
    item.tabIndex = selected ? 0 : -1;
    byId(item.getAttribute("aria-controls")).hidden = !selected;
  }
  menu.querySelector(".appearance-scroll").scrollTop = 0;
}
for (const [index, tab] of appearanceTabs.entries()) {
  tab.addEventListener("click", () => selectAppearanceTab(tab));
  tab.addEventListener("keydown", (event) => {
    const next = {
      ArrowLeft: (index + appearanceTabs.length - 1) % appearanceTabs.length,
      ArrowRight: (index + 1) % appearanceTabs.length,
      Home: 0,
      End: appearanceTabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    selectAppearanceTab(appearanceTabs[next]);
    appearanceTabs[next].focus();
  });
}
document.addEventListener("click", (event) => {
  if (menu.open && !menu.contains(event.target)) menu.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.open) {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});
renderSettings();
