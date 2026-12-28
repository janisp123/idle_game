import {GUEST_SAVE_KEY, MANAGER_SAVE_KEY} from "/lab-game/manager-save-key.mjs";

const updatesButton = document.getElementById("showUpdates");
const updates = document.getElementById("gameUpdates");
if (updatesButton && updates) {
  updatesButton.addEventListener("click", () => updates.showModal());
  updates.addEventListener("close", () => updatesButton.focus({preventScroll: true}));
}

const rules = document.getElementById("signInRules");
const rulesKey = "vigil-sign-in-rules-closed";
if (rules) {
  const hideFor = 24 * 60 * 60 * 1000;
  const preference = rules.dataset.rulesPreference;
  const snoozeKey = preference ? "vigil-sign-in-rules-snooze:" + preference : null;
  let dismissed = false, snoozed = false;
  try { dismissed = sessionStorage.getItem(rulesKey) === rules.dataset.rulesContext; }
  catch { /* Still show the reminder when storage is unavailable. */ }
  if (snoozeKey) try {
    const until = Number(localStorage.getItem(snoozeKey));
    const now = Date.now();
    snoozed = Number.isSafeInteger(until) && until > now && until <= now + hideFor;
    if (!snoozed && until) localStorage.removeItem(snoozeKey);
  } catch { /* Normal session-only Close still works. */ }
  rules.addEventListener("cancel", event => event.preventDefault());
  rules.addEventListener("close", () => {
    if (rules.returnValue === "snooze" && snoozeKey) {
      try {
        localStorage.setItem(snoozeKey, String(Date.now() + hideFor));
        return;
      } catch { /* Fall back to the existing session dismissal. */ }
    } else if (rules.returnValue !== "close") return;
    try { sessionStorage.setItem(rulesKey, rules.dataset.rulesContext); }
    catch { /* Dismissal still works for this page. */ }
  });
  if (!dismissed && !snoozed) rules.showModal();
}

const status = document.querySelector("#accountStatus");
const game = document.querySelector("#game");
const save = document.querySelector("#saveAccount");
const logout = document.querySelector("#logout");
const csrf = logout.elements.csrfmiddlewaretoken.value;
const clanPresence = document.querySelector("[data-clan-presence]")?.dataset.clanPresence;
if (clanPresence) {
  let lastBeat = -Infinity;
  function reportClanPresence() {
    if (document.visibilityState !== "visible" || performance.now() - lastBeat < 300000) return;
    lastBeat = performance.now();
    fetch(clanPresence, {
      method: "POST", credentials: "same-origin", redirect: "error", headers: {"X-CSRFToken": csrf}
    }).catch(() => { /* Next visible interval can retry; game and sync stay independent. */ });
  }
  reportClanPresence();
  setInterval(reportClanPresence, 300000);
  document.addEventListener("visibilitychange", reportClanPresence);
}
const guestChoice = document.querySelector("#guestSaveChoice");
const startupPanel = document.querySelector("#gameStartup");
const startupStatus = document.querySelector("#gameStartupStatus");
const startupRetry = document.querySelector("#gameStartupRetry");
let loadWatch;
function showStartupFailure() {
  clearTimeout(loadWatch);
  if (!startupPanel || !game.hidden) return;
  startupStatus.textContent = "The game couldn’t finish loading. Try again.";
  startupRetry.hidden = false;
}
function watchStartup() {
  clearTimeout(loadWatch);
  loadWatch = setTimeout(showStartupFailure, 20000);
}
watchStartup();
let context, revision, acknowledged, timer, adoptedGuest, frozen = false;
let queue = Promise.resolve();
let startup, signingOut = false, resetting = false;
// The same-origin game frame only exposes reset when this shell can durably sync it.
game.dataset.progressReset = "1";
const raidCheckpointKey = "vigil-pending-personal-raid-v1";
const raidCheckpointLifetimeMs = 7 * 86400000;
let pendingRaid = null, inFlight = null;

