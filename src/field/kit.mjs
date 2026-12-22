/**
 * Common ground of the field tools. A tool is one plain object: fields, presets and a pure run() function.
 * The web page, the in-chat form and the assistant tools are all made from that object.
 */
import { toKm } from "../units.mjs";

export const round = (v, digits = 1) => Number(Number(v).toFixed(digits));
export const thousands = (v) => Number(v).toLocaleString("en-US");
export const newtons = (n) => (n >= 9.95 ? `${thousands(Math.round(n))} N (${round(n / 9.80665, n < 98 ? 1 : 0)} kgf)` : `${round(n, 1)} N`);
/** Rows of a trait table as select options. */
export const optionsOf = (table) => Object.entries(table).map(([id, row]) => [id, row.name]);

const isShown = (field, values) => Object.entries(field.show ?? {}).every(([id, allowed]) => allowed.includes(values[id]));
export const shownFields = (tool, values) => tool.fields.filter((f) => isShown(f, values));

/** Values that a choice brings along, e.g. the battery of a vehicle type. */
export const presetFor = (tool, id, value) => tool.presets?.[id]?.[value] ?? {};

const asNumber = (field, raw) => (field.type === "length" ? toKm(raw) : Number(raw));

/** One value, made safe: an option from the list, or a number inside the limits. undefined when unusable. */
export function readValue(field, raw) {
  if (raw === undefined || raw === null || raw === "") return undefined;
  if (field.options) return field.options.some(([v]) => v === String(raw)) ? String(raw) : undefined;
  const n = asNumber(field, raw);
  if (!Number.isFinite(n)) return undefined;
  const inside = Math.min(field.max ?? Infinity, Math.max(field.min ?? 0, n));
  return field.step === 1 ? Math.round(inside) : inside;
}

/** Complete, valid input from anything: a form, a link or an assistant. Order: given value, preset, starting value. */
export function readInput(tool, given = {}) {
  const values = {};
  for (const f of tool.fields) values[f.id] = readValue(f, given[f.id]) ?? f.value;
  for (const [id, table] of Object.entries(tool.presets ?? {})) {
    for (const [target, preset] of Object.entries(table[values[id]] ?? {})) {
      const field = tool.fields.find((f) => f.id === target);
      if (readValue(field, given[target]) === undefined) values[target] = preset;
    }
  }
  return values;
}

/** Names of given values that could not be used, so an assistant can correct itself instead of getting a silent default. */
export function rejected(tool, given = {}) {
  return Object.keys(given).filter((id) => {
    const field = tool.fields.find((f) => f.id === id);
    if (!field) return true;
    const value = readValue(field, given[id]);
    return value === undefined || (!field.options && value !== (field.step === 1 ? Math.round(asNumber(field, given[id])) : asNumber(field, given[id])));
  });
}

export const runTool = (tool, given) => {
  const input = readInput(tool, given);
  return { input, ...tool.run(input) };
};

/** Link to the quote form. Empty values are left out. */
export function quoteHref(values) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(values)) if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  return `/quote/?${qs}`;
}
