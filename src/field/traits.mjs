/**
 * What makes each product, cable, vehicle and ground different. The field tools only read this table,
 * so a new model needs a new row here and no new code. allow-god-file: data only.
 *
 * Our own figures: data/spools.json and data/transceivers.json (a test compares them).
 * Outside figures carry their source. Where a value is only a planning value, the label or note says so.
 */

/** Loss limits and typical loss in dB/km, group index for OTDR distance. */
export const FIBERS = {
  U: { name: "Series U underwater cable", limit1310: 0.35, limit1550: 0.25, typical1310: 0.336, typical1550: 0.19 },
  R: { name: "Series R black spool", limit1310: 0.35, limit1550: 0.25, typical1310: 0.329, typical1550: 0.185 },
  L: { name: "Series L light black spool", limit1310: 0.35, limit1550: 0.25, typical1310: 0.336, typical1550: 0.19 },
  A: { name: "Series A gray spool", limit1310: 0.35, limit1550: 0.25, typical1310: 0.336, typical1550: 0.19 },
  RAW: { name: "Bare G.657A2 on a reel", limit1310: 0.35, limit1550: 0.21, typical1310: 0.336, typical1550: 0.19 },
  G652D: { name: "G.652D cable, enter its limits", unknownTypical: true, ownLimits: true },
  TIAOUT: { name: "Single-mode outdoor cable, TIA limit", limit1310: 0.5, limit1550: 0.5, unknownTypical: true },
  TIAIN: { name: "Single-mode indoor cable, TIA limit", limit1310: 1, limit1550: 1, unknownTypical: true },
  OWN: { name: "Another fiber, my own limits", unknownTypical: true, ownLimits: true },
};

export const GROUP_INDEX = { 1310: 1.4683, 1550: 1.4688 };

/** ANSI/TIA-568.3 ceilings, the same as in the link budget calculator. Cable limits above: https://thefoa.org/tech/tia568b3.htm */
export const PART_LIMITS = { connectorDb: 0.75, spliceDb: 0.3 };

/** Cables a crew might drag. wetG: weight in fresh water, g per meter (0 = neutral); null = work it out from diameter and weight. */
export const CABLES = {
  "copper-76": { name: "Copper ROV tether, 7.6 mm (Fathom)", odMm: 7.6, gPerM: 43, wetG: 0, limitN: 343, limitIs: "working strength", source: "https://bluerobotics.com/store/cables-connectors/cables/fathom-rov-tether-rov-ready/" },
  "copper-40": { name: "Slim copper ROV tether, 4.0 mm (Fathom Slim)", odMm: 4, gPerM: 12, wetG: 0, limitN: 343, limitIs: "working strength", source: "https://bluerobotics.com/store/cables-connectors/cables/fathom-rov-tether-rov-ready/" },
  "copper-65": { name: "Neutral ROV tether, 6.5 mm (Deep Trekker)", odMm: 6.5, gPerM: 33.2, wetG: 0, limitN: 882, limitIs: "minimum breaking load", unconfirmedWorkingLoad: true, source: "https://www.deeptrekker.com/resources/revolution-rov-spec-sheet" },
  "fiber-27": { name: "2.7 mm fiber tether (Boxfish, neutral assumed)", odMm: 2.7, gPerM: 5.73, wetG: 0, limitN: 1108, limitIs: "listed strength", unconfirmedWorkingLoad: true, source: "https://www.boxfishrobotics.com/products/boxfish-rov/specifications/" },
  cat5e: { name: "Cat 5e network cable, 4.8 mm", odMm: 4.83, gPerM: 27, wetG: null, limitN: 107, limitIs: "maker's pull limit", source: "https://www.belden.com/products/cable/ethernet-cable/category-5e-cable/1583a" },
  coax: { name: "SDI coax RG-6, 7.0 mm", odMm: 6.96, gPerM: 61, wetG: null, limitN: 304, limitIs: "maker's pull limit", source: "https://catalog.belden.com/techdata/EN/1694A_techdata.pdf" },
  power: { name: "Rubber power cable 3 × 2.5 mm², 14 mm", odMm: 14, gPerM: 205, wetG: null, limitN: 0, limitIs: "", source: "https://www.kabeltronik.de/en/electronics-industry/communication-lines/art/h07rn-schwere-gummischlauchleitung-harmonisiert-1/" },
  "aramid-65": { name: "Our 0.65 mm aramid fiber, dragged", fiber: true, odMm: 0.65, gPerM: 0.43, cableDensity: 1.3, wetG: null, limitN: 200, limitIs: "listed pull force above", source: "" },
  own: { name: "My own cable", odMm: 6, gPerM: 40, wetG: null, limitN: 0, limitIs: "", source: "" },
};

