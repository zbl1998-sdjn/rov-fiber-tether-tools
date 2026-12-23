/** Catalog sizes used by the set recommender and the fit finder. Dimensions are the published maximums. */
export const SERIES_A_TABLE = [
  { km: 2, sku: "OPYR-A02", model: "2 km Core", weightG: 300, odMm: 82, lengthMm: 210, note: "0.25 mm G.657A2" },
  { km: 3, sku: "OPYR-A03-AR", model: "3 km Aramid", weightG: 600, odMm: 75, lengthMm: 205, note: "Aramid-reinforced Black ABS" },
  { km: 5, sku: "OPYR-A05", model: "5 km Core", weightG: 660, odMm: 108, lengthMm: 301, note: "0.25 mm G.657A2" },
  { km: 10, sku: "OPYR-A10", model: "10 km Core", weightG: 1000, odMm: 108, lengthMm: 301, note: "0.25 mm G.657A2" },
  { km: 15, sku: "OPYR-A15", model: "15 km Core", weightG: 1420, odMm: 140, lengthMm: 323, note: "0.25 mm G.657A2" },
  { km: 20, sku: "OPYR-A20", model: "20 km Core", weightG: 1700, odMm: 140, lengthMm: 323, note: "0.25 mm G.657A2" },
  { km: 25, sku: "OPYR-A25", model: "25 km Core", weightG: 2200, odMm: 140, lengthMm: 380, note: "0.25 mm G.657A2" },
  { km: 30, sku: "OPYR-A30", model: "30 km Core", weightG: 2400, odMm: 140, lengthMm: 380, note: "0.25 mm G.657A2" },
  { km: 40, sku: "OPYR-A40", model: "40 km Core", weightG: 3000, odMm: 140, lengthMm: 440, note: "0.25 mm G.657A2" },
  { km: 50, sku: "OPYR-A50", model: "50 km Core", weightG: 3860, odMm: 140, lengthMm: 476, note: "0.25 mm G.657A2" },
  { km: 60, sku: "OPYR-A60", model: "60 km Core", weightG: 4750, odMm: 162, lengthMm: 487, note: "0.25 mm G.657A2" },
];

// FO-SPEC-2025-028 includes the outlet on the 147 mm shell. The 156 mm
// drawing omits it. Allow another ~60 mm for the tube and cap (photo estimate).
const LONG_SHELL = { odMm: 156, lengthMm: 422, other: { odMm: 147, lengthMm: 416 } };

/** Black ABS shell, −40 to +85 °C. Same figures as data/spools.json. */
export const SERIES_R_TABLE = [
  { km: 1, sku: "OPYR-R01", weightG: 260, odMm: 88, lengthMm: 121 },
  { km: 2, sku: "OPYR-R02", weightG: 300, odMm: 88, lengthMm: 121 },
  { km: 3, sku: "OPYR-R03", weightG: 550, odMm: 121, lengthMm: 246 },
  { km: 5, sku: "OPYR-R05", weightG: 640, odMm: 121, lengthMm: 246 },
  { km: 10, sku: "OPYR-R10", weightG: 1100, odMm: 121, lengthMm: 246 },
  { km: 15, sku: "OPYR-R15", weightG: 1500, odMm: 121, lengthMm: 246 },
  { km: 20, sku: "OPYR-R20", weightG: 2060, odMm: 147, lengthMm: 276 },
  { km: 25, sku: "OPYR-R25", weightG: 2550, odMm: 147, lengthMm: 276 },
  { km: 30, sku: "OPYR-R30", weightG: 2850, odMm: 147, lengthMm: 276 },
  { km: 35, sku: "OPYR-R35", weightG: 3300, odMm: 147, lengthMm: 276 },
  { km: 40, sku: "OPYR-R40", weightG: 3800, ...LONG_SHELL },
  { km: 45, sku: "OPYR-R45", weightG: 4400, ...LONG_SHELL },
  { km: 50, sku: "OPYR-R50", weightG: 5000, ...LONG_SHELL },
  { km: 60, sku: "OPYR-R60", weightG: 5350, ...LONG_SHELL },
];