function clearRaidCheckpoint(raw) {
  try {
    if (localStorage.getItem(raidCheckpointKey) === raw) localStorage.removeItem(raidCheckpointKey);
  } catch { /* Local recovery storage may be unavailable. */ }
}
function recordRaidCheckpoint() {
  const snapshot = sessionStorage.getItem(MANAGER_SAVE_KEY);
  if (!snapshot) return;
  const raw = JSON.stringify({context, revision, snapshot, previousWrite: inFlight, savedAt: Date.now()});
  try { localStorage.setItem(raidCheckpointKey, raw); pendingRaid = raw; }
  catch { /* Still attempt the normal account save without local fallback. */ }
}
function restoreRaidCheckpoint(remote) {
  let raw;
  try {
    raw = localStorage.getItem(raidCheckpointKey);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    const age = Date.now() - saved.savedAt;
    if (Number.isFinite(age) && age >= 0 && age < raidCheckpointLifetimeMs && saved.context !== context) return null;
    if (saved.context === context && Number.isFinite(age) && age >= 0 && age < raidCheckpointLifetimeMs
        && typeof saved.snapshot === "string" && JSON.parse(saved.snapshot).raidRun
        && (saved.revision === revision || (saved.revision + 1 === revision && saved.previousWrite
            && JSON.stringify(JSON.parse(saved.previousWrite), sortKeys) === JSON.stringify(remote.snapshot, sortKeys)))) {
      pendingRaid = raw;
      return saved.snapshot;
    }
  } catch { /* Invalid checkpoint, or storage is unavailable. Use the server save. */ }
  if (raw) clearRaidCheckpoint(raw);
  return null;
}
function sortKeys(_key, value) {
  if (!value || Array.isArray(value) || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]));
}
const alert = document.querySelector("#accountAlert");
const nameForm = document.querySelector("#playerNameForm");
if (location.hash === "#accountPanel") document.querySelector("#accountPanel").open = true;
if (nameForm) {
  const nameInput = document.querySelector("#playerName");
  const nameStatus = document.querySelector("#playerNameStatus");
  const nameButton = nameForm.querySelector("button");
  const errors = {
    invalid_player_name: "Use 3 to 24 letters or numbers.",
    blocked_player_name: "That name isn’t allowed. Choose a different one.",
    player_name_taken: "That player name is already taken.",
    player_name_locked: "This account already has a player name. Refresh to see it.",
    account_session_changed: "The sign-in session changed. Refresh and try again.",
  };
  nameForm.addEventListener("submit", async event => {
    event.preventDefault();
    nameButton.disabled = true;
    try {
      const response = await fetch(window.location.pathname, {
        method: "POST", credentials: "same-origin", cache: "no-store",
        body: new URLSearchParams(new FormData(nameForm)),
      });
      if (response.redirected) throw Error();
      const result = await response.json();
      if (!response.ok) {
        nameStatus.textContent = errors[result.error] ?? "Could not set your player name.";
        return;
      }
      if (typeof result.player_name !== "string") throw Error();
      nameInput.value = result.player_name;
      nameInput.readOnly = true;
      nameButton.hidden = true;
      document.querySelector("#accountName").textContent = result.player_name;
      nameStatus.textContent = "Public player name set.";
    } catch {
      nameStatus.textContent = "Could not set your player name. Try again.";
    } finally {
      if (!nameInput.readOnly) nameButton.disabled = false;
    }
  });
}

