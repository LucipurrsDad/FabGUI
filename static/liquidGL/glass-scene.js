import { LiquidGlass } from "./fabgui-glass.js";
import { mineralByKey, materialRenderer } from "../mineralGL/profiles.js";
import { slimeEyePose } from "../mineralGL/slime-eyes.js";
import { createArcade } from "../mineralGL/retro-games.js";

const LINE_COLORS = ["#6e9cc8", "#a484c6", "#68c4ae", "#ca9c76", "#aeaed0", "#76bae4", "#d490b0", "#84d09c"];
const FRAME_INTERVAL = 1000 / 30;
const BACKDROP_EFFECTS = ["dim", "bloom", "aurora", "particles", "grain", "vignette", "effectsMotion"];
const ANIMATIONS = {
  slime: {
    speeds: (s, stats) => [
      s.slimeMotion > 0 || s.slimeDrips > 0 || s.slimeBubbles > 0 ? 1 : 0,
      s.slimeMotion,
      s.slimeEyes && stats.eyeHosts > 0 ? s.slimeEyeActivity * 2 : 0,
    ],
  },
  riptide: {
    speeds: (s) => [s.oceanMotion, s.oceanMotion * s.oceanCausticMotion, s.oceanMotion * s.oceanCurrentSpeed],
  },
  // The first phase is the arcade's game clock.
  retro: {
    speeds: (s) => [s.retroSpeed, 0, 0],
  },
};

// Retain the original line wallpaper paths and timing. Rasterize only the
// art into a small reusable texture; glass never snapshots the page DOM.
function lineWallpaper(paths) {
  const texture = document.createElement("canvas");
  const ctx = texture.getContext("2d");
  const lines = Array.from(paths, (path, index) => ({
    path: new Path2D(path.getAttribute("d")),
    color: LINE_COLORS[index],
    opacity: Number(path.style.getPropertyValue("--op")),
    speed: parseFloat(path.style.getPropertyValue("--ls")),
    cycle: parseFloat(path.style.getPropertyValue("--lc")),
    width: parseFloat(path.style.getPropertyValue("--sw")),
  }));
  return (width, height, time, moving) => {
    const scale = Math.min(1, 1280 / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    if (texture.width !== w) texture.width = w;
    if (texture.height !== h) texture.height = h;
    ctx.resetTransform();
    const fill = ctx.createLinearGradient(0, 0, w, h);
    fill.addColorStop(0, "#2a2d35");
    fill.addColorStop(.52, "#333842");
    fill.addColorStop(1, "#2a2d35");
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, w, h);
    const artScale = Math.max(w * 1.4 / 1600, h * 1.28 / 1000);
    ctx.setTransform(artScale, 0, 0, artScale, (w - 1600 * artScale) / 2, (h - 1000 * artScale) / 2);
    ctx.setLineDash([12, 8, 2, 10].map((n) => n * scale / artScale));
    lines.forEach((line, index) => {
      const phase = ((time + index * 1.8) % line.cycle) / line.cycle;
      const fade = Math.min(1, phase * 4, (1 - phase) * 4);
      const flow = 1 - Math.abs(1 - ((time / line.speed + index * .4) % 2));
      ctx.globalAlpha = line.opacity * (moving ? fade * .88 : .5);
      ctx.strokeStyle = line.color;
      ctx.lineWidth = line.width * scale / artScale;
      ctx.lineDashOffset = (index % 2 ? 1 : -1) * flow * 400 * scale / artScale;
      ctx.stroke(line.path);
    });
    ctx.globalAlpha = 1;
    return texture;
  };
}

function visible(box, width, height) {
  const [x, y, w, h] = box;
  return w > 0 && h > 0 && x < width && y < height && x + w > 0 && y + h > 0;
}

function bounds(element, offsetX, offsetY, seed) {
  const { left, top, width, height } = element.getBoundingClientRect();
  const radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
  return [left + offsetX, top + offsetY, width, height, Math.min(radius, width / 2, height / 2), seed];
}

function cardSeed(card) {
  let hash = 2166136261;
  for (const char of card.dataset.uid ?? card.dataset.title ?? "") {
    hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  }
  return (hash >>> 0) % 65521;
}

