"use strict";

// Mirrors FabGUI's view state (appearance and library filters) on the local server, so every browser profile
// shows the same FabGUI: in particular FabGUI's own app window, which runs in its own profile (see
// fabgui-app). Runs before the other scripts: a synchronous read fills an empty profile before appearance.js and
// app.js read localStorage; later writes to the tracked keys are forwarded to the server.
(() => {
  const KEYS = ["fabgui.appearance.v4", "fabgui.libraryView.v1"];
  let server = {};
  try {
    const request = new XMLHttpRequest();
    request.open("GET", "/api/ui-state", false);
    request.send();
    if (request.status === 200) server = JSON.parse(request.responseText).state || {};
  } catch (error) {
    console.warn("FabGUI could not read the saved view state", error);
  }

  const pending = {};
  let timer = null;
  function flush() {
    timer = null;
    const body = { ...pending };
    for (const key of Object.keys(pending)) delete pending[key];
    if (!Object.keys(body).length) return;
    fetch("/api/ui-state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch((error) => console.warn("FabGUI could not save the view state on the server", error));
  }
  function queue(key, value) {
    pending[key] = value;
    if (!timer) timer = setTimeout(flush, 400);
  }

  for (const key of KEYS) {
    const local = localStorage.getItem(key);
    if (local === null && typeof server[key] === "string") {
      localStorage.setItem(key, server[key]);       // new profile: take the saved look
    } else if (local !== null && server[key] === undefined) {
      queue(key, local);                            // older profile: seed the server once
    }
  }

  const original = Storage.prototype.setItem;
  Storage.prototype.setItem = function setItem(key, value) {
    original.call(this, key, value);
    if (this === window.localStorage && KEYS.includes(key)) queue(key, String(value));
  };
  addEventListener("pagehide", flush);
})();
