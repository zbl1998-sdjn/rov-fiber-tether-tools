import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FIELD_TOOLS, calculate, calculateLinkBudget, calculateSubseaBuoyancy, pullAlong, pullAt, pullTerms, waterPower, wheelPower } from "../index.mjs";
import { energyPlan } from "../src/field/battery-energy.mjs";
import { SENSORS, VEHICLES } from "../src/field/traits.mjs";

const near = (a, b, tolerance = 0.01) => assert.ok(Math.abs(a - b) <= Math.abs(b) * tolerance, `${a} is not close to ${b}`);

const LEAST = {
  "fiber-order": { place: "water", routeKm: 3 },
  "route-pull": { route: "water", lengthKm: 2, ownOdMm: 6, ownGPerM: 40, pullN: 100, cable: "copper-76", puller: "bluerov2" },
  "signal-match": {},
  "patch-cord": { plugA: "FC/UPC", plugB: "LC/UPC" },
  "battery-range": { vehicle: "bluerov2", routeKm: 2, runHours: 3, batteryWh: 500, knownW: 300, knownMs: 1.5, massKg: 40, driveW: 100 },
  "link-fault": { power: "both", link: "off" },
  "reading-check": { fiber: "U", lengthKm: 10, loss1310: 3.9, loss1550: 2.4, sent1310: -5, got1310: -9, sent1550: -5, got1550: -7, own1310: 0.4, own1550: 0.3 },
};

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
  const { bluerov2: v } = VEHICLES;
  const hours = (band) => 231 / (energyPlan({ ...v, vehicle: "bluerov2", cold: "warm", keepPct: 0,
    workMin: 0, currentMs: 0, comeBack: "line" }, band).driveW + v.onboardW);
  near(hours("best"), 231 / (390 / 27 + 50), 1e-12);
  near(hours("cautious"), 231 / (810 / 27 + 30 + 50), 1e-12);
  assert.ok(hours("best") > 3.2 && hours("best") <= 4);
  assert.equal(VEHICLES.jackal.runHours, 4);
  near(wheelPower({ massKg: 17, rolling: 0.05, slopePct: 0, speedMs: 1 }), 17 * 9.80665 * 0.25, 1e-12);
  const terms = { routeKm: 5, comeBack: "line", workMin: 0, keepPct: 0 };
  near(calculate("battery-range", { vehicle: "scout", ...terms }).data.maxOneWayKmBestCase, 15);
  near(calculate("battery-range", { vehicle: "scout", ...terms }).data.maxOneWayKm, 7.5);
  near(calculate("battery-range", { vehicle: "hunter", ...terms }).data.maxOneWayKmBestCase, 22);
  near(calculate("battery-range", { vehicle: "hunter", ...terms }).data.maxOneWayKm, 11);
});

test("sensors: network load follows from packet size and packet rate in the manuals", () => {
  near((1248 * 753.58 * 8) / 1e6, SENSORS.vlp16.mbps, 0.07);
  near(((200000 / 96) * (96 * 14 + 36 + 42) * 8) / 1e6, SENSORS.mid360.mbps, 0.02);
});

test("light budget and cable weight", () => {
  const { margin1550, status } = calculateLinkBudget({ distanceKm: 20, connectors: 3, splices: 2, budgetDb: 18, profile: "otdr" });
  assert.deepEqual([margin1550, status], [13.2, "PASS"]);
  const cable = calculateSubseaBuoyancy({ variant: "0.50", lengthKm: 10 });
  assert.deepEqual([cable.airKg, cable.wetKg, cable.widthReductionPct], [2.48, 0.4464, 93.4]);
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
        const r = calculate(tool.id, { ...LEAST[tool.id], [f.id]: v });
        assert.ok(!/NaN|Infinity|undefined/.test(JSON.stringify({ ...r, input: undefined })), `${tool.id} ${f.id}=${v}`);
      }
    }
    assert.throws(() => calculate(tool.id, { nonsense: 1 }), /nonsense/);
  }
  assert.throws(() => calculate("battery-range", { vehicle: "husky", routeKm: 900 }), /routeKm/);
  assert.throws(() => calculate("reading-check", { fiber: "R", lengthKm: 5 }), /Missing: loss1310, loss1550/);
  assert.equal(calculate("route-pull", { route: "pipe", lengthKm: 0.3 }).assumed.bends, 4);
  assert.throws(() => calculate("time-machine"), /Unknown calculator/);
});
