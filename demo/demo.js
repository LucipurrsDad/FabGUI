// FabGUI's library view with sample cards, drawn by the app's own renderer
// and shader files from ../static. Nothing here talks to Fab: the cards are
// invented and their pictures are generated shapes.
import { LiquidGlass } from "../static/liquidGL/fabgui-glass.js";
import { minerals } from "../static/mineralGL/profiles.js";
import { slimeEyePose } from "../static/mineralGL/slime-eyes.js";
import { riptideRanges, riptideChecks } from "../static/mineralGL/riptide-settings.js";
import { retroRanges } from "../static/mineralGL/retro-settings.js";
import { jadeRanges, patinaRanges } from "../static/mineralGL/mineral-detail-settings.js";
import { createArcade } from "../static/mineralGL/retro-games.js";

const WIDTH = 1200, HEIGHT = 800;
const status = document.querySelector("#status");
const stage = document.querySelector("#stage");
const frame = document.querySelector("#frame");

// FabGUI's defaults for the materials whose ranges it does not export.
const initial = (ranges) => Object.fromEntries(Object.values(ranges).flat().map((range) => [range[0], range[6]]));
const gem = { grainSize: 1, grainSizeRandomness: 0, iridescence: 0, inclusions: 0 };
const base = {
  glassEnabled: true, material: "liquid", mineralProfile: "jade",
  tint: 24, glassFrost: 6, refractionIndex: 1.5, refractionStrength: .65, thickness: 24, bevelWidth: .18,
  curvature: .68, dispersion: 0, specular: .8, caustics: 0, colorBleed: 0,
  opalRefraction: .86, opalDensity: 1, opalScattering: .48, opalSpectrum: .84, opalScale: 62, opalDepth: 1,
  rubyTransparency: 0,
  gemstones: { sapphire: { ...gem }, ruby: { ...gem, grainSizeRandomness: .25, iridescence: .35, inclusions: .44 },
    "milky-opal": { ...gem, iridescence: .35 }, "black-opal": { ...gem, iridescence: .35 } },
  slimeTransparency: .30, slimeRefraction: 0, slimeMotion: .65, slimeSwirl: .63, slimeViscosity: .69, slimeDrips: .55,
  slimeBubbles: .62, slimeBubbleSize: 1, slimeBubbleRandomness: .74, slimeGlow: .57, slimeEyeActivity: .52,
  ...initial(riptideRanges), ...riptideChecks,
  ...initial(retroRanges), ...initial(jadeRanges), ...initial(patinaRanges),
  dim: 0, bloom: 0, particles: 0, aurora: 0, grain: 0, vignette: 0,
};

const materials = [
  { name: "LiquidGL — Liquid glass", settings: { material: "liquid" } },
  { name: "OpalGL — Milky Opal", settings: { material: "opal" }, night: 0, light: true },
  { name: "OpalGL — Black Opal", settings: { material: "opal" }, night: 1 },
  ...minerals.map((profile) => ({
    name: `${profile.name} — ${profile.variant}`, light: profile.light, kind: profile.renderer,
    settings: { material: "mineral", mineralProfile: profile.key },
  })),
];

const shaders = [
  ["../static/opalGL/opal.glsl", "prepareOpal"], ["../static/mineralGL/mineral.glsl", "prepareMineral"],
  ["../static/mineralGL/slime.glsl", "prepareSlime"], ["../static/mineralGL/riptide.glsl", "prepareRiptide"],
  ["../static/mineralGL/retro.glsl", "prepareRetro"],
];

// Invented listings in the shape of FabGUI's cards.
const listings = [
  ["Desert Outpost Kit", "UE 5.8", "Environments", "Asset Pack", 28],
  ["Clockwork Automaton", "UE 5.7", "Characters", "Complete Project", 268],
  ["Harbor Crane Set", "UE 5.8", "Industrial", "Asset Pack", 42],
  ["Rainy Alley Materials", "UE 5.6", "Materials", "Asset Pack", 205],
  ["Orbital Docking Bay", "UE 5.8", "Sci-Fi", "Complete Project", 188],
  ["Stylized Forest Props", "UE 5.7", "Nature", "Asset Pack", 128],
  ["Grapple Locomotion", "UE 5.8", "Gameplay", "Code Plugin", 322],
  ["Vintage Roadster", "UE 5.6", "Vehicles", "Asset Pack", 8],
];

