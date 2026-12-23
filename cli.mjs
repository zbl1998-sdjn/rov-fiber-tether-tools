#!/usr/bin/env node
/** node cli.mjs battery-range vehicle=husky routeKm=3 [--json] */
import { FIELD_TOOLS, calculate, fieldTool } from "./index.mjs";
import { resultText } from "./src/field/view.mjs";

const [id, ...rest] = process.argv.slice(2);

function help(tool) {
  const lines = tool.fields.map((f) => {
    const allowed = f.options ? f.options.map(([v]) => v).join(" | ") : `number from ${f.min ?? 0}${f.max === undefined ? "" : ` to ${f.max}`}`;
    return `  ${f.id.padEnd(12)} ${f.label}\n${" ".repeat(15)}${allowed} (start: ${f.value})`;
  });
  return `${tool.title}\n${lines.join("\n")}`;
}

function main() {
  const tool = fieldTool(id);
  if (!tool) {
    console.log(`Usage: node cli.mjs <calculator> name=value ... [--json | --help]\n\n${FIELD_TOOLS.map((t) => `  ${t.id.padEnd(14)} ${t.title}`).join("\n")}`);
    return id && id !== "--help" ? 1 : 0;
  }
  if (rest.includes("--help")) {
    console.log(help(tool));
    return 0;
  }
  const values = Object.fromEntries(rest.filter((a) => a.includes("=")).map((a) => [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)]));
  try {
    const result = calculate(id, values);
    console.log(rest.includes("--json") ? JSON.stringify({ input: result.input, assumed: result.assumed, headline: result.headline, ...result.data }, null, 2) : `${resultText(tool, result)}\n\nAssumed, because you did not give it: ${Object.entries(result.assumed).map(([k, v]) => `${k}=${v}`).join(", ") || "nothing"}`);
    return 0;
  } catch (error) {
    console.error(error.message);
    return 1;
  }
}

process.exitCode = main();
