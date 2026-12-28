// Reuse the game's confirmation and revision-checked account save.
const game = document.getElementById("game");
const reset = document.getElementById("resetAccountProgress");
const hint = document.getElementById("resetAccountHint");
const explanation = hint.textContent;

// The account save can complete before the game accepts input. Mirror the
// underlying action through startup, encounters and reset acknowledgement.
let observed;
const readiness = new MutationObserver(syncAvailability);
function syncAvailability() {
  const action = game.contentDocument?.getElementById("resetPersonalProgress");
  if (action !== observed) {
    readiness.disconnect();
    observed = action;
    if (action) readiness.observe(action, {attributes: true, attributeFilter: ["disabled"]});
  }
  reset.disabled = !action || action.disabled || game.hidden || game.inert || game.dataset.progressReset !== "1";
}
game.addEventListener("load", syncAvailability);
new MutationObserver(syncAvailability).observe(game, {
  attributes: true, attributeFilter: ["hidden", "inert", "data-progress-reset"]
});
syncAvailability();

reset.addEventListener("click", () => {
  syncAvailability();
  if (reset.disabled) return;
  const action = game.contentDocument?.getElementById("resetPersonalProgress");
  if (!action || action.disabled) {
    hint.textContent = "Reset unavailable. Finish any active encounter and try again.";
    return;
  }
  hint.textContent = explanation;
  action.click();
});
