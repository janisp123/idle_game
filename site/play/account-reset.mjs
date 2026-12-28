// Reuse the game's confirmation and revision-checked account save.
const game = document.getElementById("game");
const reset = document.getElementById("resetAccountProgress");
const hint = document.getElementById("resetAccountHint");
const explanation = hint.textContent;

function syncAvailability() {
  reset.disabled = game.hidden || game.inert || game.dataset.progressReset !== "1";
}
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
