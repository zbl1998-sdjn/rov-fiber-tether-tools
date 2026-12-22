import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FIELD_TOOLS, calculate, calculateLinkBudget, calculateSubseaBuoyancy, pullAlong, pullAt, pullTerms, waterPower, wheelPower } from "../index.mjs";
import { SENSORS, VEHICLES } from "../src/field/traits.mjs";

const near = (a, b, tolerance = 0.01) => assert.ok(Math.abs(a - b) <= Math.abs(b) * tolerance, `${a} is not close to ${b}`);

test("cable pull: published example with 750 ft and three bends of 90 degrees gives 8,007 lb", () => {
  // https://www.ecmweb.com/content/article/20896918/simple-calculations-for-cable-pulling
  const legs = [[10, 90], [75, 90], [635, 90], [30, 0]].map(([lengthM, bendDeg]) => ({ lengthM, bendDeg }));
  near(pullAlong(6.6 * 0.5 * 1.28, 0.5, legs), 8007);
});

test("cable pull: the closed formula equals many small steps", () => {
  const terms = pullTerms({ cable: { odMm: 5, gPerM: 50, wetG: null }, wet: false, friction: 0.35, speedMs: 0, lengthM: 1000, bends: 6, angleDeg: 90 });
  const steps = Array.from({ length: 10000 }, () => ({ lengthM: 0.1, bendDeg: 0.054 }));
  near(pullAt(terms, 1000), pullAlong(0.35 * 0.05 * 9.80665, 0.35, steps), 0.001);
});

test("battery: BlueROV2 light use, Jackal run time, Scout and Hunter distance as published by the makers", () => {
  const { bluerov2 } = VEHICLES;
  const hours = 231 / (waterPower(bluerov2) + bluerov2.onboardW);
  assert.ok(hours > 3.2 && hours <= 4);
  near(270 / (wheelPower({ massKg: 17, rolling: 0.08, slopePct: 0, speedMs: 1 }) + 40), 4, 0.1);
  const terms = { comeBack: "line", workMin: 0, keepPct: 0 };
  near(calculate("battery-range", { vehicle: "scout", ...terms }).data.maxOneWayKm, 15);
  near(calculate("battery-range", { vehicle: "hunter", ...terms }).data.maxOneWayKm, 22);
});

test("sensors: network load follows from packet size and packet rate in the manuals", () => {
  near((1248 * 753.58 * 8) / 1e6, SENSORS.vlp16.mbps, 0.07);
  near(((200000 / 96) * (96 * 14 + 36 + 42) * 8) / 1e6, SENSORS.mid360.mbps, 0.02);
});

test("light budget and cable weight", () => {
  const { margin1550, status } = calculateLinkBudget({ distanceKm: 20, connectors: 3, splices: 2, budgetDb: 18, profile: "otdr" });
  assert.deepEqual([margin1550, status], [13.2, "PASS"]);
  const cable = calculateSubseaBuoyancy({ variant: "0.50", lengthKm: 10 });
  assert.deepEqual([cable.airKg, cable.wetKg, cable.widthReductionPct], [2.48, 0.446, 93.4]);
});

test("the measured reels in data/ add up and are judged as normal", () => {
  const [head, ...rows] = readFileSync(new URL("../data/loss-measurements.csv", import.meta.url), "utf8").trim().split(/\r?\n/).map((l) => l.split(","));
  for (const row of rows) {
    const r = Object.fromEntries(head.map((h, i) => [h, row[i]]));
    near(r.total_loss_db / r.length_km, Number(r.loss_db_per_km), 0.01);
    const reading = calculate("reading-check", { fiber: "RAW", method: "loss", waves: r.wavelength_nm, lengthKm: Number(r.length_km), [`loss${r.wavelength_nm}`]: Number(r.total_loss_db), connectors: 0 });
    assert.equal(reading.data.finding, "good");
  }
});

test("every option and every limit gives a clean answer, wrong values are refused", () => {
  for (const tool of FIELD_TOOLS) {
    for (const f of tool.fields) {
      for (const v of f.options ? f.options.map(([id]) => id) : [f.min ?? 0, f.max].filter((n) => n !== undefined)) {
        const r = calculate(tool.id, { [f.id]: v });
        assert.ok(!/NaN|Infinity|undefined/.test(JSON.stringify({ ...r, input: undefined })), `${tool.id} ${f.id}=${v}`);
      }
    }
    assert.throws(() => calculate(tool.id, { nonsense: 1 }), /nonsense/);
  }
  assert.throws(() => calculate("battery-range", { routeKm: 900 }), /routeKm/);
  assert.throws(() => calculate("time-machine"), /Unknown calculator/);
});
