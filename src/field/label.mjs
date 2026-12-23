/**
 * "Distance one way (km, or write miles)" -> name, unit and hint, so the unit can stand in the box next to the number.
 * Only units we know are taken out. Everything else in brackets stays part of the name.
 */
const UNITS = {
  km: "km", m: "m", mm: "mm", g: "g", kg: "kg", V: "V", W: "W", Wh: "Wh", h: "h", N: "N", "m/s": "m/s", "%": "%", dB: "dB", dBm: "dBm", "dB/km": "dB/km",
  kgf: "kgf", mW: "mW", "g/cm³": "g/cm³", "Mbit/s": "Mbit/s", "g per m": "g/m", "g per km": "g/km", degrees: "°", minutes: "min",
};

export function labelParts(label) {
  const found = label.match(/^(.*?) \(([^)]+)\)(?:, (.*))?$/);
  if (!found) return { name: label, unit: "", hint: "" };
  const [, name, inside, after = ""] = found;
  const [, unit, more = ""] = inside.match(/^([^,=]+?)(?:(?:,| =) (.*))?$/) ?? [];
  if (!Object.hasOwn(UNITS, unit)) return { name: label, unit: "", hint: "" };
  return { name, unit: UNITS[unit], hint: [more, after].filter(Boolean).join(", ") };
}
