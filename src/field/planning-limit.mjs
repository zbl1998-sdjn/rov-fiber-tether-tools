// Corning AN7080, p. 2: 1/5 of proof stress for long service.
// https://www.corning.com/media/worldwide/coc/documents/Fiber/application-notes/AN7080.pdf
// Use the minimum glass diameter in data/fiber-spec.json. Assume all straight
// axial load reaches the glass. Neither aramid load sharing nor a working load
// follows from the listed pull force. No allowance here for bends or shocks.
const GLASS_N = (100000 * 6894.757293168 / 5) * Math.PI * (124.3e-6 / 2) ** 2;

export function planningLimitN(tensileN) {
  if (!Number.isFinite(Number(tensileN)) || !(tensileN > 0)) return 0;
  return Math.floor(Math.min(Number(tensileN), GLASS_N) * 100) / 100;
}
