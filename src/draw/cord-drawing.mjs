/** A patch cord with both plugs in their real colours, the sockets they go into, and a close look at how the end faces meet. */
import { PLUG_COLOURS, plugColour, plugParts } from "./plugs.mjs";
import { BAD, CABLE, CABLE_EDGE, INK, INK_2, INK_3, dimension, el, hatch, mark, paper, path, rect, svg, text } from "./svg.mjs";

const METAL = "#e2e8f0";
const EDGE = "#475569";
const W = 380;
const H = 268;
const Y = 58;

/** Jacket: line width, colour and edge. */
function look(jacket) {
  if (jacket.startsWith("0.9")) return [4, "#ffffff", "#94a3b8"];
  if (jacket.startsWith("Armored")) return [9, "#94a3b8", EDGE];
  if (jacket.startsWith("Waterproof")) return [9, "#1f2937", "#000000"];
  return [jacket.startsWith("2.0") ? 6 : 8, CABLE, CABLE_EDGE];
}

/** The body of each type, drawn from its tip at 0 to the right. A metal FC or ST plug wears its colour on the boot. */
const BODIES = {
  FC: () => rect(0, -4, 10, 8, { fill: METAL, stroke: EDGE }) + rect(10, -12, 20, 24, { rx: 3, fill: METAL, stroke: EDGE }) + path("M15 -12v24M20 -12v24M25 -12v24", { stroke: "#94a3b8" }),
  ST: () => rect(0, -4, 12, 8, { fill: METAL, stroke: EDGE }) + rect(12, -11, 18, 22, { rx: 6, fill: METAL, stroke: EDGE }) + path("M16 -11l8 10", { stroke: EDGE, "stroke-width": 2 }),
  SC: (c) => rect(0, -4, 6, 8, { fill: METAL, stroke: EDGE }) + rect(6, -12, 26, 24, { rx: 2, fill: c }) + rect(12, -12, 5, 24, { fill: "#fff", opacity: 0.35 }),
  LC: (c) => rect(0, -3, 6, 6, { fill: METAL, stroke: EDGE }) + rect(6, -8, 24, 16, { rx: 2, fill: c }) + path("M10 -8l14 -7", { stroke: c, "stroke-width": 3, "stroke-linecap": "round" }),
};

function plug(kind, x, turned) {
  const colour = plugColour(kind);
  const body = BODIES[plugParts(kind).type](colour) + path("M32 -7L58 -4V4L32 7Z", { fill: colour });
  return el("g", { transform: `translate(${x} ${Y})${turned ? " scale(-1 1)" : ""}` }, body);
}

function socket(polish, x) {
  const colour = PLUG_COLOURS[polish] ?? "#94a3b8";
  return rect(x, Y - 24, 26, 48, { rx: 3, fill: "#fff", stroke: colour, "stroke-width": 3.5, ...(polish === "any" && { "stroke-dasharray": "5 4" }) }) + rect(x + 8, Y - 7, 10, 14, { rx: 2, fill: colour });
}

const VIEW = { w: 176, h: 84, top: 128 };
const HALF = 25;
/** An APC end face is cut at 8 degrees (https://www.servethehome.com/apc-and-upc-in-fiber-connectors-and-why-this-matters/, read 2026-12-23). */
const SLANT = Math.tan((8 * Math.PI) / 180) * HALF;

