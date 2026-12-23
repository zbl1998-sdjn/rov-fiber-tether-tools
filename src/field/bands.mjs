/**
 * Three answers instead of one false exact number. Where nature or a data sheet leaves room, every tool works with
 * a cautious, a usual and a best-case value, and it decides on the cautious one.
 */
export const BANDS = ["cautious", "usual", "best"];
export const BAND_NAMES = { cautious: "Cautious", usual: "Usual", best: "Best case" };

/** work(band) for all three: { cautious, usual, best }. */
export const inBands = (work) => Object.fromEntries(BANDS.map((band) => [band, work(band)]));

/** Distances and reserves are rounded down, needs are rounded up: a number on the screen never promises more than the sum behind it. */
function directed(v, digits, round) {
  const scaled = v * 10 ** digits;
  const integer = Math.round(scaled);
  // Snap only machine noise, e.g. 2.3 * 100. A fixed epsilon hides real deficits.
  const near = Math.abs(scaled - integer) <= 16 * Number.EPSILON * Math.max(1, Math.abs(scaled));
  return (near ? integer : round(scaled)) / 10 ** digits || (Number.isNaN(scaled) ? NaN : 0);
}

export const down = (v, digits = 1) => directed(v, digits, Math.floor);
export const up = (v, digits = 1) => directed(v, digits, Math.ceil);
/** A distance as someone entered it, to the meter: 5 miles are 8.047 km. */
export const asKm = (km) => `${Number(Number(km).toFixed(3))} km`;
/** Kilometers, rounded down, with two decimals below one. */
export const kmDown = (km) => (Number.isFinite(km) ? down(km, km < 1 ? 2 : 1) : km);

/** How sure a planned distance is: "sure" | "likely" | "lucky" | "no". */
export const covers = (available, need) => available >= need || Math.abs(available - need) <= 16 * Number.EPSILON * Math.max(1, need);
export const certainty = (planned, { cautious, usual, best }) => (covers(cautious, planned) ? "sure" : covers(usual, planned) ? "likely" : covers(best, planned) ? "lucky" : "no");
