import {MANAGER_SAVE_KEY, MANAGER_CLOCK_KEY} from "/lab-game/manager-migration.mjs";
import {readArenaManager} from "/lab-game/arena-manager.mjs";

const form = document.querySelector("#login");
const game = document.querySelector("#game");
const status = document.querySelector("#status");
const save = document.querySelector("#save");
const logout = document.querySelector("#logout");
let csrf, revision, acknowledged, timer, frozen = false;
let queue = Promise.resolve();

async function api(path, method = "GET", data) {
  const options = {method, cache: "no-store", credentials: "same-origin"};
  if (method !== "GET") {
    options.headers = {"Content-Type": "application/json", "X-CSRFToken": csrf};
    options.body = JSON.stringify(data);
  }
  const response = await fetch("/api/" + path + "/", options);
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 409 && result.error === "revision_conflict") {
      frozen = true;
      game.inert = true;
      clearInterval(timer);
      throw Error("Another device saved first. This tab retained its copy. Reload to use the server save.");
    }
    throw Error(result.error || "Request failed");
  }
  return result;
}
function enqueue(operation) {
  queue = queue.then(operation).catch(error => { status.textContent = error.message; });
  return queue;
}
async function upload() {
  if (frozen) throw Error("Save conflict. This tab has not overwritten the other device.");
  if (!game.contentDocument?.querySelector("[data-game-ready=true]")) throw Error("Game is still loading.");
  const raw = sessionStorage.getItem(MANAGER_SAVE_KEY);
  if (!raw || !readArenaManager(raw)) throw Error("Game save is unreadable.");
  if (raw !== acknowledged) {
    const result = await api("save", "PUT", {expectedRevision: revision, snapshot: JSON.parse(raw)});
    revision = result.revision;
    acknowledged = raw;
  }
  status.textContent = "Saved to account · revision " + revision;
}
function startGame(remote) {
  const raw = remote.snapshot === null ? null : JSON.stringify(remote.snapshot);
  if (raw !== null && !readArenaManager(raw)) throw Error("Unsupported server save. Sign out to exit.");
  sessionStorage.removeItem(MANAGER_CLOCK_KEY);
  if (raw === null) sessionStorage.removeItem(MANAGER_SAVE_KEY);
  else sessionStorage.setItem(MANAGER_SAVE_KEY, raw);
  acknowledged = raw;
  revision = remote.revision;
  game.src = "/lab-game/index.html";
  game.hidden = save.hidden = false;
  form.hidden = true;
  status.textContent = "Loaded account · revision " + revision;
  timer = setInterval(() => enqueue(upload), 15000);
  logout.hidden = false;
}
form.addEventListener("submit", event => {
  event.preventDefault();
  enqueue(async () => {
    if (form.hidden) return;
    csrf = (await api("csrf")).csrfToken;
    const credentials = Object.fromEntries(new FormData(form));
    const auth = await api("account/login", "POST", credentials);
    csrf = auth.csrfToken;
    logout.hidden = false;
    form.reset();
    startGame(await api("save"));
  });
});
save.onclick = () => enqueue(upload);
logout.onclick = () => enqueue(async () => {
  game.inert = true;
  try {
    if (frozen && !window.confirm("Discard this tab’s conflicting copy and sign out?")) return;
    if (!game.hidden && !frozen) await upload();
    await api("account/logout", "POST", {});
    clearInterval(timer);
    game.remove();
    sessionStorage.removeItem(MANAGER_SAVE_KEY);
    sessionStorage.removeItem(MANAGER_CLOCK_KEY);
    location.reload();
  } finally { if (!frozen) game.inert = false; }
});
// A browser with an active session must load the server copy before the game starts.
enqueue(async () => {
  csrf = (await api("csrf")).csrfToken;
  const response = await fetch("/api/save/", {cache:"no-store"});
  if (response.ok) {
    startGame(await response.json());
  }
});