// A generated picture per card: a two-tone sky, a sun and a few solid shapes.
function picture(hue, index) {
  const shapes = [];
  for (let i = 0; i < 5; i++) {
    const x = 20 + ((index * 47 + i * 61) % 240), h = 30 + ((index * 31 + i * 23) % 70), w = 26 + ((i * 17 + index * 5) % 34);
    shapes.push(`<rect x="${x}" y="${150 - h}" width="${w}" height="${h}" rx="${i % 2 ? 4 : 0}" fill="hsl(${hue + i * 9} 30% ${16 + i * 5}%)"/>`);
  }
  return `<svg viewBox="0 0 276 150" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="g${index}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="hsl(${hue} 55% 34%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 60% 62%)"/></linearGradient></defs>
    <rect width="276" height="150" fill="url(#g${index})"/>
    <circle cx="${70 + (index * 37) % 150}" cy="52" r="24" fill="hsl(${(hue + 60) % 360} 90% 82%)" opacity=".85"/>
    ${shapes.join("")}</svg>`;
}

// The moving line wallpaper behind the glass.
const art = document.createElement("canvas");
art.width = WIDTH;
art.height = HEIGHT;
const pen = art.getContext("2d", { alpha: false });
const COLORS = ["#6e9cc8", "#a484c6", "#68c4ae", "#ca9c76", "#aeaed0", "#76bae4", "#d490b0", "#84d09c"];
function drawBackdrop(time) {
  const sky = pen.createLinearGradient(0, 0, WIDTH, HEIGHT);
  sky.addColorStop(0, "#161b2b");
  sky.addColorStop(.6, "#27203c");
  sky.addColorStop(1, "#10282f");
  pen.fillStyle = sky;
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  pen.lineWidth = 6;
  pen.lineCap = "round";
  for (let i = 0; i < COLORS.length; i++) {
    pen.strokeStyle = COLORS[i];
    pen.beginPath();
    for (let x = -20; x <= WIDTH + 20; x += 20) {
      const y = HEIGHT * (i + .7) / (COLORS.length + .4)
        + Math.sin(x * .008 + time * (.5 + i * .07) + i * 1.7) * 52 + Math.sin(x * .021 - time * .3 + i) * 16;
      if (x < 0) pen.moveTo(x, y); else pen.lineTo(x, y);
    }
    pen.stroke();
  }
}

function pane(className, [x, y, w, h, radius], html) {
  const element = document.createElement("div");
  element.className = `pane ${className}`;
  Object.assign(element.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, borderRadius: `${radius}px` });
  element.innerHTML = html;
  stage.append(element);
  return element;
}

