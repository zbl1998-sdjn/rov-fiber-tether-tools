#!/usr/bin/env node
/** MCP server over standard input and output: one JSON message per line. Start it from your assistant's settings. */
import { createInterface } from "node:readline";
import { handleLine } from "./src/mcp-server.mjs";

for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  if (!line.trim()) continue;
  const reply = handleLine(line);
  if (reply) process.stdout.write(`${JSON.stringify(reply)}\n`);
}
