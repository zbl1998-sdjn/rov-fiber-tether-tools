/**
 * Causes of a dead or shaky link, with the test that proves each one. allow-god-file: data only.
 * when: every key must match (a list means any of these). points: how well it explains the symptoms.
 * {power}, {link} and {volts} become the names on the unit that the crew has in front of them.
 */
export const CAUSES = [
  {
    id: "no-power", points: 100, when: { power: ["none", "one"] },
    cause: "A unit has no power",
    test: "Measure the voltage at the plug of the dark unit while everything runs. It must be {volts}.",
    fix: ["Check polarity, fuse and plug.", "Swap the supplies of both sides. If the fault moves with the supply, replace the supply."],
  },
  {
    id: "too-much-light", points: 90, when: { link: ["off", "drops"], when: ["shortcord"] },
    cause: "Too much light on a short cord",
    test: "Put an optical attenuator in front of the receiver, or test through the real spool.",
    fix: ["Keep a 10 dB attenuator with your test cord."],
  },
  {
    id: "fiber-path", points: 95, when: { link: ["off", "drops"], cord: ["works"] },
    cause: "The spool, a plug or the bulkhead",
    test: "Clean both plugs, then measure the loss through the spool at 1310 and 1550 nm.",
    fix: ["Put the parts back one by one until the fault returns.", "Much more loss at 1550 nm means a tight bend. No light at all means a break."],
    part: "spool",
  },
  {
    id: "wrong-pair", points: 92, when: { link: ["off"], cord: ["fails"] },
    cause: "Two identical units, or one is defective",
    test: "Read the labels: one side must be Tx1310/Rx1550, the other Tx1550/Rx1310.",
    fix: ["Did the test cord have an attenuator? Without one, too much light also gives no link.", "Swap one unit for your spare."],
    part: "pair",
  },
  {
    id: "multimode", points: 60, when: { link: ["off"], ours: ["no"] },
    cause: "Modules that do not match the fiber",
    test: "Both must be single-mode, for the same wavelengths and speed. Multimode modules do not work on this fiber.",
    fix: ["Take BiDi modules in a matched pair (1310/1550 nm) for one strand of single-mode fiber."],
    part: "pair",
  },
  {
    id: "dirty-plug", points: 70, when: { link: ["off", "drops"], cord: ["untried"] },
    cause: "A dirty or loose plug",
    test: "Join both units with a short single-mode cord and an attenuator. If that works, the fault is in the spool, a plug or the bulkhead.",
    fix: ["Clean both plugs with a dry click cleaner.", "Green (APC) and blue (UPC) plugs must not be mixed."],
  },
  {
    id: "same-units", points: 62, when: { link: ["off"], cord: ["untried"], when: ["always", "shortcord"] },
    cause: "Two identical units at both ends",
    test: "Read the labels: one side must be Tx1310/Rx1550, the other Tx1550/Rx1310.",
    fix: ["Swap one unit for its counterpart."],
    part: "pair",
  },
  {
    id: "broken-fiber", points: 58, when: { link: ["off"], cord: ["untried"], when: ["always", "moving", "water"] },
    cause: "A broken fiber",
    test: "Measure the loss through the spool. More than 15 dB above the limit, or no light at all, means a break.",
    fix: ["An OTDR shows the distance to the break.", "Change to the spare spool, and look for the edge that cut it."],
    part: "spool",
  },
  {
    id: "sagging-supply", points: 88, when: { link: ["drops", "on"], when: ["load"] },
    cause: "The voltage drops when motors or lights start",
    test: "Watch the voltage at the vehicle board while the motors run at full power.",
    fix: ["Give the board its own regulator.", "Use thicker wires, and take the supply straight from the battery."],
  },
  {
    id: "water-or-motors", points: 80, when: { link: ["drops"], when: ["water"] },
    cause: "Motors under load, or a fiber squeezed at the hull",
    test: "Tie the vehicle down in a tank and run the motors at full power with the short test cord. Still drops: it is the supply. Stable: it is the fiber.",
    fix: ["Supply: give the board its own regulator.", "Fiber: loosen the gland, and measure at 1550 nm before and after you tighten it."],
    part: "spool",
  },
  {
    id: "moving-fiber", points: 85, when: { link: ["drops", "off"], when: ["moving"] },
    cause: "The fiber is bent or pulled at the plug or the outlet",
    test: "Move the fiber by hand near the plug, the gland and the outlet while you watch {link}.",
    fix: ["Hold the fiber behind the plug, so that no pull reaches it.", "Keep bends wider than 15 mm radius.", "Round off every edge that the fiber touches."],
    part: "spool",
  },
  {
    id: "heat", points: 75, when: { link: ["drops", "on"], when: ["minutes"] },
    cause: "Heat, or a supply at its limit",
    test: "Run the same setup in the open for the same time, with a fan on the board.",
    fix: ["Fix the board to metal, so that the heat can leave.", "Add up the current of cameras, computer and board. Leave a third in reserve."],
  },
  {
    id: "network-load", points: 90, when: { link: ["on"], problem: ["quality", "all"], when: ["cameras"] },
    cause: "The cameras together send too much data, or draw too much power",
    test: "Unplug one camera. If everything is stable again, lower the bit rate of all cameras.",
    fix: ["Plan with up to 70 Mbit/s on a 100 Mbit/s line.", "Feed the cameras from a separate supply, not from the USB port of the computer."],
  },
  {
    id: "above-the-link", points: 65, when: { link: ["on"], problem: ["all", "data"] },
    cause: "The fiber works. The fault is in the network or the program",
    test: "Send a ping to the vehicle while the program shows no connection. Answers mean that the program is the problem.",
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
    test: "Measure the loss of the line. At least 3 dB must be left.",
    fix: ["Clean the plugs.", "Lower the bit rate of the camera for a test."],
  },
  {
    id: "serial-wiring", points: 85, when: { link: ["on"], problem: ["control"] },
    cause: "Wiring or format of the control signal",
    test: "Connect the remote control straight to the vehicle, without the fiber.",
    fix: ["Our surface units have a switch for SBUS or CRSF. It must match your receiver.", "Swap TX and RX, and connect both grounds.", "RS485 needs a board with an RS485 port."],
  },
];

export const NOTHING_FOUND = {
  id: "all-good", points: 0,
  cause: "These answers do not show a fault",
  test: "Watch the lights on both units at the moment when it fails, then choose again.",
  fix: ["Write down what ran at that moment: motors, lights, distance, time since the start."],
};
