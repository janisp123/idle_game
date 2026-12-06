// Presence is a count only. This module never touches game state or saves.
const badge = document.getElementById("onlinePlayers");
const count = document.getElementById("onlineCount");
const signedIn = badge.hasAttribute("data-presence-signed-in");
const csrf = document.querySelector('#playerNameForm [name=csrfmiddlewaretoken]')?.value;
let pending = false;
let lastRequest = -Infinity;

async function refresh() {
  const started = performance.now();
  if (document.visibilityState !== "visible" || pending || started - lastRequest < 30000) return;
  pending = true;
  lastRequest = started;
  try {
    const post = signedIn && Boolean(csrf);
    const response = await fetch("/api/presence/", {
      method: post ? "POST" : "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: post ? {"X-CSRFToken": csrf} : {},
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error("Presence unavailable");
    const result = await response.json();
    if (!Number.isSafeInteger(result.online) || result.online < 0) throw new Error("Invalid count");
    count.textContent = String(result.online);
  } catch {
    count.textContent = "…";
  } finally {
    pending = false;
  }
}

document.addEventListener("visibilitychange", refresh);
window.addEventListener("pageshow", refresh);
setInterval(refresh, 45000);
refresh();
