import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { auditDigest, verifyAudit } from "../src/solar-engine.js";
import { PCB_DATA } from "../src/pcb-data.js";
import { HARDWARE_DATA } from "../src/hardware-data.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const bomText = readFileSync(join(root, "hardware/bom.csv"), "utf8");
const pcbText = readFileSync(join(root, "hardware/pcb.json"), "utf8");
const pcb = JSON.parse(pcbText);
const manifest = JSON.parse(readFileSync(join(root, "hardware/manifest.json"), "utf8"));
const firmware = readFileSync(join(root, "firmware/solarpulse_attiny412.ino"), "utf8");

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const headers = rows.shift();
  return rows.filter((line) => line.length === headers.length).map((line) => Object.fromEntries(headers.map((header, index) => [header, line[index]])));
}

const bomRows = parseCsv(bomText);
const bomTotal = bomRows.reduce((sum, row) => sum + Number(row.extended_price_usd), 0);

test("bom csv exists and is utf8 text", () => {
  assert.ok(bomText.length > 500);
  assert.ok(!bomText.includes("\0"));
});

test("bom has exactly 14 rows", () => {
  assert.equal(bomRows.length, 14);
});

test("bom row count is within required 10 to 14 range", () => {
  assert.ok(bomRows.length >= 10 && bomRows.length <= 14);
});

test("bom headers are stable and complete", () => {
  assert.equal(bomText.split("\n")[0], "reference,quantity,value,manufacturer,manufacturer_pn,supplier,supplier_pn,package,unit_price_usd,extended_price_usd,purpose");
});

test("bom includes ATtiny412 controller", () => {
  assert.ok(bomRows.some((row) => row.manufacturer_pn === "ATTINY412-SSN"));
});

test("bom includes SHT40 sensor", () => {
  assert.ok(bomRows.some((row) => row.manufacturer_pn === "SHT40-AD1B-R2"));
});

test("bom includes low quiescent regulator", () => {
  assert.ok(bomRows.some((row) => row.manufacturer_pn === "MCP1700T-3302E/TT"));
});

test("bom includes two terminal SOD-323 Schottky diode", () => {
  const row = bomRows.find((item) => item.reference === "D1");
  assert.equal(row.manufacturer_pn, "BAT54JFILM");
  assert.equal(row.package, "SOD-323");
});

test("bom includes 1 F 5.5 V supercapacitor", () => {
  const row = bomRows.find((item) => item.reference === "C1");
  assert.equal(row.manufacturer_pn, "FC0H105ZFTBR44-SS");
  assert.match(row.value, /1\.0 F 5\.5 V/);
});

test("bom includes real 5 V 60 mA mini solar cell product", () => {
  const row = bomRows.find((item) => item.reference === "PV1");
  assert.equal(row.manufacturer_pn, "SP-5V-60MA-68X37MM");
  assert.equal(row.supplier, "Abra Electronics");
});

test("bom includes breakaway header for UPDI and I2C", () => {
  assert.ok(bomRows.some((row) => row.reference === "J1,J2" && row.manufacturer_pn === "61301011121"));
});

test("every bom quantity is a positive integer", () => {
  for (const row of bomRows) assert.ok(Number.isInteger(Number(row.quantity)) && Number(row.quantity) > 0, row.reference);
});

test("every bom price is positive and plausible", () => {
  for (const row of bomRows) {
    assert.ok(Number(row.unit_price_usd) > 0, row.reference);
    assert.ok(Number(row.unit_price_usd) < 10, row.reference);
  }
});

test("every bom extended price equals unit price times quantity", () => {
  for (const row of bomRows) {
    assert.equal(Number(row.extended_price_usd), round2(Number(row.unit_price_usd) * Number(row.quantity)), row.reference);
  }
});

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

test("bom total is exactly 16.38", () => {
  assert.equal(round2(bomTotal), 16.38);
});

test("every bom row has supplier and manufacturer part numbers", () => {
  for (const row of bomRows) {
    assert.ok(row.manufacturer_pn.length > 2, row.reference);
    assert.ok(row.supplier_pn.length > 2, row.reference);
  }
});

test("every bom row has a package and purpose", () => {
  for (const row of bomRows) {
    assert.ok(row.package.length > 1, row.reference);
    assert.ok(row.purpose.length > 8, row.reference);
  }
});

test("pcb json is deterministic generated data", () => {
  assert.deepEqual(pcb, PCB_DATA);
});

