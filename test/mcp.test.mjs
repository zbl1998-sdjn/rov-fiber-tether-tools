import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FIELD_TOOLS, calculate } from "../index.mjs";
import { PROTOCOLS, TOOLS, handle, handleLine } from "../src/mcp-server.mjs";

const ask = (method, params, id = 1) => handle({ jsonrpc: "2.0", id, method, params });
const use = (name, args) => ask("tools/call", { name, arguments: args }).result;

test("start: a known protocol version is kept, an unknown one gets our newest", () => {
  assert.equal(ask("initialize", { protocolVersion: "2025-03-26" }).result.protocolVersion, "2025-03-26");
  assert.equal(ask("initialize", { protocolVersion: "1999-01-01" }).result.protocolVersion, PROTOCOLS[0]);
  for (const file of ["package.json", "gemini-extension.json"]) {
    const { version } = JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));
    assert.equal(ask("initialize", {}).result.serverInfo.version, version, file);
  }
});

test("list: every calculator is a tool with a description and a schema that names its fields", () => {
  const { tools } = ask("tools/list").result;
  assert.deepEqual(tools.map((t) => t.name), FIELD_TOOLS.map((t) => t.mcp));
  for (const [i, t] of TOOLS.entries()) {
    assert.ok(t.description.length > 100 && t.name.length <= 64);
    assert.deepEqual(Object.keys(t.inputSchema.properties), FIELD_TOOLS[i].fields.map((f) => f.id));
    assert.ok(t.inputSchema.required.every((id) => id in t.inputSchema.properties));
  }
});

test("call: same figures as the library, and assumed values are named", () => {
  const args = { vehicle: "husky", routeKm: 3 };
  const reply = JSON.parse(use("estimate_battery_range", args).content[0].text);
  const own = calculate("battery-range", args);
  assert.equal(reply.result, own.headline);
  assert.deepEqual(reply.data, JSON.parse(JSON.stringify(own.data)));
  assert.ok("speedMs" in reply.assumed && !("routeKm" in reply.assumed));
});

test("call: missing and wrong values come back as text that the assistant can act on", () => {
  const missing = use("estimate_battery_range", {});
  assert.ok(missing.isError && /Missing:.*vehicle/.test(missing.content[0].text) && !/node cli/.test(missing.content[0].text));
  const wrong = use("estimate_battery_range", { vehicle: "husky", routeKm: 3, slopePct: 900 });
  assert.ok(wrong.isError && /slopePct/.test(wrong.content[0].text));
});

test("protocol errors: unknown tool, unknown method, broken text, notifications", () => {
  assert.equal(ask("tools/call", { name: "nope" }).error.code, -32602);
  assert.equal(ask("tools/call", { name: TOOLS[0].name, arguments: [] }).error.code, -32602);
  assert.equal(ask("tools/call").error.code, -32602);
  assert.equal(ask("toString").error.code, -32601);
  assert.equal(handleLine("{oops").error.code, -32700);
  assert.equal(handle([]).error.code, -32600);
  assert.equal(handle({ jsonrpc: "2.0", method: "notifications/initialized" }), undefined);
});

test("the program answers over standard input and ends when the input ends", () => {
  const lines = [{ id: 1, method: "initialize", params: {} }, { method: "notifications/initialized" }, { id: 2, method: "tools/call", params: { name: "design_patch_cord", arguments: { plugA: "FC/UPC", plugB: "LC/UPC" } } }];
  const run = spawnSync(process.execPath, [fileURLToPath(new URL("../mcp.mjs", import.meta.url))], { input: lines.map((l) => JSON.stringify({ jsonrpc: "2.0", ...l })).join("\n"), encoding: "utf8", timeout: 20000, windowsHide: true });
  const replies = run.stdout.trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(run.status, 0);
  assert.equal(run.stderr, "");
  assert.deepEqual(replies.map((r) => r.id), [1, 2]);
  assert.ok(!replies[1].result.isError);
});
