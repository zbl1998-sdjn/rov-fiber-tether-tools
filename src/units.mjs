/**
 * Reads numbers the way buyers around the world write them, and shows metric values in US units.
 * Pure: used by the forms, the calculators, the server and the tests.
 */
import { down, up } from "./field/bands.mjs";

const KM_PER_UNIT = [
  [/^(?:kms?|kil[oó]m(?:eters?|etres?|ètres?|etros?)|км|公里|千米)$/i, 1],
  [/^(?:nmi|nautical miles?)$/i, 1.852],
  [/^(?:mi|miles?|millas?)$/i, 1.609344],
  [/^(?:ft|feet|foot|'|′)$/i, 0.0003048],
  [/^(?:yds?|yards?)$/i, 0.0009144],
  [/^(?:m|mtrs?|met(?:ers?|res?|ros?)|mètres?|м|米)$/i, 0.001],
];
const FRACTIONS = { "½": " 1/2", "¼": " 1/4", "¾": " 3/4", "⅓": " 1/3", "⅔": " 2/3" };

/** "7,5" and "7.5" are the same number. "8,000 ft" is eight thousand: only small units have thousands. */
function readNumber(raw, thousands) {
  const fraction = raw.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[1] ?? 0) + Number(fraction[2]) / Number(fraction[3]);
  if (/\s/.test(raw) && !/^\d{1,3}(?:\s+\d{3})+(?:[.,]\d+)?$/.test(raw)) return NaN;
  const s = raw.replace(/\s/g, "");
  if (thousands && /^[1-9]\d{0,2}([.,])\d{3}(?:\1\d{3})*$/.test(s)) return Number(s.replace(/[.,]/g, ""));
  if (/^\d{1,3}(,\d{3})+\.\d+$/.test(s)) return Number(s.replaceAll(",", ""));
  if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s)) return Number(s.replaceAll(".", "").replace(",", "."));
  return /^\d*(?:[.,]\d+)?$/.test(s) ? Number(s.replace(",", ".")) : NaN;
}

/**
 * Length in km. A number without a unit is km. NaN when it cannot be read: an unknown unit, a span ("5-7 miles")
 * or a word in front must never turn into a number that nobody wrote.
 */
export function toKm(text) {
  if (typeof text === "number") return Number.isFinite(text) && text >= 0 ? text : NaN;
  const written = String(text ?? "").replace(/[½¼¾⅓⅔]/g, (c) => FRACTIONS[c]).normalize("NFKC").trim();
  if (written.length > 120) return NaN;
  const m = written.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|[\d.,\s]*\d)\s*(.*)$/s);
  if (!m) return NaN;
  m[2] = m[2].replace(/\s+each$/i, "");
  const factor = m[2] ? KM_PER_UNIT.find(([re]) => re.test(m[2]))?.[1] : 1;
  const km = factor ? readNumber(m[1], factor < 0.01) * factor : NaN;
  return Number.isFinite(km) ? Number(km.toPrecision(15)) : NaN;
}

/** "1.25 miles" -> "2.012 km". Empty when the buyer wrote km already or nothing readable. */
export function kmNote(text) {
  const written = String(text ?? "");
  const km = toKm(written);
  return Number.isFinite(km) && /[^\d.,\s]/.test(written) && !/k(m|il[oó])|км|公里|千米/i.test(written) ? `${Number(km.toFixed(km < 0.1 ? 6 : 3))} km` : "";
}

export const miles = (km) => `${down(km / 1.609344, km < 0.2 ? 3 : 1)} miles`;
export const pounds = (g) => `${up(g / 453.59237, 2)} lb`;
export const inches = (mm) => up(mm / 25.4, 2);

/** Optical power: 0 dBm is 1 mW. */
const validPower = (x) => (typeof x === "number" || typeof x === "string" && x.trim() !== "") && Number.isFinite(Number(x));
export function toMw(dbm) {
  const mw = validPower(dbm) ? 10 ** (dbm / 10) : NaN;
  return mw > 0 && Number.isFinite(mw) ? mw : NaN;
}
export const toDbm = (mw) => validPower(mw) && mw > 0 ? 10 * Math.log10(mw) : NaN;
