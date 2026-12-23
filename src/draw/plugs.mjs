/**
 * Optical plugs: their colours and whether they go into our parts.
 * Colours: single-mode PC/UPC blue, APC green (FOA colour code guide, https://www.thefoa.org/tech/ColCodes.htm, read 2026-12-23).
 */
export const PLUG_COLOURS = { UPC: "#2563eb", APC: "#15803d" };
const NO_PLUG = "#64748b";
const USUAL = "FC/UPC";

/** Our parts take FC plugs. The vehicle board that is built to order also comes with LC. */
const TAKES = { "OPYR-T-UUV": ["FC", "LC"] };

export const plugParts = (plug) => {
  const [type, polish = ""] = String(plug).split("/");
  return { type, polish };
};
export const plugColour = (plug) => PLUG_COLOURS[plugParts(plug).polish] ?? NO_PLUG;

/** What is wrong with this plug at one of our units, or null. No unit (the buyer's own converter): nothing to check. */
export function plugProblem(plug, unit) {
  if (!unit) return null;
  const { type, polish } = plugParts(plug);
  if (!polish) return { mates: true, short: "Splice it", text: `A bare pigtail has to be spliced before it goes into ${unit}.` };
  if (polish === "APC") return { mates: false, short: "Does not mate", text: `A green APC plug does not mate with a blue UPC one. Choose ${USUAL} at ${unit}, or add a patch cord ${USUAL} to ${plug}.` };
  const takes = TAKES[unit] ?? ["FC"];
  if (!takes.includes(type)) return { mates: false, short: "Does not fit", text: `${unit} takes ${takes.join(" or ")} plugs. Choose ${USUAL}, or add a patch cord ${USUAL} to ${plug}.` };
  return null;
}

/** Two plugs that meet in an adapter: they need the same polish, and an adapter for both types. */
export function pairProblem(a, b) {
  const one = plugParts(a);
  const two = plugParts(b);
  if (!one.polish || !two.polish) return null;
  if (one.polish !== two.polish) return { mates: false, text: "Green APC and blue UPC do not mate: the end faces are cut at different angles. Light is lost and the faces can be scratched." };
  return null;
}