test("pcb board dimensions are 38 mm by 28 mm", () => {
  assert.equal(pcb.board.widthMm, 38);
  assert.equal(pcb.board.heightMm, 28);
});

test("pcb uses exactly two copper layers", () => {
  assert.equal(pcb.board.layers, 2);
});

test("pcb area is 1064 square mm", () => {
  assert.equal(pcb.drc.summary.boardAreaMm2, 1064);
});

test("pcb required nets are present", () => {
  const names = new Set(pcb.nets.map((net) => net.name));
  for (const name of ["GND", "SOLAR_IN", "VCAP", "VDD3V3", "SDA", "SCL", "UPDI", "LED_CTRL", "CAP_SENSE"]) {
    assert.ok(names.has(name), name);
  }
});

test("pcb pad count matches generated summary", () => {
  assert.equal(pcb.pads.length, 46);
  assert.equal(pcb.drc.summary.padCount, 46);
});

test("pcb track count matches generated summary", () => {
  assert.equal(pcb.tracks.length, 24);
  assert.equal(pcb.drc.summary.trackCount, 24);
});

test("pcb via count matches generated summary", () => {
  assert.equal(pcb.vias.length, 3);
  assert.equal(pcb.drc.summary.viaCount, 3);
});

test("pcb pad ids are unique", () => {
  assert.equal(new Set(pcb.pads.map((pad) => pad.id)).size, pcb.pads.length);
});

test("all pcb pads reference known nets", () => {
  const nets = new Set(pcb.nets.map((net) => net.name));
  for (const pad of pcb.pads) assert.ok(nets.has(pad.net), pad.id);
});

test("all pcb tracks reference known nets", () => {
  const nets = new Set(pcb.nets.map((net) => net.name));
  for (const track of pcb.tracks) assert.ok(nets.has(track.net), track.net);
});

test("all pcb coordinates are finite", () => {
  for (const pad of pcb.pads) {
    assert.ok(Number.isFinite(pad.x) && Number.isFinite(pad.y), pad.id);
  }
  for (const track of pcb.tracks) {
    for (const [x, y] of track.points) assert.ok(Number.isFinite(x) && Number.isFinite(y));
  }
});

test("all pcb pads remain inside board outline", () => {
  for (const pad of pcb.pads) {
    assert.ok(pad.x - pad.widthMm / 2 >= 0, pad.id);
    assert.ok(pad.x + pad.widthMm / 2 <= pcb.board.widthMm, pad.id);
    assert.ok(pad.y - pad.heightMm / 2 >= 0, pad.id);
    assert.ok(pad.y + pad.heightMm / 2 <= pcb.board.heightMm, pad.id);
  }
});

test("attiny412 pinout maps power ground updi and i2c correctly", () => {
  const padNet = new Map(pcb.pads.filter((pad) => pad.component === "U1").map((pad) => [pad.id, pad.net]));
  assert.equal(padNet.get("U1.1"), "VDD3V3");
  assert.equal(padNet.get("U1.3"), "CAP_SENSE");
  assert.equal(padNet.get("U1.4"), "SDA");
  assert.equal(padNet.get("U1.5"), "SCL");
  assert.equal(padNet.get("U1.6"), "UPDI");
  assert.equal(padNet.get("U1.7"), "LED_CTRL");
  assert.equal(padNet.get("U1.8"), "GND");
});

test("sht40 pinout maps sda scl vdd and ground correctly", () => {
  const padNet = new Map(pcb.pads.filter((pad) => pad.component === "U2").map((pad) => [pad.id, pad.net]));
  assert.equal(padNet.get("U2.1"), "SDA");
  assert.equal(padNet.get("U2.2"), "SCL");
  assert.equal(padNet.get("U2.3"), "VDD3V3");
  assert.equal(padNet.get("U2.4"), "GND");
});

test("mcp1700 pinout maps ground output and input correctly", () => {
  const padNet = new Map(pcb.pads.filter((pad) => pad.component === "U3").map((pad) => [pad.id, pad.net]));
  assert.equal(padNet.get("U3.1"), "GND");
  assert.equal(padNet.get("U3.2"), "VDD3V3");
  assert.equal(padNet.get("U3.3"), "VCAP");
});

test("updi header has exactly three pins", () => {
  assert.equal(pcb.pads.filter((pad) => pad.component === "J1").length, 3);
});

