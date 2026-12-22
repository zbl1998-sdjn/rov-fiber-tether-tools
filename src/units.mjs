/**
 * Reads numbers the way buyers around the world write them, and shows metric values in US units.
 * Pure: used by the forms, the calculators, the server and the tests.
 */
const KM_PER_UNIT = [
  [/^k/i, 1],
  [/^mi/i, 1.609344],
  [/^(ft|feet|foot|')/i, 0.0003048],
  [/^(yd|yard)/i, 0.0009144],
  [/^m/i, 0.001],
];

/** "7,5" and "7.5" are the same number. "8,000 ft" is eight thousand: only small units have thousands. */
function readNumber(raw, thousands) {
  const s = raw.replace(/\s/g, "");
  const last = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
  if (last < 0) return Number(s);
  const mixed = s.includes(",") && s.includes(".");
  if (!mixed && thousands && /^\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ""));
  return Number(`${s.slice(0, last).replace(/[.,]/g, "")}.${s.slice(last + 1)}`);
}

/** Length in km. A number without a unit is km. NaN when it cannot be read. */
export function toKm(text) {
  const m = String(text ?? "").trim().match(/^([\d.,\s]*\d)\s*([a-z']*)/i);
  if (!m) return NaN;
  const factor = m[2] ? KM_PER_UNIT.find(([re]) => re.test(m[2]))?.[1] : 1;
  return factor ? Number((readNumber(m[1], factor < 0.01) * factor).toFixed(3)) : NaN;
}

/** "1.25 miles" -> "2.012 km". Empty when the buyer wrote km already or nothing readable. */
export function kmNote(text) {
  const written = String(text ?? "");
  const km = toKm(written);
  return Number.isFinite(km) && /[a-z']/i.test(written) && !/k(m|ilo)/i.test(written) ? `${km} km` : "";
}

export const miles = (km) => `${Number((km / 1.609344).toFixed(1))} miles`;
export const pounds = (g) => `${Number((g / 453.59237).toFixed(1))} lb`;
export const inches = (mm) => Number((mm / 25.4).toFixed(1));
