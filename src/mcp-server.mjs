/**
 * The calculators as a Model Context Protocol server. One JSON-RPC message in, one answer out, no network, no files.
 * Names, descriptions, limits and answers all come from the same objects as the command line and the web page.
 */
import { FIELD_TOOLS, calculate } from "../index.mjs";
import { TEXT_LIMIT } from "./field/kit.mjs";

export const PROTOCOLS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const INFO = { name: "rov-fiber-tether-tools", title: "Fiber tether calculators", version: "1.3.0" };
const ERROR = { parse: -32700, request: -32600, method: -32601, params: -32602 };

function property(field) {
  if (field.options) return { type: "string", enum: field.options.map(([v]) => v), description: `${field.label}: ${field.options.map(([v, label]) => (v === label ? v : `${v} = ${label}`)).join("; ")}` };
  if (field.type === "text") return { type: "string", maxLength: TEXT_LIMIT, description: field.label };
  const label = field.type === "length" ? `${field.label.replace(/ \(.*\)$/, " in km")}. Convert miles or feet` : field.label;
  return { type: field.step === 1 ? "integer" : "number", minimum: field.min ?? 0, ...(field.max !== undefined && { maximum: field.max }), description: label };
}

export const TOOLS = FIELD_TOOLS.map((tool) => ({
  name: tool.mcp,
  title: tool.title,
  description: `${tool.ai} Leave out what the person did not say: the reply lists it under "assumed", so tell the person, or ask.`,
  inputSchema: {
    type: "object",
    properties: Object.fromEntries(tool.fields.map((f) => [f.id, property(f)])),
    required: tool.fields.filter((f) => f.must === true && !f.show).map((f) => f.id),
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
}));

function answer(tool, args) {
  const { input, assumed, headline, lead, kpis, steps, note, data } = calculate(tool.id, args);
  return { result: headline, ...(lead && { test: lead }), figures: Object.fromEntries(kpis), nextSteps: steps, note, input, assumed, data };
}

/** A value that cannot be used is an answer for the assistant to act on, not a failure of the protocol. */
function call({ name, arguments: args = {} } = {}) {
  const tool = FIELD_TOOLS.find((t) => t.mcp === name);
  if (!tool) return { error: { code: ERROR.params, message: `Unknown tool: ${name}` } };
  if (typeof args !== "object" || args === null || Array.isArray(args)) return { error: { code: ERROR.params, message: "arguments must be an object" } };
  try {
    return { result: { content: [{ type: "text", text: JSON.stringify(answer(tool, args), null, 2) }] } };
  } catch (error) {
    return { result: { content: [{ type: "text", text: error.message.replace(/ Run "node cli\.mjs.*$/, "") }], isError: true } };
  }
}

const METHODS = {
  initialize: (params) => ({
    result: {
      protocolVersion: PROTOCOLS.includes(params?.protocolVersion) ? params.protocolVersion : PROTOCOLS[0],
      capabilities: { tools: {} },
      serverInfo: INFO,
      instructions: "Planning calculators for ROVs, pipe crawlers and ground robots on a fiber tether. The results are estimates. Tell the person which values were assumed. For civilian work only.",
    },
  }),
  ping: () => ({ result: {} }),
  "tools/list": () => ({ result: { tools: TOOLS } }),
  "tools/call": call,
};

/** Answer to one message, or undefined when none is due (a notification). */
export function handle(message) {
  const reply = (body, id = null) => ({ jsonrpc: "2.0", id, ...body });
  if (typeof message !== "object" || message === null || Array.isArray(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    return reply({ error: { code: ERROR.request, message: "Not a JSON-RPC 2.0 request" } });
  }
  if (message.id === undefined || message.id === null) return undefined;
  const method = Object.hasOwn(METHODS, message.method) ? METHODS[message.method] : undefined;
  return reply(method ? method(message.params) : { error: { code: ERROR.method, message: `Unknown method: ${message.method}` } }, message.id);
}

/** The same for one line of text. */
export function handleLine(line) {
  try {
    return handle(JSON.parse(line));
  } catch {
    return { jsonrpc: "2.0", id: null, error: { code: ERROR.parse, message: "Not valid JSON" } }; // the client learns of it here
  }
}