/** Lightweight black shell with a cone top; bracket from 10 km. Same figures as data/spools.json. */
export const SERIES_L_TABLE = [
  { km: 3, sku: "OPYR-L03", weightG: 369, odMm: 100, lengthMm: 250 },
  { km: 5, sku: "OPYR-L05", weightG: 489, odMm: 100, lengthMm: 250 },
  { km: 10, sku: "OPYR-L10", weightG: 910, odMm: 120, lengthMm: 330 },
  { km: 15, sku: "OPYR-L15", weightG: 1230, odMm: 120, lengthMm: 330 },
  { km: 20, sku: "OPYR-L20", weightG: 1765, odMm: 130, lengthMm: 360 },
  { km: 25, sku: "OPYR-L25", weightG: 2056, odMm: 130, lengthMm: 360 },
  { km: 30, sku: "OPYR-L30", weightG: 2400, odMm: 130, lengthMm: 360 },
  { km: 40, sku: "OPYR-L40", weightG: 3100, odMm: 160, lengthMm: 380 },
  { km: 50, sku: "OPYR-L50", weightG: 3700, odMm: 160, lengthMm: 380 },
];

export const SERIES_U_LENGTHS = { "0.50": [1, 3, 5, 10], "0.65": [5, 10, 20, 30] };

/** Only these two Series U envelopes are published; other lengths are confirmed per quote. */
export const SERIES_U_ENVELOPES = [
  { km: 10, sku: "OPYR-U10-50", sizeMm: [237, 180, 152] },
  { km: 20, sku: "OPYR-U20-65", sizeMm: [300, 277, 248] },
];

// Gray spool sheets, pp. 03–07 and carton table p. 09. Include tolerance
// for fit, and use the heavier carton figure when the two tables disagree.
export function fitWeightG(row) {
  if (!row.sku.startsWith("OPYR-A") || row.sku.endsWith("-AR")) return row.weightG;
  return Math.max(row.weightG + (row.km >= 50 ? 10 : 5), row.km === 40 ? 3100 : 0);
}

export function opticalLengthKm(row) {
  if (!row.sku.startsWith("OPYR-A") || row.sku.endsWith("-AR")) return row.km;
  return row.km + (row.km >= 50 ? 0.10 : 0.06);
}

const shellSize = (s) => `Φ${s.odMm} × ${s.lengthMm} mm`;
export const dims = (row) => [row, row.other].filter(Boolean).map(shellSize).join(" or ");

const within = (value, limit) => !(Number(limit) > 0) || value <= Number(limit);

/** Which catalog spools hold the length and fit the space and weight? Empty limits are ignored. */
export function findFittingSpools({ lengthKm = 0, maxOdMm = 0, maxLengthMm = 0, maxWeightG = 0 } = {}) {
  const checked = [...SERIES_A_TABLE, ...SERIES_L_TABLE, ...SERIES_R_TABLE].map((row) => {
    const problems = [];
    if (row.km < Number(lengthKm)) problems.push(`holds ${row.km} km`);
    const goesIn = (s) => within(s.odMm, maxOdMm) && within(s.lengthMm, maxLengthMm);
    const shells = [row, row.other].filter(Boolean);
    const shell = shells.find(goesIn) ?? row.other ?? row;
    if (!within(shell.odMm, maxOdMm)) problems.push(`${shell.odMm} mm diameter`);
    if (!within(shell.lengthMm, maxLengthMm)) problems.push(`${shell.lengthMm} mm long`);
    const fitG = fitWeightG(row);
    if (!within(fitG, maxWeightG)) problems.push(`${fitG.toLocaleString("en-US")} g${fitG > row.weightG ? " with tolerance" : ""}`);
    // Only one of two shells goes in: the buyer has to ask for that one.
    const onlyShell = !shells.every(goesIn) && goesIn(shell) ? shellSize(shell) : "";
    return { ...row, fitG, odMm: shell.odMm, lengthMm: shell.lengthMm, other: shell === row ? row.other : undefined, problems, onlyShell };
  });
  const fits = checked.filter((r) => !r.problems.length).sort((a, b) => a.km - b.km || a.weightG - b.weightG);
  const spaceOnly = checked.filter((r) => within(r.odMm, maxOdMm) && within(r.lengthMm, maxLengthMm) && within(r.fitG, maxWeightG));
  return { fits, longestInSpaceKm: spaceOnly.length ? Math.max(...spaceOnly.map((r) => r.km)) : 0, checked };
}
