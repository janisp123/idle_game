// Progressive enhancement: never read, copy, transmit or store a password.
const names = { password: "password", password1: "password", password2: "password confirmation" };
for (const field of document.querySelectorAll('form input[type="password"]')) {
  if (!Object.hasOwn(names, field.name) || !field.id) continue;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "vigil-password-toggle";
  button.setAttribute("aria-controls", field.id);
  function setVisible(visible) {
    field.type = visible ? "text" : "password";
    button.textContent = (visible ? "Hide " : "Show ") + names[field.name];
  }
  setVisible(false);
  field.after(button);
  button.addEventListener("click", () => setVisible(field.type === "password"));
  field.form.addEventListener("submit", () => setVisible(false));
  window.addEventListener("pagehide", () => setVisible(false));
}
