/** All field tools. The order is the order in the chat window. */
import { FIBER_ORDER } from "./fiber-order.mjs";
import { ROUTE_PULL } from "./route-pull.mjs";
import { SIGNAL_MATCH } from "./signal-match.mjs";
import { PATCH_CORD } from "./patch-cord.mjs";
import { BATTERY_RANGE } from "./battery-range.mjs";
import { LINK_FAULT } from "./link-fault.mjs";
import { READING_CHECK } from "./reading-check.mjs";

export const FIELD_TOOLS = [FIBER_ORDER, ROUTE_PULL, SIGNAL_MATCH, PATCH_CORD, BATTERY_RANGE, LINK_FAULT, READING_CHECK];
export const fieldTool = (id) => FIELD_TOOLS.find((t) => t.id === id || t.mcp === id);
