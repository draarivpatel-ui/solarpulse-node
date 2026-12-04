export const PCB_DATA = {
  "board": {
    "copperWeightOz": 1,
    "heightMm": 28.0,
    "layers": 2,
    "silkscreen": "white",
    "soldermask": "green",
    "surfaceFinish": "lead free HASL",
    "thicknessMm": 1.6,
    "widthMm": 38.0
  },
  "components": [
    {
      "layer": "F",
      "package": "2 solder pads",
      "reference": "PV1",
      "rotation": 0,
      "value": "5 V 60 mA panel input",
      "x": 6.0,
      "y": 25.0
    },
    {
      "layer": "F",
      "package": "SOD-323",
      "reference": "D1",
      "rotation": 0,
      "value": "BAT54J",
      "x": 6.1,
      "y": 21.5
    },
    {
      "layer": "B",
      "package": "SMD radial can 21 mm",
      "reference": "C1",
      "rotation": 90,
      "value": "1.0 F 5.5 V",
      "x": 20.0,
      "y": 15.0
    },
    {
      "layer": "F",
      "package": "SOIC-8",
      "reference": "U1",
      "rotation": 0,
      "value": "ATtiny412",
      "x": 10.0,
      "y": 15.0
    },
    {
      "layer": "F",
      "package": "DFN-4",
      "reference": "U2",
      "rotation": 0,
      "value": "SHT40",
      "x": 28.0,
      "y": 8.0
    },
    {
      "layer": "F",
      "package": "SOT-23",
      "reference": "U3",
      "rotation": 0,
      "value": "MCP1700 3.3 V",
      "x": 15.0,
      "y": 7.0
    },
    {
      "layer": "F",
      "package": "0603",
      "reference": "LED1",
      "rotation": 0,
      "value": "red",
      "x": 33.0,
      "y": 22.0
    },
    {
      "layer": "F",
      "package": "0603",
      "reference": "R1",
      "rotation": 0,
      "value": "2.2k",
      "x": 31.0,
      "y": 20.0
    },
    {
      "layer": "F",
      "package": "0603",
      "reference": "R2",
      "rotation": 90,
      "value": "4.7k",
      "x": 25.0,
      "y": 11.6
    },
    {
      "layer": "F",
      "package": "0603",
      "reference": "R3",
      "rotation": 90,
      "value": "4.7k",
      "x": 26.2,
      "y": 11.6
    },
    {
      "layer": "F",
      "package": "0603",
      "reference": "R4",
      "rotation": 0,
      "value": "1.5M",
      "x": 17.5,
      "y": 20.0
    },
    {
      "layer": "F",
      "package": "0603",
      "reference": "R5",
      "rotation": 0,
      "value": "2.2M",
      "x": 19.5,
      "y": 20.0
    },
    {
      "layer": "F",
      "package": "0603",
      "reference": "C2",
      "rotation": 0,
      "value": "100 nF",
      "x": 10.0,
      "y": 18.8
    },
    {
      "layer": "F",
      "package": "0603",
      "reference": "C3",
      "rotation": 0,
      "value": "1 uF",
      "x": 13.0,
      "y": 10.0
    },
    {
      "layer": "F",
      "package": "0603",
      "reference": "C4",
      "rotation": 0,
      "value": "1 uF",
      "x": 17.0,
      "y": 10.0
    },
    {
      "layer": "F",
      "package": "1x3 2.54 mm",
      "reference": "J1",
      "rotation": 90,
      "value": "UPDI",
      "x": 35.4,
      "y": 7.54
    },
    {
      "layer": "F",
      "package": "1x4 2.54 mm",
      "reference": "J2",
      "rotation": 90,
      "value": "I2C",
      "x": 35.4,
      "y": 16.81
    }
  ],
  "designRules": {
    "edgeClearanceMm": 0.5,
    "minAnnularRingMm": 0.15,
    "minClearanceMm": 0.2,
    "minDrillMm": 0.45,
    "minTrackWidthMm": 0.2
  },
  "drc": {
    "checks": [
      {
        "limit": "38 mm x 28 mm",
        "observed": "38 mm x 28 mm",
        "pass": true,
        "rule": "board dimensions"
      },
      {
        "limitMm": 0.2,
        "observedMm": 0.25,
        "pass": true,
        "rule": "minimum track width"
      },
      {
        "limitMm": 0.2,
        "observedMm": 0.2,
        "pass": true,
        "rule": "minimum copper clearance"
      },
      {
        "limitMm": 0.45,
        "observedMm": 0.5,
        "pass": true,
        "rule": "minimum drill"
      },
      {
        "limitMm": 0.15,
        "observedMm": 0.2,
        "pass": true,
        "rule": "minimum annular ring"
      },
      {
        "limitMm": 0.5,
        "observedMm": 1.5,
        "pass": true,
        "rule": "edge clearance"
      },
      {
        "observed": 0,
        "pass": true,
        "rule": "unconnected required nets"
      }
    ],
    "status": "pass",
    "summary": {
      "boardAreaMm2": 1064,
      "componentCount": 17,
      "netCount": 11,
      "padCount": 46,
      "trackCount": 35,
      "viaCount": 14
    },
    "violations": []
  },
  "formatVersion": 1,
  "generator": "build_pcb.py 1.0.0",
  "keepouts": [
    {
      "layer": "F",
      "name": "U2 copper keepout",
      "reason": "Sensirion recommends no copper under the SHT40 except the pin pads and short outward escapes",
      "x1": 27.25,
      "x2": 28.75,
      "y1": 7.25,
      "y2": 8.75
    }
  ],
  "nets": [
    {
      "kind": "power",
      "name": "GND"
    },
    {
      "kind": "power",
      "name": "SOLAR_IN"
    },
    {
      "kind": "power",
      "name": "VCAP"
    },
    {
      "kind": "power",
      "name": "VDD3V3"
    },
    {
      "kind": "signal",
      "name": "SDA"
    },
    {
      "kind": "signal",
      "name": "SCL"
    },
    {
      "kind": "signal",
      "name": "UPDI"
    },
    {
      "kind": "signal",
      "name": "LED_CTRL"
    },
    {
      "kind": "signal",
      "name": "LED_A"
    },
    {
      "kind": "analog",
      "name": "CAP_SENSE"
    },
    {
      "kind": "unconnected",
      "name": "NC"
    }
  ],
  "notes": [
    "SHT40 is a 1.08 V to 3.6 V part. It is powered only from the regulated VDD3V3 rail.",
    "The supercapacitor is reverse blocked by D1. Panel open circuit voltage must be verified before connection because no active overvoltage clamp is fitted.",
    "The 2.3 V system cutoff is a conservative model boundary influenced by the regulator input range, not a measured brownout.",
    "PA0 is reserved for UPDI. PA1 and PA2 are the TWI SDA and SCL pins. PA7 observes the capacitor divider.",
    "J2 is an I2C expansion header. Do not attach a second 0x44 SHT40 while U2 is populated; use a different address device or depopulate U2."
  ],
  "pads": [
    {
      "component": "PV1",
      "drillMm": null,
      "heightMm": 3.0,
      "id": "PV1.1",
      "layer": "F",
      "net": "SOLAR_IN",
      "shape": "rect",
      "widthMm": 2.2,
      "x": 4.0,
      "y": 25.0
    },
    {
      "component": "PV1",
      "drillMm": null,
      "heightMm": 3.0,
      "id": "PV1.2",
      "layer": "F",
      "net": "GND",
      "shape": "rect",
      "widthMm": 2.2,
      "x": 8.0,
      "y": 25.0
    },
    {
      "component": "D1",
      "drillMm": null,
      "heightMm": 1.1,
      "id": "D1.1",
      "layer": "F",
      "net": "VCAP",
      "shape": "rect",
      "widthMm": 0.9,
      "x": 7.1,
      "y": 21.5
    },
    {
      "component": "D1",
      "drillMm": null,
      "heightMm": 1.1,
      "id": "D1.2",
      "layer": "F",
      "net": "SOLAR_IN",
      "shape": "rect",
      "widthMm": 0.9,
      "x": 5.1,
      "y": 21.5
    },
    {
      "component": "C1",
      "drillMm": null,
      "heightMm": 7.0,
      "id": "C1.1",
      "layer": "B",
      "net": "VCAP",
      "shape": "rect",
      "widthMm": 3.2,
      "x": 15.0,
      "y": 15.0
    },
    {
      "component": "C1",
      "drillMm": null,
      "heightMm": 7.0,
      "id": "C1.2",
      "layer": "B",
      "net": "GND",
      "shape": "rect",
      "widthMm": 3.2,
      "x": 25.0,
      "y": 15.0
    },
    {
      "component": "U1",
      "drillMm": null,
      "heightMm": 0.6,
      "id": "U1.1",
      "layer": "F",
      "net": "VDD3V3",
      "shape": "rect",
      "widthMm": 1.5,
      "x": 7.4,
      "y": 16.905
    },
    {
      "component": "U1",
      "drillMm": null,
      "heightMm": 0.6,
      "id": "U1.2",
      "layer": "F",
      "net": "NC",
      "shape": "rect",
      "widthMm": 1.5,
      "x": 7.4,
      "y": 15.635
    },
    {
      "component": "U1",
      "drillMm": null,
      "heightMm": 0.6,
      "id": "U1.3",
      "layer": "F",
      "net": "CAP_SENSE",
      "shape": "rect",
      "widthMm": 1.5,
      "x": 7.4,
      "y": 14.365
    },
    {
      "component": "U1",
      "drillMm": null,
      "heightMm": 0.6,
      "id": "U1.4",
      "layer": "F",
      "net": "SDA",
      "shape": "rect",
      "widthMm": 1.5,
      "x": 7.4,
      "y": 13.095
    },
    {
      "component": "U1",
      "drillMm": null,
      "heightMm": 0.6,
      "id": "U1.5",
      "layer": "F",
      "net": "SCL",
      "shape": "rect",
      "widthMm": 1.5,
      "x": 12.6,
      "y": 13.095
    },
    {
      "component": "U1",
      "drillMm": null,
      "heightMm": 0.6,
      "id": "U1.6",
      "layer": "F",
      "net": "UPDI",
      "shape": "rect",
      "widthMm": 1.5,
      "x": 12.6,
      "y": 14.365
    },
    {
      "component": "U1",
      "drillMm": null,
      "heightMm": 0.6,
      "id": "U1.7",
      "layer": "F",
      "net": "LED_CTRL",
      "shape": "rect",
      "widthMm": 1.5,
      "x": 12.6,
      "y": 15.635
    },
    {
      "component": "U1",
      "drillMm": null,
      "heightMm": 0.6,
      "id": "U1.8",
      "layer": "F",
      "net": "GND",
      "shape": "rect",
      "widthMm": 1.5,
      "x": 12.6,
      "y": 16.905
    },
    {
      "component": "U2",
      "drillMm": null,
      "heightMm": 0.55,
      "id": "U2.1",
      "layer": "F",
      "net": "SDA",
      "shape": "rect",
      "widthMm": 0.55,
      "x": 27.6,
      "y": 7.6
    },
    {
      "component": "U2",
      "drillMm": null,
      "heightMm": 0.55,
      "id": "U2.2",
      "layer": "F",
      "net": "SCL",
      "shape": "rect",
      "widthMm": 0.55,
      "x": 28.4,
      "y": 7.6
    },
    {
      "component": "U2",
      "drillMm": null,
      "heightMm": 0.55,
      "id": "U2.3",
      "layer": "F",
      "net": "VDD3V3",
      "shape": "rect",
      "widthMm": 0.55,
      "x": 28.4,
      "y": 8.4
    },
    {
      "component": "U2",
      "drillMm": null,
      "heightMm": 0.55,
      "id": "U2.4",
      "layer": "F",
      "net": "GND",
      "shape": "rect",
      "widthMm": 0.55,
      "x": 27.6,
      "y": 8.4
    },
    {
      "component": "U3",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "U3.1",
      "layer": "F",
      "net": "GND",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 14.05,
      "y": 6.0
    },
    {
      "component": "U3",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "U3.2",
      "layer": "F",
      "net": "VDD3V3",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 15.95,
      "y": 6.0
    },
    {
      "component": "U3",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "U3.3",
      "layer": "F",
      "net": "VCAP",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 15.0,
      "y": 8.05
    },
    {
      "component": "LED1",
      "drillMm": null,
      "heightMm": 1.0,
      "id": "LED1.1",
      "layer": "F",
      "net": "GND",
      "shape": "rect",
      "widthMm": 0.9,
      "x": 33.8,
      "y": 22.0
    },
    {
      "component": "LED1",
      "drillMm": null,
      "heightMm": 1.0,
      "id": "LED1.2",
      "layer": "F",
      "net": "LED_A",
      "shape": "rect",
      "widthMm": 0.9,
      "x": 32.2,
      "y": 22.0
    },
    {
      "component": "R1",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "R1.1",
      "layer": "F",
      "net": "LED_CTRL",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 30.2,
      "y": 20.0
    },
    {
      "component": "R1",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "R1.2",
      "layer": "F",
      "net": "LED_A",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 31.8,
      "y": 20.0
    },
    {
      "component": "R2",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "R2.1",
      "layer": "F",
      "net": "VDD3V3",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 25.0,
      "y": 11.0
    },
    {
      "component": "R2",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "R2.2",
      "layer": "F",
      "net": "SDA",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 25.0,
      "y": 12.2
    },
    {
      "component": "R3",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "R3.1",
      "layer": "F",
      "net": "VDD3V3",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 26.2,
      "y": 11.0
    },
    {
      "component": "R3",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "R3.2",
      "layer": "F",
      "net": "SCL",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 26.2,
      "y": 12.2
    },
    {
      "component": "R4",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "R4.1",
      "layer": "F",
      "net": "VCAP",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 17.0,
      "y": 20.0
    },
    {
      "component": "R4",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "R4.2",
      "layer": "F",
      "net": "CAP_SENSE",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 18.0,
      "y": 20.0
    },
    {
      "component": "R5",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "R5.1",
      "layer": "F",
      "net": "CAP_SENSE",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 19.0,
      "y": 20.0
    },
    {
      "component": "R5",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "R5.2",
      "layer": "F",
      "net": "GND",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 20.0,
      "y": 20.0
    },
    {
      "component": "C2",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "C2.1",
      "layer": "F",
      "net": "VDD3V3",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 9.2,
      "y": 18.8
    },
    {
      "component": "C2",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "C2.2",
      "layer": "F",
      "net": "GND",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 10.8,
      "y": 18.8
    },
    {
      "component": "C3",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "C3.1",
      "layer": "F",
      "net": "VCAP",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 12.2,
      "y": 10.0
    },
    {
      "component": "C3",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "C3.2",
      "layer": "F",
      "net": "GND",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 13.8,
      "y": 10.0
    },
    {
      "component": "C4",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "C4.1",
      "layer": "F",
      "net": "VDD3V3",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 16.2,
      "y": 10.0
    },
    {
      "component": "C4",
      "drillMm": null,
      "heightMm": 0.9,
      "id": "C4.2",
      "layer": "F",
      "net": "GND",
      "shape": "rect",
      "widthMm": 0.8,
      "x": 17.8,
      "y": 10.0
    },
    {
      "component": "J1",
      "drillMm": 0.9,
      "heightMm": 1.7,
      "id": "J1.1",
      "layer": "BOTH",
      "net": "GND",
      "shape": "circle",
      "widthMm": 1.7,
      "x": 35.4,
      "y": 5.0
    },
    {
      "component": "J1",
      "drillMm": 0.9,
      "heightMm": 1.7,
      "id": "J1.2",
      "layer": "BOTH",
      "net": "VDD3V3",
      "shape": "circle",
      "widthMm": 1.7,
      "x": 35.4,
      "y": 7.54
    },
    {
      "component": "J1",
      "drillMm": 0.9,
      "heightMm": 1.7,
      "id": "J1.3",
      "layer": "BOTH",
      "net": "UPDI",
      "shape": "circle",
      "widthMm": 1.7,
      "x": 35.4,
      "y": 10.08
    },
    {
      "component": "J2",
      "drillMm": 0.9,
      "heightMm": 1.7,
      "id": "J2.1",
      "layer": "BOTH",
      "net": "GND",
      "shape": "circle",
      "widthMm": 1.7,
      "x": 35.4,
      "y": 13.0
    },
    {
      "component": "J2",
      "drillMm": 0.9,
      "heightMm": 1.7,
      "id": "J2.2",
      "layer": "BOTH",
      "net": "VDD3V3",
      "shape": "circle",
      "widthMm": 1.7,
      "x": 35.4,
      "y": 15.54
    },
    {
      "component": "J2",
      "drillMm": 0.9,
      "heightMm": 1.7,
      "id": "J2.3",
      "layer": "BOTH",
      "net": "SDA",
      "shape": "circle",
      "widthMm": 1.7,
      "x": 35.4,
      "y": 18.08
    },
    {
      "component": "J2",
      "drillMm": 0.9,
      "heightMm": 1.7,
      "id": "J2.4",
      "layer": "BOTH",
      "net": "SCL",
      "shape": "circle",
      "widthMm": 1.7,
      "x": 35.4,
      "y": 20.62
    }
  ],
  "powerArchitecture": {
    "logicRailVolts": 3.3,
    "mcuBrownoutVolts": 1.8,
    "panelNominalCurrentMa": 60,
    "panelNominalVoltage": 5.0,
    "panelPeakWatts": 0.3,
    "schottkyDropVolts": 0.28,
    "senseDividerRatio": 0.5945945945945946,
    "supercapFarads": 1.0,
    "supercapRatedVolts": 5.5,
    "systemCutoffVolts": 2.3
  },
  "project": "SolarPulse Node",
  "tracks": [
    {
      "layer": "F",
      "net": "SOLAR_IN",
      "points": [
        [
          4,
          25
        ],
        [
          4,
          21.5
        ],
        [
          5.1,
          21.5
        ]
      ],
      "widthMm": 0.5
    },
    {
      "layer": "F",
      "net": "VCAP",
      "points": [
        [
          7.1,
          21.5
        ],
        [
          9,
          21.5
        ]
      ],
      "widthMm": 0.5
    },
    {
      "layer": "F",
      "net": "VCAP",
      "points": [
        [
          12.8,
          8.05
        ],
        [
          15,
          8.05
        ]
      ],
      "widthMm": 0.35
    },
    {
      "layer": "F",
      "net": "VCAP",
      "points": [
        [
          12.8,
          8.05
        ],
        [
          12.2,
          8.05
        ],
        [
          12.2,
          10
        ]
      ],
      "widthMm": 0.35
    },
    {
      "layer": "F",
      "net": "VCAP",
      "points": [
        [
          17,
          21.5
        ],
        [
          17,
          20
        ]
      ],
      "widthMm": 0.3
    },
    {
      "layer": "F",
      "net": "VDD3V3",
      "points": [
        [
          15.95,
          6
        ],
        [
          16.2,
          6
        ],
        [
          16.2,
          10
        ]
      ],
      "widthMm": 0.4
    },
    {
      "layer": "F",
      "net": "VDD3V3",
      "points": [
        [
          16.2,
          6.8
        ],
        [
          17.8,
          6.8
        ],
        [
          17.8,
          7
        ]
      ],
      "widthMm": 0.4
    },
    {
      "layer": "F",
      "net": "VDD3V3",
      "points": [
        [
          5.6,
          18.8
        ],
        [
          9.2,
          18.8
        ]
      ],
      "widthMm": 0.35
    },
    {
      "layer": "F",
      "net": "VDD3V3",
      "points": [
        [
          7.4,
          16.905
        ],
        [
          9,
          16.905
        ]
      ],
      "widthMm": 0.25
    },
    {
      "layer": "F",
      "net": "VDD3V3",
      "points": [
        [
          24,
          7
        ],
        [
          24,
          11
        ],
        [
          26.2,
          11
        ]
      ],
      "widthMm": 0.35
    },
    {
      "layer": "F",
      "net": "VDD3V3",
      "points": [
        [
          30.4,
          7
        ],
        [
          30.4,
          8.4
        ],
        [
          28.4,
          8.4
        ]
      ],
      "widthMm": 0.3
    },
    {
      "layer": "F",
      "net": "SDA",
      "points": [
        [
          7.4,
          13.095
        ],
        [
          10,
          13.095
        ],
        [
          10,
          9.3
        ]
      ],
      "widthMm": 0.25
    },
    {
      "layer": "F",
      "net": "SDA",
      "points": [
        [
          25,
          12.2
        ],
        [
          22.5,
          12.2
        ],
        [
          22.5,
          5.4
        ],
        [
          26.9,
          5.4
        ],
        [
          26.9,
          9.3
        ]
      ],
      "widthMm": 0.25
    },
    {
      "layer": "F",
      "net": "SDA",
      "points": [
        [
          26.9,
          9.3
        ],
        [
          26.9,
          7.6
        ],
        [
          27.6,
          7.6
        ]
      ],
      "widthMm": 0.25
    },
    {
      "layer": "F",
      "net": "SCL",
      "points": [
        [
          12.6,
          13.095
        ],
        [
          13.9,
          13.095
        ],
        [
          13.9,
          12.4
        ],
        [
          15,
          12.4
        ],
        [
          15,
          10.3
        ]
      ],
      "widthMm": 0.25
    },
    {
      "layer": "F",
      "net": "SCL",
      "points": [
        [
          26.2,
          12.2
        ],
        [
          26.2,
          13.55
        ],
        [
          31.8,
          13.55
        ],
        [
          31.8,
          10.3
        ]
      ],
      "widthMm": 0.25
    },
    {
      "layer": "F",
      "net": "SCL",
      "points": [
        [
          28.4,
          7.6
        ],
        [
          29,
          7.6
        ],
        [
          29,
          6.1
        ],
        [
          31.8,
          6.1
        ],
        [
          31.8,
          10.3
        ]
      ],
      "widthMm": 0.25
    },
    {
      "layer": "F",
      "net": "UPDI",
      "points": [
        [
          12.6,
          14.365
        ],
        [
          33,
          14.365
        ],
        [
          33,
          10.08
        ],
        [
          35.4,
          10.08
        ]
      ],
      "widthMm": 0.25
    },
    {
      "layer": "F",
      "net": "LED_CTRL",
      "points": [
        [
          12.6,
          15.635
        ],
        [
          14,
          15.635
        ],
        [
          14,
          16.4
        ],
        [
          29,
          16.4
        ],
        [
          29,
          19
        ],
        [
          30.2,
          19
        ],
        [
          30.2,
          20
        ]
      ],
      "widthMm": 0.25
    },
    {
      "layer": "F",
      "net": "LED_A",
      "points": [
        [
          31.8,
          20
        ],
        [
          32.2,
          20
        ],
        [
          32.2,
          22
        ]
      ],
      "widthMm": 0.25
    },
    {
      "layer": "F",
      "net": "CAP_SENSE",
      "points": [
        [
          7.4,
          14.365
        ],
        [
          6.2,
          14.365
        ],
        [
          6.2,
          17.8
        ],
        [
          18,
          17.8
        ],
        [
          18,
          20
        ]
      ],
      "widthMm": 0.25
    },
    {
      "layer": "F",
      "net": "CAP_SENSE",
      "points": [
        [
          18,
          20
        ],
        [
          19,
          20
        ]
      ],
      "widthMm": 0.25
    },
    {
      "layer": "B",
      "net": "VCAP",
      "points": [
        [
          9,
          21.5
        ],
        [
          17,
          21.5
        ]
      ],
      "widthMm": 0.6
    },
    {
      "layer": "B",
      "net": "VCAP",
      "points": [
        [
          15,
          21.5
        ],
        [
          15,
          15
        ]
      ],
      "widthMm": 0.6
    },
    {
      "layer": "B",
      "net": "VCAP",
      "points": [
        [
          14,
          15
        ],
        [
          14,
          8.05
        ],
        [
          12.8,
          8.05
        ]
      ],
      "widthMm": 0.6
    },
    {
      "layer": "B",
      "net": "VDD3V3",
      "points": [
        [
          5.6,
          4.5
        ],
        [
          33.8,
          4.5
        ]
      ],
      "widthMm": 0.5
    },
    {
      "layer": "B",
      "net": "VDD3V3",
      "points": [
        [
          5.6,
          4.5
        ],
        [
          5.6,
          18.8
        ]
      ],
      "widthMm": 0.5
    },
    {
      "layer": "B",
      "net": "VDD3V3",
      "points": [
        [
          17.8,
          4.5
        ],
        [
          17.8,
          7
        ]
      ],
      "widthMm": 0.5
    },
    {
      "layer": "B",
      "net": "VDD3V3",
      "points": [
        [
          24,
          4.5
        ],
        [
          24,
          7
        ]
      ],
      "widthMm": 0.5
    },
    {
      "layer": "B",
      "net": "VDD3V3",
      "points": [
        [
          30.4,
          4.5
        ],
        [
          30.4,
          7
        ]
      ],
      "widthMm": 0.5
    },
    {
      "layer": "B",
      "net": "VDD3V3",
      "points": [
        [
          5.6,
          18.8
        ],
        [
          9,
          18.8
        ],
        [
          9,
          16.905
        ]
      ],
      "widthMm": 0.3
    },
    {
      "layer": "B",
      "net": "VDD3V3",
      "points": [
        [
          33.8,
          4.5
        ],
        [
          33.8,
          15.54
        ],
        [
          35.4,
          15.54
        ]
      ],
      "widthMm": 0.5
    },
    {
      "layer": "B",
      "net": "VDD3V3",
      "points": [
        [
          33.8,
          7.54
        ],
        [
          35.4,
          7.54
        ]
      ],
      "widthMm": 0.4
    },
    {
      "layer": "B",
      "net": "SDA",
      "points": [
        [
          10,
          9.3
        ],
        [
          10,
          7
        ],
        [
          14.9,
          7
        ],
        [
          14.9,
          9.3
        ],
        [
          32.8,
          9.3
        ],
        [
          32.8,
          18.08
        ],
        [
          35.4,
          18.08
        ]
      ],
      "widthMm": 0.25
    },
    {
      "layer": "B",
      "net": "SCL",
      "points": [
        [
          15,
          10.3
        ],
        [
          31.8,
          10.3
        ],
        [
          31.8,
          20.62
        ],
        [
          35.4,
          20.62
        ]
      ],
      "widthMm": 0.25
    }
  ],
  "vias": [
    {
      "diameterMm": 0.9,
      "drillMm": 0.5,
      "net": "VCAP",
      "x": 9,
      "y": 21.5
    },
    {
      "diameterMm": 0.9,
      "drillMm": 0.5,
      "net": "VCAP",
      "x": 12.8,
      "y": 8.05
    },
    {
      "diameterMm": 0.9,
      "drillMm": 0.5,
      "net": "VCAP",
      "x": 17,
      "y": 21.5
    },
    {
      "diameterMm": 0.9,
      "drillMm": 0.5,
      "net": "VDD3V3",
      "x": 5.6,
      "y": 18.8
    },
    {
      "diameterMm": 0.9,
      "drillMm": 0.5,
      "net": "VDD3V3",
      "x": 17.8,
      "y": 7
    },
    {
      "diameterMm": 0.9,
      "drillMm": 0.5,
      "net": "VDD3V3",
      "x": 24,
      "y": 7
    },
    {
      "diameterMm": 0.9,
      "drillMm": 0.5,
      "net": "VDD3V3",
      "x": 30.4,
      "y": 7
    },
    {
      "diameterMm": 0.9,
      "drillMm": 0.5,
      "net": "VDD3V3",
      "x": 9,
      "y": 16.905
    },
    {
      "diameterMm": 0.9,
      "drillMm": 0.5,
      "net": "SDA",
      "x": 10,
      "y": 9.3
    },
    {
      "diameterMm": 0.9,
      "drillMm": 0.5,
      "net": "SDA",
      "x": 26.9,
      "y": 9.3
    },
    {
      "diameterMm": 0.9,
      "drillMm": 0.5,
      "net": "SCL",
      "x": 15,
      "y": 10.3
    },
    {
      "diameterMm": 0.9,
      "drillMm": 0.5,
      "net": "SCL",
      "x": 31.8,
      "y": 10.3
    },
    {
      "diameterMm": 0.9,
      "drillMm": 0.5,
      "net": "GND",
      "x": 22,
      "y": 2
    },
    {
      "diameterMm": 0.9,
      "drillMm": 0.5,
      "net": "GND",
      "x": 4,
      "y": 10
    }
  ],
  "zones": [
    {
      "clearanceMm": 0.25,
      "layer": "F",
      "net": "GND",
      "priority": 1,
      "thermalRelief": true
    },
    {
      "clearanceMm": 0.25,
      "layer": "B",
      "net": "GND",
      "priority": 1,
      "thermalRelief": true
    }
  ]
};
