/** Everything the calculators can do, for use in your own program. */
import { FIELD_TOOLS, fieldTool } from "./src/field/index.mjs";
import { assumedValues, missing, rejected, runTool } from "./src/field/kit.mjs";

export { FIELD_TOOLS, fieldTool } from "./src/field/index.mjs";
export { calculateLinkBudget, calculateSubseaBuoyancy } from "./src/calc-core.mjs";
export { laidTerms, pullAlong, pullAt, pullLeft, pullTerms, reachFor } from "./src/field/cable-pull.mjs";
export { energyPlan, longestKm, rangePower, waterPower, wheelPower } from "./src/field/battery-range.mjs";

/**
 * Runs one calculator. Values that you leave out get the starting value or the figures of the chosen model, and the
 * result lists them under "assumed". Throws when the calculator or a value is unknown, or when a value is missing
 * without which the answer would only describe our example (a distance, a vehicle, a reading).
 */
export function calculate(id, values = {}) {
  const tool = fieldTool(id);
  if (!tool) throw new Error(`Unknown calculator "${id}". Use one of: ${FIELD_TOOLS.map((t) => t.id).join(", ")}`);
  const wrong = rejected(tool, values);
  if (wrong.length) throw new Error(`Cannot use: ${wrong.join(", ")}. Run "node cli.mjs ${id} --help" for the allowed values.`);
  const absent = missing(tool, values);
  if (absent.length) throw new Error(`Missing: ${absent.join(", ")}. Run "node cli.mjs ${id} --help" for what they mean.`);
  const result = runTool(tool, values);
  return { ...result, assumed: assumedValues(tool, values, result.input) };
}
