/** Starts the calculators in index.html. */
import { fieldTool } from "./field/index.mjs";
import { mountField } from "./field/mount.mjs";
import { resultText } from "./field/view.mjs";

document.querySelectorAll("[data-field-tool]").forEach((root) => {
  const tool = fieldTool(root.dataset.fieldTool);
  const field = mountField(root, tool);
  root.addEventListener("click", (e) => {
    const quote = e.target.closest("[data-field-quote]");
    if (quote) quote.setAttribute("href", quote.getAttribute("href").replace("ref=tool%3A", "ref=github%3A"));
    const copy = e.target.closest("[data-field-copy]");
    if (copy) {
      navigator.clipboard.writeText(resultText(tool, field.last())).then(
        () => { copy.textContent = "Copied"; },
        () => { copy.textContent = "Your browser blocks copying"; },
      );
    }
  });
});

// the base address points to our website, so links inside this page need a hand
document.querySelectorAll("[data-jump]").forEach((link) => link.addEventListener("click", (e) => {
  e.preventDefault();
  document.getElementById(link.dataset.jump).scrollIntoView({ behavior: "smooth" });
}));
