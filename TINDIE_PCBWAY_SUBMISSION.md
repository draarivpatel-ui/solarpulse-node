# Tindie x PCBWay Open Hardware Contest submission pack

Project title: SolarPulse Node

Live demo placeholder: https://aariv.xyz/solarpulse-node/

## One sentence summary

SolarPulse Node is a compact open source solar harvesting environmental pulse node design that survives deep low light weeks by adapting its sensing and LED duty cycle to the measured supercapacitor voltage.

## Problem

Small environmental sensor nodes are often designed around a fixed measurement interval. That works while light is available, but during a stormy week or dark indoor deployment the energy store can enter a downward spiral: the node keeps waking at the same rate, the status LED keeps consuming a meaningful share of the remaining energy, and the capacitor voltage crosses the controller cutoff before sunlight returns.

The design question is not simply how to add a larger battery. The useful question is how a tiny, low cost, solderable node can make better use of the energy it already has.

## Solution

SolarPulse Node is a 38 mm x 28 mm two layer open hardware design using:

- ATtiny412 low power AVR controller
- 5 V 60 mA mini solar cell input
- BAT54JFILM Schottky reverse blocking diode
- 1.0 F 5.5 V surface mount supercapacitor
- MCP1700 3.3 V low quiescent regulator
- SHT40 I2C temperature and humidity sensor
- UPDI programming header
- I2C expansion header
- high impedance capacitor voltage divider
- low current red LED pulse beacon

The firmware measures the capacitor voltage before every sensing cycle. When voltage is high it uses the normal measurement interval. When voltage falls it stretches the sleep interval, reduces the optical pulse, and finally disables the LED entirely. The node therefore prioritizes environmental sensing and survival over cosmetic status indication exactly when energy is scarce.

The panel is reverse blocked by D1, but no active overvoltage clamp is fitted. Verify the panel open circuit voltage in the intended light conditions before connecting it so the 5.5 V supercapacitor rating is never exceeded.

## Why PCBWay fabrication matters

The board is intentionally small and uses real surface mount parts, including a 1.5 mm DFN humidity sensor and a large surface mount supercapacitor. PCBWay fabrication and assembly are a natural fit because the design combines compact routing, fine pitch sensor packaging, controlled two layer stackup, and mixed component sizes. The deterministic generator emits copper, mask, silkscreen, edge cut, and Excellon drill files for fabrication review.

## Deterministic seven day judge demonstration

The repository includes an offline browser workbench. Pressing the Run 30s judge demo button executes the real physics engine locally. There is no server, no remote API, no CDN, and no hidden randomness.

Default scenario:

- 5-Day Storm profile, defined as deep indoor storm exposure
- 1.0 F capacitor
- 18 s base sleep interval
- 1.00 x LED duty scale
- 4.55 V initial capacitor voltage
- 2.30 V cutoff voltage
- seven day simulation horizon

Current deterministic result:

| Metric | Naive fixed interval | SolarPulse adaptive guard |
| --- | ---: | ---: |
| Autonomy | 2.604167 days | 7.000000 days |
| Survived full week | no | yes |
| Minimum capacitor voltage | 2.067881 V | 2.822866 V |
| Final capacitor voltage | 2.243099 V | 3.222502 V |
| Direct coupled harvest | 14.459718 J | 13.961429 J |
| Total load | 22.295221 J | 19.120420 J |

The workbench also estimates that an ideal MPPT front end could recover 23.324634 J in the same scenario. The difference is displayed as a design exploration result. It is not claimed as measured hardware performance.

## Power budget math

The energy available in the capacitor is modeled directly:

```text
E = 0.5 x C x V^2
```

At C = 1.0 F, the usable energy from 4.55 V down to 2.30 V is:

```text
Eusable = 0.5 x 1.0 x (4.55^2 - 2.30^2)
        = 7.70625 J
```

The load model includes:

- ATtiny412 RTC sleep current estimate
- MCP1700 quiescent current
- SHT40 idle current
- high impedance sense divider current
- board leakage allowance
- supercapacitor leakage allowance
- ADC measurement energy
- I2C measurement energy
- controller processing energy
- LED pulse energy

The harvest model includes:

- 0.30 W peak panel power at 1000 W/m2
- deterministic irradiance profiles
- direct coupled extraction efficiency
- capacitor voltage headroom
- a separate ideal MPPT estimate for comparison

The purpose of the model is transparent engineering comparison. It is deliberately inspectable rather than a black box claims generator.

## BOM cost breakdown

The generated BOM has 14 rows and a unit parts subtotal of $16.38 before PCB fabrication, assembly, shipping, and tax. Major cost contributors:

| Item | Approximate unit cost |
| --- | ---: |
| KEMET 1.0 F 5.5 V SMD supercapacitor | $6.48 |
| Sensirion SHT40 humidity and temperature sensor | $2.86 |
| 5 V 60 mA mini solar cell | $5.45 |
| Microchip ATtiny412 | $0.61 |
| Microchip MCP1700 regulator | $0.36 |
| Remaining diode, LED, resistors, capacitors, header | $0.62 |

Prices are realistic snapshot estimates rather than live distributor quotes.

## Open source artifacts included

- Pure Python deterministic fabrication generator
- Generated BOM
- Generated PCB geometry JSON
- Generated Gerber copper layers
- Generated solder mask layers
- Generated silkscreen layer
- Generated board outline
- Generated Excellon drill file
- Generated ATtiny412 firmware sketch
- Offline interactive browser workbench
- Zero dependency SHA-256 audit digest
- Zero dependency Node test suite with more than 100 deterministic checks
- MIT license

## Reproducibility

Run:

```sh
python3 hardware/build_pcb.py
npm test
npm start
```

The generator uses only the Python standard library. The browser workbench uses no package dependencies. The test suite uses only `node:test` and Node built-in modules.

## Honest fabrication and testing statement

SolarPulse Node is a complete open source hardware design and fabrication preparation package. The author has not physically fabricated, assembled, powered, or bench tested this exact board. The Gerber and drill files are generated deterministically and are ready for fabrication review, but they should still receive normal pre-production design rule and manufacturer capability checks. All autonomy, voltage, harvest, and MPPT values shown in the workbench are simulation outputs, not measurements.

## AI disclosure

AI assistance was used in the design, implementation, documentation, and testing workflow for this project. The submission package is transparent about that assistance. AI was not used as a substitute for physical validation claims: no fabricated hardware or laboratory measurement is claimed. The deterministic source files, tests, and generated artifacts are included so judges can inspect and reproduce the work locally.

## Why this project deserves attention

SolarPulse Node combines three things that are often separated:

1. A compact and plausible low power hardware design.
2. A transparent power model that judges can run and modify offline.
3. Deterministic fabrication artifacts with cryptographic audit hashes.

It is small enough to understand in one sitting, but complete enough to fabricate, critique, extend, and improve. The most important design behavior is also easy to explain: when the capacitor voltage falls, the node stops pretending that energy is unlimited.