/** Friction between cable and wall. 0.35 and 0.50 are the usual planning values for cable pulling. cable-pull.mjs adds a cautious and a best-case value. */
export const ROUTES = {
  pipe: { name: "Dry pipe or duct", wet: false, friction: 0.35 },
  floor: { name: "Dry tunnel, mine or tank floor", wet: false, friction: 0.5 },
  water: { name: "Flooded tunnel, pipe or penstock", wet: true, friction: 0.35 },
};

/** Water density in kg per cubic meter. */
export const WATERS = { fresh: { name: "Fresh water", density: 1000 }, sea: { name: "Sea water", density: 1025 } };

/**
 * How hard a vehicle can pull, in newtons. massKg: a ground robot, its pull is half of its weight (a planning value for firm
 * ground) and a climb takes part of it. fullMs: full speed of an ROV without cable, there the water takes all of its thrust.
 * place: where it can work. Makers that publish no thrust are not listed.
 */
const PULL_TABLE = {
  bluerov2: { name: "BlueROV2, 9 kgf forward", pullN: 88, fullMs: 1.5, place: "water", source: "https://bluerobotics.com/store/rov/bluerov2/" },
  m2max: { name: "CHASING M2 PRO MAX, 5.7 kgf forward", pullN: 55, fullMs: 1.5, place: "water", source: "https://geoshop.gr/wp-content/uploads/2024/01/CHASING-M2-PRO-MAX-V1.0_EN_c.pdf" },
  "scout-mini": { name: "AgileX Scout Mini, 26 kg", pullN: 127, massKg: 26, place: "dry" },
  jackal: { name: "Clearpath Jackal, 17 kg", pullN: 83, massKg: 17, place: "dry" },
  lynx: { name: "Husarion Lynx, 40 kg", pullN: 196, massKg: 40, place: "dry" },
  "husky-a200": { name: "Clearpath Husky A200, 50 kg", pullN: 245, massKg: 50, place: "dry" },
  "bunker-mini": { name: "AgileX Bunker Mini, tracked, 54.8 kg", pullN: 268, massKg: 54.8, place: "dry", source: "https://trossenrobotics.americommerce.com/Shared/Agilex/product-catalog-1.pdf#page=12" },
  panther: { name: "Husarion Panther, 55 kg", pullN: 269, massKg: 55, place: "dry" },
  husky: { name: "Clearpath Husky A300, 80 kg", pullN: 392, massKg: 80, place: "dry" },
  scout: { name: "AgileX Scout 2.0, 67 kg", pullN: 328, massKg: 67, place: "dry" },
  hunter: { name: "AgileX Hunter 2.0, 70 kg", pullN: 343, massKg: 70, place: "dry" },
  bunker: { name: "AgileX Bunker or Bunker Pro, tracked, 150 kg", pullN: 735, massKg: 150, place: "dry" },
  warthog: { name: "Clearpath Warthog, 280 kg", pullN: 1372, massKg: 280, place: "dry" },
  crawler: { name: "Pipe crawler of about 60 kg", pullN: 294, massKg: 60, place: "both" },
  own: { name: "My own vehicle", pullN: 100, fullMs: 0, place: "both" },
};

/**
 * Five ways to estimate a battery run:
 * hours  = run time from the maker. Where the maker gives a span (1–4 h), the low end is the starting value
 * range  = distance on one battery from the maker (flat ground, no load); soft ground and slope come on top
 * water  = one measured point, then the cube of the speed (thrusters)
 * wheels = weight × rolling resistance and slope
 * watts  = the buyer knows the number (tracks and crawlers differ too much for a formula)
 * speedMs is always a starting value of ours, not a data sheet figure.
 * stated: what the maker's run time means. "average" = average, nominal or normal use, or with a stated load. Without it: "up to".
 * span: the maker gives two values, [shortest, longest].
 * battery-energy.mjs turns every figure into a cautious, a usual and a best-case value.
 * BlueROV2: 14.8 V 18 Ah and 1.5 m/s from the maker. 600 W at full speed lies between the 380 W that an owner reads
 * (https://discuss.bluerobotics.com/t/18090/25) and the roughly 810–835 W inferred from T200 static tables for its 9 kgf of forward thrust
 * (https://bluerobotics.com/store/thrusters/t100-t200-thrusters/t200-thruster-r2-rp/). Read 2026-12-23.
 */
