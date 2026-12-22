/** Brings a field tool to life in the browser: on the page and in the chat window. */
import { presetFor, runTool, shownFields } from "./kit.mjs";
import { resultHtml, tableHtml } from "./view.mjs";

const valuesOf = (form, tool) => Object.fromEntries(tool.fields.map((f) => [f.id, form.elements[f.id].value]));

/**
 * root holds one form, one [data-out] and one [data-table].
 * Returns { show, last }: show(values) fills the form, last() is the current result.
 */
export function mountField(root, tool) {
  const form = root.querySelector("form");
  const out = root.querySelector("[data-out]");
  const table = root.querySelector("[data-table]");
  const more = form.querySelector("details");
  let result;

  const update = () => {
    result = runTool(tool, valuesOf(form, tool));
    const visible = new Set(shownFields(tool, result.input).map((f) => f.id));
    form.querySelectorAll("[data-f]").forEach((row) => { row.hidden = !visible.has(row.dataset.f); });
    if (more) more.hidden = !more.querySelector("[data-f]:not([hidden])");
    out.dataset.tone = result.tone;
    out.innerHTML = resultHtml(result); // every value is escaped in view.mjs
    table.innerHTML = tableHtml(result.table);
  };

  const fill = (values) => {
    for (const [id, value] of Object.entries(values)) {
      if (form.elements[id] && value !== undefined && value !== null) form.elements[id].value = String(value);
    }
  };

  if (more && matchMedia("(max-width: 640px)").matches) more.open = false;
  form.addEventListener("submit", (e) => e.preventDefault());
  form.addEventListener("input", (e) => {
    if (e.target.tagName === "SELECT") fill(presetFor(tool, e.target.name, e.target.value));
    update();
  });
  update();
  return { show: (values) => { fill(values); update(); }, last: () => result };
}
