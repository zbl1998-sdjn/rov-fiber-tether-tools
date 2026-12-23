/** A patch cord with its own plug at each end. Says at once when a plug does not go into the equipment. */
import { cordDrawing } from "../draw/cord-drawing.mjs";
import { pairProblem, plugParts } from "../draw/plugs.mjs";
import { quoteHref } from "./kit.mjs";

const PLUGS = ["FC/UPC", "FC/APC", "LC/UPC", "LC/APC", "SC/UPC", "SC/APC", "ST/UPC"].map((p) => [p, p]);
const SOCKETS = [["any", "I do not know"], ["UPC", "Blue: UPC"], ["APC", "Green: APC"], ...PLUGS];
const JACKETS = ["0.9 mm white", "2.0 mm PVC", "2.0 mm LSZH", "3.0 mm PVC", "3.0 mm LSZH", "Armored 3.0 mm", "Waterproof outdoor"].map((j) => [j, j]);
/** Example allocation per UPC pair. Actual insertion loss depends on both faces. */
const DB_PER_PLUG = 0.3;

const itemOf = (jacket) => (jacket.startsWith("0.9") ? "0.9 mm patch cord" : jacket.startsWith("Armored") ? "Armored patch cord" : jacket.startsWith("Waterproof") ? "Waterproof patch cord" : "Patch cord");

function run(v) {
  const wrong = (plug, socket) => {
    if (socket === "any") return null;
    const type = plugParts(plug).type;
    if (socket.includes("/") && plugParts(socket).type !== type) {
      return { mates: false, text: `${plug} does not fit a ${socket} socket.` };
    }
    return pairProblem(plug, socket.includes("/") ? socket : `${type}/${socket}`);
  };
  const problems = { a: wrong(v.plugA, v.socketA), b: wrong(v.plugB, v.socketB) };
  const ends = Object.entries(problems).filter(([, p]) => p).map(([end]) => end.toUpperCase());
  const polish = [plugParts(v.plugA).polish, plugParts(v.plugB).polish];
  const allUpc = polish.every((p) => p === "UPC");
  // A color names the polish, not the connector family.
  const unknown = !v.socketA.includes("/") || !v.socketB.includes("/");
  const none = v.socketA === "any" || v.socketB === "any";
  return {
    tone: ends.length || unknown ? "warn" : "good",
    headline: ends.length ? `Wrong plug at end ${ends.join(" and ")}` : none ? `${v.plugA} to ${v.plugB}: now choose your sockets` : unknown ? "The colors match. Now choose the socket type" : `${v.plugA} to ${v.plugB}, ${v.lengthM} m`,
    picture: cordDrawing({ ...v, socketA: v.socketA.split("/").at(-1), socketB: v.socketB.split("/").at(-1), problems }),
    draw: { problems },
    kpis: [["Two connections, typical", allUpc && !ends.length && !unknown ? `About ${(DB_PER_PLUG * 2).toFixed(1)} dB` : "In your quote"], ["Jacket", v.jacket, true]],
    steps: [
      ...(ends.length ? [`${(problems.a ?? problems.b).text} Match the connector type and polish at each end.`] : []),
      ...(!ends.length && !unknown && polish[0] !== polish[1] ? ["This cord joins blue UPC equipment to green APC equipment."] : []),
      ...(unknown ? ["Confirm the socket type and polish at each end. Check the markings as well as the color."] : []),
    ],
    note: "Single-mode fiber. A color indicates polish only. Confirm the socket type separately when choosing by color. Allow up to 0.75 dB per connection for planning.",
    quote: {
      label: "Get a quote for this cord",
      href: quoteHref({ series: "ACC", connector: v.plugA, "p.connectorB": v.plugB, "p.item": itemOf(v.jacket), "p.cordLength": v.lengthM, "p.jacket": v.jacket, ref: "tool:patch-cord" }),
    },
    data: { plugA: v.plugA, plugB: v.plugB, mates: ends.length ? false : unknown ? null : true },
  };
}

export const PATCH_CORD = {
  id: "patch-cord",
  mcp: "design_patch_cord",
  page: "/tools/fiber-patch-cable-configurator/",
  title: "Build a patch cord",
  lead: "Choose the plug for each end. Wrong pairs are marked red.",
  ai: "Use this when someone needs a fiber patch cord or adapter cable, or asks whether two fiber plugs fit together (UPC with APC, FC with LC). Checks the plug at each end against the equipment and gives the order text.",
  fields: [
    { id: "plugA", label: "Plug at end A", options: PLUGS, value: "FC/UPC", must: true },
    { id: "plugB", label: "Plug at end B", options: PLUGS, value: "LC/UPC", must: true },
    { id: "socketA", label: "Socket it goes into, end A", options: SOCKETS, value: "any" },
    { id: "socketB", label: "Socket it goes into, end B", options: SOCKETS, value: "any" },
    { id: "lengthM", label: "Length (m)", min: 0.2, max: 1000, value: 3 },
    { id: "jacket", label: "Jacket", options: JACKETS, value: "3.0 mm PVC" },
  ],
  run,
};