function enqueue(fn) {
  queue = queue.then(fn).catch(error => {
    if (game.hidden) showStartupFailure();
    status.textContent = error.message;
    const informational = error.name === "SaveRefreshNotice";
    alert.setAttribute("role", informational ? "status" : "alert");
    alert.classList.toggle("vigil-save-info", informational);
    alert.textContent = error.message;
    alert.hidden = false;
  });
}
async function request(method, body, surviveClose = false) {
  const options = {method, credentials: "same-origin", cache: "no-store"};
  if (body) {
    options.headers = {"Content-Type": "application/json", "X-CSRFToken": csrf};
    options.body = JSON.stringify(body);
    if (surviveClose && new TextEncoder().encode(options.body).byteLength <= 60 * 1024) options.keepalive = true;
  }
  options.headers = {...options.headers, "X-Vigil-Class-Paths": "1", "X-Vigil-Monster-Farming": "1"};
  const response = await fetch("/api/save/", options);
  if (response.status === 401 || response.status === 403 || response.status === 409) {
    frozen = true;
    game.inert = true;
    save.disabled = true;
    clearInterval(timer);
    const message = response.status === 409
      ? "Your save changed. Refresh the page (F5) to load it. Progress from this tab hasn’t synced."
      : "Session ended. Refresh the page (F5).";
    const notice = new Error(message);
    notice.name = "SaveRefreshNotice";
    throw notice;
  }
  if (!response.ok) throw Error("Account save is unavailable. Progress remains in this tab.");
  return response.json();
}
function gameIsReady() {
  return Boolean(game.contentDocument?.querySelector("[data-game-ready=true]"));
}

function syncAtGameReady() {
  if (!startup || startup.queued || !gameIsReady()) return;
  startup.queued = true;
  clearTimeout(startup.timeout);
  startup.resolve(true);
  clearTimeout(loadWatch);
  game.hidden = false;
  game.inert = Boolean(frozen || signingOut);
  if (startupPanel) startupPanel.hidden = true;
  save.disabled = Boolean(frozen || signingOut);
  game.contentWindow.postMessage("vigil:account-game-visible", window.location.origin);
  enqueue(upload);
}

window.addEventListener("message", event => {
  if (event.origin === window.location.origin && event.source === game.contentWindow
      && event.data === "vigil:account-game-ready") syncAtGameReady();
  else if (event.origin === window.location.origin && event.source === game.contentWindow
           && event.data === "vigil:account-game-load-failed") showStartupFailure();
});
game.addEventListener("load", syncAtGameReady);
const clanWars = document.querySelector("#accountClanWars");
if (clanWars) game.addEventListener("load", () => {
  const panel = game.contentDocument?.querySelector("#clanWarsPanel");
  const description = panel?.querySelector("p");
  if (!description) return;
  const link = description.ownerDocument.createElement("a");
  link.href = clanWars.href;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "Open Clan Wars";
  link.className = "ranked-arena-link";
  link.setAttribute("aria-label", "Open Clan Wars (opens in a new tab)");
  description.replaceChildren(link, " · Leaders and officers can challenge another clan. Winners carry their remaining HP into the next duel.");
});
const casualPvp = document.querySelector("#accountCasualPvp");
if (casualPvp) game.addEventListener("load", () => {
  const panel = game.contentDocument?.querySelector("#pvpPanel");
  const status = panel?.querySelector(".future-status");
  const description = panel?.querySelector("p");
  if (!status || !description) return;
  status.textContent = "Ranked Arena";
  const link = description.ownerDocument.createElement("a");
  link.href = casualPvp.href;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "Open rankings and attack";
  link.className = "ranked-arena-link";
  link.setAttribute("aria-label", "Open rankings and attack (opens in a new tab)");
  description.replaceChildren(link, " · Challenge any saved party, even offline. Uses your latest sync.");
});

game.addEventListener("vigil:raid-started", () => {
  if (frozen || signingOut || resetting || !gameIsReady()) return;
  recordRaidCheckpoint();
  enqueue(upload);
});