const TROSSEN = "https://docs.trossenrobotics.com/agilex_";
export const VEHICLES = {
  bluerov2: { name: "BlueROV2", method: "water", wet: true, batteryWh: 266, knownW: 600, knownMs: 1.5, onboardW: 50, speedMs: 0.5, say: "Estimated drive power at full speed is 390 to 810 W before trim and onboard loads.", source: "https://bluerobotics.com/store/rov/bluerov2/" },
  boxfish: { name: "Boxfish ROV (4–10 h)", method: "hours", wet: true, runHours: 4, span: [4, 10], speedMs: 0.5, source: "https://www.boxfishrobotics.com/products/boxfish-rov/" },
  "blueye-std": { name: "Blueye X3, standard battery (2 h)", method: "hours", wet: true, runHours: 2, stated: "average", speedMs: 0.5, source: "https://www.blueyerobotics.com/products/x3" },
  "blueye-high": { name: "Blueye X3, high-capacity battery (5 h)", method: "hours", wet: true, runHours: 5, stated: "average", speedMs: 0.5, source: "https://www.blueyerobotics.com/products/x3" },
  m2pro: { name: "CHASING M2 PRO (up to 4 h)", method: "hours", wet: true, runHours: 4, speedMs: 0.5, source: "https://www.chasing.com/en/chasing-m2pro-specs.html" },
  m2max: { name: "CHASING M2 PRO MAX (over 4 h)", method: "hours", wet: true, runHours: 4, speedMs: 0.5, source: "https://www.firemax.eu/files/site-en/download/2666/FIREMAX-Chasing-M2-PRO-MAX-Data-Sheet.pdf" },
  fifish: { name: "QYSEA FIFISH V6 EXPERT (1–4 h)", method: "hours", wet: true, runHours: 1, span: [1, 4], speedMs: 0.5, source: "https://www.fifish.co.uk/wp-content/uploads/2025/07/FIFISH-V6-EXPERT-%E2%80%93-Technical-Specifications.pdf" },
  dtg3: { name: "Deep Trekker DTG3 (up to 8 h)", method: "hours", wet: true, runHours: 8, speedMs: 0.5, source: "https://www.deeptrekker.com/resources/dtg3-spec-sheet" },
  pivot: { name: "Deep Trekker PIVOT (up to 3 h)", method: "hours", wet: true, runHours: 3, speedMs: 0.5, source: "https://www.deeptrekker.com/resources/pivot-spec-sheet" },
  revolution: { name: "Deep Trekker REVOLUTION (up to 6 h)", method: "hours", wet: true, runHours: 6, speedMs: 0.5, source: "https://www.deeptrekker.com/resources/revolution-rov-spec-sheet" },
  dt320: { name: "Deep Trekker DT320 pipe crawler (up to 5 h)", method: "hours", wet: false, submersible: true, runHours: 5, speedMs: 0.2, source: "https://www.deeptrekker.com/learn/dt320-mini-pipe-crawler-spec-sheet" },
  dt640: { name: "Deep Trekker DT640 crawler (up to 8 h)", method: "hours", wet: false, submersible: true, runHours: 8, speedMs: 0.2, source: "https://www.commercialmarinegroup.com.au/wp-content/uploads/2026/07/CMG-Deep-Trekker-ROV-Spec-Sheet-A4-INC-Deep-Trekker-web.pdf" },
  jackal: { name: "Clearpath Jackal (4 h)", method: "hours", wet: false, runHours: 4, speedMs: 1, source: "https://clearpathrobotics.com/jackal-small-unmanned-ground-vehicle/" },
  "husky-a200": { name: "Clearpath Husky A200 (3 h)", method: "hours", wet: false, runHours: 3, stated: "average", speedMs: 0.8, source: "https://clearpathrobotics.com/husky-spec-comparison/" },
  husky: { name: "Clearpath Husky A300, standard battery (4 h)", method: "hours", wet: false, runHours: 4, stated: "average", speedMs: 1, source: "https://clearpathrobotics.com/husky-spec-comparison/" },
  warthog: { name: "Clearpath Warthog, lead-acid battery (2.5 h)", method: "hours", wet: false, runHours: 2.5, stated: "average", speedMs: 1, source: "https://www.generationrobots.com/media/Warthog_DataSheet.pdf" },
  "scout-mini": { name: "AgileX Scout Mini (10 km)", method: "range", wet: false, batteryWh: 360, rangeKm: 10, massKg: 26, onboardW: 30, speedMs: 1, source: `${TROSSEN}scout_mini_docs/specifications.html` },
  // 24 V × 30 Ah: https://docs.trossenrobotics.com/agilex_scout_20_docs/specifications.html
  // That older table labels range in kg. Mass and range come from the maker.
  scout: { name: "AgileX Scout 2.0, 30 Ah (15 km)", method: "range", wet: false, batteryWh: 720, rangeKm: 15, massKg: 67, onboardW: 60, speedMs: 1, source: "https://global.agilex.ai/products/scout-2-0-off-road-ugv" },
  hunter: { name: "AgileX Hunter 2.0, 30 Ah (22 km)", method: "range", wet: false, batteryWh: 720, rangeKm: 22, massKg: 70, onboardW: 60, speedMs: 1, source: `${TROSSEN}hunter_20_docs/specifications.html` },
  bunker: { name: "AgileX Bunker, tracked, 30 Ah (2 h)", method: "hours", wet: false, runHours: 2, speedMs: 1, source: `${TROSSEN}bunker_docs/specifications.html` },
  "bunker-pro": { name: "AgileX Bunker Pro, tracked (3 h)", method: "hours", wet: false, runHours: 3, speedMs: 1, source: `${TROSSEN}bunker_pro_docs/specifications.html` },
  spot: { name: "Boston Dynamics Spot (1.5 h)", method: "hours", wet: false, runHours: 1.5, stated: "average", speedMs: 1, source: "https://bostondynamics.com/wp-content/uploads/2020/10/spot-specifications.pdf" },
  panther: { name: "Husarion Panther, one battery (3.5–8 h)", method: "hours", wet: false, runHours: 3.5, span: [3.5, 8], speedMs: 1, source: "https://husarion.com/manuals/panther/overview/" },
  lynx: { name: "Husarion Lynx (4.5–9 h)", method: "hours", wet: false, runHours: 4.5, span: [4.5, 9], speedMs: 1, source: "https://husarion.com/manuals/lynx/overview/" },
  "rb-summit": { name: "Robotnik RB-SUMMIT (up to 7 h)", method: "hours", wet: false, runHours: 7, speedMs: 1, source: "https://robotnik.eu/products/mobile-robots/rb-summit/" },
  x30: { name: "DEEP Robotics X30, loaded (about 2.5 h)", method: "hours", wet: false, runHours: 2.5, stated: "average", speedMs: 1, source: "https://www.deeprobotics.cn/en/index/product3.html" },
  "unitree-a2": { name: "Unitree A2 with 25 kg load (over 3 h)", method: "hours", wet: false, runHours: 3, stated: "average", speedMs: 1, source: "https://www.unitree.com/A2" },
  "unitree-b2w": { name: "Unitree B2-W on wheels (about 30 km)", method: "range", wet: false, batteryWh: 2000, rangeKm: 30, massKg: 85, onboardW: 60, speedMs: 1, source: "https://www.unitree.com/b2-w" },
  "unitree-b2": { name: "Unitree B2 with 20 kg load (over 4 h)", method: "hours", wet: false, runHours: 4, stated: "average", speedMs: 1, source: "https://www.unitree.com/b2" },
  "unitree-go2": { name: "Unitree Go2, standard battery (1–2 h)", method: "hours", wet: false, runHours: 1, span: [1, 2], speedMs: 1, source: "https://www.unitree.com/go2" },
  "own-hours": { name: "Another robot, I know its run time", method: "hours", wet: false, runHours: 3, speedMs: 0.5, source: "" },
  "own-rov-hours": { name: "Another ROV, I know its run time", method: "hours", wet: true, runHours: 3, speedMs: 0.5, source: "" },
  "own-rov": { name: "Another ROV, I know its power", method: "water", wet: true, batteryWh: 1500, knownW: 800, knownMs: 1.5, onboardW: 120, speedMs: 0.5, source: "" },
  wheels: { name: "Another wheeled robot, from its weight", method: "wheels", wet: false, batteryWh: 500, massKg: 40, onboardW: 40, speedMs: 0.8, source: "" },
  tracks: { name: "Tracked robot or pipe crawler, I know its power", method: "watts", wet: false, batteryWh: 800, driveW: 150, onboardW: 50, speedMs: 0.2, source: "" },
};

