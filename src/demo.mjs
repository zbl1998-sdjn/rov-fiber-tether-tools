/** Starts the calculators in index.html. */
import { fieldTool } from "./field/index.mjs";
import { mountField } from "./field/mount.mjs";
import { copyResult, jumpLinks } from "./page.mjs";

document.querySelectorAll("[data-field-tool]").forEach((root) => {
  const tool = fieldTool(root.dataset.fieldTool);
  const field = mountField(root, tool);
  root.addEventListener("click", (e) => {
    const quote = e.target.closest("[data-field-quote]");
    if (quote) quote.setAttribute("href", quote.getAttribute("href").replace("ref=tool%3A", "ref=github%3A"));
    const copy = e.target.closest("[data-field-copy]");
    if (copy) copyResult(copy, tool, field.last());
  });
});

jumpLinks();
