/** Brings a field tool to life in the browser: on the page and in the chat window. */
import { follow, remark, runTool, shownFields } from "./kit.mjs";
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

  /** Says so next to the field when another number was used than the one that stands there. */
  const comment = (field, used) => {
    const input = form.elements[field.id];
    const note = input.closest("[data-f]").querySelector("[data-remark]");
    const { text, bad } = remark(field, input.value, used);
    note.textContent = text;
    note.hidden = !text;
    note.toggleAttribute("data-bad", bad);
    input.setAttribute("aria-invalid", String(bad));
  };

  const update = () => {
    result = runTool(tool, valuesOf(form, tool));
    tool.fields.filter((f) => !f.options).forEach((f) => comment(f, result.input[f.id]));
    const visible = new Set(shownFields(tool, result.input).map((f) => f.id));
    form.querySelectorAll("[data-f]").forEach((row) => { row.hidden = !visible.has(row.dataset.f); });
    if (more) more.hidden = !more.querySelector("[data-f]:not([hidden])");
    out.dataset.tone = result.tone;
    out.innerHTML = resultHtml(result, out.closest(".t-open") ? 2 : 3); // every value is escaped in view.mjs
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
    if (e.target.tagName === "SELECT") fill(follow(tool, e.target.name, valuesOf(form, tool)));
    update();
  });
  update();
  return { show: (values) => { fill(values); update(); }, last: () => result };
}
