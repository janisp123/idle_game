// Presentation only. This key is independent of game saves and account sync.
const key = "vigil-visual-style-v1";
const control = document.querySelector("#vigilStyle");
const meta = document.querySelector('meta[name="theme-color"]');

function apply(value) {
  const grim = value === "grim";
  document.documentElement.dataset.vigilTheme = grim ? "grim" : "blue";
  if (meta) meta.content = grim ? "#101013" : "#0b131f";
  if (control) {
    control.textContent = grim ? "Style: Grimdark" : "Style: Blue";
    control.setAttribute("aria-pressed", String(grim));
  }
}

let initial;
try { initial = localStorage.getItem(key); } catch { /* Browser storage is optional. */ }
apply(initial);
if (control) {
  control.hidden = false;
  control.addEventListener("click", () => {
    const next = document.documentElement.dataset.vigilTheme === "grim" ? "blue" : "grim";
    apply(next);
    try { localStorage.setItem(key, next); } catch { /* Keep this page's selection. */ }
  });
}
