/**
 * Causes of a dead or shaky link, with the test that proves each one. allow-god-file: data only.
 * when: every key must match (a list means any of these). points: how well it explains the symptoms.
 * more: extra points when these answers match too. Example: the link holds on a short cord, but not when the motors run.
 * Rules behind the lists: a link that sometimes works cannot have two identical units, and a fault that stays
 * with a short test cord is not in the spool. A test goes through every combination.
 * {power}, {link} and {volts} become the names on the unit that the crew has in front of them.
 */
const NO_LINK = ["off", "drops"];
const ALWAYS_THERE = ["always", "shortcord"];
const SPOOL_POSSIBLE = ["untried", "works"];

export const CAUSES = [
  {
    id: "no-power", points: 110, when: { power: ["none", "one"] },
    cause: "A unit has no power",
    test: "Measure the voltage at the plug of the dark unit while everything runs. It must be {volts}.",
    fix: ["Check polarity, fuse and plug.", "Test with a compatible supply. Check voltage, polarity and current rating first."],
  },
  {
    id: "too-much-light", points: 90, when: { link: NO_LINK, when: ["shortcord"], cord: SPOOL_POSSIBLE }, more: { points: 10, when: { cord: ["works"] } },
    cause: "Too much light on a short cord",
    test: "Put an optical attenuator in front of the receiver, or test through the real spool if it is long: 1 or 2 km take away less than 1 dB.",
    fix: ["Size the attenuator from maximum launch power, minimum path loss and receiver limits."],
  },
  {
    id: "fiber-path", points: 95, when: { link: NO_LINK, cord: ["works"] },
    cause: "The spool, a plug or the bulkhead",
    test: "Clean both plugs, then measure the loss through the spool at 1310 and 1550 nm.",
    fix: ["Put the parts back one by one until the fault returns.", "Higher excess loss at 1550 nm can indicate a bend. Check the source and plugs before assuming a break."],
    part: "spool",
  },
  {
    id: "wrong-pair", points: 92, when: { link: ["off"], cord: ["fails"], when: ALWAYS_THERE },
    cause: "Two identical units, or one is defective",
    test: "Check that each transmitter matches the opposite receiver in wavelength and speed.",
    fix: ["Did the test cord have an attenuator? Check receiver overload against the maximum launch power.", "Swap one unit for your spare."],
    part: "pair",
  },
  {
    id: "loose-contact", points: 90, when: { link: NO_LINK, cord: ["fails"], when: ["moving"] },
    cause: "A loose plug or wire on one of the units",
    test: "Move the power plug and the wires of each unit by hand, one at a time, while you watch {link}.",
    fix: ["Fix the wires, so that they cannot move.", "Replace a plug that no longer sits tight."],
  },
  {
    id: "weak-unit", points: 84, when: { link: NO_LINK, cord: ["fails"] },
    cause: "One unit or its supply is faulty",
    test: "Swap the vehicle unit for your spare, then the surface unit. The fault goes away with the bad one.",
    fix: ["Did the test cord have an attenuator? Check the receiver overload limit.", "Measure the voltage at both units while the link is down. It must be {volts}."],
    part: "pair",
  },
  {
    id: "multimode", points: 60, when: { link: ["off"], ours: ["no"], when: ALWAYS_THERE },
    cause: "Modules that do not match the fiber",
    test: "Check single-mode compatibility, opposite transmit and receive wavelengths, and matching speeds.",
    fix: ["Use matched single-mode BiDi modules for a one-strand link."],
    part: "pair",
  },
  {
    id: "dirty-plug", points: 70, when: { link: NO_LINK, cord: ["untried"] },
    cause: "A dirty or loose plug",
    test: "Join both units with a short single-mode cord and an attenuator. If that works, the fault is in the spool, a plug or the bulkhead.",
    fix: ["Clean both plugs with a dry click cleaner.", "Green (APC) and blue (UPC) plugs must not be mixed."],
  },
  {
    id: "same-units", points: 62, when: { link: ["off"], cord: ["untried"], when: ALWAYS_THERE },
    cause: "Two identical units at both ends",
    test: "Check that each transmitter matches the opposite receiver in wavelength and speed.",
    fix: ["Swap one unit for its counterpart."],
    part: "pair",
  },
  {
    id: "broken-fiber", points: 58, when: { link: ["off"], cord: ["untried"], when: ["always", "moving", "water"] },
    cause: "A broken fiber",
    test: "Measure the loss through the spool. High loss or no light can indicate a break. Verify the source and both connectors first.",
    fix: ["An OTDR shows the distance to the break.", "Change to the spare spool, and look for the edge that cut it."],
    part: "spool",
  },
  {
    id: "sagging-supply", points: 88, when: { when: ["load"] }, more: { points: 10, when: { cord: ["works"] } },
    cause: "The voltage drops when motors or lights start",
    test: "Watch the voltage at the vehicle board while the motors run at full power.",
    fix: ["Give the board its own regulator.", "Use thicker wires, and take the supply straight from the battery."],
  },
  {
    id: "camera-power", points: 89, when: { link: NO_LINK, when: ["cameras"] }, more: { points: 10, when: { cord: ["works"] } },
    cause: "The new camera draws too much power",
    test: "Unplug the new camera. If the link comes back, the supply is too weak for both.",
    fix: ["Feed the camera from its own supply.", "Add up the current of all devices. Leave a third in reserve."],
  },
  {
    id: "water-or-motors", points: 80, when: { link: ["drops"], when: ["water"] }, more: { points: 18, when: { cord: ["works"] } },
    cause: "Motors under load, or a fiber squeezed at the hull",
    test: "Tie the vehicle down in a tank and run the motors at full power with the short test cord. Still drops: it is the supply. Stable: it is the fiber.",
    fix: ["Supply: give the board its own regulator.", "Fiber: loosen the gland, and measure at 1550 nm before and after you tighten it."],
    part: "spool",
  },
  {
    id: "wet-plug", points: 86, when: { link: ["off"], when: ["water"], cord: SPOOL_POSSIBLE }, more: { points: 11, when: { cord: ["works"] } },
    cause: "Water in a plug, or a fiber squeezed in the bulkhead",
    test: "Measure the loss through the bulkhead dry, then under water. Much more loss under water points to the seal or the gland.",
    fix: ["Dry and clean the plug, and look at the O-ring.", "Set the gland again as its maker says, then repeat the test before the next dive."],
    part: "spool",
  },
  {
    id: "moving-fiber", points: 85, when: { link: NO_LINK, when: ["moving"], cord: SPOOL_POSSIBLE }, more: { points: 13, when: { cord: ["works"] } },
    cause: "The fiber is bent or pulled at the plug or the outlet",
    test: "Move the fiber by hand near the plug, the gland and the outlet while you watch {link}.",
    fix: ["Hold the fiber behind the plug, so that no pull reaches it.", "Use the minimum bend radius for the finished cable or a wider bend.", "Round off every edge that the fiber touches."],
    part: "spool",
  },
  {
    id: "moving-picture", points: 86, when: { link: ["on"], when: ["moving", "water"], problem: ["picture", "quality"] },
    cause: "Light is lost at a bend, or a video wire moves",
    test: "Move the fiber by hand near the plug and the outlet, then the video wires. See which one breaks the picture.",
    fix: ["Follow the cable bend limit and hold the fiber behind the plug.", "Fix the video wires, so that they cannot move."],
    part: "spool",
  },
  {
    id: "heat", points: 86, when: { when: ["minutes"] }, more: { points: 12, when: { cord: ["works"] } },
    cause: "Heat, or a supply at its limit",
    test: "Run the same setup in the open for the same time, with a fan on the board.",
    fix: ["Fix the board to metal, so that the heat can leave.", "Add up the current of cameras, computer and board. Leave a third in reserve."],
  },
  {
    id: "network-load", points: 90, when: { link: ["on"], problem: ["quality", "all", "picture", "data"], when: ["cameras"] },
    cause: "Too much data, too much power, or two devices with the same address",
    test: "Unplug the new camera. If everything works again, compare its address with the others, then lower the bit rate of all cameras.",
    fix: ["New cameras often leave the factory with the same address. Give each one its own.", "Plan with up to 70 Mbit/s on a 100 Mbit/s line.", "Feed the cameras from a separate supply, not from the USB port of the computer."],
  },
  {
    id: "above-the-link", points: 65, when: { link: ["on"], problem: ["all", "data"] },
    cause: "Check the network and program first",
    test: "Send a ping to the vehicle while the program shows no connection. A reply confirms network reachability. Check the application and port settings next.",
    fix: ["Give both sides addresses in the same network, each one only once.", "Restart the program first, then the computer on the vehicle."],
  },
  {
    id: "camera-side", points: 80, when: { link: ["on"], problem: ["picture"] },
    cause: "The camera, its supply or the wrong video type",
    test: "Connect the camera straight to the monitor, without the fiber.",
    fix: ["The analog input takes CVBS. AHD, HDMI and SDI do not show a picture there.", "For an IP camera check its address and the light on the network port."],
  },
  {
    id: "weak-light", points: 60, when: { link: ["on"], problem: ["quality"] },
    cause: "Little light left, or a camera with a high bit rate",
    test: "Measure the loss of the line. Compare both directions with the planned margin.",
    fix: ["Clean the plugs.", "Lower the bit rate of the camera for a test."],
  },
  {
    id: "serial-wiring", points: 85, when: { link: ["on"], problem: ["control"] },
    cause: "Wiring or format of the control signal",
    test: "Connect the remote control straight to the vehicle, without the fiber.",
    fix: ["Our surface units have a switch for SBUS or CRSF. It must match your receiver.", "Check the wiring diagram and signal levels before connecting serial lines.", "RS485 needs a board with an RS485 port."],
  },
];

export const NOTHING_FOUND = {
  id: "all-good", points: 0,
  cause: "These answers do not show a fault",
  test: "Watch the lights on both units at the moment when it fails, then choose again.",
  fix: ["Write down what ran at that moment: motors, lights, distance, time since the start."],
};
