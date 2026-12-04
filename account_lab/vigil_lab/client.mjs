import {MANAGER_SAVE_KEY} from "/lab-game/manager-migration.mjs";
import {readArenaManager} from "/lab-game/arena-manager.mjs";

const status = document.querySelector("#accountStatus");
const game = document.querySelector("#game");
const save = document.querySelector("#saveAccount");
const logout = document.querySelector("#logout");
const csrf = logout.elements.csrfmiddlewaretoken.value;
let context, revision, acknowledged, timer, frozen = false;
let queue = Promise.resolve();

function enqueue(fn) {
  queue = queue.then(fn).catch(error => { status.textContent = error.message; });
}
async function request(method, body) {
  const options = {method, credentials: "same-origin", cache: "no-store"};
  if (body) {
    options.headers = {"Content-Type": "application/json", "X-CSRFToken": csrf};
    options.body = JSON.stringify(body);
  }
  const response = await fetch("/api/save/", options);
  if (response.status === 401 || response.status === 403 || response.status === 409) {
    frozen = true;
    game.inert = true;
    save.disabled = true;
    clearInterval(timer);
    throw Error("Session or save changed. This tab has not overwritten the account save.");
  }
  if (!response.ok) throw Error("Account save is unavailable. Progress remains in this tab.");
  return response.json();
}
async function upload() {
  if (frozen || !game.contentDocument?.querySelector("[data-game-ready=true]")) return;
  const raw = sessionStorage.getItem(MANAGER_SAVE_KEY);
  if (!raw || !readArenaManager(raw)) throw Error("This tab does not contain a valid game save.");
  if (raw !== acknowledged) {
    const result = await request("PUT", {context, revision, snapshot: JSON.parse(raw)});
    acknowledged = raw;
    revision = result.revision;
  }
  status.textContent = "Saved to account · revision " + revision;
}
save.addEventListener("click", () => enqueue(upload));
logout.addEventListener("submit", event => {
  event.preventDefault();
  enqueue(async () => {
    game.inert = true;
    try {
      if (frozen && !window.confirm("Sign out without syncing this tab’s progress?")) return;
      if (!frozen) await upload();
      clearInterval(timer);
      sessionStorage.removeItem(MANAGER_SAVE_KEY);
      logout.submit();
    } finally {
      if (!frozen) game.inert = false;
    }
  });
});
enqueue(async () => {
  const remote = await request("GET");
  const raw = remote.snapshot === null ? null : JSON.stringify(remote.snapshot);
  if (raw !== null && !readArenaManager(raw)) throw Error("Account save could not be read.");
  if (raw === null) sessionStorage.removeItem(MANAGER_SAVE_KEY);
  else sessionStorage.setItem(MANAGER_SAVE_KEY, raw);
  ({context, revision} = remote);
  acknowledged = raw;
  game.src = "/lab-game/index.html";
  game.hidden = false;
  save.disabled = false;
  status.textContent = "Loaded account · revision " + revision;
  timer = setInterval(() => enqueue(upload), 15000);
});