test("i2c header has exactly four pins", () => {
  assert.equal(pcb.pads.filter((pad) => pad.component === "J2").length, 4);
});

test("supercapacitor is on back copper with vcap and gnd pads", () => {
  const pads = pcb.pads.filter((pad) => pad.component === "C1");
  assert.equal(pads.length, 2);
  assert.ok(pads.every((pad) => pad.layer === "B"));
  assert.deepEqual(pads.map((pad) => pad.net).sort(), ["GND", "VCAP"]);
});

test("track widths meet minimum design rule", () => {
  for (const track of pcb.tracks) assert.ok(track.widthMm >= pcb.designRules.minTrackWidthMm, track.net);
});

test("via drills meet minimum design rule", () => {
  for (const via of pcb.vias) assert.ok(via.drillMm >= pcb.designRules.minDrillMm);
});

test("header drills meet annular ring design rule", () => {
  for (const pad of pcb.pads.filter((item) => item.drillMm === 0.9)) {
    assert.ok((pad.widthMm - pad.drillMm) / 2 >= pcb.designRules.minAnnularRingMm, pad.id);
  }
});

test("drc status is pass with zero violations", () => {
  assert.equal(pcb.drc.status, "pass");
  assert.deepEqual(pcb.drc.violations, []);
});

test("every drc check passes", () => {
  assert.ok(pcb.drc.checks.length >= 7);
  for (const check of pcb.drc.checks) assert.equal(check.pass, true, check.rule);
});

test("power architecture records panel supercap and logic rail", () => {
  assert.equal(pcb.powerArchitecture.panelPeakWatts, 0.3);
  assert.equal(pcb.powerArchitecture.supercapFarads, 1);
  assert.equal(pcb.powerArchitecture.logicRailVolts, 3.3);
});

test("pcb notes explain sht40 voltage restriction", () => {
  assert.ok(pcb.notes.some((note) => note.includes("1.08 V to 3.6 V")));
});

test("manifest summary matches pcb and bom", () => {
  assert.equal(manifest.summary.bomRows, 14);
  assert.equal(manifest.summary.bomTotalUsd, "16.38");
  assert.equal(manifest.summary.padCount, pcb.pads.length);
  assert.equal(manifest.summary.trackCount, pcb.tracks.length);
  assert.equal(manifest.summary.viaCount, pcb.vias.length);
});

test("manifest contains ten fabrication file hashes", () => {
  assert.equal(Object.keys(manifest.fabricationFiles).length, 10);
});

test("manifest hashes are lowercase sha256 hex", () => {
  for (const digest of Object.values(manifest.fabricationFiles)) assert.match(digest, /^[0-9a-f]{64}$/);
});

test("manifest fabrication hashes match committed file bytes", () => {
  for (const [relative, digest] of Object.entries(manifest.fabricationFiles)) {
    const actual = createHash("sha256").update(readFileSync(join(root, relative), "utf8"), "utf8").digest("hex");
    assert.equal(actual, digest, relative);
  }
});

test("manifest audit digest verifies with browser engine", () => {
  const audit = verifyAudit(manifest);
  assert.equal(audit.ok, true);
  assert.equal(audit.digest, manifest.auditDigestSha256);
});

test("audit digest is stable across repeated calculation", () => {
  assert.equal(auditDigest(manifest), auditDigest(manifest));
});

function gerberPoint(x, y) {
  return `X${Math.round(x * 1000000)}Y${Math.round(y * 1000000)}`;
}

function parseGerberFlashes(text) {
  const apertures = new Map();
  const flashes = [];
  let polarity = "D";
  let selected = null;
  for (const line of text.split("\n")) {
    const aperture = line.match(/^%ADD(\d+)([RC]),(.+)\*%$/);
    if (aperture) {
      const code = Number(aperture[1]);
      if (aperture[2] === "C") {
        apertures.set(code, { shape: "circle", diameterMm: Number(aperture[3]) });
      } else {
        const [widthMm, heightMm] = aperture[3].split("X").map(Number);
        apertures.set(code, { shape: "rect", widthMm, heightMm });
      }
      continue;
    }
    if (line.startsWith("%LPC*%")) {
      polarity = "C";
      continue;
    }
    if (line.startsWith("%LPD*%")) {
      polarity = "D";
      continue;
    }
    const selection = line.match(/^D(\d+)\*$/);
    if (selection) {
      selected = Number(selection[1]);
      continue;
    }
    const flash = line.match(/^(X-?\d+Y-?\d+)D03\*$/);
    if (flash) {
      flashes.push({ point: flash[1], polarity, apertureCode: selected, aperture: apertures.get(selected) });
    }
  }
  return flashes;
}

