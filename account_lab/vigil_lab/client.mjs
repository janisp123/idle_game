import {GUEST_SAVE_KEY, MANAGER_SAVE_KEY} from "/lab-game/manager-save-key.mjs";

const rules = document.getElementById("signInRules");
const rulesKey = "vigil-sign-in-rules-closed";
if (rules) {
  let dismissed = false;
  try { dismissed = sessionStorage.getItem(rulesKey) === rules.dataset.rulesContext; }
  catch { /* Still show the reminder when storage is unavailable. */ }
  rules.addEventListener("cancel", event => event.preventDefault());
  rules.addEventListener("close", () => {
    if (rules.returnValue !== "close") return;
    try { sessionStorage.setItem(rulesKey, rules.dataset.rulesContext); }
    catch { /* Dismissal still works for this page. */ }
  });
  if (!dismissed) rules.showModal();
}

const status = document.querySelector("#accountStatus");
const game = document.querySelector("#game");
const save = document.querySelector("#saveAccount");
const logout = document.querySelector("#logout");
const csrf = logout.elements.csrfmiddlewaretoken.value;
const guestChoice = document.querySelector("#guestSaveChoice");
let context, revision, acknowledged, timer, adoptedGuest, frozen = false;
let queue = Promise.resolve();
const alert = document.querySelector("#accountAlert");
const nameForm = document.querySelector("#playerNameForm");
const nameInput = document.querySelector("#playerName");
const nameStatus = document.querySelector("#playerNameStatus");
const nameButton = nameForm.querySelector("button");
nameForm.addEventListener("submit", async event => {
  event.preventDefault();
  nameButton.disabled = true;
  try {
    const response = await fetch(window.location.pathname, {
      method: "POST", credentials: "same-origin", cache: "no-store",
      body: new URLSearchParams(new FormData(nameForm)),
    });
    if (!response.ok || response.redirected) throw Error("Could not save your player name.");
    const {player_name: name} = await response.json();
    if (typeof name !== "string") throw Error("Could not save your player name.");
    nameInput.value = name;
    document.querySelector("#accountName").textContent = name || "My account";
    nameStatus.textContent = "Player name saved.";
  } catch {
    nameStatus.textContent = "Could not save your player name. Use up to 32 characters.";
  } finally {
    nameButton.disabled = false;
  }
});

function enqueue(fn) {
  queue = queue.then(fn).catch(error => {
    status.textContent = error.message;
    alert.textContent = error.message;
    alert.hidden = false;
  });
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
  if (!raw) throw Error("This tab does not contain a game save.");
  if (raw !== acknowledged) {
    const result = await request("PUT", {context, revision, snapshot: JSON.parse(raw)});
    acknowledged = raw;
    revision = result.revision;
    if (adoptedGuest && sessionStorage.getItem(GUEST_SAVE_KEY) === adoptedGuest) {
      sessionStorage.removeItem(GUEST_SAVE_KEY);
      adoptedGuest = null;
    }
  }
  status.textContent = "Saved to account · revision " + revision;
  alert.hidden = true;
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
function startGame(raw, remoteSnapshot) {
  if (raw === null) sessionStorage.removeItem(MANAGER_SAVE_KEY);
  else sessionStorage.setItem(MANAGER_SAVE_KEY, raw);
  acknowledged = remoteSnapshot;
  game.src = "/lab-game/index.html";
  game.hidden = false;
  save.disabled = false;
  status.textContent = "Loaded account · revision " + revision;
  timer = setInterval(() => enqueue(upload), 15000);
}

enqueue(async () => {
  const remote = await request("GET");
  const raw = remote.snapshot === null ? null : JSON.stringify(remote.snapshot);
  ({context, revision} = remote);
  // Only an empty account may adopt a guest run, and only by explicit choice.
  // Concurrent writes are still protected by the server's revision check.
  const guest = guestChoice && revision === 0 && raw === null && sessionStorage.getItem(GUEST_SAVE_KEY);
  if (!guest) {
    startGame(raw, raw);
    return;
  }
  status.textContent = "Choose whether to keep the guest run in this account.";
  guestChoice.hidden = false;
  guestChoice.addEventListener("click", event => {
    const choice = event.target.closest("button[data-guest-choice]")?.dataset.guestChoice;
    if (guestChoice.hidden || !choice) return;
    guestChoice.hidden = true;
    if (choice === "keep") adoptedGuest = guest;
    else sessionStorage.removeItem(GUEST_SAVE_KEY);
    startGame(adoptedGuest ?? null, raw);
  });
});