export const PULLERS = Object.fromEntries(Object.entries(PULL_TABLE).map(([key, row]) => [
  key, { ...row, source: row.source ?? VEHICLES[key]?.source ?? "" },
]));

/** Planning interpolation between +27 °C and −18 °C. Verify the actual pack.
 * https://batteryuniversity.com/article/bu-502-discharging-at-high-and-low-temperatures */
export const BATTERY_COLD = {
  warm: { name: "Warm, or inside a warm hull", left: 1 },
  zero: { name: "Around 0 °C (70% left)", left: 0.7 },
  frost: { name: "Frost, −18 °C (50% left)", left: 0.5 },
};

/**
 * Rolling resistance of small robots. Hard ground: 0.051 on asphalt and 0.037 on vinyl, measured on a 31 kg skid-steer robot
 * (Yu, Chuy, Collins, Hollis, IROS 2009, table II). Soft ground: car tires, https://www.engineeringtoolbox.com/rolling-friction-resistance-d_1303.html ,
 * plus the 0.03 that the small robot needs more on hard ground.
 */
export const GROUNDS = {
  hard: { name: "Concrete or asphalt", rolling: 0.05 },
  gravel: { name: "Gravel, worn or medium-hard soil", rolling: 0.11 },
  sand: { name: "Loose sand", rolling: 0.33 },
};

