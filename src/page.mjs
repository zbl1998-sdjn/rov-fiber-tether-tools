/** What both pages share: the copy button and the links inside the page. */
import { resultText } from "./field/view.mjs";

/** Without https, as on a vehicle, a browser has no clipboard. Then the old way through a text box is used. */
function copyText(text) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  const box = document.createElement("textarea");
  box.value = text;
  document.body.append(box);
  box.select();
  const done = document.execCommand("copy");
  box.remove();
  return done ? Promise.resolve() : Promise.reject(new Error("copy blocked"));
}

export function copyResult(button, tool, result) {
  return copyText(resultText(tool, result)).then(
    () => { button.textContent = "Copied"; },
    () => { button.textContent = "Your browser blocks copying"; },
  );
}

/** The base address points to our website, so links inside the page need a hand. */
export function jumpLinks() {
  document.querySelectorAll("[data-jump]").forEach((link) => link.addEventListener("click", (e) => {
    e.preventDefault();
    document.getElementById(link.dataset.jump).scrollIntoView({ behavior: "smooth" });
  }));
}
