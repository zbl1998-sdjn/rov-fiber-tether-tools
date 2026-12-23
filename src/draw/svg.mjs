/** Small SVG helpers. Drawings are text, so the build, the browser, the chat window and the picture file share them. */
import { esc } from "../esc.mjs";

export const INK = "#0b192c";
export const INK_2 = "#3d4f63";
export const INK_3 = "#5b6d82";
export const HAIR = "#d5dee8";
export const STEEL = "#94a3b8";
export const GOOD = "#047857";
export const WARN = "#b45309";
export const BAD = "#b91c1c";
/** Everything in this blue can be moved or changed. */
export const LIVE = "#0369a1";
export const CABLE = "#eab308";
export const CABLE_EDGE = "#a16207";
export const FONT = "Inter, 'Inter Arial', Arial, sans-serif";
export const MONO = "'JetBrains Mono', ui-monospace, Consolas, monospace";

const attrs = (a) => Object.entries(a).filter(([, v]) => v !== undefined && v !== false).map(([k, v]) => ` ${k}="${esc(typeof v === "number" ? Number(v.toFixed(2)) : v)}"`).join("");

export const el = (tag, a = {}, inner = "") => `<${tag}${attrs(a)}>${inner}</${tag}>`;
export const rect = (x, y, width, height, a = {}) => el("rect", { x, y, width, height, ...a });
export const path = (d, a = {}) => el("path", { d: d.replace(/-?\d+\.\d{2,}/g, (n) => Number(n).toFixed(1)), fill: "none", ...a });
export const circle = (cx, cy, r, a = {}) => el("circle", { cx, cy, r, ...a });

export function text(x, y, words, { size = 13, weight = 400, fill = INK, anchor = "start", ...more } = {}) {
  return el("text", { x, y, "font-size": size, "font-weight": weight, fill, "text-anchor": anchor, ...more }, esc(words));
}
/** Numbers and order codes: every figure is equally wide. */
export const figure = (x, y, words, style = {}) => text(x, y, words, { size: 11, "font-family": MONO, ...style });
/** A soft edge, so that no line runs through the words. */
export const soft = (behind = "#fff") => ({ stroke: behind, "stroke-width": 5, "paint-order": "stroke", "stroke-linejoin": "round" });
/** Small heading of a zone. */
export const caps = (x, y, words, style = {}) => text(x, y, words, { size: 12.5, weight: 650, fill: INK_2, ...style });

export const svg = (width, height, label, inner, a = {}) =>
  el("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: `0 0 ${width} ${height}`, width, height, role: "group", "aria-label": label, "font-family": FONT, ...a }, inner);

/** Several drawings for one place. Each stays a picture of its own, so the page can set them below or beside each other. */
export const stack = (drawings) => drawings.join("");

/** About how wide a line of text is. Only used to decide whether a label fits. */
export const textWidth = (words, size) => String(words).length * size * 0.6;

/** A round mark with a sign in it, so that a state never depends on colour alone. */
export const mark = (x, y, tone) => {
  const [fill, sign] = { good: [GOOD, "✓"], warn: [WARN, "!"], bad: [BAD, "×"] }[tone];
  return circle(x, y, 9, { fill, stroke: "#fff", "stroke-width": 2 }) + text(x, y + 4.5, sign, { size: 13, weight: 700, fill: "#fff", anchor: "middle" });
};

/** Squared paper. */
export function paper(x, y, w, h, step = 14) {
  let d = "";
  for (let i = step; i < w; i += step) d += `M${x + i} ${y}v${h}`;
  for (let i = step; i < h; i += step) d += `M${x} ${y + i}h${w}`;
  return path(d, { stroke: "#edf2f7", "stroke-width": 1 });
}

/** Section lines at 45 degrees: the usual sign for cut material. */
export function hatch(x, y, w, h, { step = 8, stroke = STEEL } = {}) {
  let d = "";
  for (let c = step; c < w + h; c += step) {
    const [a, b] = [Math.max(0, c - h), Math.min(w, c)];
    d += `M${x + a} ${y + c - a}L${x + b} ${y + c - b}`;
  }
  return path(d, { stroke, "stroke-width": 1 });
}

const tip = (x, y, dx, dy) => (dx ? `M${x} ${y}l${dx * 9} -3v6z` : `M${x} ${y}l-3 ${dy * 9}h6z`);

/** Dimension line with arrows, lying or upright. The words stand in a gap of the line. */
export function dimension([x1, y1], [x2, y2], words, { stroke = INK_2, gap = textWidth(words, 11.5) / 2 + 6, size = 11.5 } = {}) {
  const lying = y1 === y2;
  const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2];
  const line = lying ? `M${x1} ${y1}H${mx - gap}M${mx + gap} ${y1}H${x2}` : `M${x1} ${y1}V${my - 11}M${x1} ${my + 11}V${y2}`;
  const tips = lying ? tip(x1, y1, 1, 0) + tip(x2, y2, -1, 0) : tip(x1, y1, 0, 1) + tip(x2, y2, 0, -1);
  return path(line, { stroke, "stroke-width": 1.2 }) + el("path", { d: tips, fill: stroke }) + (words ? figure(mx, my + 4, words, { size, weight: 600, fill: stroke, anchor: "middle" }) : "");
}

/** Number of a part, as on an assembly drawing. The same number stands in the parts list. */
export const balloon = (x, y, no) => circle(x, y, 9.5, { fill: "#fff", stroke: INK, "stroke-width": 1.3 }) + figure(x, y + 4, no, { weight: 700, anchor: "middle" });

/** The same drawing without its buttons and handles, for a picture file and for the chat window. */
export const still = (markup) => markup
  .replace(/<g data-(?:remove|bump)="[^"]*"[^>]*>.*?<\/g>/g, "")
  .replace(/ (?:data-(?!step|part)[\w-]+="[^"]*"|role="(?:button|slider)"|tabindex="0"|aria-(?!label)[\w-]+="[^"]*"|class="hand[^"]*")/g, "");