/** Both glass ends from the side: flat on flat or 8° on 8° touch, a mixed pair leaves a gap. */
function faces(x, plugPolish, socketPolish) {
  const { w, h, top } = VIEW;
  const [cx, cy] = [x + w / 2, top + 36];
  const known = socketPolish !== "any";
  const [a, b] = [plugPolish === "APC" ? SLANT : 0, (known ? socketPolish : plugPolish) === "APC" ? SLANT : 0];
  const apart = a === b ? 0 : SLANT;
  const [left, right] = [cx - apart / 2 - 0.8, cx + apart / 2 + 0.8];
  const ferrule = (d, colour, dashed) => path(d, { fill: METAL, stroke: colour, "stroke-width": 1.8, ...(dashed && { "stroke-dasharray": "4 3", "fill-opacity": 0.5 }) });
  const glass = (from, to) => path(`M${from} ${cy}H${to}`, { stroke: CABLE, "stroke-width": 4 });
  const gap = apart ? path(`M${left + a} ${cy - HALF}L${right + b} ${cy - HALF}L${right - b} ${cy + HALF}L${left - a} ${cy + HALF}Z`, { fill: BAD, "fill-opacity": 0.75 }) : "";
  const words = apart ? "8° meets flat: air gap" : a ? "8° on 8°: they touch" : "Flat on flat: they touch";
  return rect(x, top, w, h, { rx: 3, fill: "#fff", stroke: apart ? BAD : "#cbd5e1", "stroke-width": apart ? 1.8 : 1.2 })
    + ferrule(`M${x + 12} ${cy - HALF}H${left + a}L${left - a} ${cy + HALF}H${x + 12}Z`, plugColour(`X/${plugPolish}`))
    + ferrule(`M${x + w - 12} ${cy - HALF}H${right + b}L${right - b} ${cy + HALF}H${x + w - 12}Z`, known ? PLUG_COLOURS[socketPolish] : INK_3, !known)
    + [cy - HALF + 1, cy + 6].map((y) => hatch(x + 13, y, w / 2 - 20, 18, { step: 7, stroke: "#c3cedb" }) + (known ? hatch(cx + 7, y, w / 2 - 20, 18, { step: 7, stroke: "#c3cedb" }) : "")).join("")
    + glass(x + 12, left) + glass(right, x + w - 12) + gap
    + text(x + w / 2, top + h - 8, known ? words : a ? "8° face: needs an 8° socket" : "Flat face: needs a flat socket", { size: 11.5, weight: 600, fill: apart ? BAD : INK_2, anchor: "middle" });
}

/** One plug, large, for a guide. */
export const plugPicture = (kind) => svg(150, 78, `${kind} plug`, el("g", { transform: `translate(8 ${39 - Y * 2}) scale(2)` }, plug(kind, 2, false)) + path("M124 39H150", { stroke: CABLE_EDGE, "stroke-width": 13 }) + path("M124 39H150", { stroke: CABLE, "stroke-width": 10 }), { role: "img" });

/** How two polished ends meet. */
export const facePicture = (a, b) => svg(VIEW.w + 4, VIEW.h + 4, `${a} on ${b}`, el("g", { transform: `translate(2 ${2 - VIEW.top})` }, faces(0, a, b)), { role: "img" });

const caption = (end, kind, polish, x, anchor) => text(x, Y + 44, `End ${end}: ${kind}`, { size: 14, weight: 700, anchor })
  + text(x, Y + 60, polish === "any" ? "socket not known" : `into ${polish === "APC" ? "an" : "a"} ${polish} socket`, { size: 12, fill: INK_2, anchor });

export function cordDrawing({ plugA, plugB, socketA, socketB, lengthM, jacket, problems }) {
  const [width, colour, edge] = look(jacket);
  const line = `M100 ${Y}C150 ${Y} 150 20 190 20S230 ${Y} 280 ${Y}`;
  const cord = path(line, { stroke: edge, "stroke-width": width + 2 }) + path(line, { stroke: colour, "stroke-width": width, ...(jacket.startsWith("Armored") && { "stroke-dasharray": "3 2" }) });
  const y = H - 30;
  const words = `${lengthM} m`;
  const inner = [
    paper(0, 0, W, H),
    socket(socketA, 4), socket(socketB, W - 30),
    cord,
    plug(plugA, 42, false), plug(plugB, W - 42, true),
    problems.a ? mark(36, Y - 32, "bad") : "", problems.b ? mark(W - 36, Y - 32, "bad") : "",
    caption("A", plugA, socketA, 4, "start"), caption("B", plugB, socketB, W - 4, "end"),
    faces(4, plugParts(plugA).polish, socketA), faces(W - 4 - VIEW.w, plugParts(plugB).polish, socketB),
    path(`M5 ${y - 8}v16M${W - 5} ${y - 8}v16`, { stroke: INK_3 }),
    dimension([5, y], [W - 5, y], words, { size: 13, stroke: INK }),
    text(W / 2, H - 6, jacket, { size: 12, fill: INK_2, anchor: "middle" }),
  ].join("");
  return svg(W, H, `Patch cord ${plugA} to ${plugB}, ${lengthM} m`, inner, { role: "img" });
}