const expectedGerbers = [
  "solarpulse-node-F_Cu.gtl",
  "solarpulse-node-B_Cu.gbl",
  "solarpulse-node-F_Mask.gts",
  "solarpulse-node-B_Mask.gtb",
  "solarpulse-node-F_SilkS.gto",
  "solarpulse-node-Edge_Cuts.gm1",
  "solarpulse-node-drill.drl",
];

test("all required gerber and drill files exist", () => {
  for (const name of expectedGerbers) assert.ok(existsSync(join(root, "hardware/gerbers", name)), name);
});

test("gerber directory contains exactly the expected fabrication set", () => {
  assert.deepEqual(readdirSync(join(root, "hardware/gerbers")).sort(), expectedGerbers.slice().sort());
});

for (const name of expectedGerbers.filter((item) => !item.endsWith(".drl"))) {
  test(`${name} uses RS-274X coordinate and millimeter declarations`, () => {
    const text = readFileSync(join(root, "hardware/gerbers", name), "utf8");
    assert.ok(text.includes("%FSLAX46Y46*%"));
    assert.ok(text.includes("%MOMM*%"));
    assert.ok(text.includes("%LPD*%"));
  });

  test(`${name} terminates with M02`, () => {
    const text = readFileSync(join(root, "hardware/gerbers", name), "utf8");
    assert.ok(text.trimEnd().endsWith("M02*"));
  });

  test(`${name} carries deterministic no timestamp comment`, () => {
    const text = readFileSync(join(root, "hardware/gerbers", name), "utf8");
    assert.ok(text.includes("deterministic generator, no timestamp"));
  });
}

test("front copper includes a clear polarity ground pour", () => {
  const text = readFileSync(join(root, "hardware/gerbers/solarpulse-node-F_Cu.gtl"), "utf8");
  assert.ok(text.includes("G36*"));
  assert.ok(text.includes("%LPC*%"));
  assert.ok(text.includes("%LPD*%"));
});

test("back copper includes a clear polarity ground pour", () => {
  const text = readFileSync(join(root, "hardware/gerbers/solarpulse-node-B_Cu.gbl"), "utf8");
  assert.ok(text.includes("G36*"));
  assert.ok(text.includes("%LPC*%"));
});

test("front silkscreen includes stroked reference designator segments", () => {
  const text = readFileSync(join(root, "hardware/gerbers/solarpulse-node-F_SilkS.gto"), "utf8");
  assert.ok(text.split("\n").length > 250);
  assert.ok((text.match(/D01\*/g) || []).length > 150);
});

test("front copper contains flashed pads and drawn tracks", () => {
  const text = readFileSync(join(root, "hardware/gerbers/solarpulse-node-F_Cu.gtl"), "utf8");
  assert.ok(text.includes("D03*"));
  assert.ok(text.includes("D01*"));
});

test("back copper contains supercapacitor pad flashes", () => {
  const text = readFileSync(join(root, "hardware/gerbers/solarpulse-node-B_Cu.gbl"), "utf8");
  assert.ok((text.match(/D03\*/g) || []).length >= 2);
});

test("every via has copper on both layers and non ground vias clear the pour", () => {
  for (const name of ["solarpulse-node-F_Cu.gtl", "solarpulse-node-B_Cu.gbl"]) {
    const flashes = parseGerberFlashes(readFileSync(join(root, "hardware/gerbers", name), "utf8"));
    for (const via of pcb.vias) {
      const point = gerberPoint(via.x, via.y);
      const atVia = flashes.filter((flash) => flash.point === point);
      assert.ok(
        atVia.some((flash) => flash.polarity === "D" && flash.aperture?.shape === "circle" && Math.abs(flash.aperture.diameterMm - via.diameterMm) < 0.001),
        `${name} must flash the ${via.net} via copper diameter at ${point}`,
      );
      if (via.net !== "GND") {
        assert.ok(
          atVia.some((flash) => flash.polarity === "C" && flash.aperture?.shape === "circle" && flash.aperture.diameterMm >= via.diameterMm + 0.49),
          `${name} must clear the ground pour around the non-GND ${via.net} via`,
        );
      }
    }
  }
});

