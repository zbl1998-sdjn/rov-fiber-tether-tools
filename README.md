# Calculators for robots on a fiber tether

Seven planning tools for ROVs, pipe crawlers and ground robots that trail a thin optical fiber. No dependencies, MIT license.

**[Open them in your browser](https://zbl1998-sdjn.github.io/rov-fiber-tether-tools/)**, or download `index.html` and use it offline.

[![Cable pull calculator: a robot drags a cable through a pipe with four bends](docs/cable-pull.png)](https://www.fiberopticlinks.com/tools/cable-pull-calculator/)

The picture shows the [full version on our website](https://www.fiberopticlinks.com/tools/), where you can drag the drawing.

| Tool | Question it answers |
| --- | --- |
| `fiber-order` | How much fiber and how many spools does the job need, with detours, way back and spares? |
| `route-pull` | How hard does a dragged cable pull at the vehicle after bends, climbs and flow, and where does it stop? |
| `signal-match` | Which transceiver pair carries these cameras, sonars, LiDARs and control signals? |
| `patch-cord` | Do these two fiber plugs fit the sockets they go into (FC, LC, SC, ST, UPC or APC)? |
| `battery-range` | Does the battery last there and back? |
| `link-fault` | No picture or no link: what is the likely cause, and which test proves it? |
| `reading-check` | Is this OTDR or power meter reading normal, or is it a dirty plug, a bend or a break? |

Made by [OPTYRON](https://www.fiberopticlinks.com/), a supplier of fiber spools and transceivers. Each result comes with a small SVG drawing (`picture`). The results name our parts. The formulas work for any brand, and you can enter your own cable, vehicle and fiber.

## Use it

Node.js 20.11 or newer.

```bash
node cli.mjs                                        # list of tools
node cli.mjs battery-range --help                   # all values of one tool
node cli.mjs battery-range vehicle=husky routeKm=3
node cli.mjs route-pull route=pipe lengthKm=0.3 cable=cat5e puller=jackal bends=6 --json
```

```js
import { calculate } from "./index.mjs";

const { headline, data } = calculate("battery-range", { vehicle: "scout", ground: "gravel", routeKm: 3 });
```

A wrong name, a value outside the limits or a missing distance, vehicle or reading throws an error. Every other value that you leave out is listed under `assumed`. Nothing is guessed silently.

## Use it over the web

The same calculations answer at plain addresses. Free, no key, JSON, callable from any web page:

```bash
curl "https://www.fiberopticlinks.com/api/calc/cable-pull?route=pipe&walls=smooth&lengthKm=0.4&bends=3"
```

`https://www.fiberopticlinks.com/api/calc` lists all calculators with an example. Parameters: [OpenAPI file](https://www.fiberopticlinks.com/.well-known/openapi.json), overview: [tools page](https://www.fiberopticlinks.com/tools/#api).

## Use it on a vehicle with BlueOS

[Tether Planner](blueos/README.md) puts battery range, tether pull, link faults and loss readings into the menu of [BlueOS](https://blueos.cloud/docs/), for use beside the water without internet.

## Use it from an AI assistant

`mcp.mjs` is an MCP server (Model Context Protocol). Claude, Cursor, VS Code and other assistants can then run the calculators themselves. It works offline, reads no files and needs no key. Get a copy:

```bash
git clone https://github.com/zbl1998-sdjn/rov-fiber-tether-tools.git
```

Then add it to the settings of your assistant, with the full path to your copy:

```json
{
  "mcpServers": {
    "fiber-tether": {
      "command": "node",
      "args": ["/full/path/to/rov-fiber-tether-tools/mcp.mjs"]
    }
  }
}
```

In Gemini CLI one command is enough: `gemini extensions install https://github.com/zbl1998-sdjn/rov-fiber-tether-tools`.

| Tool | Calculator |
| --- | --- |
| `plan_fiber_order` | `fiber-order` |
| `compare_drag_and_payout` | `route-pull` |
| `match_transceivers` | `signal-match` |
| `design_patch_cord` | `patch-cord` |
| `estimate_battery_range` | `battery-range` |
| `find_link_fault` | `link-fault` |
| `check_fiber_reading` | `reading-check` |

Nothing to install: the hosted server `https://www.fiberopticlinks.com/api/mcp` has these tools and more, such as product data. You can [try it on Glama](https://glama.ai/mcp/connectors/com.fiberopticlinks/fiber-tether-tools).

## Sizes for your CAD model

[`cad/`](cad/) holds plain boxes as STEP files (millimeters): our black spools from 1 to 60 km, two underwater canisters and four transceivers. The name states the outer size, and a spool includes its outlet. Use them to see whether the part goes into your vehicle. They show no screw holes. All sizes with weights are on the [spool page](https://www.fiberopticlinks.com/products/glue-free-fiber-payout-spool/).

## Formulas

**Dragged cable.** Cable pulling equation: a straight leg adds `w · L · (μ · cos α + sin α)`, a bend multiplies the pull by `e^(μθ)`. In water, skin drag `½ · ρ · 0.02 · π · d · v²` per meter comes on top, and the weight is the weight in water. With the bends spread evenly this gives `T(L) = (a/b) · (e^(bL) − 1)`. The tool also shows the pull if all bends come at the end.

**What the vehicle can still pull.** A climb takes grip from a ground robot: `pull · cos α − weight · sin α`. Moving water takes thrust from an ROV: `pull · (1 − (speed through water / full speed)²)`.

**Laid fiber.** Current and slope can load a stationary cable. The tool checks three friction levels (0.6, 1 and 1.4 times the input) and reports the highest estimate. The 1.67 N screen assumes straight glass takes the whole load. It uses one fifth of 100 kpsi over a 124.3 µm diameter ([Corning AN7080, p. 2](https://www.corning.com/media/worldwide/coc/documents/Fiber/application-notes/AN7080.pdf)). Confirm working load, bends and terminations separately.

**Battery.** By vehicle, in this order of trust:

1. run time published by the maker (low end if the maker gives a span),
2. distance published by the maker, plus extra for load, soft ground, slope and slow driving (the computer on board runs by the hour, so at 0.3 m/s a kilometer costs far more than at 1 m/s),
3. one measured point for thrusters, then the cube of the speed,
4. weight, rolling resistance, grade and turning, with 40–60% drive efficiency,
5. your own measured power.

**Light budget.** The cautious default uses two plug pairs at 0.75 dB each, two splices at 0.30 dB each, one 0.75 dB bulkhead and 0.25/0.50 dB for bends. Both directions need the target reserve. Check overload separately against maximum launch power and minimum path loss. The default 18 dB budget is an example.

**Loss readings.** The limit is fiber limit × length + plugs + splices. A bend costs more at 1550 nm than at 1310 nm, so a large gap is a reason to inspect bends. Measure again after cleaning.

## How far you can trust it

These are planning estimates. The tests compare them with published numbers:

| Check | Published | This code |
| --- | --- | --- |
| [Cable pull through three 90° bends, 750 ft](https://www.ecmweb.com/content/article/20896918/simple-calculations-for-cable-pulling) | 8,007 lb | within 1% |
| [BlueROV2, light use, 231 Wh battery](https://bluerobotics.com/store/rov/bluerov2/) | about 4 h | 3.58 h in the lightest scenario at 0.5 m/s |
| [Clearpath Jackal, basic use](https://clearpathrobotics.com/jackal-small-unmanned-ground-vehicle/) | 4 h | 2 / 3 / 4 h before reserve |
| [Velodyne VLP-16](https://data.ouster.io/downloads/velodyne/user-manual/vlp-16-user-manual-revf.pdf) network load | 940,467 bytes/s | 8 Mbit/s, rounded up |

What is a planning value and not a measurement:

- friction of 0.35 (wet or lubricated) and 0.50 (dry floor), and 0.02 for skin drag along a cable,
- the pull of a ground robot (half of its weight),
- the speed that is filled in for each vehicle, and the 1 m/s that we assume behind a maker's distance,
- 390 / 600 / 810 W for full-speed propulsion. [An owner](https://discuss.bluerobotics.com/t/18090/25) measured 380 W for one run. [T200 data](https://bluerobotics.com/store/thrusters/t100-t200-thrusters/t200-thruster-r2-rp/) give a much higher static estimate. Holding depth and heading adds 0 / 12 / 30 W in these scenarios.

Vehicle, cable and sensor presets are in [`src/field/traits.mjs`](src/field/traits.mjs) with source links for published figures. Check assumed cruise speed, onboard power and sensor mode against your equipment.

## Two loss limits for the same fiber

You will see 0.21 and 0.25 dB/km at 1550 nm. Both are right: 0.21 is the data sheet limit of the bare G.657A2 fiber, 0.25 is the limit for the finished wound spool. [`data/loss-measurements.csv`](data/loss-measurements.csv) holds three readings of real reels, with where each one comes from.

## Add your vehicle

Add one row to `VEHICLES` in `src/field/traits.mjs` with a link to the data sheet, then run the tests. Issues and pull requests with measured numbers are welcome, above all when a result here is wrong.

```bash
node --test
```

## Related

- [Link budget calculator](https://www.fiberopticlinks.com/tools/optical-link-budget-calculator/) and [tether weight calculator](https://www.fiberopticlinks.com/tools/subsea-buoyancy-weight-calculator/) on our website
- [Measured fiber loss and data sheets](https://www.fiberopticlinks.com/engineering/otdr-field-verification/)

For civilian work only. MIT license, see [LICENSE](LICENSE).
