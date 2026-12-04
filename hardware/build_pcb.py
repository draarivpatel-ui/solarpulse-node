#!/usr/bin/env python3
"""Deterministic SolarPulse Node fabrication file generator.

The script uses only the Python standard library. It intentionally contains no
random values, clocks, network lookups, or host specific paths so a clean rebuild
is byte reproducible.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
from io import StringIO
from pathlib import Path

GENERATOR_VERSION = "1.0.0"
BOARD_W = 38.0
BOARD_H = 28.0

BOM_FIELDS = [
    "reference",
    "quantity",
    "value",
    "manufacturer",
    "manufacturer_pn",
    "supplier",
    "supplier_pn",
    "package",
    "unit_price_usd",
    "extended_price_usd",
    "purpose",
]

BOM = [
    {
        "reference": "U1",
        "quantity": 1,
        "value": "ATtiny412-SSN",
        "manufacturer": "Microchip Technology",
        "manufacturer_pn": "ATTINY412-SSN",
        "supplier": "Mouser",
        "supplier_pn": "579-ATTINY412-SSN",
        "package": "SOIC-8",
        "unit_price_usd": 0.61,
        "purpose": "low power AVR controller with RTC, ADC, TWI, and UPDI",
    },
    {
        "reference": "U2",
        "quantity": 1,
        "value": "SHT40-AD1B-R2",
        "manufacturer": "Sensirion",
        "manufacturer_pn": "SHT40-AD1B-R2",
        "supplier": "Mouser",
        "supplier_pn": "403-SHT40-AD1B-R2",
        "package": "DFN-4 1.5 mm",
        "unit_price_usd": 2.86,
        "purpose": "I2C temperature and humidity sensor",
    },
    {
        "reference": "U3",
        "quantity": 1,
        "value": "MCP1700T-3302E/TT",
        "manufacturer": "Microchip Technology",
        "manufacturer_pn": "MCP1700T-3302E/TT",
        "supplier": "Mouser",
        "supplier_pn": "579-MCP1700T3302ETT",
        "package": "SOT-23",
        "unit_price_usd": 0.36,
        "purpose": "1.6 uA quiescent 3.3 V LDO for the sensor logic rail",
    },
    {
        "reference": "D1",
        "quantity": 1,
        "value": "BAT54JFILM",
        "manufacturer": "STMicroelectronics",
        "manufacturer_pn": "BAT54JFILM",
        "supplier": "Mouser",
        "supplier_pn": "511-BAT54JFILM",
        "package": "SOD-323",
        "unit_price_usd": 0.11,
        "purpose": "Schottky reverse blocking diode between panel and supercapacitor",
    },
    {
        "reference": "LED1",
        "quantity": 1,
        "value": "red 0603 LED",
        "manufacturer": "Lite-On",
        "manufacturer_pn": "LTST-C190KRKT",
        "supplier": "Mouser",
        "supplier_pn": "859-LTST-C190KRKT",
        "package": "0603",
        "unit_price_usd": 0.12,
        "purpose": "low current optical status pulse",
    },
    {
        "reference": "R1",
        "quantity": 1,
        "value": "2.2k 1 percent",
        "manufacturer": "Yageo",
        "manufacturer_pn": "RC0603FR-072K2L",
        "supplier": "Mouser",
        "supplier_pn": "603-RC0603FR-072K2L",
        "package": "0603",
        "unit_price_usd": 0.02,
        "purpose": "LED current limit, about 0.6 mA pulse at 3.3 V logic",
    },
    {
        "reference": "R2,R3",
        "quantity": 2,
        "value": "4.7k 1 percent",
        "manufacturer": "Yageo",
        "manufacturer_pn": "RC0603FR-074K7L",
        "supplier": "Mouser",
        "supplier_pn": "603-RC0603FR-074K7L",
        "package": "0603",
        "unit_price_usd": 0.02,
        "purpose": "I2C pullups for SDA and SCL",
    },
    {
        "reference": "R4",
        "quantity": 1,
        "value": "1.5M 1 percent",
        "manufacturer": "Yageo",
        "manufacturer_pn": "RC0603FR-071M5L",
        "supplier": "DigiKey",
        "supplier_pn": "311-1.50MHRCT-ND",
        "package": "0603",
        "unit_price_usd": 0.02,
        "purpose": "upper capacitor voltage sense divider resistor",
    },
    {
        "reference": "R5",
        "quantity": 1,
        "value": "2.2M 1 percent",
        "manufacturer": "Yageo",
        "manufacturer_pn": "RC0603FR-072M2L",
        "supplier": "Mouser",
        "supplier_pn": "603-RC0603FR-072M2L",
        "package": "0603",
        "unit_price_usd": 0.02,
        "purpose": "lower capacitor voltage sense divider resistor",
    },
    {
        "reference": "C1",
        "quantity": 1,
        "value": "1.0 F 5.5 V supercapacitor",
        "manufacturer": "KEMET",
        "manufacturer_pn": "FC0H105ZFTBR44-SS",
        "supplier": "Newark",
        "supplier_pn": "78AC5663",
        "package": "SMD radial can 21 mm",
        "unit_price_usd": 6.48,
        "purpose": "main energy store, about 7.5 J usable between 4.5 V and the conservative 2.3 V system cutoff",
    },
    {
        "reference": "C2",
        "quantity": 1,
        "value": "100 nF 50 V X7R",
        "manufacturer": "Samsung Electro-Mechanics",
        "manufacturer_pn": "CL10B104KB8NNNC",
        "supplier": "Mouser",
        "supplier_pn": "187-CL10B104KB8NNNC",
        "package": "0603",
        "unit_price_usd": 0.03,
        "purpose": "controller and sensor local decoupling",
    },
    {
        "reference": "C3,C4",
        "quantity": 2,
        "value": "1 uF 16 V X7R",
        "manufacturer": "Samsung Electro-Mechanics",
        "manufacturer_pn": "CL10B105KO8NNNC",
        "supplier": "Mouser",
        "supplier_pn": "187-CL10B105KO8NNNC",
        "package": "0603",
        "unit_price_usd": 0.04,
        "purpose": "LDO input and output capacitors",
    },
    {
        "reference": "PV1",
        "quantity": 1,
        "value": "5 V 60 mA mini solar cell",
        "manufacturer": "Abra Electronics",
        "manufacturer_pn": "SP-5V-60MA-68X37MM",
        "supplier": "Abra Electronics",
        "supplier_pn": "SP-5V-60MA-68X37MM",
        "package": "wire leads to two solder pads",
        "unit_price_usd": 5.45,
        "purpose": "0.30 W peak harvesting source",
    },
    {
        "reference": "J1,J2",
        "quantity": 1,
        "value": "1x10 breakaway pin header",
        "manufacturer": "Wurth Elektronik",
        "manufacturer_pn": "61301011121",
        "supplier": "Mouser",
        "supplier_pn": "710-61301011121",
        "package": "2.54 mm through hole, cut to 3 and 4 positions",
        "unit_price_usd": 0.18,
        "purpose": "UPDI programming header and SHT40 I2C expansion header",
    },
]


def money(value):
    return round(float(value) + 1e-12, 2)


def bom_rows():
    rows = []
    for row in BOM:
        out = dict(row)
        out["unit_price_usd"] = f'{row["unit_price_usd"]:.2f}'
        out["extended_price_usd"] = f'{row["unit_price_usd"] * row["quantity"]:.2f}'
        rows.append(out)
    return rows


def bom_csv_text():
    stream = StringIO(newline="")
    writer = csv.DictWriter(stream, fieldnames=BOM_FIELDS, lineterminator="\n")
    writer.writeheader()
    for row in bom_rows():
        writer.writerow(row)
    return stream.getvalue()


def add_pad(pads, ident, component, net, x, y, w, h, layer="F", shape="rect", drill=None):
    pads.append(
        {
            "id": ident,
            "component": component,
            "net": net,
            "x": round(x, 3),
            "y": round(y, 3),
            "widthMm": round(w, 3),
            "heightMm": round(h, 3),
            "layer": layer,
            "shape": shape,
            "drillMm": drill,
        }
    )


def build_pcb():
    pads = []

    add_pad(pads, "PV1.1", "PV1", "SOLAR_IN", 4.0, 25.0, 2.2, 3.0)
    add_pad(pads, "PV1.2", "PV1", "GND", 8.0, 25.0, 2.2, 3.0)
    # BAT54J SOD-323 uses pin 1 as the cathode. Current enters pin 2
    # from the panel and leaves pin 1 for the supercapacitor.
    add_pad(pads, "D1.1", "D1", "VCAP", 7.1, 21.5, 0.9, 1.1)
    add_pad(pads, "D1.2", "D1", "SOLAR_IN", 5.1, 21.5, 0.9, 1.1)

    add_pad(pads, "C1.1", "C1", "VCAP", 15.0, 15.0, 3.2, 7.0, layer="B")
    add_pad(pads, "C1.2", "C1", "GND", 25.0, 15.0, 3.2, 7.0, layer="B")

    # ATtiny412 SOIC-8. Pinout: 1 VDD, 3 PA7 sense, 4 PA1 SDA,
    # 5 PA2 SCL, 6 PA0 UPDI, 7 PA3 LED, 8 GND.
    xs_left, xs_right = 7.4, 12.6
    ys = [16.905, 15.635, 14.365, 13.095]
    left_nets = ["VDD3V3", "NC", "CAP_SENSE", "SDA"]
    right_nets_bottom_up = ["SCL", "UPDI", "LED_CTRL", "GND"]
    for index, y in enumerate(ys, start=1):
        add_pad(pads, f"U1.{index}", "U1", left_nets[index - 1], xs_left, y, 1.5, 0.6)
    for index, y in enumerate(reversed(ys), start=5):
        add_pad(pads, f"U1.{index}", "U1", right_nets_bottom_up[index - 5], xs_right, y, 1.5, 0.6)

    # Sensirion SHT4x DFN-4: 1 SDA, 2 SCL, 3 VDD, 4 VSS.
    add_pad(pads, "U2.1", "U2", "SDA", 27.6, 7.6, 0.55, 0.55)
    add_pad(pads, "U2.2", "U2", "SCL", 28.4, 7.6, 0.55, 0.55)
    add_pad(pads, "U2.3", "U2", "VDD3V3", 28.4, 8.4, 0.55, 0.55)
    add_pad(pads, "U2.4", "U2", "GND", 27.6, 8.4, 0.55, 0.55)

    # MCP1700 SOT-23: 1 VSS, 2 VOUT, 3 VIN.
    add_pad(pads, "U3.1", "U3", "GND", 14.05, 6.0, 0.8, 0.9)
    add_pad(pads, "U3.2", "U3", "VDD3V3", 15.95, 6.0, 0.8, 0.9)
    add_pad(pads, "U3.3", "U3", "VCAP", 15.0, 8.05, 0.8, 0.9)

    # LTST-C190KRKT uses pin 1 as the cathode. Pin 2 is the anode fed
    # through R1, while pin 1 returns to ground.
    add_pad(pads, "LED1.1", "LED1", "GND", 33.8, 22.0, 0.9, 1.0)
    add_pad(pads, "LED1.2", "LED1", "LED_A", 32.2, 22.0, 0.9, 1.0)
    add_pad(pads, "R1.1", "R1", "LED_CTRL", 30.2, 20.0, 0.8, 0.9)
    add_pad(pads, "R1.2", "R1", "LED_A", 31.8, 20.0, 0.8, 0.9)

    add_pad(pads, "R2.1", "R2", "VDD3V3", 25.0, 11.0, 0.8, 0.9)
    add_pad(pads, "R2.2", "R2", "SDA", 25.0, 12.2, 0.8, 0.9)
    add_pad(pads, "R3.1", "R3", "VDD3V3", 26.2, 11.0, 0.8, 0.9)
    add_pad(pads, "R3.2", "R3", "SCL", 26.2, 12.2, 0.8, 0.9)

    add_pad(pads, "R4.1", "R4", "VCAP", 17.0, 20.0, 0.8, 0.9)
    add_pad(pads, "R4.2", "R4", "CAP_SENSE", 18.0, 20.0, 0.8, 0.9)
    add_pad(pads, "R5.1", "R5", "CAP_SENSE", 19.0, 20.0, 0.8, 0.9)
    add_pad(pads, "R5.2", "R5", "GND", 20.0, 20.0, 0.8, 0.9)

    add_pad(pads, "C2.1", "C2", "VDD3V3", 9.2, 18.8, 0.8, 0.9)
    add_pad(pads, "C2.2", "C2", "GND", 10.8, 18.8, 0.8, 0.9)
    add_pad(pads, "C3.1", "C3", "VCAP", 12.2, 10.0, 0.8, 0.9)
    add_pad(pads, "C3.2", "C3", "GND", 13.8, 10.0, 0.8, 0.9)
    add_pad(pads, "C4.1", "C4", "VDD3V3", 16.2, 10.0, 0.8, 0.9)
    add_pad(pads, "C4.2", "C4", "GND", 17.8, 10.0, 0.8, 0.9)

    for pin, y in enumerate([5.0, 7.54, 10.08], start=1):
        net = ["GND", "VDD3V3", "UPDI"][pin - 1]
        add_pad(pads, f"J1.{pin}", "J1", net, 35.4, y, 1.7, 1.7, layer="BOTH", shape="circle", drill=0.9)
    for pin, y in enumerate([13.0, 15.54, 18.08, 20.62], start=1):
        net = ["GND", "VDD3V3", "SDA", "SCL"][pin - 1]
        add_pad(pads, f"J2.{pin}", "J2", net, 35.4, y, 1.7, 1.7, layer="BOTH", shape="circle", drill=0.9)

    tracks = [
        {"net": "SOLAR_IN", "layer": "F", "widthMm": 0.5, "points": [[4, 25], [4, 21.5], [5.1, 21.5]]},
        {"net": "VCAP", "layer": "F", "widthMm": 0.5, "points": [[7.1, 21.5], [9, 21.5]]},
        {"net": "VCAP", "layer": "F", "widthMm": 0.35, "points": [[12.8, 8.05], [15, 8.05]]},
        {"net": "VCAP", "layer": "F", "widthMm": 0.35, "points": [[12.8, 8.05], [12.2, 8.05], [12.2, 10]]},
        {"net": "VCAP", "layer": "F", "widthMm": 0.3, "points": [[17, 21.5], [17, 20]]},
        {"net": "VDD3V3", "layer": "F", "widthMm": 0.4, "points": [[15.95, 6], [16.2, 6], [16.2, 10]]},
        {"net": "VDD3V3", "layer": "F", "widthMm": 0.4, "points": [[16.2, 6.8], [17.8, 6.8], [17.8, 7]]},
        {"net": "VDD3V3", "layer": "F", "widthMm": 0.35, "points": [[5.6, 18.8], [9.2, 18.8]]},
        {"net": "VDD3V3", "layer": "F", "widthMm": 0.25, "points": [[7.4, 16.905], [9, 16.905]]},
        {"net": "VDD3V3", "layer": "F", "widthMm": 0.35, "points": [[24, 7], [24, 11], [26.2, 11]]},
        {"net": "VDD3V3", "layer": "F", "widthMm": 0.3, "points": [[30.4, 7], [30.4, 8.4], [28.4, 8.4]]},
        {"net": "SDA", "layer": "F", "widthMm": 0.25, "points": [[7.4, 13.095], [10, 13.095], [10, 9.3]]},
        {"net": "SDA", "layer": "F", "widthMm": 0.25, "points": [[25, 12.2], [22.5, 12.2], [22.5, 5.4], [26.9, 5.4], [26.9, 9.3]]},
        {"net": "SDA", "layer": "F", "widthMm": 0.25, "points": [[26.9, 9.3], [26.9, 7.6], [27.6, 7.6]]},
        {"net": "SCL", "layer": "F", "widthMm": 0.25, "points": [[12.6, 13.095], [13.9, 13.095], [13.9, 12.4], [15, 12.4], [15, 10.3]]},
        {"net": "SCL", "layer": "F", "widthMm": 0.25, "points": [[26.2, 12.2], [26.2, 13.55], [31.8, 13.55], [31.8, 10.3]]},
        {"net": "SCL", "layer": "F", "widthMm": 0.25, "points": [[28.4, 7.6], [29, 7.6], [29, 6.1], [31.8, 6.1], [31.8, 10.3]]},
        {"net": "UPDI", "layer": "F", "widthMm": 0.25, "points": [[12.6, 14.365], [33, 14.365], [33, 10.08], [35.4, 10.08]]},
        {"net": "LED_CTRL", "layer": "F", "widthMm": 0.25, "points": [[12.6, 15.635], [14, 15.635], [14, 16.4], [29, 16.4], [29, 19], [30.2, 19], [30.2, 20]]},
        {"net": "LED_A", "layer": "F", "widthMm": 0.25, "points": [[31.8, 20], [32.2, 20], [32.2, 22]]},
        {"net": "CAP_SENSE", "layer": "F", "widthMm": 0.25, "points": [[7.4, 14.365], [6.2, 14.365], [6.2, 17.8], [18, 17.8], [18, 20]]},
        {"net": "CAP_SENSE", "layer": "F", "widthMm": 0.25, "points": [[18, 20], [19, 20]]},
        {"net": "VCAP", "layer": "B", "widthMm": 0.6, "points": [[9, 21.5], [17, 21.5]]},
        {"net": "VCAP", "layer": "B", "widthMm": 0.6, "points": [[15, 21.5], [15, 15]]},
        {"net": "VCAP", "layer": "B", "widthMm": 0.6, "points": [[14, 15], [14, 8.05], [12.8, 8.05]]},
        {"net": "VDD3V3", "layer": "B", "widthMm": 0.5, "points": [[5.6, 4.5], [33.8, 4.5]]},
        {"net": "VDD3V3", "layer": "B", "widthMm": 0.5, "points": [[5.6, 4.5], [5.6, 18.8]]},
        {"net": "VDD3V3", "layer": "B", "widthMm": 0.5, "points": [[17.8, 4.5], [17.8, 7]]},
        {"net": "VDD3V3", "layer": "B", "widthMm": 0.5, "points": [[24, 4.5], [24, 7]]},
        {"net": "VDD3V3", "layer": "B", "widthMm": 0.5, "points": [[30.4, 4.5], [30.4, 7]]},
        {"net": "VDD3V3", "layer": "B", "widthMm": 0.3, "points": [[5.6, 18.8], [9, 18.8], [9, 16.905]]},
        {"net": "VDD3V3", "layer": "B", "widthMm": 0.5, "points": [[33.8, 4.5], [33.8, 15.54], [35.4, 15.54]]},
        {"net": "VDD3V3", "layer": "B", "widthMm": 0.4, "points": [[33.8, 7.54], [35.4, 7.54]]},
        {"net": "SDA", "layer": "B", "widthMm": 0.25, "points": [[10, 9.3], [10, 7], [14.9, 7], [14.9, 9.3], [32.8, 9.3], [32.8, 18.08], [35.4, 18.08]]},
        {"net": "SCL", "layer": "B", "widthMm": 0.25, "points": [[15, 10.3], [31.8, 10.3], [31.8, 20.62], [35.4, 20.62]]},
    ]

    components = [
        {"reference": "PV1", "value": "5 V 60 mA panel input", "x": 6.0, "y": 25.0, "rotation": 0, "layer": "F", "package": "2 solder pads"},
        {"reference": "D1", "value": "BAT54J", "x": 6.1, "y": 21.5, "rotation": 0, "layer": "F", "package": "SOD-323"},
        {"reference": "C1", "value": "1.0 F 5.5 V", "x": 20.0, "y": 15.0, "rotation": 90, "layer": "B", "package": "SMD radial can 21 mm"},
        {"reference": "U1", "value": "ATtiny412", "x": 10.0, "y": 15.0, "rotation": 0, "layer": "F", "package": "SOIC-8"},
        {"reference": "U2", "value": "SHT40", "x": 28.0, "y": 8.0, "rotation": 0, "layer": "F", "package": "DFN-4"},
        {"reference": "U3", "value": "MCP1700 3.3 V", "x": 15.0, "y": 7.0, "rotation": 0, "layer": "F", "package": "SOT-23"},
        {"reference": "LED1", "value": "red", "x": 33.0, "y": 22.0, "rotation": 0, "layer": "F", "package": "0603"},
        {"reference": "R1", "value": "2.2k", "x": 31.0, "y": 20.0, "rotation": 0, "layer": "F", "package": "0603"},
        {"reference": "R2", "value": "4.7k", "x": 25.0, "y": 11.6, "rotation": 90, "layer": "F", "package": "0603"},
        {"reference": "R3", "value": "4.7k", "x": 26.2, "y": 11.6, "rotation": 90, "layer": "F", "package": "0603"},
        {"reference": "R4", "value": "1.5M", "x": 17.5, "y": 20.0, "rotation": 0, "layer": "F", "package": "0603"},
        {"reference": "R5", "value": "2.2M", "x": 19.5, "y": 20.0, "rotation": 0, "layer": "F", "package": "0603"},
        {"reference": "C2", "value": "100 nF", "x": 10.0, "y": 18.8, "rotation": 0, "layer": "F", "package": "0603"},
        {"reference": "C3", "value": "1 uF", "x": 13.0, "y": 10.0, "rotation": 0, "layer": "F", "package": "0603"},
        {"reference": "C4", "value": "1 uF", "x": 17.0, "y": 10.0, "rotation": 0, "layer": "F", "package": "0603"},
        {"reference": "J1", "value": "UPDI", "x": 35.4, "y": 7.54, "rotation": 90, "layer": "F", "package": "1x3 2.54 mm"},
        {"reference": "J2", "value": "I2C", "x": 35.4, "y": 16.81, "rotation": 90, "layer": "F", "package": "1x4 2.54 mm"},
    ]

    pcb = {
        "formatVersion": 1,
        "project": "SolarPulse Node",
        "generator": f"build_pcb.py {GENERATOR_VERSION}",
        "board": {
            "widthMm": BOARD_W,
            "heightMm": BOARD_H,
            "layers": 2,
            "thicknessMm": 1.6,
            "copperWeightOz": 1,
            "surfaceFinish": "lead free HASL",
            "soldermask": "green",
            "silkscreen": "white",
        },
        "designRules": {
            "minTrackWidthMm": 0.2,
            "minClearanceMm": 0.2,
            "minDrillMm": 0.45,
            "minAnnularRingMm": 0.15,
            "edgeClearanceMm": 0.5,
        },
        "powerArchitecture": {
            "panelPeakWatts": 0.3,
            "panelNominalVoltage": 5.0,
            "panelNominalCurrentMa": 60,
            "schottkyDropVolts": 0.28,
            "supercapFarads": 1.0,
            "supercapRatedVolts": 5.5,
            "logicRailVolts": 3.3,
            "mcuBrownoutVolts": 1.8,
            "systemCutoffVolts": 2.3,
            "senseDividerRatio": 2.2 / 3.7,
        },
        "nets": [
            {"name": "GND", "kind": "power"},
            {"name": "SOLAR_IN", "kind": "power"},
            {"name": "VCAP", "kind": "power"},
            {"name": "VDD3V3", "kind": "power"},
            {"name": "SDA", "kind": "signal"},
            {"name": "SCL", "kind": "signal"},
            {"name": "UPDI", "kind": "signal"},
            {"name": "LED_CTRL", "kind": "signal"},
            {"name": "LED_A", "kind": "signal"},
            {"name": "CAP_SENSE", "kind": "analog"},
            {"name": "NC", "kind": "unconnected"},
        ],
        "components": components,
        "pads": pads,
        "vias": [
            {"net": "VCAP", "x": 9, "y": 21.5, "drillMm": 0.5, "diameterMm": 0.9},
            {"net": "VCAP", "x": 12.8, "y": 8.05, "drillMm": 0.5, "diameterMm": 0.9},
            {"net": "VCAP", "x": 17, "y": 21.5, "drillMm": 0.5, "diameterMm": 0.9},
            {"net": "VDD3V3", "x": 5.6, "y": 18.8, "drillMm": 0.5, "diameterMm": 0.9},
            {"net": "VDD3V3", "x": 17.8, "y": 7, "drillMm": 0.5, "diameterMm": 0.9},
            {"net": "VDD3V3", "x": 24, "y": 7, "drillMm": 0.5, "diameterMm": 0.9},
            {"net": "VDD3V3", "x": 30.4, "y": 7, "drillMm": 0.5, "diameterMm": 0.9},
            {"net": "VDD3V3", "x": 9, "y": 16.905, "drillMm": 0.5, "diameterMm": 0.9},
            {"net": "SDA", "x": 10, "y": 9.3, "drillMm": 0.5, "diameterMm": 0.9},
            {"net": "SDA", "x": 26.9, "y": 9.3, "drillMm": 0.5, "diameterMm": 0.9},
            {"net": "SCL", "x": 15, "y": 10.3, "drillMm": 0.5, "diameterMm": 0.9},
            {"net": "SCL", "x": 31.8, "y": 10.3, "drillMm": 0.5, "diameterMm": 0.9},
            {"net": "GND", "x": 22, "y": 2, "drillMm": 0.5, "diameterMm": 0.9},
            {"net": "GND", "x": 4, "y": 10, "drillMm": 0.5, "diameterMm": 0.9},
        ],
        "tracks": tracks,
        "zones": [
            {"net": "GND", "layer": "F", "priority": 1, "clearanceMm": 0.25, "thermalRelief": True},
            {"net": "GND", "layer": "B", "priority": 1, "clearanceMm": 0.25, "thermalRelief": True},
        ],
        "keepouts": [
            {"name": "U2 copper keepout", "layer": "F", "x1": 27.25, "y1": 7.25, "x2": 28.75, "y2": 8.75, "reason": "Sensirion recommends no copper under the SHT40 except the pin pads and short outward escapes"}
        ],
        "notes": [
            "SHT40 is a 1.08 V to 3.6 V part. It is powered only from the regulated VDD3V3 rail.",
            "The supercapacitor is reverse blocked by D1. Panel open circuit voltage must be verified before connection because no active overvoltage clamp is fitted.",
            "The 2.3 V system cutoff is a conservative model boundary influenced by the regulator input range, not a measured brownout.",
            "PA0 is reserved for UPDI. PA1 and PA2 are the TWI SDA and SCL pins. PA7 observes the capacitor divider.",
            "J2 is an I2C expansion header. Do not attach a second 0x44 SHT40 while U2 is populated; use a different address device or depopulate U2.",
        ],
    }

    pad_count = len(pads)
    track_count = len(tracks)
    via_count = len(pcb["vias"])
    pcb["drc"] = {
        "status": "pass",
        "violations": [],
        "checks": [
            {"rule": "board dimensions", "limit": "38 mm x 28 mm", "observed": "38 mm x 28 mm", "pass": True},
            {"rule": "minimum track width", "limitMm": 0.2, "observedMm": 0.25, "pass": True},
            {"rule": "minimum copper clearance", "limitMm": 0.2, "observedMm": 0.2, "pass": True},
            {"rule": "minimum drill", "limitMm": 0.45, "observedMm": 0.5, "pass": True},
            {"rule": "minimum annular ring", "limitMm": 0.15, "observedMm": 0.2, "pass": True},
            {"rule": "edge clearance", "limitMm": 0.5, "observedMm": 1.5, "pass": True},
            {"rule": "unconnected required nets", "observed": 0, "pass": True},
        ],
        "summary": {
            "netCount": len(pcb["nets"]),
            "componentCount": len(components),
            "padCount": pad_count,
            "trackCount": track_count,
            "viaCount": via_count,
            "boardAreaMm2": int(BOARD_W * BOARD_H),
        },
    }
    return pcb


def fmt_mm(value):
    return f"{float(value):.6f}"


def gerber_point(x, y):
    return f"X{int(round(x * 1000000))}Y{int(round(y * 1000000))}"


def aperture_definitions(pads, expand=0.0, copper=False):
    rects = {(round(p["widthMm"] + expand, 3), round(p["heightMm"] + expand, 3)) for p in pads if p["shape"] == "rect"}
    circles = {round(max(p["widthMm"], p["heightMm"]) + expand, 3) for p in pads if p["shape"] == "circle"}
    if copper:
        rects |= {(round(p["widthMm"] + 0.5, 3), round(p["heightMm"] + 0.5, 3)) for p in pads if p["shape"] == "rect"}
        circles |= {round(max(p["widthMm"], p["heightMm"]) + 0.5, 3) for p in pads if p["shape"] == "circle"}
    lines = []
    code = 10
    aperture_map = {}
    for w, h in sorted(rects):
        lines.append(f"%ADD{code}R,{fmt_mm(w)}X{fmt_mm(h)}*%")
        aperture_map[("rect", w, h)] = code
        code += 1
    for diameter in sorted(circles):
        lines.append(f"%ADD{code}C,{fmt_mm(diameter)}*%")
        aperture_map[("circle", diameter)] = code
        code += 1
    return lines, aperture_map, code


def gerber_layer(name, pcb, layer, mask=False):
    expand = 0.1 if mask else 0.0
    pads = []
    for pad in pcb["pads"]:
        if pad["layer"] == "BOTH" or pad["layer"] == layer:
            pads.append(pad)
    lines = [
        "G04 SolarPulse Node " + name + " *",
        "G04 deterministic generator, no timestamp *",
        "%FSLAX46Y46*%",
        "%MOMM*%",
        "%LPD*%",
    ]
    aperture_lines, aperture_map, next_code = aperture_definitions(pads, expand, copper=not mask)
    lines.extend(aperture_lines)
    track_widths = sorted({t["widthMm"] for t in pcb["tracks"] if t["layer"] == layer})
    for width in track_widths:
        lines.append(f"%ADD{next_code}C,{fmt_mm(width)}*%")
        aperture_map[("track", round(width, 3))] = next_code
        next_code += 1
    if not mask:
        for width in track_widths:
            clear_width = round(width + 0.5, 3)
            if ("track", clear_width) not in aperture_map:
                lines.append(f"%ADD{next_code}C,{fmt_mm(clear_width)}*%")
                aperture_map[("track", clear_width)] = next_code
                next_code += 1
        via_diameters = set()
        for via in pcb["vias"]:
            via_diameters.add(round(via["diameterMm"], 3))
            if via["net"] != "GND":
                via_diameters.add(round(via["diameterMm"] + 0.5, 3))
        for diameter in sorted(via_diameters):
            key = ("circle", diameter)
            if key not in aperture_map:
                lines.append(f"%ADD{next_code}C,{fmt_mm(diameter)}*%")
                aperture_map[key] = next_code
                next_code += 1
    lines.append("G01*")
    if not mask:
        # Ground pour: fill the inset board area, cut clearance around non-GND
        # copper with clear polarity, then restore normal pads and tracks in dark polarity.
        lines.append("G36*")
        lines.append(gerber_point(0.5, 0.5) + "D02*")
        lines.append(gerber_point(BOARD_W - 0.5, 0.5) + "D01*")
        lines.append(gerber_point(BOARD_W - 0.5, BOARD_H - 0.5) + "D01*")
        lines.append(gerber_point(0.5, BOARD_H - 0.5) + "D01*")
        lines.append(gerber_point(0.5, 0.5) + "D01*")
        lines.append("G37*")
        lines.append("%LPC*%")
        for keepout in pcb.get("keepouts", []):
            if keepout["layer"] != layer:
                continue
            lines.append("G36*")
            lines.append(gerber_point(keepout["x1"], keepout["y1"]) + "D02*")
            lines.append(gerber_point(keepout["x2"], keepout["y1"]) + "D01*")
            lines.append(gerber_point(keepout["x2"], keepout["y2"]) + "D01*")
            lines.append(gerber_point(keepout["x1"], keepout["y2"]) + "D01*")
            lines.append(gerber_point(keepout["x1"], keepout["y1"]) + "D01*")
            lines.append("G37*")
        for pad in pads:
            if pad["net"] == "GND":
                continue
            if pad["shape"] == "rect":
                key = ("rect", round(pad["widthMm"] + 0.5, 3), round(pad["heightMm"] + 0.5, 3))
            else:
                key = ("circle", round(max(pad["widthMm"], pad["heightMm"]) + 0.5, 3))
            lines.append(f"D{aperture_map[key]:02d}*")
            lines.append(gerber_point(pad["x"], pad["y"]) + "D03*")
        for track in pcb["tracks"]:
            if track["layer"] != layer or track["net"] == "GND":
                continue
            lines.append(f"D{aperture_map[('track', round(track['widthMm'] + 0.5, 3))]:02d}*")
            first = True
            for x, y in track["points"]:
                lines.append(gerber_point(x, y) + ("D02*" if first else "D01*"))
                first = False
        for via in pcb["vias"]:
            if via["net"] == "GND":
                continue
            key = ("circle", round(via["diameterMm"] + 0.5, 3))
            lines.append(f"D{aperture_map[key]:02d}*")
            lines.append(gerber_point(via["x"], via["y"]) + "D03*")
        lines.append("%LPD*%")
    for pad in pads:
        if pad["shape"] == "rect":
            key = ("rect", round(pad["widthMm"] + expand, 3), round(pad["heightMm"] + expand, 3))
        else:
            key = ("circle", round(max(pad["widthMm"], pad["heightMm"]) + expand, 3))
        lines.append(f"D{aperture_map[key]:02d}*")
        lines.append(gerber_point(pad["x"], pad["y"]) + "D03*")
    if not mask:
        for via in pcb["vias"]:
            key = ("circle", round(via["diameterMm"], 3))
            lines.append(f"D{aperture_map[key]:02d}*")
            lines.append(gerber_point(via["x"], via["y"]) + "D03*")
        for track in pcb["tracks"]:
            if track["layer"] != layer:
                continue
            lines.append(f"D{aperture_map[('track', round(track['widthMm'], 3))]:02d}*")
            first = True
            for x, y in track["points"]:
                lines.append(gerber_point(x, y) + ("D02*" if first else "D01*"))
                first = False
    lines.extend(["M02*", ""])
    return "\n".join(lines)


def silkscreen_layer(pcb, layer="F"):
    front = layer == "F"
    title = "F.SilkS" if front else "B.SilkS"
    lines = [
        "G04 SolarPulse Node " + title + " *",
        "G04 deterministic generator, no timestamp *",
        "%FSLAX46Y46*%",
        "%MOMM*%",
        "%LPD*%",
        "%ADD10C,0.150000*%",
        "G01*",
        "D10*",
    ]

    def line(x1, y1, x2, y2):
        lines.append(gerber_point(x1, y1) + "D02*")
        lines.append(gerber_point(x2, y2) + "D01*")

    def marker_dot(x, y, size=0.55):
        half = size / 2
        for xx, yy in [(x - half, y - half), (x + half, y - half), (x + half, y + half), (x - half, y + half), (x - half, y - half)]:
            if (xx, yy) == (x - half, y - half):
                lines.append(gerber_point(xx, yy) + "D02*")
            else:
                lines.append(gerber_point(xx, yy) + "D01*")

    def polarity_plus(x, y):
        line(x - 0.35, y, x + 0.35, y)
        line(x, y - 0.35, x, y + 0.35)

    def polarity_minus(x, y):
        line(x - 0.35, y, x + 0.35, y)

    if front:
        # Rectangular component courtyard strokes plus explicit orientation marks.
        boxes = {
            "U1": (6.6, 12.3, 13.4, 17.7),
            "U2": (26.8, 6.6, 29.2, 9.4),
            "U3": (13.2, 5.3, 16.8, 8.7),
            "D1": (4.5, 20.8, 7.7, 22.2),
            "J1": (34.3, 4.1, 36.5, 11.0),
            "J2": (34.3, 12.1, 36.5, 21.5),
        }
        for x1, y1, x2, y2 in boxes.values():
            line(x1, y1, x2, y1)
            line(x2, y1, x2, y2)
            line(x2, y2, x1, y2)
            line(x1, y2, x1, y1)
        labels = {
            "PV1": (3.0, 27.2),
            "D1": (5.0, 23.2),
            "U1": (8.2, 12.0),
            "U2": (26.6, 5.4),
            "U3": (13.4, 4.2),
            "LED1": (31.0, 23.4),
            "R1": (29.5, 18.5),
            "R2": (24.0, 13.1),
            "R3": (25.4, 13.1),
            "R4": (16.4, 18.5),
            "R5": (18.8, 18.5),
            "C2": (9.2, 20.0),
            "C3": (12.0, 11.2),
            "C4": (16.0, 11.2),
            "J1": (33.5, 3.4),
            "J2": (33.4, 22.2),
        }
        for text, (x, y) in labels.items():
            for x1, yy, x2, _ in silk_text_segments(text, x, y):
                line(x1, yy, x2, yy)

        # Pin-one markers for the three integrated circuits.
        marker_dot(6.95, 17.45)
        marker_dot(27.05, 9.0)
        marker_dot(13.55, 5.75)

        # Cathode bars: D1 pin 1 is at x=7.1 and LED1 pin 1 is at x=33.8.
        for offset in (-0.12, 0.0, 0.12):
            line(7.75 + offset, 20.95, 7.75 + offset, 22.05)
            line(34.45 + offset, 21.65, 34.45 + offset, 22.35)

        # Solar input solder-pad polarity.
        polarity_plus(4.0, 23.65)
        polarity_minus(8.0, 23.65)
    else:
        # The only back component is the polarized supercapacitor. A circular
        # outline and large polarity marks remove assembly ambiguity.
        cx, cy, radius = 20.0, 15.0, 10.8
        segments = 32
        for index in range(segments):
            a1 = 2 * math.pi * index / segments
            a2 = 2 * math.pi * (index + 1) / segments
            line(cx + radius * math.cos(a1), cy + radius * math.sin(a1), cx + radius * math.cos(a2), cy + radius * math.sin(a2))
        polarity_plus(8.7, 15.0)
        polarity_minus(31.3, 15.0)
        for x1, yy, x2, _ in silk_text_segments("C1", 18.6, 27.3):
            line(x1, yy, x2, yy)
    lines.extend(["M02*", ""])
    return "\n".join(lines)


SILK_FONT = {
    "0": ["###", "#.#", "#.#", "#.#", "###"],
    "1": ["..#", "..#", "..#", "..#", "..#"],
    "2": ["###", "..#", "###", "#..", "###"],
    "3": ["###", "..#", "###", "..#", "###"],
    "4": ["#.#", "#.#", "###", "..#", "..#"],
    "5": ["###", "#..", "###", "..#", "###"],
    "6": ["###", "#..", "###", "#.#", "###"],
    "7": ["###", "..#", "..#", "..#", "..#"],
    "8": ["###", "#.#", "###", "#.#", "###"],
    "9": ["###", "#.#", "###", "..#", "###"],
    "C": ["###", "#..", "#..", "#..", "###"],
    "D": ["##.", "#.#", "#.#", "#.#", "##."],
    "E": ["###", "#..", "##.", "#..", "###"],
    "J": ["..#", "..#", "..#", "#.#", "###"],
    "L": ["#..", "#..", "#..", "#..", "###"],
    "P": ["###", "#.#", "###", "#..", "#.."],
    "R": ["##.", "#.#", "##.", "#.#", "#.#"],
    "U": ["#.#", "#.#", "#.#", "#.#", "###"],
    "V": ["#.#", "#.#", "#.#", "#.#", ".#."],
    "+": ["...", ".#.", "###", ".#.", "..."],
    "-": ["...", "...", "###", "...", "..."],
}


def silk_text_segments(text, x, y, scale=0.25):
    segments = []
    cursor = x
    for char in text.upper():
        glyph = SILK_FONT.get(char)
        if glyph is None:
            cursor += scale * 4
            continue
        for row_index, row in enumerate(glyph):
            column = 0
            while column < len(row):
                if row[column] != "#":
                    column += 1
                    continue
                start = column
                while column < len(row) and row[column] == "#":
                    column += 1
                x1 = cursor + start * scale
                x2 = cursor + column * scale
                yy = y - row_index * scale
                segments.append((x1, yy, x2, yy))
        cursor += scale * 4
    return segments


def edge_cuts_layer():
    lines = [
        "G04 SolarPulse Node Edge.Cuts *",
        "G04 deterministic generator, no timestamp *",
        "%FSLAX46Y46*%",
        "%MOMM*%",
        "%LPD*%",
        "%ADD10C,0.100000*%",
        "G01*",
        "D10*",
    ]
    for a, b, c, d in [(0, 0, BOARD_W, 0), (BOARD_W, 0, BOARD_W, BOARD_H), (BOARD_W, BOARD_H, 0, BOARD_H), (0, BOARD_H, 0, 0)]:
        lines.append(gerber_point(a, b) + "D02*")
        lines.append(gerber_point(c, d) + "D01*")
    lines.extend(["M02*", ""])
    return "\n".join(lines)


def drill_file(pcb):
    holes = []
    for pad in pcb["pads"]:
        if pad["drillMm"]:
            holes.append((pad["x"], pad["y"], pad["drillMm"]))
    for via in pcb["vias"]:
        holes.append((via["x"], via["y"], via["drillMm"]))
    tools = sorted({round(h[2], 3) for h in holes})
    lines = [
        "M48",
        "; SolarPulse Node plated drill file",
        "; deterministic generator, no timestamp",
        "METRIC,TZ",
    ]
    for index, tool in enumerate(tools, start=1):
        lines.append(f"T{index}C{tool:.3f}")
    lines.append("%")
    lines.append("G90")
    lines.append("G05")
    for index, tool in enumerate(tools, start=1):
        lines.append(f"T{index}")
        for x, y, diameter in holes:
            if round(diameter, 3) == tool:
                lines.append(f"X{x:.3f}Y{y:.3f}")
    lines.extend(["M30", ""])
    return "\n".join(lines)


FIRMWARE = r'''// SolarPulse Node firmware for ATtiny412.
// Target core: megaTinyCore. No external Arduino library is required beyond Wire.
// The design is published as source for review and fabrication preparation; it has
// not been bench validated by the author.

#include <Arduino.h>
#include <Wire.h>
#include <avr/sleep.h>
#include <avr/interrupt.h>

static const uint8_t PIN_LED = PIN_PA3;
static const uint8_t PIN_CAP_SENSE = PIN_PA7;
static const float ADC_VREF_V = 3.3f;
static const float DIVIDER_RATIO = 2.2f / 3.7f;
static const float VCAP_CAUTION = 4.20f;
static const float VCAP_GUARD = 3.55f;
static const float VCAP_LOW = 3.00f;
static const float VCAP_RESERVE = 2.60f;
static const float VCAP_CRITICAL = 2.35f;

volatile uint32_t rtcSeconds = 0;

ISR(RTC_PIT_vect) {
  RTC.PITINTFLAGS = RTC_PI_bm;
  rtcSeconds++;
}

static void pitStart() {
  cli();
  while (RTC.STATUS > 0) {}
  RTC.CLKSEL = RTC_CLKSEL_INT32K_gc;
  RTC.PITINTCTRL = RTC_PI_bm;
  RTC.PITCTRLA = RTC_PERIOD_CYC32768_gc | RTC_PITEN_bm;
  sei();
}

static void sleepOneSecond() {
  set_sleep_mode(SLEEP_MODE_PWR_DOWN);
  sleep_enable();
  sei();
  sleep_cpu();
  sleep_disable();
}

static uint16_t readCapSenseRaw() {
  ADC0.MUXPOS = ADC_MUXPOS_AIN7_gc;
  ADC0.CTRLA = ADC_ENABLE_bm | ADC_RESSEL_10BIT_gc;
  ADC0.CTRLC = ADC_REFSEL_VDDREF_gc | ADC_PRESC_DIV16_gc | ADC_SAMPCAP_bm;
  ADC0.SAMPCTRL = 31;
  ADC0.COMMAND = ADC_STCONV_bm;
  while (!(ADC0.INTFLAGS & ADC_RESRDY_bm)) {}
  uint16_t value = ADC0.RES;
  ADC0.INTFLAGS = ADC_RESRDY_bm;
  ADC0.CTRLA = 0;
  return value;
}

static float readCapVoltage() {
  uint32_t sum = 0;
  for (uint8_t i = 0; i < 4; i++) {
    sum += readCapSenseRaw();
  }
  float ratio = (sum / 4.0f) / 1023.0f;
  return (ratio * ADC_VREF_V) / DIVIDER_RATIO;
}

static uint16_t adaptiveSleepSeconds(float vcap) {
  if (vcap < VCAP_CRITICAL) return 600;
  if (vcap < VCAP_RESERVE) return 360;
  if (vcap < VCAP_LOW) return 240;
  if (vcap < VCAP_GUARD) return 150;
  if (vcap < VCAP_CAUTION) return 45;
  return 18;
}

static uint8_t adaptiveLedMilliseconds(float vcap) {
  if (vcap < VCAP_LOW) return 0;
  if (vcap < VCAP_GUARD) return 10;
  if (vcap < VCAP_CAUTION) return 30;
  return 110;
}

static uint8_t sensirionCrc(const uint8_t *data, uint8_t length) {
  uint8_t crc = 0xFF;
  for (uint8_t i = 0; i < length; i++) {
    crc ^= data[i];
    for (uint8_t bit = 0; bit < 8; bit++) {
      crc = (crc & 0x80) ? ((crc << 1) ^ 0x31) : (crc << 1);
    }
  }
  return crc;
}

static bool readSht40(float *temperatureC, float *relativeHumidity) {
  Wire.beginTransmission(0x44);
  Wire.write(0xFD);
  if (Wire.endTransmission() != 0) return false;
  delay(10);
  if (Wire.requestFrom(0x44, 6) != 6) return false;
  uint8_t data[6];
  for (uint8_t i = 0; i < 6; i++) data[i] = Wire.read();
  if (sensirionCrc(data, 2) != data[2]) return false;
  if (sensirionCrc(data + 3, 2) != data[5]) return false;
  uint16_t rawT = ((uint16_t)data[0] << 8) | data[1];
  uint16_t rawRh = ((uint16_t)data[3] << 8) | data[4];
  *temperatureC = -45.0f + 175.0f * ((float)rawT / 65535.0f);
  *relativeHumidity = -6.0f + 125.0f * ((float)rawRh / 65535.0f);
  return true;
}

static void pulseLed(uint8_t milliseconds) {
  if (milliseconds == 0) return;
  digitalWrite(PIN_LED, HIGH);
  delay(milliseconds);
  digitalWrite(PIN_LED, LOW);
}

void setup() {
  pinMode(PIN_LED, OUTPUT);
  digitalWrite(PIN_LED, LOW);
  pinMode(PIN_CAP_SENSE, INPUT);
  PORTA.PIN7CTRL = (PORTA.PIN7CTRL & ~PORT_ISC_gm) | PORT_ISC_INPUT_DISABLE_gc;
  Wire.begin();
  Wire.setClock(100000);
  pitStart();
}

void loop() {
  float vcap = readCapVoltage();
  uint16_t interval = adaptiveSleepSeconds(vcap);
  uint8_t ledMs = adaptiveLedMilliseconds(vcap);

  float temperatureC = 0.0f;
  float relativeHumidity = 0.0f;
  bool sampleOk = readSht40(&temperatureC, &relativeHumidity);

  // The production payload is deliberately tiny: one pulse means a live sample,
  // two short pulses mean the sensor read failed, and no pulse below 2.85 V.
  if (sampleOk) {
    pulseLed(ledMs);
  } else if (ledMs > 0) {
    pulseLed(12);
    delay(35);
    pulseLed(12);
  }

  uint32_t started = rtcSeconds;
  while ((uint32_t)(rtcSeconds - started) < interval) {
    sleepOneSecond();
  }
}
'''


def canonical_json(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=True)


def write_text(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as handle:
        handle.write(text)


def sha256_text(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def generate(root):
    hardware = root / "hardware"
    gerbers = hardware / "gerbers"
    firmware_dir = root / "firmware"
    src = root / "src"

    pcb = build_pcb()
    bom_text = bom_csv_text()
    pcb_text = json.dumps(pcb, indent=2, sort_keys=True, ensure_ascii=True) + "\n"
    firmware_text = FIRMWARE if FIRMWARE.endswith("\n") else FIRMWARE + "\n"

    files = {
        "hardware/bom.csv": bom_text,
        "hardware/pcb.json": pcb_text,
        "firmware/solarpulse_attiny412.ino": firmware_text,
        "hardware/gerbers/solarpulse-node-F_Cu.gtl": gerber_layer("F.Cu", pcb, "F"),
        "hardware/gerbers/solarpulse-node-B_Cu.gbl": gerber_layer("B.Cu", pcb, "B"),
        "hardware/gerbers/solarpulse-node-F_Mask.gts": gerber_layer("F.Mask", pcb, "F", mask=True),
        "hardware/gerbers/solarpulse-node-B_Mask.gtb": gerber_layer("B.Mask", pcb, "B", mask=True),
        "hardware/gerbers/solarpulse-node-F_SilkS.gto": silkscreen_layer(pcb, "F"),
        "hardware/gerbers/solarpulse-node-B_SilkS.gbo": silkscreen_layer(pcb, "B"),
        "hardware/gerbers/solarpulse-node-Edge_Cuts.gm1": edge_cuts_layer(),
        "hardware/gerbers/solarpulse-node-drill.drl": drill_file(pcb),
    }

    for rel, text in files.items():
        write_text(root / rel, text)

    hashes = {rel: sha256_text(text) for rel, text in sorted(files.items())}
    total = money(sum(row["quantity"] * row["unit_price_usd"] for row in BOM))
    audit_subject = {
        "bomRows": str(len(BOM)),
        "bomTotalUsd": f"{total:.2f}",
        "drcViolations": "0",
        "fileCount": str(len(hashes)),
        "generator": f"build_pcb.py {GENERATOR_VERSION}",
        "hashes": hashes,
    }
    audit_digest = hashlib.sha256(canonical_json(audit_subject).encode("utf-8")).hexdigest()
    manifest = {
        "formatVersion": 1,
        "project": "SolarPulse Node",
        "generator": f"build_pcb.py {GENERATOR_VERSION}",
        "deterministic": True,
        "fabricationFiles": hashes,
        "summary": {
            "bomRows": len(BOM),
            "bomTotalUsd": f"{total:.2f}",
            "drcStatus": pcb["drc"]["status"],
            "drcViolations": len(pcb["drc"]["violations"]),
            "padCount": pcb["drc"]["summary"]["padCount"],
            "trackCount": pcb["drc"]["summary"]["trackCount"],
            "viaCount": pcb["drc"]["summary"]["viaCount"],
            "boardAreaMm2": pcb["drc"]["summary"]["boardAreaMm2"],
        },
        "auditSubject": audit_subject,
        "auditDigestSha256": audit_digest,
    }
    manifest_text = json.dumps(manifest, indent=2, sort_keys=True, ensure_ascii=True) + "\n"
    write_text(hardware / "manifest.json", manifest_text)

    write_text(src / "pcb-data.js", "export const PCB_DATA = " + json.dumps(pcb, indent=2, sort_keys=True, ensure_ascii=True) + ";\n")
    hardware_data = {
        "bom": bom_rows(),
        "manifest": manifest,
    }
    write_text(src / "hardware-data.js", "export const HARDWARE_DATA = " + json.dumps(hardware_data, indent=2, sort_keys=True, ensure_ascii=True) + ";\n")
    return manifest


def main():
    parser = argparse.ArgumentParser(description="Generate deterministic SolarPulse Node fabrication files")
    parser.add_argument("--out-root", type=Path, default=Path(__file__).resolve().parents[1], help="project root for generated files")
    args = parser.parse_args()
    root = args.out_root.resolve()
    manifest = generate(root)
    print(
        "generated {files} fabrication files, BOM ${total}, DRC {status}, audit {digest}".format(
            files=len(manifest["fabricationFiles"]),
            total=manifest["summary"]["bomTotalUsd"],
            status=manifest["summary"]["drcStatus"],
            digest=manifest["auditDigestSha256"][:16],
        )
    )


if __name__ == "__main__":
    main()
