// Presentation only. This key is independent of game saves and account sync.
const key = "vigil-visual-style-v1";
const control = document.querySelector("#vigilStyle");
const meta = document.querySelector('meta[name="theme-color"]');

// Hosted play already has an account panel outside the game iframe. Keep
// the same button and listener, but leave it in place for standalone play.
function placeControlInAccount() {
  if (!control || window.parent === window) return;
  let shell;
  try { shell = window.parent.document; } catch { return; }
  if (shell.querySelector("#game") !== window.frameElement) return;
  const panel = shell.querySelector("#accountPanel .vigil-panel");
  const emailRow = panel?.querySelector("#accountEmail")?.closest("p");
  if (!emailRow) return;
  panel.querySelector("#vigilStyle")?.remove();
  emailRow.after(control);
}

function apply(value) {
  const grim = value === "grim";
  document.documentElement.dataset.vigilTheme = grim ? "grim" : "blue";
  if (meta) meta.content = grim ? "#101013" : "#0b131f";
  if (control) {
    control.textContent = grim ? "Style: Grimdark" : "Style: Blue";
    control.setAttribute("aria-pressed", String(grim));
  }
}

function applyStoredStyle() {
  let stored;
  try { stored = localStorage.getItem(key); } catch { return false; }
  apply(stored);
  return true;
}

if (!applyStoredStyle()) apply(null);
window.addEventListener("storage", (event) => {
  if (event.key === key || event.key === null) {
    applyStoredStyle();
  }
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) applyStoredStyle();
});

if (control) {
  placeControlInAccount();
  control.hidden = false;
  control.addEventListener("click", () => {
    const next = document.documentElement.dataset.vigilTheme === "grim" ? "blue" : "grim";
    apply(next);
    try { localStorage.setItem(key, next); } catch { /* Keep this page's selection. */ }
  });
}