/** Mbit/s for a clear H.264 picture, https://support.google.com/youtube/answer/1722171 ; H.265 needs about half.
 * raw: 1,920 × 1,080 points × 8 bit × 30 = 498 Mbit/s. */
export const CAMERAS = {
  hd: { name: "1080p, 30 frames, H.264", mbps: 8 },
  hd265: { name: "1080p, 30 frames, H.265", mbps: 4 },
  hd60: { name: "1080p, 60 frames, H.264", mbps: 12 },
  p720: { name: "720p, 30 frames, H.264", mbps: 5 },
  p1440: { name: "1440p, 30 frames, H.264", mbps: 16 },
  uhd: { name: "4K, 30 frames, H.264", mbps: 45 },
  uhd265: { name: "4K, 30 frames, H.265", mbps: 23 },
  sd: { name: "480p or thermal, 30 frames, H.264", mbps: 2.5 },
  raw: { name: "Machine camera, 1080p, 30 frames, 8-bit mono payload", mbps: 498 },
  own: { name: "I know the bit rate", mbps: 10 },
};

/**
 * Network load of devices, Mbit/s, rounded up.
 * https://docs.bluerobotics.com/ping-protocol/pingmessage-ping360/
 * https://github.com/Livox-SDK/livox_wiki_en/blob/master/source/tutorials/new_product/mid360/livox_eth_protocol_mid360.md
 * VLP-16: 1,248 bytes × 753.6 packets/s (manual, chapter 8). Mid-360: 200,000 points/s, 96 points of 14 bytes per packet
 * plus headers. gigabitPort: the maker asks for a 1,000 Mbit/s link and says the sensor stops sending without one,
 * https://docs.ouster.com/sensor-docs/firmware/troubleshooting (read 2026-12-26). OS1: firmware 4.0 single returns, 2048 × 10 mode. Ping360: 400 steps of at most 1,200 bytes in 3.42 s.
 */
