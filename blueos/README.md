# Tether Planner for BlueOS

Four calculators for an ROV on a tether. They run on the vehicle, so they work beside the water without internet.

![Battery range and tether pull in the Tether Planner](https://raw.githubusercontent.com/zbl1998-sdjn/rov-fiber-tether-tools/main/blueos/screenshot.png)

| Calculator | What you enter | What you get |
| --- | --- | --- |
| Does the battery last there and back? | Distance, battery, speed, current, minutes of work | A cautious, a usual and a best distance, and where the energy goes |
| How far can it pull its tether? | Distance, bends, cable, current | Pull at the vehicle along the route, and the distance where it reaches half of the thrust |
| Fiber tether: no picture or no link? | What the lights on the units show | The likely cause and the first test |
| Fiber tether: is this loss reading normal? | OTDR or power meter reading, length | Normal or not, for the limit you choose |

The forms open with the values of a BlueROV2. Every value can be changed for another vehicle or cable.

## What it does on the vehicle

It serves one static page of about 210 kB from a 2 MB image. It does not read the autopilot, needs no privileges, stores nothing and sends nothing. The only links to the web are the data sheets, the source and our website.

## Limits

- Planning estimates. Test near the entrance first and note how much battery one kilometer takes.
- The tether calculator is for flooded tunnels, pipes and penstocks. In open water the shape of the cable in the current matters more than bends.
- Friction and current are typical values until you enter your own.

For civilian use.

## Source

The page is built from the same modules as the [command line tools and the web page](https://github.com/zbl1998-sdjn/rov-fiber-tether-tools), MIT license. Formulas, sources and tests are there. Questions and errors: [issues](https://github.com/zbl1998-sdjn/rov-fiber-tether-tools/issues).

Made by [OPTYRON](https://www.fiberopticlinks.com/tools/), a supplier of fiber spools and transceivers. We have no business link with Blue Robotics.
