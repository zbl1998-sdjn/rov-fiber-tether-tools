/** No picture, no link, or it drops out: the most likely cause first, with the test that proves it. */
import { UNITS } from "./traits.mjs";
import { CAUSES, NOTHING_FOUND } from "./fault-rules.mjs";
import { optionsOf, quoteHref } from "./kit.mjs";

const SHOWN = 4;

/** Every cause whose conditions all fit, best explanation first. */
export function likelyCauses(v) {
  const facts = { ...v, ours: UNITS[v.unit].ours ? "yes" : "no" };
  const fits = (conditions) => Object.entries(conditions).every(([key, any]) => any.includes(facts[key]));
  const points = (c) => c.points + (c.more && fits(c.more.when) ? c.more.points : 0);
  const found = CAUSES.filter((c) => fits(c.when)).sort((a, b) => points(b) - points(a));
  return found.length ? found : [NOTHING_FOUND];
}

const named = (text, unit) => text.replaceAll("{power}", unit.power).replaceAll("{link}", unit.link).replaceAll("{volts}", unit.volts);

const PARTS = {
  spool: { label: "Get a quote for a spare spool", query: { series: "R", items: "microfiber-spool" } },
  pair: { label: "Get a quote for a spare pair", query: { series: "T", topside: "OPYR-T-B", vehicle: "OPYR-T-A", items: "fiber-transceiver" } },
  none: { label: "Ask us about this fault", query: { series: "OTHER" } },
};

function run(v) {
  const unit = UNITS[v.unit];
  const causes = likelyCauses(v);
  const [first, ...others] = causes;
  const part = PARTS[first.part ?? "none"];
  const pair = first.part !== "pair" || v.unit === "standard" ? {} : {
    mini: { topside: "OPYR-T-MINIB", vehicle: "OPYR-T-MINIA" },
    long: { topside: "OPYR-T-HD80", vehicle: "" },
  }[v.unit] ?? { topside: "", vehicle: "" };
  const spool = first.part === "spool" && v.when === "water" ? { series: "U", items: "aramid-tether-spool" } : {};
  const seen = `${unit.name}: power ${v.power}, link ${v.link}, problem ${v.problem}, when ${v.when}, test cord ${v.cord}`;
  return {
    tone: "warn",
    headline: first.cause,
    kpis: [],
    lead: `Test: ${named(first.test, unit)}`,
    steps: [...first.fix.map((t) => named(t, unit)), unit.tip],
    table: others.length ? { head: ["If that is not it", "Test"], rows: others.slice(0, SHOWN - 1).map((c) => [c.cause, named(c.test, unit)]) } : null,
    note: "Never look into a plug or a fiber end while a unit has power. The light is invisible.",
    quote: { label: part.label, href: quoteHref({ ...part.query, ...pair, ...spool, notes: `${seen}. Likely cause: ${first.cause}.`, ref: "tool:link-fault" }) },
    data: { causes: causes.slice(0, SHOWN).map((c) => ({ cause: c.cause, test: named(c.test, unit), fix: c.fix.map((t) => named(t, unit)) })) },
  };
}

export const LINK_FAULT = {
  id: "link-fault",
  page: "/tools/fiber-link-troubleshooting/",
  mcp: "find_link_fault",
  title: "No picture or no link? Find the fault",
  lead: "Answer what you see on the units. You get the likely cause and one check to start with.",
  ai: "Use this when a fiber link, media converter or tethered robot has no link, no picture, no control, or drops out while moving, under water or under load. Returns the most likely cause first, a suggested check, and the fix. Works for our transceivers and for other brands. Ask for the lights on both units before you call it.",
  presets: {},
  fields: [
    { id: "unit", label: "Your units", options: optionsOf(UNITS), value: "standard" },
    { id: "power", label: "Power lights", options: [["both", "On at both ends"], ["one", "On at one end only"], ["none", "Off at both ends"]], value: "both", must: true },
    { id: "link", label: "Link light (SYC, FX or LINK)", options: [["off", "Off"], ["drops", "Goes on and off"], ["on", "On all the time"]], value: "off", must: true },
    { id: "problem", label: "What does not work?", options: [["all", "Everything stops"], ["picture", "No picture"], ["quality", "Picture freezes or breaks up"], ["control", "No control"], ["data", "Network data or program"]], value: "all" },
    { id: "when", label: "When does it happen?", options: [["always", "Always"], ["moving", "When the vehicle or the fiber moves"], ["water", "Only under water"], ["load", "When motors or lights start"], ["minutes", "After some minutes"], ["cameras", "Since we added a camera"], ["shortcord", "On the bench with a short cord"]], value: "always" },
    { id: "cord", label: "Test with a short cord and attenuator", options: [["untried", "Not tried yet"], ["works", "Works"], ["fails", "Does not work either"]], value: "untried" },
  ],
  run,
};
