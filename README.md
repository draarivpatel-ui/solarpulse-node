# SolarPulse Node

SolarPulse Node is a complete open source hardware design plus a deterministic offline browser workbench for a compact solar harvesting environmental pulse node. It is prepared for the Tindie x PCBWay Open Hardware Contest and is ready for fabrication review, but it has not been physically fabricated or bench tested by the author.

Live demo placeholder: https://aariv.xyz/solarpulse-node/

## What it is

- 38 mm x 28 mm two layer PCB
- ATtiny412 controller in SOIC-8
- 5 V 60 mA mini solar cell input
- BAT54JFILM Schottky reverse blocking diode
- 1.0 F 5.5 V surface mount supercapacitor energy store
- MCP1700 3.3 V low quiescent regulator for the sensor logic rail
- SHT40 I2C temperature and humidity sensor
- Four pin I2C expansion header
- Three pin UPDI programming header
- High impedance capacitor voltage sense divider
- Low current red LED pulse beacon
- Pure Python deterministic fabrication generator
- Zero dependency offline browser physics workbench

## Honest project status

This repository contains a complete design, simulation model, firmware sketch, BOM, PCB geometry, and fabrication file generator. It is not represented as fabricated hardware. No physical PCBA was ordered, assembled, measured, or environmentally tested for this submission package. All survival numbers are deterministic model outputs and should be treated as engineering estimates until validated on hardware.

## Quick start

```sh
# regenerate the deterministic hardware outputs
python3 hardware/build_pcb.py

# run the zero dependency test suite with Node.js 20 or newer
npm test

# serve the offline workbench locally
npm start
```

Then open http://127.0.0.1:4173/ in a browser. The application has no CDN, no external fonts, no analytics, no network calls, and a strict offline Content Security Policy.

## Repository layout

```text
hardware/build_pcb.py                  deterministic pure Python generator
hardware/bom.csv                       generated 14 row BOM
hardware/pcb.json                      generated board, pad, net, route, and DRC model
hardware/manifest.json                 generated fabrication hash manifest
hardware/gerbers/                      generated copper, mask, silkscreen, edge, drill files
firmware/solarpulse_attiny412.ino      generated ATtiny412 firmware sketch
src/solar-engine.js                    physics, SHA-256, export, bookmark, self-test engine
src/app.js                             browser application renderer and controller
src/pcb-data.js                        generated PCB data module
src/hardware-data.js                   generated BOM and manifest data module
index.html                             offline workbench shell
styles.css                             offline workbench presentation
serve.mjs                              zero dependency local static server
tests/                                 zero dependency node:test suite
TINDIE_PCBWAY_SUBMISSION.md            paste-ready contest submission text
LICENSE                                MIT license
```

## Power architecture

The solar cell charges the supercapacitor through a Schottky diode. The supercapacitor directly feeds the MCP1700 input. The regulated 3.3 V output powers the ATtiny412 and SHT40. This rail choice matters because the standard SHT40 is a 1.08 V to 3.6 V device and must not be connected directly to a 5 V supercapacitor bus.

The four pin J2 header exposes the regulated I2C bus for expansion. Because the onboard SHT40 uses address 0x44, do not attach a second 0x44 SHT40 while U2 is populated; use a different address device or depopulate U2.

The capacitor voltage is divided by 1.5M ohms over 2.2M ohms and measured at PA7. This keeps the nominal sense voltage at 3.27 V or below even at the supercapacitor's 5.5 V rating. The measurement is ratiometric when the ADC uses the regulated VDD rail as reference:

```text
Vadc = Vcap x 2.2 / 3.7
Vcap = (ADC ratio x 3.3 V) / (2.2 / 3.7)
```

The initial capacitor voltage is modeled as 4.55 V. The cutoff voltage is modeled as 2.30 V. For C = 1.0 F, usable energy is:

```text
Eusable = 0.5 x C x (4.55^2 - 2.30^2)
        = 7.70625 J
```

## Deterministic seven day storm result

