"use strict";

// Treat the engine selector as an inclusive upper bound. An asset may support
// newer engines too; for sorting/display use its newest supported version at
// or below the selected cap.
function engineAtOrBelow(asset, cap) {
  const versions = assetVersions(asset);
  if (!cap) return versions[0] || "";
  return versions.filter((version) => compareVersions(version, cap) <= 0)[0] || "";
}

const originalSetupFilters = window.setupFilters;
window.setupFilters = function setupEngineUpToFilters() {
  originalSetupFilters();
  const select = document.querySelector("#engineFilter");
  select.setAttribute("aria-label", "Filter assets by engine version up to the selected version");
  for (const option of select.options) {
    if (!option.value) {
      option.textContent = `Any engine (${state.results.length})`;
      continue;
    }
    const count = state.results.filter((asset) => Boolean(engineAtOrBelow(asset, option.value))).length;
    option.textContent = `Up to ${option.value.replace("UE_", "UE ")} (${count})`;
  }
};

window.latestEngine = function latestEngineAtOrBelow(asset) {
  return engineAtOrBelow(asset, state.filters.engine);
};

window.matchesEngineFilter = function matchesEngineCap(asset, cap) {
  return !cap || Boolean(engineAtOrBelow(asset, cap));
};
