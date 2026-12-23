/**
 * Common ground of the field tools. A tool is one plain object: fields, presets and a pure run() function.
 * The web page, the in-chat form and the assistant tools are all made from that object.
 */
import { kmNote, toKm } from "../units.mjs";

import { up, down } from "./bands.mjs";
const G = 9.80665;
/** Longest free text of a field, such as the model of a camera. */
export const TEXT_LIMIT = 80;
const NEWTONS_PER_LBF = 4.4482216152605;

export const round = (v, digits = 1) => Number(Number(v).toFixed(digits));
export const thousands = (v) => Number(v).toLocaleString("en-US");
export function newtons(n, rounding = up) {
  if (!Number.isFinite(n) || n > 1e9) return ">1 billion N";
  if (n < 10) return `${rounding(n, 2)} N`;
  return `${thousands(rounding(n, 0))} N (${thousands(rounding(n / G, n < 98 ? 1 : 0))} kgf, ${thousands(rounding(n / NEWTONS_PER_LBF, 0))} lbf)`;
}
/** A real minus sign. */
export const signed = (v) => String(v).replace("-", "−");
export const availableN = (n) => newtons(n, down);
/** Rows of a trait table as select options. */
export const optionsOf = (table) => Object.entries(table).map(([id, row]) => [id, row.name]);

export const isGiven = (raw) => raw !== undefined && raw !== null && String(raw).trim() !== "";

const isShown = (field, values) => Object.entries(field.show ?? {}).every(([id, allowed]) => allowed.includes(values[id]));
export const shownFields = (tool, values) => tool.fields.filter((f) => isShown(f, values));

/** Values that a choice brings along, e.g. the battery of a vehicle type. A row may depend on the other values. */
export function presetFor(tool, id, values) {
  const row = tool.presets?.[id]?.[values[id]] ?? {};
  return typeof row === "function" ? row(values) : row;
}

/** The same for a form, with what those values bring along in turn: route -> vehicle -> pull. */
export function follow(tool, id, values) {
  const own = presetFor(tool, id, values);
  return Object.keys(own).reduce((all, next) => ({ ...all, ...(tool.presets?.[next] && follow(tool, next, { ...values, ...all })) }), own);
}

const asNumber = (field, raw) => (field.type === "length" ? toKm(raw) : Number(raw));

/** One value, made safe: an option from the list, or a number inside the limits. undefined when unusable. */
export function readValue(field, raw) {
  if (field.type === "text") return String(raw ?? "").trim().slice(0, TEXT_LIMIT);
  if (!isGiven(raw) || !["string", "number"].includes(typeof raw)) return undefined;
  if (field.options) return field.options.some(([v]) => v === String(raw)) ? String(raw) : undefined;
  const n = asNumber(field, raw);
  if (!Number.isFinite(n)) return undefined;
  const inside = Math.min(field.max ?? Infinity, Math.max(field.min ?? 0, n));
  return field.step === 1 ? Math.round(inside) : inside;
}

/** A value that only makes sense with one choice implies that choice: a cable diameter means "my own cable". */
function implied(tool, input) {
  const out = {};
  for (const f of tool.fields.filter((one) => isGiven(input[one.id]))) {
    for (const [control, allowed] of Object.entries(f.show ?? {})) {
      if (allowed.length === 1 && !isGiven(input[control]) && !tool.fields.find((o) => o.id === control).must) [out[control]] = allowed;
    }
  }
  return out;
}

/** What was said, plus what follows from it. A form gives every value, so nothing is added there. */
function complete(tool, input) {
  const all = { ...implied(tool, input), ...input };
  return { ...tool.complete?.(all), ...all };
}

/** Complete, valid input from anything: a form, a link or an assistant. Order: given value, preset, starting value. */
export function readInput(tool, input = {}) {
  const asked = complete(tool, input);
  const values = {};
  for (const f of tool.fields) values[f.id] = readValue(f, asked[f.id]) ?? f.value;
  for (const id of Object.keys(tool.presets ?? {})) {
    for (const [target, preset] of Object.entries(presetFor(tool, id, values))) {
      if (readValue(tool.fields.find((f) => f.id === target), asked[target]) === undefined) values[target] = preset;
    }
  }
  return values;
}

const isUsedAsGiven = (field, raw, value) => value !== undefined && (Boolean(field.options) || field.type === "text" || value === (field.step === 1 ? Math.round(asNumber(field, raw)) : asNumber(field, raw)));

/** Names of given values that could not be used, so an assistant can correct itself instead of getting a silent default. */
export function rejected(tool, input = {}) {
  return Object.keys(input).filter((id) => {
    const field = tool.fields.find((f) => f.id === id);
    if (!field) return true;
    const raw = input[id];
    return isGiven(raw) && (!isUsedAsGiven(field, raw, readValue(field, raw)) || field.step === 1 && !Number.isInteger(Number(raw)));
  });
}

/** Values without which the answer would rest on our example: an assistant has to ask for them. */
export function missing(tool, input = {}) {
  const asked = complete(tool, input);
  const values = readInput(tool, input);
  return shownFields(tool, values).filter((f) => (typeof f.must === "function" ? f.must(values) : f.must) && !isGiven(asked[f.id])).map((f) => f.id);
}

/** Values that were used although nobody gave them: { bends: 4, ... }. */
export const assumedValues = (tool, input, values) => Object.fromEntries(shownFields(tool, values).filter((f) => f.type !== "text" && !isGiven(input[f.id])).map((f) => [f.id, values[f.id]]));

/** What to say next to a field of a form: a converted length, or why another number was used. "" when all is well. */
export function remark(field, raw, used) {
  if (field.options || field.type === "text" || (field.value === "" && !isGiven(raw))) return { text: "", bad: false };
  if (used === "") return { text: "No number we can read. Not counted.", bad: true };
  if (readValue(field, raw) === undefined) return { text: `No number we can read. Calculated with ${thousands(used)}.`, bad: true };
  if (!isUsedAsGiven(field, raw, used)) return { text: `From ${thousands(field.min ?? 0)} to ${thousands(field.max)}. Calculated with ${thousands(used)}.`, bad: true };
  if (field.step === 1 && used !== Number(raw)) return { text: `Calculated with ${thousands(used)}.`, bad: true };
  return { text: field.type === "length" ? kmNote(raw) : "", bad: false };
}

/**
 * The quote link with what the buyer has really chosen. Starting values nobody touched stay out.
 * quote.use: [[field, words]] about the job. quote.only: { link parameter: field it comes from }.
 */
export function quoteLink({ href, use = [], only = {} }, isChosen) {
  const [path, query = ""] = href.split("?");
  const qs = new URLSearchParams(query);
  for (const [key, field] of Object.entries(only)) if (!isChosen(field)) qs.delete(key);
  const words = use.filter(([field]) => isChosen(field)).map(([, text]) => text);
  if (words.length) qs.set("use", words.join(", "));
  return `${path}?${qs}`;
}

/** In a form: chosen is what differs from the value the tool opens with. */
export const chosenIn = (tool, input) => (id) => String(input[id]) !== String(tool.fields.find((f) => f.id === id).value);

export const runTool = (tool, input) => {
  const values = readInput(tool, input);
  return { input: values, ...tool.run(values) };
};

/** Link to the quote form. Empty values are left out. */
export function quoteHref(values) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(values)) if (isGiven(v)) qs.set(k, String(v));
  return `/quote/?${qs}`;
}