export function createGlassScene({ canvas, image, video, grid, paths, onFailure, onShaderFailure }) {
  const stage = canvas.parentElement;
  const root = document.documentElement;
  const opticalCanvas = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(1, 1) : null;
  const output = canvas.getContext("bitmaprenderer");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const darkAppearance = matchMedia("(prefers-color-scheme: dark)");
  const makeLines = lineWallpaper(paths);
  const regular = [...document.querySelectorAll("#filterPanel, .auth-card")];
  const floating = [...document.querySelectorAll("header.top, .save-location, .appearance-popover, #downloadsPanel, .modal-card, #toast")];
  const eyePanel = document.querySelector("header.top");
  const eyePanelBrand = eyePanel.querySelector(".brand");
  const eyePanelNav = eyePanel.querySelector("nav");
  const eyePanelActions = eyePanel.querySelector(".header-actions");
  const plates = new Map();
  const stats = { frames: 0, backdropFrames: 0, uploads: 0, cards: 0, overlays: 0,
    slimeFrames: 0, riptideFrames: 0, retroFrames: 0, eyeHosts: 0, wildlifeHosts: 0 };
  const clocks = Object.fromEntries(Object.keys(ANIMATIONS).map((name) => [name, { phases: [0, 0, 0], last: null, due: 0 }]));
  let visibleAnimation;
  let eyeHost;
  let pointer;
  let renderer;
  let frame = 0;
  let settings;
  let cards = [];
  let layoutDirty = true;
  let backdropDirty = true;
  let mediaDirty = true;
  let mediaSource = null;
  let lastTick = -Infinity;
  let lastParallax;
  let mediaFrame = 0;
  let videoDirty = false;
  let lastVideoUpload = -Infinity;
  let needsPaint = true;
  let platesDirty = true;
  let plateRevision = 0;
  const shaders = {
    opal: { url: new URL("../opalGL/opal.glsl", import.meta.url), prepare: "prepareOpal" },
    mineral: { url: new URL("../mineralGL/mineral.glsl", import.meta.url), prepare: "prepareMineral" },
    slime: { url: new URL("../mineralGL/slime.glsl", import.meta.url), prepare: "prepareSlime" },
    riptide: { url: new URL("../mineralGL/riptide.glsl", import.meta.url), prepare: "prepareRiptide" },
    retro: { url: new URL("../mineralGL/retro.glsl", import.meta.url), prepare: "prepareRetro" },
  };
  let night = null;
  let transition;
  let dprQuery;
  const menu = document.querySelector("#appearanceMenu");

  function schedule() {
    if (renderer && !frame && !document.hidden) frame = requestAnimationFrame(render);
  }

  function invalidate() {
    needsPaint = true;
    schedule();
  }

  function layoutChanged() {
    layoutDirty = true;
    eyeHost = undefined;
    invalidate();
  }

  function mediaChanged() {
    mediaDirty = backdropDirty = true;
    invalidate();
  }

  function watchVideo() {
    if (!video.requestVideoFrameCallback || mediaFrame || video.paused || document.hidden) return;
    mediaFrame = video.requestVideoFrameCallback(() => {
      mediaFrame = 0;
      videoDirty = true;
      schedule();
      watchVideo();
    });
  }

  function overlay(element, box) {
    const { scaleX, scaleY } = renderer;
    const [left, top, width, height] = box;
    const x = Math.max(0, Math.floor(left * scaleX));
    const y = Math.max(0, Math.floor(top * scaleY));
    const w = Math.min(canvas.width, Math.ceil((left + width) * scaleX)) - x;
    const h = Math.min(canvas.height, Math.ceil((top + height) * scaleY)) - y;
    const signature = box.concat(x, y, w, h, scaleX, scaleY).join(",");
    let plate = plates.get(element);
    if (!plate) {
      const layer = document.createElement("canvas");
      layer.className = "optical-plate";
      layer.setAttribute("aria-hidden", "true");
      element.prepend(layer);
      plate = { layer, context: layer.getContext("bitmaprenderer") };
      plates.set(element, plate);
    }
    if (plate.signature !== signature) {
      plate.signature = signature;
      const style = getComputedStyle(element);
      Object.assign(plate.layer.style, {
        left: `${x / scaleX - left - parseFloat(style.borderLeftWidth)}px`,
        top: `${y / scaleY - top - parseFloat(style.borderTopWidth)}px`,
        width: `${w / scaleX}px`,
        height: `${h / scaleY}px`,
      });
      if (plate.layer.width !== w) plate.layer.width = w;
      if (plate.layer.height !== h) plate.layer.height = h;
      plate.revision = -1;
    }
    if (plate.revision === plateRevision) return null;
    plate.revision = plateRevision;
    return { box, crop: [x, y, w, h], context: plate.context };
  }

  function prepareShader(material, shader) {
    if (renderer[material] || shader.failed) return;
    const reportFailure = (error) => {
      shader.failed = true;
      onShaderFailure(material, error);
    };
    if (shader.source) {
      try {
        renderer[shader.prepare](shader.source);
        platesDirty = true;
      } catch (error) {
        reportFailure(error);
      }
    } else if (!shader.request) {
      shader.request = fetch(shader.url)
        .then((response) => {
          if (!response.ok) throw new Error(`Shader request returned ${response.status}`);
          return response.text();
        })
        .then((source) => {
          if (!source.trim()) throw new Error("Shader source is empty");
          shader.source = source;
          invalidate();
        })
        .catch(reportFailure)
        .finally(() => { shader.request = null; });
    }
  }

  function updateNight(now, material) {
    const previous = night;
    if (material !== "opal") {
      night = null;
      transition = undefined;
      return false;
    }
    const target = Number(settings.opalMode === "night"
      || settings.opalMode === "automatic" && darkAppearance.matches);
    if (night === null || reducedMotion.matches) {
      night = target;
      transition = undefined;
    } else {
      if (transition) {
        const { from, to, start } = transition;
        const progress = Math.min(1, (now - start) / 1500);
        night = from + (to - from) * (.5 - .5 * Math.cos(Math.PI * progress));
        if (progress === 1) transition = undefined;
      }
      if ((transition?.to ?? night) !== target) {
        transition = { from: night, to: target, start: now };
      }
      if (transition) schedule();
    }
    return previous !== night;
  }

  function advanceAnimation(now, interval, clock, speeds) {
    const elapsed = clock.last === null ? 0 : Math.min(now - clock.last, Math.max(50, interval * 2)) / 1000;
    clock.last = now;
    // Keep the cadence on irregular displays without queuing missed frames.
    const remaining = Math.max(0, now - clock.due) % (interval || 1);
    clock.due = now + interval - (elapsed ? remaining : 0);
    speeds.forEach((speed, i) => { clock.phases[i] += elapsed * speed; });
  }

  function suspendAnimation(clock) {
    if (!clock) return;
    clock.last = null;
    clock.due = 0;
  }

  function positionEyes(box) {
    const [, , width, height] = box;
    const nav = eyePanelNav.getBoundingClientRect();
    const actions = eyePanelActions.getBoundingClientRect();
    const panel = eyePanel.getBoundingClientRect();
    const label = document.createRange();
    label.selectNodeContents(eyePanelBrand);
    const brand = label.getBoundingClientRect();
    const sameRow = Math.abs(nav.top - actions.top) < 12;
    const rightGap = actions.left - nav.right;
    const gapLeft = sameRow && rightGap >= 118 ? nav.right : brand.right;
    const gapRight = sameRow && rightGap < 118 ? nav.left : actions.left;
    const gap = gapRight - gapLeft;
    const roomy = gap >= 118;
    const radius = Math.min(24, height * .32, width / 11, roomy ? gap / 7 : 16);
    return [roomy ? (gapLeft + gapRight) * .5 - panel.left : width * .53,
      Math.min(height - radius * 1.25, Math.max(radius * 1.25, brand.top + brand.height * .5 - panel.top)), radius];
  }

  // One arcade for the whole page. It advances by the game clock, so a
  // suspended or frozen material leaves the games where they were.
  let arcade;
  let arcadeClock = 0;
  function renderRetro(clock) {
    arcade ??= createArcade((Date.now() & 0xffff) + 1);
    const elapsed = Math.max(0, clock.phases[0] - arcadeClock);
    arcadeClock = clock.phases[0];
    const changed = arcade.step(elapsed, { genre: Math.round(settings.retroGenre), speed: 1, density: settings.retroDensity });
    if (changed || !renderer.frameSize) renderer.uploadFrame(arcade.frame, arcade.width, arcade.height);
  }

  // Text colour follows what is actually on screen. Twice a second the
  // composited frame is reduced to 24x24 and the luminance under the glass
  // surfaces is averaged; the polarity only flips once that average has
  // clearly crossed over (hysteresis), so video and animated materials do
  // not make the text flicker. The material's nominal polarity is the start.
  const inkProbe = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(24, 24).getContext("2d", { willReadFrequently: true }) : null;
  let inkLight = null, inkMaterial, inkDue = 0;
  function inkPolarity(nominal, material, now) {
    if (settings.inkMode === "light") return false;
    if (settings.inkMode === "dark") return true;
    if (material === "standard" || !inkProbe) return nominal;
    // A different material, mineral or opal variant starts from its own polarity.
    const surface = `${material}:${settings.mineralProfile}:${nominal}`;
    if (inkLight === null || surface !== inkMaterial) {
      inkLight = nominal;
      inkMaterial = surface;
      inkDue = now + 250;
      // A static material may not paint again on its own; look twice more.
      setTimeout(invalidate, 320);
      setTimeout(invalidate, 900);
      return inkLight;
    }
    if (now < inkDue) return inkLight;
    inkDue = now + 500;
    try {
      inkProbe.drawImage(canvas, 0, 0, 24, 24);
      const pixels = inkProbe.getImageData(0, 0, 24, 24).data;
      const { width, height } = stage.getBoundingClientRect();
      let sum = 0, count = 0;
      for (const element of [...regular, ...grid.querySelectorAll(".asset-card")].slice(0, 80)) {
        const box = element.getBoundingClientRect();
        // The text of a card sits in its lower part, below the picture.
        const x = Math.floor((box.left + box.width / 2) / width * 24), y = Math.floor((box.bottom - 40) / height * 24);
        if (x < 0 || y < 0 || x > 23 || y > 23) continue;
        const at = (y * 24 + x) * 4;
        sum += (.2126 * pixels[at] + .7152 * pixels[at + 1] + .0722 * pixels[at + 2]) / 255;
        count++;
      }
      if (count >= 2) {
        const level = sum / count;
        if (!inkLight && level > .60) inkLight = true;
        else if (inkLight && level < .44) inkLight = false;
      }
    } catch (error) {
      // A failed read keeps the current polarity.
    }
    return inkLight;
  }

  function renderSlime(eyesBox) {
    const [time, flow, eyes] = clocks.slime.phases;
    if (!eyesBox || !settings.slimeEyes) return { time, flow };
    let look;
    if (settings.slimeCursor && pointer) {
      const delta = [pointer[0] - eyesBox[0] - eyeHost[0], pointer[1] - eyesBox[1] - eyeHost[1]];
      const scale = Math.max(48, Math.hypot(...delta));
      look = delta.map((value) => value / scale);
    }
    return { time, flow, eyes: slimeEyePose(eyes, settings.slimeEyeActivity, look) };
  }

  function render(now) {
    frame = 0;
    if (!renderer || !settings || document.hidden) return;
    try {
      renderScene(now);
      root.classList.add("backdrop-ready");
    } catch (error) {
      fail(error);
    }
  }

  function renderScene(now) {
    const selected = materialRenderer(settings);
    const shader = shaders[selected];
    if (shader) prepareShader(selected, shader);
    const material = shader && !renderer[selected] ? "standard" : selected;
    const opalChanged = updateNight(now, material);
    const motion = settings.effectsMotion && !reducedMotion.matches;
    const useLines = settings.wallpaperKind === "lines" || (settings.wallpaperKind === "video" && !settings.videoSrc);
    const movingLines = useLines && settings.wallpaperEnabled && !reducedMotion.matches;
    const animateBackdrop = movingLines || (motion && (settings.aurora > 0 || settings.particles > 0));
    const animateCaustics = material === "liquid" && motion && settings.caustics > 0;
    const animate = animateBackdrop || animateCaustics;
    const tick = animate && now - lastTick >= FRAME_INTERVAL - 1;
    const slime = material === "slime";
    const riptide = material === "riptide";
    const clock = clocks[material];
    const rate = settings[`${material}Rate`];
    const interval = !rate || rate === "native" ? 0 : 1000 / rate;
    const speeds = ANIMATIONS[material]?.speeds(settings, stats);
    const animationEnabled = clock && settings[`${material}Animated`] && !reducedMotion.matches && speeds.some(Boolean);
    const animateMaterial = animationEnabled && visibleAnimation === material;
    const materialTick = animateMaterial && now >= clock.due - .8;
    if (materialTick) {
      advanceAnimation(now, interval, clock, speeds);
      stats[`${material}Frames`]++;
    }
    if (!animateMaterial) suspendAnimation(clock);
    const nextVideoFrame = videoDirty && now - lastVideoUpload >= FRAME_INTERVAL - 1;
    if (animate || animateMaterial || videoDirty && !nextVideoFrame) schedule();
    if (!needsPaint && !tick && !nextVideoFrame && !opalChanged && !materialTick) return;
    needsPaint = false;
    const stageRect = stage.getBoundingClientRect();
    const { width, height, left, top } = stageRect;
    if (!width || !height || getComputedStyle(stage).visibility === "hidden") {
      visibleAnimation = undefined;
      return;
    }
    const resized = renderer.resize(width, height, devicePixelRatio);
    if (tick) lastTick = now;
    const time = Number.isFinite(lastTick) ? lastTick / 1000 : 0;
    const parallax = settings.parallax * .09 * Math.tanh(scrollY / 900);

    const videoSelected = settings.wallpaperKind === "video" && Boolean(settings.videoSrc);
    let source = null;
    if (useLines && (mediaDirty || resized || movingLines && tick)) {
      source = makeLines(width, height, time, movingLines);
    } else if (videoSelected && video.readyState >= 2) {
      source = video;
    } else if (!useLines && !videoSelected && image.complete && image.naturalWidth) {
      source = image;
    } else if (useLines) {
      source = mediaSource;
    }
    const upload = source && (mediaDirty || source !== mediaSource
      || useLines && (resized || movingLines && tick) || videoSelected && nextVideoFrame);
    if (upload) {
      renderer.upload(source, source.videoWidth || source.naturalWidth || source.width,
        source.videoHeight || source.naturalHeight || source.height);
      stats.uploads++;
      if (videoSelected) lastVideoUpload = now;
    }
    if (nextVideoFrame || !videoSelected || upload && videoSelected) videoDirty = false;
    const compose = backdropDirty || resized || upload || source !== mediaSource
      || parallax !== lastParallax || animateBackdrop && tick;
    if (compose) {
      renderer.compose(settings, Boolean(source), motion ? time : 0, parallax);
      stats.backdropFrames++;
    }

    if (resized) layoutDirty = true;
    const boxes = [];
    const overlays = [];
    let cardCount = 0;
    let shownOverlays = 0;
    let eyesBox;
    let wildlifeHost = false;
    if (material !== "standard") {
      if (layoutDirty) {
        cards = Array.from(grid.querySelectorAll(".asset-card"), (card) => bounds(card, scrollX, scrollY, cardSeed(card)));
        layoutDirty = false;
      }
      // Geometry is cached in document space. Cull after converting to viewport
      // space, including half-visible rows, irrespective of scroll speed or IO.
      if (getComputedStyle(grid).visibility === "visible") {
        for (const [x, y, w, h, radius, seed] of cards) {
          const box = [x - scrollX - left, y - scrollY - top, w, h, radius, seed];
          if (visible(box, width, height)) {
            boxes.push(box);
            cardCount++;
          }
        }
      }
      for (const [index, element] of regular.entries()) {
        const box = bounds(element, -left, -top, index + 17);
        if (visible(box, width, height) && getComputedStyle(element).visibility === "visible") boxes.push(box);
      }
      if (platesDirty || compose || opalChanged || animateCaustics && tick || materialTick) plateRevision++;
      for (const [index, element] of floating.entries()) {
        if (element.classList.contains("appearance-popover") && !menu.open) continue;
        const box = bounds(element, -left, -top, index + 101);
        if (!visible(box, width, height) || getComputedStyle(element).visibility !== "visible") continue;
        if (slime && element === eyePanel && settings.slimeEyes) {
          eyesBox = box;
          if (!eyeHost || resized) eyeHost = positionEyes(box);
        }
        const hostsWildlife = riptide && element === eyePanel && settings.oceanWildlife && settings.oceanWildlifeDensity > 0;
        wildlifeHost ||= hostsWildlife;
        shownOverlays++;
        const plate = overlay(element, box);
        if (plate) {
          if (element === eyePanel && eyesBox) plate.eyeHost = eyeHost;
          if (hostsWildlife) plate.wildlifeHost = true;
          overlays.push(plate);
        }
      }
    }
    if (material === "retro") renderRetro(clock);
    const animation = slime ? renderSlime(eyesBox) : riptide ? { phases: clock.phases, moving: animationEnabled } : undefined;
    renderer.paint(settings, boxes, overlays, motion ? time : 0, night ?? 0, animation);
    const nextVisible = clock && (boxes.length || shownOverlays) ? material : undefined;
    if (nextVisible && (nextVisible !== visibleAnimation || Boolean(eyesBox) !== Boolean(stats.eyeHosts))) schedule();
    visibleAnimation = nextVisible;
    root.classList.toggle("glass-ready", material !== "standard");
    const nominal = material === "opal" && night < .5
      || material === "mineral" && mineralByKey.get(settings.mineralProfile)?.light;
    root.classList.toggle("light-optics", inkPolarity(Boolean(nominal), material, now));
    Object.assign(stats, { frames: stats.frames + 1, cards: cardCount, overlays: shownOverlays,
      eyeHosts: Number(Boolean(eyesBox)), wildlifeHosts: Number(wildlifeHost) });
    mediaSource = source;
    mediaDirty = backdropDirty = platesDirty = false;
    lastParallax = parallax;
  }

  function fail(error) {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    renderer = null;
    Object.values(clocks).forEach(suspendAnimation);
    visibleAnimation = undefined;
    root.classList.remove("backdrop-ready", "glass-ready", "light-optics");
    onFailure(error);
  }

  function start() {
    try {
      if (!opticalCanvas || !output) throw new Error("Offscreen WebGL compositing is unavailable");
      renderer = new LiquidGlass(opticalCanvas, output);
      for (const [material, shader] of Object.entries(shaders)) {
        shader.failed = false;
        onShaderFailure(material, null);
      }
      for (const plate of plates.values()) plate.signature = "";
      mediaChanged();
    } catch (error) {
      fail(error);
    }
  }

  const observeSize = new ResizeObserver(layoutChanged);
  for (const element of [stage, grid, document.querySelector("main"), eyePanelNav, eyePanelActions, ...regular, ...floating]) {
    observeSize.observe(element);
  }
  const observeVisibility = new MutationObserver(invalidate);
  for (const element of [document.body, menu, ...document.querySelectorAll(".modal"), ...floating]) {
    observeVisibility.observe(element, { attributes: true, attributeFilter: ["class", "open"] });
  }
  function watchDpr() {
    dprQuery?.removeEventListener("change", watchDpr);
    dprQuery = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
    dprQuery.addEventListener("change", watchDpr, { once: true });
    layoutChanged();
  }

  window.addEventListener("fabgui:results-rendered", layoutChanged);
  window.addEventListener("scroll", invalidate, { passive: true });
  window.addEventListener("pointermove", (event) => {
    if (settings?.slimeCursor && materialRenderer(settings) === "slime") pointer = [event.clientX, event.clientY];
  }, { passive: true });
  root.addEventListener("pointerleave", () => { pointer = undefined; });
  window.addEventListener("resize", layoutChanged);
  window.visualViewport?.addEventListener("resize", layoutChanged);
  reducedMotion.addEventListener("change", mediaChanged);
  darkAppearance.addEventListener("change", () => {
    if (settings?.material === "opal" && settings.opalMode === "automatic") invalidate();
  });
  document.addEventListener("visibilitychange", () => {
    Object.values(clocks).forEach(suspendAnimation);
    if (document.hidden && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    if (document.hidden && mediaFrame) {
      video.cancelVideoFrameCallback(mediaFrame);
      mediaFrame = 0;
    }
    mediaChanged();
    watchVideo();
  });
  image.addEventListener("load", mediaChanged);
  image.addEventListener("error", mediaChanged);
  video.addEventListener("loadeddata", mediaChanged);
  video.addEventListener("seeked", mediaChanged);
  video.addEventListener("playing", watchVideo);
  if (!video.requestVideoFrameCallback) video.addEventListener("timeupdate", mediaChanged);
  opticalCanvas?.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    fail(new Error("WebGL context lost"));
  });
  opticalCanvas?.addEventListener("webglcontextrestored", start);
  watchDpr();
  start();

  return {
    update(next) {
      const redrawMedia = !settings || next.wallpaperKind !== settings.wallpaperKind
        || next.videoSrc !== settings.videoSrc || next.wallpaperEnabled !== settings.wallpaperEnabled;
      const redrawBackdrop = !settings || BACKDROP_EFFECTS.some((key) => next[key] !== settings[key]);
      const selected = materialRenderer(next);
      const previous = settings && materialRenderer(settings);
      const shader = shaders[selected];
      if (shader?.failed && selected !== previous) {
        shader.failed = false;
        onShaderFailure(selected, null);
      }
      if (selected !== previous || next[`${selected}Rate`] !== settings?.[`${selected}Rate`]
        || next[`${selected}Animated`] !== settings?.[`${selected}Animated`]) {
        suspendAnimation(clocks[previous]);
        suspendAnimation(clocks[selected]);
      }
      if (!next.slimeCursor || selected !== "slime") pointer = undefined;
      settings = { ...next };
      if (redrawMedia) mediaChanged();
      if (redrawBackdrop) backdropDirty = true;
      platesDirty = true;
      invalidate();
    },
    get stats() { return { ...stats, size: [canvas.width, canvas.height] }; },
  };
}