async function start() {
  const output = document.querySelector("#glass").getContext("bitmaprenderer");
  if (typeof OffscreenCanvas !== "function" || !output) throw new Error("Offscreen canvas compositing is unavailable");
  const renderer = new LiquidGlass(new OffscreenCanvas(1, 1), output);
  for (const [url, prepare] of shaders) {
    const response = await fetch(new URL(url, import.meta.url));
    if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
    renderer[prepare](await response.text());
  }
  renderer.resize(WIDTH, HEIGHT, Math.min(2, devicePixelRatio || 1));

  // Layout: header, filter bar and two rows of four cards.
  const headerBox = [24, 16, 1152, 64, 18, 101];
  const barBox = [24, 96, 1152, 60, 16, 17];
  const cardBoxes = listings.map((_, index) => [24 + (index % 4) * 292, 176 + Math.floor(index / 4) * 304, 276, 288, 16, 18 + index]);

  // The header is its own plate, the way FabGUI hosts the slime eyes and the fish.
  const plate = document.createElement("canvas");
  plate.className = "plate";
  plate.setAttribute("aria-hidden", "true");
  const { scaleX, scaleY } = renderer;
  const [hx, hy, hw, hh] = headerBox;
  const crop = [Math.floor(hx * scaleX), Math.floor(hy * scaleY), 0, 0];
  crop[2] = Math.ceil((hx + hw) * scaleX) - crop[0];
  crop[3] = Math.ceil((hy + hh) * scaleY) - crop[1];
  plate.width = crop[2];
  plate.height = crop[3];
  Object.assign(plate.style, { left: `${crop[0] / scaleX}px`, top: `${crop[1] / scaleY}px`,
    width: `${crop[2] / scaleX}px`, height: `${crop[3] / scaleY}px` });
  stage.append(plate);
  const header = { box: headerBox, crop, context: plate.getContext("bitmaprenderer") };

  const top = pane("top", headerBox, `<span class="brand">Fab <em>GUI</em></span>
    <label>Material <select id="material"></select></label>`);
  pane("bar", barBox, `<span class="field search">Search titles, sellers, types…</span>
    <span class="field">Any engine (8)</span><span class="field">All categories (8)</span><span class="field">All formats (8)</span>`);
  listings.forEach(([title, engine, category, format, hue], index) => pane("card", cardBoxes[index],
    `${picture(hue, index)}<h2></h2><div class="chips"><span></span><span></span><span></span></div>`)
    .querySelectorAll("h2, .chips span").forEach((node, i) => { node.textContent = [title, engine, category, format][i]; }));

  const select = top.querySelector("#material");
  for (const [index, material] of materials.entries()) select.add(new Option(material.name, index));
  // ?swatch hides the pictures so the whole card shows the material.
  if (new URLSearchParams(location.search).has("swatch")) stage.classList.add("swatch");
  const wanted = new URLSearchParams(location.search).get("material");
  const preset = materials.findIndex((material) => material.settings.mineralProfile === wanted || material.kind === wanted);
  select.value = String(Math.max(0, preset));

  const fit = () => { stage.style.transform = `scale(${frame.clientWidth / WIDTH})`; };
  fit();
  addEventListener("resize", fit);

  const arcade = createArcade(2026);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let clock = 0, last = null, due = 0, request = 0;
  const schedule = () => { if (!request && !document.hidden) request = requestAnimationFrame(render); };
  select.addEventListener("change", () => { due = 0; schedule(); });
  document.addEventListener("visibilitychange", () => { last = null; schedule(); });

  function render(now) {
    request = 0;
    if (!reduced.matches) schedule();
    if (now < due) return;
    due = now + 1000 / 30 - 2;                     // 30 updates per second
    const elapsed = !reduced.matches && last !== null ? Math.min(.1, (now - last) / 1000) : 0;
    last = now;
    clock += elapsed;
    const material = materials[Number(select.value)];
    const settings = { ...base, ...material.settings };
    stage.classList.toggle("light", Boolean(material.light));
    drawBackdrop(clock);
    renderer.upload(art, WIDTH, HEIGHT);
    renderer.compose(base, true, clock, 0);
    // The arcade keeps playing while other materials are shown, so RetroGL
    // never opens on an empty screen.
    if (arcade.step(elapsed, { genre: 8, speed: 1, density: .6 }) || !renderer.frameSize)
      renderer.uploadFrame(arcade.frame, arcade.width, arcade.height);
    const overlay = { ...header };
    let animation;
    if (material.kind === "slime") {
      overlay.eyeHost = [headerBox[2] * .5, headerBox[3] * .5, Math.min(24, headerBox[3] * .32)];
      animation = { time: clock, flow: clock * settings.slimeMotion,
        eyes: slimeEyePose(clock * settings.slimeEyeActivity * 2, settings.slimeEyeActivity) };
    } else if (material.kind === "riptide") {
      overlay.wildlifeHost = true;
      animation = { moving: true, phases: [clock * settings.oceanMotion,
        clock * settings.oceanMotion * settings.oceanCausticMotion, clock * settings.oceanMotion * settings.oceanCurrentSpeed] };
    }
    renderer.paint(settings, [barBox, ...cardBoxes], [overlay], clock, material.night ?? 0, animation);
  }

  status.textContent = "Pick a material in the header. The cards are samples; nothing here connects to Fab.";
  schedule();
}

start().catch((error) => {
  console.error(error);
  status.textContent = `Live rendering is unavailable in this browser: ${error.message}. The demo needs WebGL 2 and offscreen canvas compositing.`;
});
