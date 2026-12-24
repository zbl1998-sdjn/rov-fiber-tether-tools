import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calculate } from "../index.mjs";

const read = (path) => readFileSync(new URL(`../blueos/${path}`, import.meta.url), "utf8");
const page = read("www/index.html");
const markup = page.slice(0, page.indexOf("<script>"));

test("the page needs nothing from the web: no script, style, font or picture is loaded", () => {
  assert.doesNotMatch(markup, /<(script|img|iframe)[^>]*\ssrc=|<link[^>]*href="(?!data:)|@import|url\(/i);
  assert.doesNotMatch(page, /\bfetch\(|XMLHttpRequest|sendBeacon/);
  assert.match(page, /<base href="https:\/\/www\.fiberopticlinks\.com\/" target="_blank">/);
});

test("the forms open with a vehicle and choices that exist", () => {
  const chosen = [...markup.matchAll(/<select name="(\w+)">(.*?)<\/select>/gs)].map(([, name, options]) => [name, /value="([^"]*)" selected/.exec(options)?.[1]]);
  assert.deepEqual(chosen.filter(([, value]) => value === undefined), []);
  assert.ok(chosen.some(([name, value]) => name === "vehicle" && value === "bluerov2"));
  assert.equal(calculate("battery-range", { vehicle: "bluerov2", routeKm: 1 }).headline, "The battery lasts for 1 km and back");
});

test("version and labels agree", () => {
  const { version, name } = JSON.parse(read("www/register_service"));
  const dockerfile = read("Dockerfile");
  assert.equal(name, "Tether Planner");
  assert.match(dockerfile, new RegExp(`LABEL version="${version.replaceAll(".", "\\.")}"`));
  for (const label of ["permissions", "authors", "company", "links", "tags"]) {
    const [, value] = new RegExp(`LABEL ${label}='([\\s\\S]*?)'\\n`).exec(dockerfile);
    assert.doesNotThrow(() => JSON.parse(value.replaceAll("\\\n", "\n")), label);
  }
});