export const SENSORS = {
  none: { name: "None", mbps: 0 },
  ping360: { name: "Scanning sonar, Ping360", mbps: 2, source: "https://bluerobotics.com/store/sonars/imaging-sonars/ping360-sonar-r1-rp/" },
  multibeam: { name: "Multibeam sonar, capped at 20 Mbit/s in its software", mbps: 20 },
  mid360: { name: "LiDAR, Livox Mid-360", mbps: 24, source: "https://www.livoxtech.com/mid-360/specs" },
  vlp16: { name: "LiDAR, Velodyne VLP-16", mbps: 8, source: "https://data.ouster.io/downloads/velodyne/user-manual/vlp-16-user-manual-revf.pdf" },
  os132: { name: "LiDAR, Ouster OS1-32, low data rate, 2048 × 10", mbps: 25, gigabitPort: true, source: "https://docs.ouster.com/sensor-docs/firmware/lidar-data" },
  os164: { name: "LiDAR, Ouster OS1-64, low data rate, 2048 × 10", mbps: 46, gigabitPort: true, source: "https://docs.ouster.com/sensor-docs/firmware/lidar-data" },
  os164full: { name: "LiDAR, Ouster OS1-64, single return, 2048 × 10", mbps: 130, gigabitPort: true, source: "https://docs.ouster.com/sensor-docs/firmware/lidar-data" },
  own: { name: "Another device, I know its rate", mbps: 10 },
};

/** Transceiver pairs. ethernet: "yes" | "option" | "no". serial: what the data channel carries, serialOption: only to order. */
export const PAIRS = {
  standard: { name: "Standard pair", topside: "OPYR-T-B", vehicle: "OPYR-T-A", boardG: 35, board: "Size in your quote", ethernet: "yes", analog: 1, serial: ["sbus", "ttl"], rangeKm: 40, budgetDb: 18, together: "ask", trait: "100M Ethernet, one analog camera, one data channel" },
  mini: { name: "Smallest pair", topside: "OPYR-T-MINIB", vehicle: "OPYR-T-MINIA", boardG: 15, board: "50 × 29 × 15 mm", ethernet: "option", analog: 1, serial: ["sbus"], serialOption: ["ttl"], rangeKm: 40, budgetDb: 18, together: "ask", trait: "15 g board for robots with a tight weight limit" },
  analog: { name: "Analog pair", topside: "OPYR-T-GU-AN", vehicle: "OPYR-T-BD-AN", boardG: null, board: "Size in your quote", ethernet: "no", analog: 1, serial: ["sbus", "ttl"], rangeKm: 40, budgetDb: 18, together: "yes", trait: "One analog camera and remote control, no network" },
  hull: { name: "Board made for your hull", topside: "OPYR-T-B", vehicle: "OPYR-T-UUV", boardG: null, board: "Your shape", ethernet: "yes", analog: 1, serial: ["sbus", "ttl", "rs485", "rs232"], rangeKm: 40, budgetDb: 18, together: "ask", custom: true, trait: "Your size, plugs and pinout, with RS485 or RS232" },
  long: { name: "Long-range pair, 60 km", topside: "OPYR-T-HD80", vehicle: "", boardG: null, board: "Size in your quote", ethernet: "yes", analog: 1, serial: ["sbus", "ttl"], rangeKm: 60, budgetDb: 24, together: "yes", custom: true, trait: "For runs longer than 40 km, made to order" },
};

export const SUPPLY_VOLTS = { min: 5, max: 27 };

/** Status lights by unit, so that the advice names the light the crew really sees. */
export const UNITS = {
  standard: { name: "OPTYRON standard pair (OPYR-T-B and T-A)", power: "PWR", link: "SYC", ours: true, volts: "DC 5–27 V", tip: "One side must be OPYR-T-B, the other OPYR-T-A. Two of the same never link." },
  mini: { name: "OPTYRON smallest pair (OPYR-T-MINIB and MINIA)", power: "PWR", link: "SYC", ours: true, volts: "DC 5–27 V", tip: "One side must be OPYR-T-MINIB, the other OPYR-T-MINIA. The network port is an option, so check that your board has it." },
  long: { name: "OPTYRON long-range pair (OPYR-T-HD80)", power: "power", link: "link", ours: true, volts: "the voltage on the label", tip: "Check maximum launch power and receiver overload before testing on a short cord." },
  converter: { name: "Media converters of another brand", power: "PWR", link: "FX or LINK", ours: false, volts: "the voltage on the label", tip: "Some converters switch the network port off while the fiber is down. Then both lights are dark, but the fault is in the fiber." },
  sfp: { name: "SFP modules in a switch or converter", power: "port", link: "LINK", ours: false, volts: "the voltage on the label", tip: "Some switches refuse modules of another brand. Look into the log of the switch." },
};
