// Independent of game startup, guest adoption and sync. Guests read only.
const badge = document.getElementById("onlineCount");
const signedIn = badge.hasAttribute("data-presence-signed-in");
let pending = false;
let lastRequest = -Infinity;

async function refresh() {
  const started = performance.now();
  if (document.visibilityState !== "visible" || pending || started - lastRequest < 30000) return;
  lastRequest = started;
  pending = true;
  try {
    // The name form disappears after choosing a public name. Logout always has a token.
    const token = document.querySelector("#logout [name=csrfmiddlewaretoken]")?.value;
    if (signedIn && !token) throw new Error("Missing session token");
    const result = await fetch("/api/presence/", {
      method: signedIn ? "POST" : "GET",
      credentials: "same-origin", cache: "no-store", redirect: "error",
      headers: signedIn ? {"X-CSRFToken": token} : {},
      signal: AbortSignal.timeout(10000),
    });
    if (!result.ok) throw new Error("Unavailable");
    const {online} = await result.json();
    if (!Number.isSafeInteger(online) || online < 0) throw new Error("Invalid count");
    badge.textContent = online.toLocaleString("en") + " online";
  } catch {
    badge.textContent = "Online · —";
  } finally {
    pending = false;
  }
}
document.addEventListener("visibilitychange", refresh);
window.addEventListener("pageshow", refresh);
setInterval(refresh, 45000);
refresh();
