/** Everything the calculators can do, for use in your own program. */
import { FIELD_TOOLS, fieldTool } from "./src/field/index.mjs";
import { rejected, runTool } from "./src/field/kit.mjs";

export { FIELD_TOOLS, fieldTool } from "./src/field/index.mjs";
export { calculateLinkBudget, calculateSubseaBuoyancy } from "./src/calc-core.mjs";
export { pullAlong, pullAt, pullTerms, reachFor } from "./src/field/route-pull.mjs";
export { energyPlan, longestKm, rangePower, waterPower, wheelPower } from "./src/field/battery-range.mjs";

/**
 * Runs one calculator. Values that you leave out get the starting value or the figures of the chosen model.
 * Throws when the calculator or a value is unknown, instead of guessing.
 */
export function calculate(id, values = {}) {
  const tool = fieldTool(id);
  if (!tool) throw new Error(`Unknown calculator "${id}". Use one of: ${FIELD_TOOLS.map((t) => t.id).join(", ")}`);
  const wrong = rejected(tool, values);
  if (wrong.length) throw new Error(`Cannot use: ${wrong.join(", ")}. Run "node cli.mjs ${id} --help" for the allowed values.`);
  return runTool(tool, values);
}