// Reset is user-confirmed in the same-origin game frame. Queue behind any
// already-sent save, preserve the current account context/revision, and only
// replace the tab snapshot after the server acknowledges the new revision.
game.addEventListener("vigil:reset-requested", event => {
  if (frozen || signingOut || resetting || !gameIsReady() || typeof event.detail !== "string") return;
  const raw = event.detail;
  resetting = true; game.inert = true; save.disabled = true;
  enqueue(async () => {
    try {
      if (frozen || signingOut) throw Error("Session or save changed.");
      const result = await request("PUT", {context, revision, snapshot: JSON.parse(raw)});
      revision = result.revision;
      acknowledged = raw;
      sessionStorage.setItem(MANAGER_SAVE_KEY, raw);
      // Do not resurrect the old personal raid from this account's receipt;
      // a different account/session's checkpoint is never ours to clear.
      try {
        const checkpoint = localStorage.getItem(raidCheckpointKey);
        if (checkpoint && JSON.parse(checkpoint).context === context) clearRaidCheckpoint(checkpoint);
      } catch { /* The earlier revision cannot overwrite this reset anyway. */ }
      pendingRaid = null; adoptedGuest = null;
      status.textContent = "Progress reset · saved to account"; alert.hidden = true;
      game.contentWindow.postMessage("vigil:reset-committed", window.location.origin);
    } catch (error) {
      // A lost response does not establish whether the PUT committed. Never
      // retry or upload the pre-reset snapshot: reload the confirmed server save.
      frozen = true; clearInterval(timer);
      game.contentWindow.postMessage("vigil:reset-failed", window.location.origin);
      throw Error("Reset could not be confirmed. Reload to check your account save.");
    } finally {
      resetting = false; game.inert = frozen || signingOut; save.disabled = frozen || signingOut;
    }
  });
});

async function upload() {
  if (frozen || signingOut || resetting || !gameIsReady()) return;
  const raw = sessionStorage.getItem(MANAGER_SAVE_KEY);
  if (!raw) throw Error("This tab does not contain a game save.");
  if (raw !== acknowledged) {
    const checkpoint = pendingRaid;
    let result;
    inFlight = raw;
    try {
      result = await request("PUT", {context, revision, snapshot: JSON.parse(raw)}, Boolean(checkpoint));
    } finally { inFlight = null; }
    if (checkpoint) {
      clearRaidCheckpoint(checkpoint);
      if (pendingRaid === checkpoint) pendingRaid = null;
    }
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
    if (signingOut) return;
    game.inert = true;
    try {
      if (frozen && !window.confirm("Sign out without syncing this tab’s progress?")) return;
      if (!frozen) {
        // If logout was requested before the opening save was settled, don't
        // discard it or upload the stale snapshot received from the server.
        if (startup && !gameIsReady() && !await startup.ready && !gameIsReady()) {
          if (!window.confirm("The game hasn’t finished loading. Sign out without syncing this tab?")) return;
        } else {
          await upload();
        }
      }
      signingOut = true;
      clearInterval(timer);
      if (pendingRaid) clearRaidCheckpoint(pendingRaid);
      sessionStorage.removeItem(MANAGER_SAVE_KEY);
      logout.submit();
    } finally {
      if (!frozen && !signingOut) game.inert = game.hidden;
    }
  });
});
function startGame(raw, remoteSnapshot) {
  if (raw === null) sessionStorage.removeItem(MANAGER_SAVE_KEY);
  else sessionStorage.setItem(MANAGER_SAVE_KEY, raw);
  acknowledged = remoteSnapshot;
  startup = {queued: false};
  startup.ready = new Promise(resolve => {
    startup.resolve = resolve;
    startup.timeout = setTimeout(() => resolve(false), 15000);
  });
  if (startupPanel) {
    startupPanel.hidden = false;
    startupStatus.textContent = "Applying your offline progress…";
    startupRetry.hidden = true;
  }
  watchStartup();
  game.src = "/lab-game/index.html?startup=ready-v1";
  status.textContent = "Applying offline progress…";
  timer = setInterval(() => enqueue(upload), 15000);
}

enqueue(async () => {
  const remote = await request("GET");
  const raw = remote.snapshot === null ? null : JSON.stringify(remote.snapshot);
  ({context, revision} = remote);
  const recoveredRaid = restoreRaidCheckpoint(remote);
  if (recoveredRaid !== null) {
    startGame(recoveredRaid, raw);
    return;
  }
  // Only an empty account may adopt a guest run, and only by explicit choice.
  // Concurrent writes are still protected by the server's revision check.
  const guest = guestChoice && revision === 0 && raw === null && sessionStorage.getItem(GUEST_SAVE_KEY);
  if (!guest) {
    startGame(raw, raw);
    return;
  }
  status.textContent = "Choose whether to keep the guest run in this account.";
  clearTimeout(loadWatch);
  if (startupPanel) startupPanel.hidden = true;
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