test("edge cuts draws the 38 mm by 28 mm outline", () => {
  const text = readFileSync(join(root, "hardware/gerbers/solarpulse-node-Edge_Cuts.gm1"), "utf8");
  assert.ok(text.includes("X38000000Y0D01*"));
  assert.ok(text.includes("X38000000Y28000000D01*"));
  assert.ok(text.includes("X0Y28000000D01*"));
});

test("drill file uses metric excellon format", () => {
  const text = readFileSync(join(root, "hardware/gerbers/solarpulse-node-drill.drl"), "utf8");
  assert.ok(text.startsWith("M48\n"));
  assert.ok(text.includes("METRIC,TZ"));
  assert.ok(text.trimEnd().endsWith("M30"));
});

test("drill file defines via and header tools", () => {
  const text = readFileSync(join(root, "hardware/gerbers/solarpulse-node-drill.drl"), "utf8");
  assert.ok(text.includes("T1C0.500"));
  assert.ok(text.includes("T2C0.900"));
});

test("drill file contains seven header holes and three vias", () => {
  const text = readFileSync(join(root, "hardware/gerbers/solarpulse-node-drill.drl"), "utf8");
  const holes = text.split("\n").filter((line) => /^X[0-9.]+Y[0-9.]+$/.test(line));
  assert.equal(holes.length, 10);
});

test("firmware targets attiny412 and uses updi compatible pa pins", () => {
  assert.ok(firmware.includes("ATtiny412"));
  assert.ok(firmware.includes("PIN_PA3"));
  assert.ok(firmware.includes("PIN_PA7"));
});

test("firmware implements rtc pit interrupt wake", () => {
  assert.ok(firmware.includes("ISR(RTC_PIT_vect)"));
  assert.ok(firmware.includes("RTC.PITCTRLA"));
});

test("firmware uses power down sleep", () => {
  assert.ok(firmware.includes("SLEEP_MODE_PWR_DOWN"));
  assert.ok(firmware.includes("sleep_cpu()"));
});

test("firmware implements adaptive voltage guard thresholds matching engine", () => {
  for (const snippet of ["return 600", "return 360", "return 240", "return 150", "return 45", "return 18"]) {
    assert.ok(firmware.includes(snippet), snippet);
  }
});

test("firmware implements adaptive led duty", () => {
  assert.ok(firmware.includes("return 110"));
  assert.ok(firmware.includes("return 30"));
  assert.ok(firmware.includes("return 10"));
  assert.ok(firmware.includes("return 0"));
});

test("firmware reads capacitor divider with adc channel seven", () => {
  assert.ok(firmware.includes("ADC_MUXPOS_AIN7_gc"));
  assert.ok(firmware.includes("DIVIDER_RATIO"));
});

test("firmware validates sensirion crc bytes", () => {
  assert.ok(firmware.includes("sensirionCrc(data, 2) != data[2]"));
  assert.ok(firmware.includes("sensirionCrc(data + 3, 2) != data[5]"));
});

test("firmware honestly states no bench validation", () => {
  assert.ok(firmware.includes("not been bench validated"));
});

test("generated hardware files contain ascii only", () => {
  for (const relative of ["hardware/bom.csv", "hardware/pcb.json", "firmware/solarpulse_attiny412.ino"]) {
    const text = readFileSync(join(root, relative), "utf8");
    assert.ok([...text].every((char) => char.charCodeAt(0) < 128), relative);
  }
});

test("python generator rebuild is byte deterministic in a temporary root", () => {
  const temp = mkdtempSync(join(tmpdir(), "solarpulse-build-"));
  const result = spawnSync("python3", [join(root, "hardware/build_pcb.py"), "--out-root", temp], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  for (const relative of Object.keys(manifest.fabricationFiles)) {
    assert.equal(readFileSync(join(temp, relative), "utf8"), readFileSync(join(root, relative), "utf8"), relative);
  }
});

test("temporary rebuild produces the same audit digest", () => {
  const temp = mkdtempSync(join(tmpdir(), "solarpulse-build-"));
  const result = spawnSync("python3", [join(root, "hardware/build_pcb.py"), "--out-root", temp], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const rebuilt = JSON.parse(readFileSync(join(temp, "hardware/manifest.json"), "utf8"));
  assert.equal(rebuilt.auditDigestSha256, manifest.auditDigestSha256);
});
