/** Form and result of a field tool as HTML text. Used by the build (page and chat window) and by the browser. */
import { esc } from "../esc.mjs";
import { shownFields } from "./kit.mjs";

function control(f, value) {
  if (f.options) return `<select name="${f.id}">${f.options.map(([v, label]) => `<option value="${esc(v)}"${v === value ? " selected" : ""}>${esc(label)}</option>`).join("")}</select>`;
  if (f.type === "length") return `<input type="text" name="${f.id}" value="${esc(value)}" maxlength="24" placeholder="e.g. 7.5, or 5 miles">`;
  return `<input type="number" inputmode="decimal" name="${f.id}" value="${esc(value)}" min="${f.min ?? 0}"${f.max === undefined ? "" : ` max="${f.max}"`} step="${f.step ?? "any"}">`;
}

export function formHtml(tool, values) {
  const shown = new Set(shownFields(tool, values).map((f) => f.id));
  const row = (f) => `<label class="field-row" data-f="${f.id}"${shown.has(f.id) ? "" : " hidden"}><span>${esc(f.label)}</span><small data-remark hidden></small>${control(f, values[f.id])}</label>`;
  const grid = (fields) => `<div class="ft-grid">${fields.map(row).join("")}</div>`;
  const rest = tool.fields.filter((f) => f.more);
  return `${grid(tool.fields.filter((f) => !f.more))}${rest.length ? `<details class="cp-more"${tool.foldRest ? "" : " open"}><summary>More values</summary>${grid(rest)}</details>` : ""}`;
}

const kpi = ([label, value]) => `<div class="kpi"><span class="kpi-label">${esc(label)}</span><strong class="num">${esc(value)}</strong></div>`;

/** Everything next to the form. The comparison table is wider and has its own place below. */
export function resultHtml(r) {
  return `<div role="status"><h3 class="ft-head">${esc(r.headline)}</h3></div>
    ${r.lead ? `<p class="ft-lead">${esc(r.lead)}</p>` : ""}
    ${r.kpis.length ? `<div class="kpi-row kpis">${r.kpis.map(kpi).join("")}</div>` : ""}
    ${r.steps.length ? `<ul class="check-list">${r.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : ""}
    <p class="small muted note">${esc(r.note)}${r.source ? ` <a href="${esc(r.source)}" target="_blank" rel="noopener">Data sheet</a>` : ""}</p>
    <div class="tool-actions btns"><a class="btn btn--kevlar cta" data-cta="quote" data-field-quote href="${esc(r.quote.href)}">${esc(r.quote.label)} →</a><button class="btn btn-outline btn-sm ghost" type="button" data-field-copy>Copy the result</button></div>`;
}

export function tableHtml(table) {
  if (!table) return "";
  return `<div class="table-wrap"><table class="stack-table"><thead><tr>${table.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
    <tbody>${table.rows.map((row) => `<tr>${row.map((c, i) => `<td data-label="${esc(table.head[i])}">${i ? esc(c) : `<strong>${esc(c)}</strong>`}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

/** Plain text of question and answer, for an email or a job sheet. */
export function resultText(tool, r) {
  const asked = shownFields(tool, r.input).map((f) => `${f.label}: ${f.options ? f.options.find(([v]) => v === r.input[f.id])[1] : r.input[f.id]}`);
  const table = r.table ? [r.table.head.join(" | "), ...r.table.rows.map((row) => row.join(" | "))] : [];
  return [`${tool.title} (fiberopticlinks.com)`, ...asked, "", r.headline, r.lead, ...r.kpis.map((k) => k.join(": ")), ...r.steps.map((s) => `- ${s}`), ...table, r.note].filter((line) => line !== undefined).join("\n");
}
