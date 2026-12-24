/** Starts the calculators in the BlueOS page. This page plans and does not sell: no parts list, no quote button. */
import { fieldTool } from "../src/field/index.mjs";
import { mountField } from "../src/field/mount.mjs";
import { copyResult, jumpLinks } from "../src/page.mjs";

/** Their table lists our spools, and the note names it. The table of the fault finder shows further causes, so that one stays. */
const WITH_PARTS_LIST = new Set(["battery-range", "route-pull"]);
const withoutParts = (result) => ({ ...result, table: null, note: result.note.replace(/ Spools listed for .*$/s, "") });

document.querySelectorAll("[data-field-tool]").forEach((root) => {
  const tool = fieldTool(root.dataset.fieldTool);
  const field = mountField(root, tool, {
    adapt: (result) => (WITH_PARTS_LIST.has(tool.id) ? withoutParts(result) : result),
    painted: () => root.querySelector("[data-field-quote]")?.remove(),
  });
  root.addEventListener("click", (e) => {
    const copy = e.target.closest("[data-field-copy]");
    if (copy) copyResult(copy, tool, field.last());
  });
});

jumpLinks();
