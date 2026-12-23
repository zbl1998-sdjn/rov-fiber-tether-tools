/** Brings a field tool to life in the browser: on the page and in the chat window. */
import { chosenIn, follow, quoteLink, remark, runTool, shownFields } from "./kit.mjs";
import { resultHtml, restHtml, sayHtml, tableHtml } from "./view.mjs";

const valuesOf = (form, tool) => Object.fromEntries(tool.fields.map((f) => [f.id, form.elements[f.id].value]));

/** The page has a place for headline, drawing and the rest; the chat window has one box for all. Every value is escaped in view.mjs. */
function painter(root, scene, put, picture) {
  const [say, pic, out] = ["say", "pic", "out"].map((name) => root.querySelector(`[data-${name}]`));
  if (!pic) return (r) => { out.dataset.tone = r.tone; out.innerHTML = resultHtml(picture ? { ...r, picture: picture(r) } : r); };
  return (r, still) => {
    say.dataset.tone = r.tone;
    const head = sayHtml(r);
    if (say.innerHTML !== head) say.innerHTML = head; // read out only when it changes
    put(pic, scene(r.input, r, Math.max(300, Math.round(pic.clientWidth))), { still });
    out.innerHTML = restHtml(r);
  };
}

/**
 * root holds one form, the places for the result and one [data-table]. scene: draws the picture that can be moved,
 * put: shows it, hands: makes it move. picture: the same drawing as a still, for the chat window.
 * painted: called with the result after everything has been written anew. adapt: changes the result before that.
 * chosen(input): tells which values are the buyer's own choice, for the quote link.
 * Returns { show, last }: show(values) fills the form, last() is the current result.
 */
export function mountField(root, tool, { scene, put, hands, picture, painted, adapt = (r) => r, chosen = (input) => chosenIn(tool, input) } = {}) {
  const form = root.querySelector("form");
  const table = root.querySelector("[data-table]");
  const more = form.querySelector("details");
  const paint = painter(root, scene, put, picture);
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

  const update = (still = false) => {
    result = adapt(runTool(tool, valuesOf(form, tool)));
    result.quote.href = quoteLink(result.quote, chosen(result.input));
    tool.fields.filter((f) => !f.options).forEach((f) => comment(f, result.input[f.id]));
    const visible = new Set(shownFields(tool, result.input).map((f) => f.id));
    form.querySelectorAll("[data-f]").forEach((row) => { row.hidden = !visible.has(row.dataset.f); });
    if (more) more.hidden = !more.querySelector("[data-f]:not([hidden])");
    paint(result, still);
    table.innerHTML = tableHtml(result.table);
    painted?.(result);
  };

  const fill = (values) => {
    for (const [id, value] of Object.entries(values)) {
      if (form.elements[id] && value !== undefined && value !== null) form.elements[id].value = String(value);
    }
  };

  const changed = (still) => {
    update(still);
    if (!still) root.dispatchEvent(new CustomEvent("field-change", { detail: result }));
  };
  form.addEventListener("submit", (e) => e.preventDefault());
  form.addEventListener("input", (e) => {
    if (e.target.tagName === "SELECT") fill(follow(tool, e.target.name, valuesOf(form, tool)));
    changed(false);
  });
  if (scene) {
    hands(root, form, changed);
    let width = 0;
    new ResizeObserver(([{ contentRect }]) => {
      if (Math.abs(contentRect.width - width) < 2) return;
      width = contentRect.width;
      update(true);
    }).observe(root.querySelector("[data-pic]"));
  }
  update(true);
  return { show: (values) => { fill(values); update(); }, last: () => result };
}
