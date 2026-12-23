/**
 * Reads numbers the way buyers around the world write them, and shows metric values in US units.
 * Pure: used by the forms, the calculators, the server and the tests.
 */
const KM_PER_UNIT = [
  [/^(km|kms|kil[oó]m[a-zèé]*|км|公里|千米)(?![a-z])/i, 1],
  [/^(nmi|nautical)/i, 1.852],
  [/^(mi|mile|miles|milla|millas)(?![a-z])/i, 1.609344],
  [/^(ft|feet|foot|'|′)/i, 0.0003048],
  [/^(yd|yds|yard|yards)(?![a-z])/i, 0.0009144],
  [/^(m|mtr|mtrs|met[a-zè]*|м|米)(?![a-z])/i, 0.001],
];
const FRACTIONS = { "½": " 1/2", "¼": " 1/4", "¾": " 3/4", "⅓": " 1/3", "⅔": " 2/3" };

/** "7,5" and "7.5" are the same number. "8,000 ft" is eight thousand: only small units have thousands. */
function readNumber(raw, thousands) {
  const fraction = raw.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[1] ?? 0) + Number(fraction[2]) / Number(fraction[3]);
  const s = raw.replace(/\s/g, "");
  const last = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
  if (last < 0) return Number(s);
  const mixed = s.includes(",") && s.includes(".");
  if (!mixed && thousands && /^\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ""));
  return Number(`${s.slice(0, last).replace(/[.,]/g, "")}.${s.slice(last + 1)}`);
}

/**
 * Length in km. A number without a unit is km. NaN when it cannot be read: an unknown unit, a span ("5-7 miles")
 * or a word in front must never turn into a number that nobody wrote.
 */
export function toKm(text) {
  const written = String(text ?? "").replace(/[½¼¾⅓⅔]/g, (c) => FRACTIONS[c]).normalize("NFKC").trim();
  const m = written.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|[\d.,\s]*\d)\s*(.*)$/s);
  if (!m) return NaN;
  const factor = m[2] ? KM_PER_UNIT.find(([re]) => re.test(m[2]))?.[1] : 1;
  const km = factor ? readNumber(m[1], factor < 0.01) * factor : NaN;
  return Number.isFinite(km) ? Number(km.toFixed(3)) : NaN;
}

/** "1.25 miles" -> "2.012 km". Empty when the buyer wrote km already or nothing readable. */
export function kmNote(text) {
  const written = String(text ?? "");
  const km = toKm(written);
  return Number.isFinite(km) && /[^\d.,\s]/.test(written) && !/k(m|ilo)|км|公里|千米/i.test(written) ? `${km} km` : "";
}

export const miles = (km) => `${Number((km / 1.609344).toFixed(1))} miles`;
export const pounds = (g) => `${Number((g / 453.59237).toFixed(1))} lb`;
export const inches = (mm) => Number((mm / 25.4).toFixed(1));

/** Optical power: 0 dBm is 1 mW. */
export const toMw = (dbm) => 10 ** (dbm / 10);
export const toDbm = (mw) => 10 * Math.log10(mw);
