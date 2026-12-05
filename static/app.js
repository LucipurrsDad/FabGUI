"use strict";

const FILTER_STORAGE_KEY = "fabgui.libraryView.v1";
const state = {
  results: [],
  pending: null,
  filters: loadSavedFilters(),
};

let libraryDetails = null;
let launcherAssets = [];

const $ = (selector) => document.querySelector(selector);

function loadSavedFilters() {
  const defaults = { query: "", engine: "", category: "", type: "", format: "", platform: "", sort: "latest" };
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(FILTER_STORAGE_KEY) || "{}") }; }
  catch (error) { return defaults; }
}

function saveFilters() {
  try { localStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(state.filters)); } catch (error) {}
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    method: options.method || "GET",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  let result = null;
  try { result = await response.json(); } catch (error) { result = null; }
  if (!response.ok) throw new Error((result && result.message) || (result && result.error && result.error.message) || "Request failed");
  return result;
}

function esc(value) {
  return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function fmtBytes(value) {
  const bytes = Number(value) || 0;
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let index = -1;
  let output = bytes;
  do { output /= 1024; index++; } while (output >= 1024 && index < units.length - 1);
  return `${output.toFixed(output < 10 ? 2 : 1)} ${units[index]}`;
}

function slugify(value) {
  return String(value || "fab-asset")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "fab-asset";
}

function compareVersions(a, b) {
  const left = String(a).match(/\d+/g) || [];
  const right = String(b).match(/\d+/g) || [];
  for (let index = 0; index < Math.max(left.length, right.length); index++) {
    const difference = (Number(left[index]) || 0) - (Number(right[index]) || 0);
    if (difference) return difference;
  }
  return String(a).localeCompare(String(b));
}

function normalizeEngine(engine) {
  const value = String(engine || "").trim();
  if (/^UE_?\d+\.\d+$/i.test(value)) return value.replace(/^UE(\d)/i, "UE_$1");
  return "";
}

function assetVersions(asset) {
  const versions = new Set();
  (asset.projectVersions || []).forEach((projectVersion) => {
    (projectVersion.engineVersions || projectVersion.engine_versions || []).forEach((engine) => {
      const normalized = normalizeEngine(engine);
      if (normalized) versions.add(normalized);
    });
  });
  return [...versions].sort(compareVersions).reverse();
}

function latestEngine(asset) { return assetVersions(asset)[0] || ""; }

function libraryUid(asset) {
  const attributes = asset.customAttributes || asset.custom_attributes || [];
  for (const attribute of Array.isArray(attributes) ? attributes : [attributes]) {
    const uid = attribute && (attribute.ListingIdentifier || attribute.listingIdentifier);
    if (uid) return String(uid);
  }
  return "";
}

function listingUid(asset) {
  // Downloads must use Fab's ListingIdentifier, never the library asset id.
  return libraryUid(asset) || String(asset.uid || asset.listing_uid || asset.listingUid || "");
}

function listingDetails(asset) {
  return libraryDetails?.get(listingUid(asset));
}

function assetPlatforms(asset, engine = "") {
  const selectedEngine = normalizeEngine(engine);
  const platforms = new Set();
  (asset.projectVersions || []).forEach((projectVersion) => {
    const supportedEngines = (projectVersion.engineVersions || projectVersion.engine_versions || [])
      .map(normalizeEngine).filter(Boolean);
    if (selectedEngine && supportedEngines.length && !supportedEngines.includes(selectedEngine)) return;
    (projectVersion.targetPlatforms || projectVersion.target_platforms || []).forEach((platform) => {
      if (platform) platforms.add(String(platform));
    });
  });
  return [...platforms];
}

function categoryNames(asset) {
  const value = asset.categories || asset.category || [];
  const list = Array.isArray(value) ? value : [value];
  return [...new Set(list.map((item) => typeof item === "string" ? item.trim()
    : String((item && (item.name || item.title || item.label)) || "").trim()).filter(Boolean))];
}

function distributionMethod(asset) {
  return String(asset.distributionMethod || asset.distribution_method || "").trim();
}

function assetFormats(asset) {
  const fileFormats = Object.keys(listingDetails(asset)?.formats || {});
  return [...new Set([distributionMethod(asset), ...fileFormats].filter(Boolean))];
}

function formatLabel(value) {
  return String(value || "Unknown").replace(/[_-]+/g, " ").toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function plainText(value) {
  const element = document.createElement("div");
  element.innerHTML = String(value || "");
  return (element.textContent || element.innerText || "").replace(/\s+/g, " ").trim();
}

const jobWatchers = {};

function closeEventSource(jobId) {
  jobWatchers[jobId]?.eventSource?.close();
}

function watchJob(jobId, onSuccess, onError) {
  if (jobWatchers[jobId]) return;
  let alive = true;
  let timer = null;
  const tick = async () => {
    if (!alive) return;
    try {
      const job = await api(`/api/jobs/${jobId}`);
      if (job.state === "success") {
        alive = false; clearTimeout(timer); closeEventSource(jobId);
        delete jobWatchers[jobId];
        if (onSuccess) onSuccess(job.result);
      } else if (job.state === "error") {
        alive = false; clearTimeout(timer); closeEventSource(jobId);
        delete jobWatchers[jobId];
        if (onError) onError(job.result || job.error);
      } else {
        timer = setTimeout(tick, 2000);
      }
    } catch (error) {
      timer = setTimeout(tick, 3000);
    }
  };
  timer = setTimeout(tick, 1200);
  jobWatchers[jobId] = { tick, eventSource: null };
}

function openEventSource(jobId, onProgress) {
  closeEventSource(jobId);
  const eventSource = new EventSource(`/api/jobs/${jobId}/progress`);
  if (jobWatchers[jobId]) jobWatchers[jobId].eventSource = eventSource;
  const handler = (event) => {
    try {
      const progress = JSON.parse(event.data);
      if (progress.state === "success" || progress.state === "error") eventSource.close();
      else onProgress?.(progress);
    } catch (error) {}
  };
  eventSource.onmessage = handler;
  eventSource.addEventListener("progress", handler);
}

function setupFilters() {
  const engines = [...new Set(state.results.flatMap(assetVersions))].sort(compareVersions).reverse();
  const engineSelect = $("#engineFilter");
  engineSelect.innerHTML = `<option value="">All engines (${state.results.length})</option>` + engines.map((engine) => {
    const count = state.results.filter((asset) => assetVersions(asset).includes(engine)).length;
    return `<option value="${esc(engine)}">${esc(engine)} (${count})</option>`;
  }).join("");
  if (engines.includes(state.filters.engine)) engineSelect.value = state.filters.engine;
  else state.filters.engine = "";

  function populate(selector, values, selected, allLabel, labelFormatter = (value) => value) {
    const select = $(selector);
    const counts = new Map();
    state.results.forEach((asset) => values(asset).forEach((value) => counts.set(value, (counts.get(value) || 0) + 1)));
    const unique = [...counts.keys()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
    select.innerHTML = `<option value="">${esc(allLabel)} (${state.results.length})</option>` + unique.map((value) =>
      `<option value="${esc(value)}">${esc(labelFormatter(value))} (${counts.get(value)})</option>`).join("");
    select.value = unique.includes(selected) ? selected : "";
  }

  populate("#categoryFilter", categoryNames, state.filters.category, "All categories");
  const typeSelect = $("#listingTypeFilter");
  populate("#listingTypeFilter", (asset) => {
    const type = listingDetails(asset)?.type;
    return type ? [type] : [];
  }, state.filters.type, "All listing types", formatLabel);
  typeSelect.hidden = typeSelect.options.length < 2;
  if (libraryDetails) state.filters.type = typeSelect.value;
  const formatNames = new Map();
  state.results.forEach((asset) => {
    for (const [code, name] of Object.entries(listingDetails(asset)?.formats || {})) {
      formatNames.set(code, name);
    }
  });
  populate("#formatFilter", assetFormats, state.filters.format, "All formats", (code) => formatNames.get(code) || formatLabel(code));
  populate("#platformFilter", (asset) => assetPlatforms(asset, state.filters.engine), state.filters.platform, "All platforms");

  $("#librarySearch").value = state.filters.query;
  $("#librarySearch").placeholder = libraryDetails?.size ? "Search titles, sellers, types…" : "Search titles, categories…";
  document.querySelectorAll("[data-sort]").forEach((button) =>
    button.setAttribute("aria-pressed", String(button.dataset.sort === state.filters.sort)));
  saveFilters();
}

function matchesEngineFilter(asset, engine) {
  return !engine || assetVersions(asset).includes(engine);
}

function filteredResults() {
  const query = state.filters.query.trim().toLocaleLowerCase();
  const format = $("#formatFilter").value;
  const rows = state.results.filter((asset) => {
    const categories = categoryNames(asset);
    const details = listingDetails(asset);
    if (!matchesEngineFilter(asset, state.filters.engine)) return false;
    if (state.filters.category && !categories.includes(state.filters.category)) return false;
    if (libraryDetails && state.filters.type && details?.type !== state.filters.type) return false;
    if (format && !assetFormats(asset).includes(format)) return false;
    if (state.filters.platform && !assetPlatforms(asset, state.filters.engine).includes(state.filters.platform)) return false;
    if (query) {
      const haystack = [asset.title, asset.id, listingUid(asset), distributionMethod(asset), categories.join(" "),
        details?.seller, details?.type, details?.type && formatLabel(details.type),
        Object.values(details?.formats || {}).join(" "), plainText(asset.description)]
        .join(" ").toLocaleLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
  return sortLibraryResults(rows);
}

function sortLibraryResults(rows) {
  const sort = state.filters.sort;
  if (sort === "acquired") {
    // The regular library has no acquisition dates. For unranked assets,
    // the reverse of its mostly oldest-first order is a useful fallback.
    rows.reverse();
    if (!libraryDetails) return rows;
    const unranked = libraryDetails.size;
    return rows.sort((a, b) => (listingDetails(a)?.rank ?? unranked) -
      (listingDetails(b)?.rank ?? unranked));
  }
  return rows.sort((a, b) => {
    const engineDifference = sort === "title" ? 0 : compareVersions(latestEngine(b) || "0", latestEngine(a) || "0");
    return engineDifference || String(a.title || "").localeCompare(String(b.title || ""), undefined, { sensitivity: "base" });
  });
}

async function loadLibrary(refresh = false) {
  const response = await api(refresh ? "/api/library?refresh=1" : "/api/library");
  if (!response?.ok || !Array.isArray(response.data?.results)) {
    throw new Error(response?.message || "FabCLI did not return a library.");
  }
  launcherAssets = response.data.results;
  launcherAssets.forEach((asset) => { asset.owned = true; });
  updateLibraryCards();
}

function updateLibraryCards() {
  const launcherUids = new Set(launcherAssets.map(listingUid));
  state.results = [...launcherAssets];
  for (const [uid, details] of libraryDetails || []) {
    if (!launcherUids.has(uid) && details.title) {
      state.results.push({ uid, title: details.title, thumbnail: details.thumbnail, websiteOnly: true, owned: true });
    }
  }
  setupFilters();
  renderResults();
}

let libraryRefreshing = false;

async function refreshLibrary({ loadCached = false, detailsOnly = false } = {}) {
  if (libraryRefreshing) return;
  libraryRefreshing = true;
  const button = $("#btnRefreshLibrary");
  const status = $("#librarySyncStatus");
  button.disabled = true;
  try {
    if (loadCached) {
      $("#resultsLoading").classList.remove("hidden");
      $("#resultsEmpty").classList.add("hidden");
      // A failed cache load shouldn't stop the live refresh.
      await loadLibrary().catch(() => {});
      $("#resultsLoading").classList.add("hidden");
    }
    if (!detailsOnly) {
      status.textContent = "Syncing…";
      await loadLibrary(true).catch((error) => toast("Failed to refresh library: " + error.message, "error"));
    }
    status.textContent = "Checking listing details…";
    const response = await api("/api/library/acquired");
    if (!response?.ok || !Array.isArray(response.uids)) {
      throw new Error("FabCLI could not load listing details.");
    }
    libraryDetails = new Map(response.uids.map((uid, rank) => [uid, { ...response.listings?.[uid], rank }]));
    updateLibraryCards();
  } catch (error) {
    if (state.filters.sort === "acquired" && !libraryDetails) {
      toast(error.message + " Showing approximate acquisition order.", "error");
    }
  } finally {
    status.textContent = "";
    button.disabled = false;
    libraryRefreshing = false;
  }
}

function renderResults() {
  const grid = $("#resultsGrid");
  const empty = $("#resultsEmpty");
  const rows = filteredResults();
  $("#resultCount").textContent = `${rows.length} of ${state.results.length} item(s)`;
  if (!rows.length) {
    grid.classList.add("hidden");
    grid.innerHTML = "";
    empty.textContent = state.results.length ? "No items match these filters. Try clearing one or more filters." : "Your owned library is empty.";
    empty.classList.remove("hidden");
    window.dispatchEvent(new CustomEvent("fabgui:results-rendered", { detail: { count: 0 } }));
    return;
  }
  empty.classList.add("hidden");
  grid.classList.remove("hidden");
  grid.innerHTML = rows.map(rowHtml).join("");
  window.dispatchEvent(new CustomEvent("fabgui:results-rendered", { detail: { count: rows.length } }));
}

function assetImage(asset) {
  for (const key of ["thumbnail", "thumbnailUrl", "thumbnail_url", "coverImage", "cover_image", "image", "icon", "previewImage", "preview_image", "bannerImage", "posterImage"]) {
    if (asset[key]) return asset[key];
  }
  const media = asset.media || asset.assets || asset.images || asset.screenshots;
  if (Array.isArray(media) && media.length) {
    const first = media[0];
    if (typeof first === "string") return first;
    if (first && (first.url || first.thumbnail || first.image)) return first.url || first.thumbnail || first.image;
  }
  return null;
}

function rowHtml(asset) {
  const uid = listingUid(asset);
  const title = asset.title || "Untitled";
  const image = assetImage(asset);
  const engine = latestEngine(asset);
  const categories = categoryNames(asset).slice(0, 2);
  const method = distributionMethod(asset);
  const imageCell = image
    ? `<img src="${esc(image)}" class="asset-card-img" alt="${esc(title)}" loading="lazy">`
    : `<div class="asset-card-placeholder">–</div>`;
  const chips = [
    engine ? `<span class="asset-meta-chip engine">${esc(engine.replace("UE_", "UE "))}</span>` : "",
    ...categories.map((category) => `<span class="asset-meta-chip category">${esc(category)}</span>`),
    method ? `<span class="asset-meta-chip">${esc(formatLabel(method))}</span>` : "",
    asset.websiteOnly ? '<span class="asset-meta-chip">Open on Fab</span>' : "",
  ].filter(Boolean).join("");
  const card = `class="asset-card" data-uid="${esc(uid)}" data-title="${esc(title)}"`;
  const content = `${imageCell}<div class="asset-card-body"><div class="asset-card-title">${esc(title)}</div>${chips ? `<div class="asset-card-meta">${chips}</div>` : ""}</div>`;
  if (asset.websiteOnly) {
    return `<a ${card} href="https://www.fab.com/listings/${encodeURIComponent(uid)}" target="_blank" rel="noopener" aria-label="Open ${esc(title)} on Fab">${content}</a>`;
  }
  return `<div ${card} role="button" tabindex="0" aria-label="Download ${esc(title)}">${content}</div>`;
}

async function openDownloadModal(uid, title) {
  const asset = state.results.find((item) => listingUid(item) === uid);
  if (!asset) {
    toast("Could not match this card to a library item. Refresh and try again.", "error");
    return;
  }
  const engines = assetVersions(asset);
  if (!engines.length) {
    toast("This listing has no Unreal Engine versions in FabCLI library metadata.", "error");
    return;
  }
  state.pending = { uid, title, asset };
  $("#engineModalTitle").textContent = title || uid;
  $("#engineModalDir").textContent = slugify(title || uid);

  const engineSelect = $("#engineSelect");
  engineSelect.innerHTML = engines.map((engine) =>
    `<option value="${esc(engine)}">${esc(engine.replace("UE_", "UE "))}</option>`).join("");

  const platformSelect = $("#downloadPlatformSelect");
  function refreshPlatforms() {
    const platforms = assetPlatforms(asset, engineSelect.value);
    platformSelect.innerHTML = platforms.map((platform) =>
      `<option value="${esc(platform)}">${esc(platform)}</option>`).join("");
    if (platforms.includes("Windows")) platformSelect.value = "Windows";
  }
  engineSelect.onchange = refreshPlatforms;
  refreshPlatforms();
  $("#engineModal").classList.remove("hidden");
}

async function confirmDownload() {
  const pending = state.pending;
  if (!pending) return;
  const button = $("#engineModalConfirm");
  const engine = $("#engineSelect").value;
  const platform = $("#downloadPlatformSelect").value;
  if (button) button.disabled = true;

  try {
    const health = await api("/api/health");
    const base = String(health.download_dir || "").replace(/\/+$/, "");
    const outputDir = base ? `${base}/${slugify(pending.title || pending.uid)}` : "";
    const body = {
      uid: pending.uid,
      output_dir: outputDir,
      engine,
      platform,
      jobs: 8,
    };

    const response = await api("/api/download", { method: "POST", body });
    $("#engineModal").classList.add("hidden");
    state.pending = null;
    if (!response.ok) {
      toast("Download failed: " + (response.message || "unknown"), "error");
      return;
    }
    const jobId = response.job_id;
    if (!jobId) return;
    addJobRow(jobId, pending.title || pending.uid, engine, platform);
    watchJob(jobId, (result) => {
      finishDownloadRow(jobId, result.ok);
      if (!result.ok) toast("Download failed: " + (result.message || "unknown"), "error");
    }, (error) => {
      finishDownloadRow(jobId, false);
      toast("Download failed: " + (error.message || "unknown"), "error");
    });
    openEventSource(jobId, (progress) => updateJobProgress(jobId, progress));
  } catch (error) {
    toast("Download failed: " + error.message, "error");
  } finally {
    if (button) button.disabled = false;
  }
}

const jobProgress = {};
let downloadDockTimeout;

function finishDownloadRow(jobId, ok) {
  delete jobProgress[jobId];
  const row = document.getElementById("job-" + jobId);
  if (!row) return;
  const status = row.querySelector(".job-status");
  status.textContent = ok ? "Done!" : "Failed";
  status.className = `job-status ${ok ? "success" : "error"}`;
  row.querySelector(".spinner").style.display = "none";
  if (ok) {
    row.querySelector(".progress-bar > div").style.width = "100%";
    row.querySelector(".job-progress span").textContent = "100%";
  }
  refreshDownloadsDock();
}

function refreshDownloadsDock() {
  clearTimeout(downloadDockTimeout);
  if (document.querySelector("#jobsBody .job-status.running")) {
    document.body.classList.add("downloads-active");
  } else {
    downloadDockTimeout = setTimeout(() => document.body.classList.remove("downloads-active"), 10000);
  }
}

function addJobRow(jobId, title, engine, platform) {
  const body = $("#jobsBody");
  if (!body) return;
  const engineLabel = String(engine || "").replace("UE_", "UE ");
  const platformLabel = String(platform || "");
  const row = document.createElement("tr");
  row.id = "job-" + jobId;
  row.innerHTML = `
    <td class="w-check"><span class="spinner" style="width:14px;height:14px;border-width:2px;margin-right:6px;"></span></td>
    <td class="cell-title" title="${esc(title)}">${esc(title)}</td>
    <td class="job-status running">Starting${engineLabel ? " · " + esc(engineLabel) : ""}${platformLabel ? " / " + esc(platformLabel) : ""}</td>
    <td class="job-progress"><div class="progress-bar"><div></div></div><span style="font-size:0.8em;color:#aaa">0%</span></td>
  `;
  body.appendChild(row);
  refreshDownloadsDock();
}

function updateJobProgress(jobId, progress) {
  const row = document.getElementById("job-" + jobId);
  if (!row) return;
  const cells = row.querySelectorAll("td");
  if (cells.length < 4) return;
  const rawPercent = progress.percent != null ? progress.percent : progress.progress;
  const percent = rawPercent != null ? Math.round(rawPercent) : null;
  const statusCell = cells[2];
  const progressCell = cells[3];
  const bar = progressCell.querySelector(".progress-bar > div");
  const pctText = progressCell.querySelector("span");

  let pct = percent;
  if (pct == null) {
    jobProgress[jobId] = Math.min(90, (jobProgress[jobId] || 0) + 2);
    pct = jobProgress[jobId];
  }
  if (pct != null) {
    if (bar) bar.style.width = pct + "%";
    if (pctText) pctText.textContent = pct + "%";
    if (pct >= 100) {
      statusCell.textContent = "Processing…";
      statusCell.className = "job-status running";
    } else {
      statusCell.textContent = "Downloading · " + pct + "%";
      statusCell.className = "job-status running";
    }
  }

  const downloaded = progress.downloaded_bytes != null ? fmtBytes(progress.downloaded_bytes) : "";
  const total = progress.total_bytes != null ? fmtBytes(progress.total_bytes) : "";
  const dlRate = progress.download_speed ? fmtBytes(progress.download_speed) + "/s" : "";
  const detail = [downloaded, total ? "/" + total : "", dlRate].filter(Boolean).join(" ");
  if (detail && pct < 100) statusCell.textContent = (statusCell.textContent.split(" · ")[0] || "Downloading") + " · " + detail;

  const spin = row.querySelector(".spinner");
  if (spin) spin.style.display = "none";
}

async function copyUid(uid, anchor) {
  let success = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(uid);
      success = true;
    } else {
      throw new Error("clipboard api unavailable");
    }
  } catch (error) {
    const textArea = document.createElement("textarea");
    textArea.value = uid;
    textArea.style.position = "fixed";
    textArea.style.opacity = "0";
    document.body.appendChild(textArea);
    textArea.select();
    try { success = document.execCommand("copy"); } catch (fallbackError) { success = false; }
    document.body.removeChild(textArea);
  }
  toast(success ? "Listing UID copied to clipboard" : "Failed to copy listing UID", success ? "success" : "error", anchor);
}

function setFilter(key, value) { state.filters[key] = value; saveFilters(); renderResults(); }
function clearFilters() {
  state.filters = { query: "", engine: "", category: "", type: "", format: "", platform: "", sort: "latest" };
  setupFilters(); renderResults();
}

/* ---------------------------------------------------------------- auth */

async function refreshAuthTab() {
  const d = await api("/api/auth/status").catch(() => ({ ok: false }));
  if (!d || !d.ok) { $("#authStatusText").textContent = "Status unavailable"; return false; }
  if (d.authenticated) {
    $("#authStatusText").textContent = "Signed in";
    const fab = d.fab || {};
    $("#authEpicState").textContent = "OK";
    $("#authEpicExpires").textContent = d.expires_at || "—";
    if (fab.mode === "token") {
      $("#fabSessionState").textContent = fab.session_ok ? "OK" : "Unavailable";
      $("#fabSessionDays").textContent = "—";
    } else {
      $("#fabSessionState").textContent = fab.session_present ? (fab.needs_refresh ? "Expired / needs refresh" : "OK") : "No Fab session";
      $("#fabSessionDays").textContent = fab.days_remaining != null ? String(fab.days_remaining) : "—";
    }
  } else {
    $("#authStatusText").textContent = "Not signed in";
    $("#authEpicState").textContent = "—";
    $("#authEpicExpires").textContent = "—";
    $("#fabSessionState").textContent = "—";
    $("#fabSessionDays").textContent = "—";
  }
  let who = { display_name: "—", email: "—" };
  try { const w = await api("/api/auth/whoami"); who = w.data || who; } catch (error) {}
  $("#whoDisplayName").textContent = who.display_name || "—";
  $("#whoEmail").textContent = who.email || "—";
  return d.authenticated;
}

const toastIcons = {
  loading: '<svg width="16" height="16" viewBox="0 0 24 24" style="animation:spin 1s linear infinite"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  success: '<svg width="16" height="16" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
  error: '<svg width="16" height="16" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
};

function toast(msg, kind = "info") {
  const t = $("#toast");
  const message = $("#toastMessage");
  if (!t || !message) return;
  message.textContent = msg;
  if (Object.hasOwn(toastIcons, kind)) {
    const icon = document.createElement("span");
    icon.className = "toast-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = toastIcons[kind];
    message.prepend(icon);
  }
  t.className = `toast ${kind} show`;
  t.hidden = false;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    t.hidden = true;
    t.classList.remove("show");
  }, 8000);
}

async function startLogin() {
  const button = $("#btnLogin");
  const status = $("#authLoginMessage");
  button.disabled = true;
  try {
    await api("/api/auth/login", { method: "POST", body: {} });
    status.textContent = "Follow the terminal prompts. After it says sign-in is complete, you can close the terminal and click Refresh sign-in status.";
  } catch (error) {
    status.textContent = `${error.message} Run the command below in your terminal instead.`;
  } finally {
    button.disabled = false;
  }
}

async function doLogout() {
  await api("/api/auth/logout", { method: "POST", body: {} });
  await refreshAuthTab();
  toast("Logged out", "info");
}

async function init() {
  document.querySelectorAll("[data-sort]").forEach((button) => button.addEventListener("click", () => {
    state.filters.sort = button.dataset.sort;
    document.querySelectorAll("[data-sort]").forEach((tab) => tab.setAttribute("aria-pressed", String(tab === button)));
    saveFilters(); renderResults();
    if (state.filters.sort === "acquired" && !libraryDetails) {
      refreshLibrary({ detailsOnly: true });
    }
  }));
  $("#librarySearch").addEventListener("input", (event) => setFilter("query", event.target.value));
  [["#engineFilter", "engine"], ["#categoryFilter", "category"], ["#listingTypeFilter", "type"],
    ["#formatFilter", "format"], ["#platformFilter", "platform"]].forEach(([selector, key]) =>
    $(selector).addEventListener("change", (event) => setFilter(key, event.target.value)));
  $("#clearFilters").addEventListener("click", clearFilters);
  $("#btnRefreshLibrary").addEventListener("click", () => refreshLibrary());
  $("#btnHelp").addEventListener("click", () => $("#helpModal").classList.remove("hidden"));
  $("#helpModalClose").addEventListener("click", () => $("#helpModal").classList.add("hidden"));
  $("#btnLogin").addEventListener("click", startLogin);
  $("#btnRefreshAuth").addEventListener("click", async () => {
    if (await refreshAuthTab()) {
      $("#authLoginMessage").textContent = "";
      await refreshLibrary();
    }
  });
  $("#btnLogout").addEventListener("click", doLogout);
  $("#resultsGrid").addEventListener("click", (event) => {
    const card = event.target.closest(".asset-card[role=button]");
    if (card && card.dataset.uid) openDownloadModal(card.dataset.uid, card.dataset.title);
  });
  $("#resultsGrid").addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const card = event.target.closest(".asset-card[role=button]");
    if (!card || !card.dataset.uid) return;
    event.preventDefault();
    openDownloadModal(card.dataset.uid, card.dataset.title);
  });
  $("#resultsGrid").addEventListener("contextmenu", (event) => {
    const card = event.target.closest(".asset-card");
    if (!card) return;
    event.preventDefault();
    if (card.dataset.uid) {
      copyUid(card.dataset.uid, card);
      card.classList.add("copied");
      setTimeout(() => card.classList.remove("copied"), 800);
    }
  });
  $("#engineModalCancel").addEventListener("click", () => { $("#engineModal").classList.add("hidden"); state.pending = null; });
  $("#engineModalConfirm").addEventListener("click", confirmDownload);
  [$("#engineModal"), $("#helpModal")].forEach((modal) => {
    modal.addEventListener("click", (event) => {
      if (event.target === modal) {
        modal.classList.add("hidden");
        if (modal === $("#engineModal")) state.pending = null;
      }
    });
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    $("#engineModal").classList.add("hidden");
    $("#helpModal").classList.add("hidden");
    state.pending = null;
  });
  refreshLibrary({ loadCached: true });
  await refreshAuthTab();
}

/* Expose the helpers used by the download flow and the DevTools console.
   Keeping them on window also makes progress updates work from delegated
   handlers after the card grid is re-rendered. */
window.api = api;
window.state = state;
window.openDownloadModal = openDownloadModal;
window.addJobRow = addJobRow;
window.updateJobProgress = updateJobProgress;
window.watchJob = watchJob;
window.openEventSource = openEventSource;
window.fmtBytes = fmtBytes;
window.toast = toast;
window.slugify = slugify;

document.addEventListener("DOMContentLoaded", init);