The default judge scenario uses the 5-Day Storm profile, defined as deep indoor storm exposure with five dark days followed by two brighter recovery days. This is intentionally a difficult low light case, not a claim about every outdoor storm.

With the default 1.0 F capacitor, 18 s base interval, and 1.00 x LED duty scale, the current engine reports:

| Metric | Naive fixed interval | SolarPulse adaptive guard |
| --- | ---: | ---: |
| Autonomy | 2.604167 days | 7.000000 days |
| Survived full week | no | yes |
| Minimum capacitor voltage | 2.067881 V | 2.822866 V |
| Final capacitor voltage | 2.243099 V | 3.222502 V |
| Direct coupled harvest | 14.459718 J | 13.961429 J |
| Total load | 22.295221 J | 19.120420 J |

The harvest totals differ slightly because direct coupled extraction depends on instantaneous capacitor voltage. The ideal MPPT estimate for the same profile is 23.324634 J. This comparison is included to show why a future MPPT front end is valuable, while the current hardware remains simple and low cost.

The panel is reverse blocked by D1, but no active overvoltage clamp is fitted. Verify the panel open circuit voltage in the intended light conditions before connecting it so the 5.5 V supercapacitor rating is never exceeded.

## Firmware behavior

The generated ATtiny412 sketch:

1. Starts the RTC periodic interrupt timer.
2. Measures capacitor voltage through PA7 with four averaged ADC reads.
3. Chooses an adaptive sleep interval:
   - 18 s when healthy
   - 45 s below 4.20 V
   - 150 s below 3.55 V
   - 240 s below 3.00 V
   - 360 s below 2.60 V
   - 600 s below 2.35 V
4. Reduces and then disables LED pulsing as voltage falls.
5. Reads the SHT40 at address 0x44 using the high precision measurement command.
6. Validates both Sensirion CRC-8 bytes before accepting a sample.
7. Uses power down sleep between one second RTC wake ticks.

## Fabrication outputs

Running `python3 hardware/build_pcb.py` regenerates:

- `hardware/bom.csv`
- `hardware/pcb.json`
- `hardware/manifest.json`
- `hardware/gerbers/solarpulse-node-F_Cu.gtl`
- `hardware/gerbers/solarpulse-node-B_Cu.gbl`
- `hardware/gerbers/solarpulse-node-F_Mask.gts`
- `hardware/gerbers/solarpulse-node-B_Mask.gtb`
- `hardware/gerbers/solarpulse-node-F_SilkS.gto`
- `hardware/gerbers/solarpulse-node-B_SilkS.gbo`
- `hardware/gerbers/solarpulse-node-Edge_Cuts.gm1`
- `hardware/gerbers/solarpulse-node-drill.drl`
- `firmware/solarpulse_attiny412.ino`
- `src/pcb-data.js`
- `src/hardware-data.js`

The generator uses no random values, timestamps, network calls, external libraries, or host specific paths. `hardware/manifest.json` contains SHA-256 hashes for the generated fabrication inputs and a canonical audit digest.

## BOM cost summary

The generated BOM has 14 rows and a unit parts subtotal of $16.38 before PCB fabrication, shipping, tax, assembly, or volume discounts. The largest cost is the 1.0 F surface mount supercapacitor. Prices are realistic snapshot estimates, not live quotes.

## Browser workbench security model

The workbench is deliberately constrained:

- strict offline CSP
- no external dependencies
- no CDN links
- no network fetches
- no inline scripts
- no inline styles
- no `innerHTML`
- no emoji
- no em dash or en dash characters in the application files
- CSV formula escaping for spreadsheet safety
- strict `#sp=` bookmark validation and hostile key rejection
- pure JavaScript SHA-256 known answer tested in the test suite

## AI disclosure

AI assistance was used to help design, implement, document, and test this project. The generated engineering artifacts were reviewed and curated for this submission package. All simulation outputs are deterministic and reproducible locally. AI use does not imply physical fabrication, assembly, or laboratory validation.

## License

MIT. See `LICENSE`.
