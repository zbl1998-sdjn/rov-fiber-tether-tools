/** Form and result of a field tool as HTML text. Used by the build (page and chat window) and by the browser. */
import { esc } from "../esc.mjs";
import { TEXT_LIMIT, shownFields } from "./kit.mjs";
import { labelParts } from "./label.mjs";

function control(f, value) {
  if (f.options) return `<select name="${f.id}">${f.options.map(([v, label]) => `<option value="${esc(v)}"${v === value ? " selected" : ""}>${esc(label)}</option>`).join("")}</select>`;
  if (f.type === "text") return `<input type="text" name="${f.id}" value="${esc(value)}" maxlength="${TEXT_LIMIT}" placeholder="${esc(f.hint ?? "")}">`;
  if (f.type === "length") return `<input type="text" name="${f.id}" value="${esc(value)}" maxlength="24" placeholder="e.g. 7.5, or 5 miles">`;
  return `<input type="number" inputmode="decimal" name="${f.id}" value="${esc(value)}" min="${f.min ?? 0}"${f.max === undefined ? "" : ` max="${f.max}"`} step="${f.step ?? "any"}">`;
}

/** One value per row: its name, a hint in small letters, the box and the unit in the box. */
function row(f, value, shown) {
  const { name, unit, hint } = f.options ? { name: f.label } : labelParts(f.label);
  const box = unit ? `<span class="in-unit" style="--unit:${unit.length}">${control(f, value)}<i>${esc(unit)}</i></span>` : control(f, value);
  return `<label class="field-row${f.options || f.type === "text" ? " is-wide" : ""}" data-f="${f.id}"${shown ? "" : " hidden"}><span>${esc(name)}${hint ? ` <small>${esc(hint)}</small>` : ""}</span><small data-remark hidden></small>${box}</label>`;
}

export function formHtml(tool, values) {
  const shown = new Set(shownFields(tool, values).map((f) => f.id));
  const grid = (fields) => `<div class="ft-grid">${fields.map((f) => row(f, values[f.id], shown.has(f.id))).join("")}</div>`;
  const rest = tool.fields.filter((f) => f.more);
  return `${grid(tool.fields.filter((f) => !f.more))}${rest.length ? `<details class="cp-more"><summary>More values</summary>${grid(rest)}</details>` : ""}`;
}

/** A short value such as "10 km" or an order code stays on one line. */
const CODE = /^OPYR-[A-Z0-9-]+$/;
export const noBreak = (words) => (words.length < 11 || CODE.test(words) ? ' class="nb"' : "");

const kpi = ([label, value]) => `<div class="kpi"><span class="kpi-label">${esc(label)}</span><strong class="num${CODE.test(value) ? " nb" : ""}">${esc(value)}</strong></div>`;

/** The answer in one line. level: heading level, 2 where the tool has a page of its own. */
export const sayHtml = (r, level = 2) => `<h${level} class="ft-head">${esc(r.headline)}</h${level}>${r.lead ? `<p class="ft-lead">${esc(r.lead)}</p>` : ""}`;

/** Numbers, what to do next, where it comes from, and the way to a quote. A figure marked with a third value stands in the drawing already. */
export function restHtml(r) {
  const boxes = r.kpis.filter(([, , drawn]) => !(drawn && r.picture));
  return `${boxes.length ? `<div class="kpi-row kpis">${boxes.map(kpi).join("")}</div>` : ""}
    ${r.steps.length ? `<ul class="check-list">${r.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : ""}
    <p class="small muted note">${esc(r.note)}${r.source ? ` <a href="${esc(r.source)}" target="_blank" rel="noopener">Data sheet</a>` : ""}</p>
    <div class="tool-actions btns"><a class="btn btn--kevlar cta" data-cta="quote" data-field-quote href="${esc(r.quote.href)}">${esc(r.quote.label)} →</a><button class="btn btn-outline btn-sm ghost" type="button" data-field-copy>Copy the result</button></div>`;
}

/** Everything in one column, for the chat window and the page on GitHub. */
export const resultHtml = (r, level = 3) => `<div role="status">${sayHtml(r, level)}</div>
    ${r.picture ? `<div class="chart">${r.picture}</div>` : ""}
    ${restHtml(r)}`;

export function tableHtml(table) {
  if (!table) return "";
  return `<div class="table-wrap"><table class="fit-table"><thead><tr>${table.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
    <tbody>${table.rows.map((cells) => `<tr>${cells.map((c, i) => `<td${noBreak(String(c))}>${i ? esc(c) : `<strong>${esc(c)}</strong>`}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

/** Plain text of question and answer, for an email or a job sheet. */
export function resultText(tool, r) {
  const asked = shownFields(tool, r.input).map((f) => `${f.label}: ${f.options ? f.options.find(([v]) => v === r.input[f.id])[1] : r.input[f.id]}`);
  const table = r.table ? [r.table.head.join(" | "), ...r.table.rows.map((cells) => cells.join(" | "))] : [];
  return [`${tool.title} (fiberopticlinks.com)`, ...asked, "", r.headline, r.lead, ...r.kpis.map(([name, value]) => `${name}: ${value}`), ...r.steps.map((s) => `- ${s}`), ...table, r.note].filter((line) => line !== undefined).join("\n");
}
