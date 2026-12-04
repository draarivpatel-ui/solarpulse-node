import {
  DEFAULT_CONFIG,
  ELECTRICAL_MODEL,
  ENGINE_VERSION,
  PROFILES,
  compareStrategies,
  decodeBookmarkState,
  encodeBookmarkState,
  buildExportBundle,
  runEngineSelfTests,
  verifyAudit,
} from "./solar-engine.js";
import { PCB_DATA } from "./pcb-data.js";
import { HARDWARE_DATA } from "./hardware-data.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const BOARD_H = PCB_DATA.board.heightMm;

const elements = {
  demoRun: document.getElementById("demo-run"),
  simulateRun: document.getElementById("simulate-run"),
  proofBadge: document.getElementById("proof-badge"),
  proofStatus: document.getElementById("proof-status"),
  proofAdaptive: document.getElementById("proof-adaptive"),
  proofNaive: document.getElementById("proof-naive"),
  proofMinVoltage: document.getElementById("proof-min-voltage"),
  proofBom: document.getElementById("proof-bom"),
  proofDrc: document.getElementById("proof-drc"),
  proofAudit: document.getElementById("proof-audit"),
  profileSelect: document.getElementById("profile-select"),
  capInput: document.getElementById("cap-input"),
  capOutput: document.getElementById("cap-output"),
  sleepInput: document.getElementById("sleep-input"),
  sleepOutput: document.getElementById("sleep-output"),
  ledInput: document.getElementById("led-input"),
  ledOutput: document.getElementById("led-output"),
  bookmarkCopy: document.getElementById("bookmark-copy"),
  bookmarkStatus: document.getElementById("bookmark-status"),
  metricHarvest: document.getElementById("metric-harvest"),
  metricMppt: document.getElementById("metric-mppt"),
  metricLoad: document.getElementById("metric-load"),
  metricGain: document.getElementById("metric-gain"),
  chartHost: document.getElementById("chart-host"),
  chartSummary: document.getElementById("chart-summary"),
  layerSelect: document.getElementById("layer-select"),
  netSelect: document.getElementById("net-select"),
  pcbHost: document.getElementById("pcb-host"),
  pcbDetail: document.getElementById("pcb-detail"),
  exportJson: document.getElementById("export-json"),
  exportCsv: document.getElementById("export-csv"),
  exportMarkdown: document.getElementById("export-markdown"),
  exportOutput: document.getElementById("export-output"),
  selftestRun: document.getElementById("selftest-run"),
  selftestList: document.getElementById("selftest-list"),
};

let currentComparison = null;
let currentExportBundle = null;

function clearNode(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function svgElement(name, attributes = {}) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key, String(value));
  }
  return node;
}

function addSvgText(parent, x, y, text, className = "chart-text", anchor = "start") {
  const node = svgElement("text", { x, y, class: className, "text-anchor": anchor });
  node.textContent = text;
  parent.appendChild(node);
  return node;
}

function formatDays(value) {
  return `${value.toFixed(2)} days`;
}

function formatVolts(value) {
  return `${value.toFixed(3)} V`;
}

function formatJoules(value) {
  return `${value.toFixed(2)} J`;
}

function readControls() {
  return {
    profile: elements.profileSelect.value,
    capacitanceFarads: Number.parseFloat(elements.capInput.value),
    sleepSeconds: Number.parseFloat(elements.sleepInput.value),
    ledDuty: Number.parseFloat(elements.ledInput.value),
    days: DEFAULT_CONFIG.days,
    startHour: DEFAULT_CONFIG.startHour,
    timestepSeconds: DEFAULT_CONFIG.timestepSeconds,
  };
}

function writeControlOutputs() {
  elements.capOutput.value = `${Number.parseFloat(elements.capInput.value).toFixed(2)} F`;
  elements.sleepOutput.value = `${Number.parseFloat(elements.sleepInput.value).toFixed(0)} s`;
  elements.ledOutput.value = `${Number.parseFloat(elements.ledInput.value).toFixed(2)} x`;
}

function writeControls(config) {
  elements.profileSelect.value = config.profile;
  elements.capInput.value = String(config.capacitanceFarads);
  elements.sleepInput.value = String(config.sleepSeconds);
  elements.ledInput.value = String(config.ledDuty);
  writeControlOutputs();
}

function updateProof(comparison) {
  const audit = verifyAudit(HARDWARE_DATA.manifest);
  const summary = HARDWARE_DATA.manifest.summary;
  elements.proofAdaptive.textContent = `${formatDays(comparison.adaptive.autonomyDays)} (${comparison.adaptive.survived ? "survived" : "brownout"})`;
  elements.proofNaive.textContent = `${formatDays(comparison.naive.autonomyDays)} (${comparison.naive.survived ? "survived" : "brownout"})`;
  elements.proofMinVoltage.textContent = `${formatVolts(comparison.adaptive.minVoltage)} minimum, cutoff ${ELECTRICAL_MODEL.cutoffVolts.toFixed(3)} V`;
  elements.proofBom.textContent = `$${summary.bomTotalUsd} across ${summary.bomRows} BOM rows`;
  elements.proofDrc.textContent = `${summary.drcStatus}, ${summary.drcViolations} violations, ${summary.padCount} pads, ${summary.trackCount} tracks`;
  elements.proofAudit.textContent = `${audit.digest} ${audit.ok ? "verified" : "mismatch"}`;
  elements.proofBadge.textContent = audit.ok && comparison.adaptiveSurvivesLonger ? "verified" : "review";
  elements.proofBadge.classList.toggle("fail", !(audit.ok && comparison.adaptiveSurvivesLonger));
  elements.proofStatus.textContent =
    `Seven day ${PROFILES[comparison.config.profile].label} comparison complete: adaptive voltage guard lasted ` +
    `${comparison.adaptive.autonomyDays.toFixed(2)} days versus ${comparison.naive.autonomyDays.toFixed(2)} days for fixed interval control.`;
}

function updateMetrics(comparison) {
  elements.metricHarvest.textContent = `${formatJoules(comparison.adaptive.energy.harvestedJ)} direct coupled`;
  elements.metricMppt.textContent = `${formatJoules(comparison.adaptive.energy.mpptEstimatedJ)} estimated, ${formatJoules(comparison.adaptive.energy.mpptOpportunityJ)} opportunity`;
  elements.metricLoad.textContent = `${formatJoules(comparison.adaptive.energy.loadJ)} total, ${formatJoules(comparison.adaptive.energy.quiescentJ)} quiescent`;
  elements.metricGain.textContent = `${comparison.deltaAutonomyDays.toFixed(2)} days gained`;
}

function linePath(points, xScale, yScale, xKey, yKey) {
  return points
    .map((point, index) => `${index === 0 ? "M" : "L"}${xScale(point[xKey]).toFixed(2)},${yScale(point[yKey]).toFixed(2)}`)
    .join(" ");
}

function addAxisTicks(svg, xScale, yTopScale, width, topBottom, bottomTop, bottomBottom, days) {
  for (let day = 0; day <= days; day++) {
    const x = xScale(day * 24);
    svg.appendChild(svgElement("line", { x1: x, y1: topBottom, x2: x, y2: bottomBottom, class: "chart-grid" }));
    addSvgText(svg, x, bottomBottom + 20, `day ${day}`, "chart-text", "middle");
  }
  for (const volts of [2, 3, 4, 5]) {
    const y = yTopScale(volts);
    svg.appendChild(svgElement("line", { x1: 64, y1: y, x2: width - 24, y2: y, class: "chart-grid" }));
    addSvgText(svg, 58, y + 4, `${volts} V`, "chart-text", "end");
  }
}

function renderChart(comparison) {
  clearNode(elements.chartHost);
  const width = 960;
  const height = 470;
  const left = 64;
  const right = width - 24;
  const topTop = 36;
  const topBottom = 218;
  const bottomTop = 268;
  const bottomBottom = 410;
  const hours = comparison.config.days * 24;
  const svg = svgElement("svg", { viewBox: `0 0 ${width} ${height}`, role: "img", "aria-labelledby": "chart-svg-title" });
  const title = svgElement("title", { id: "chart-svg-title" });
  title.textContent = "Capacitor voltage and cumulative energy over seven days";
  svg.appendChild(title);

  const xScale = (hour) => left + (hour / hours) * (right - left);
  const voltageScale = (volts) => topBottom - ((volts - 2) / 3.1) * (topBottom - topTop);

  svg.appendChild(svgElement("line", { x1: left, y1: topBottom, x2: right, y2: topBottom, class: "chart-axis" }));
  svg.appendChild(svgElement("line", { x1: left, y1: topTop, x2: left, y2: bottomBottom, class: "chart-axis" }));
  svg.appendChild(svgElement("line", { x1: left, y1: bottomBottom, x2: right, y2: bottomBottom, class: "chart-axis" }));
  addAxisTicks(svg, xScale, voltageScale, width, topBottom, bottomTop, bottomBottom, comparison.config.days);

  addSvgText(svg, left, 22, "supercapacitor voltage", "chart-title-text");
  addSvgText(svg, left, bottomTop - 12, "cumulative energy balance", "chart-title-text");
  addSvgText(svg, width - 240, 22, "red fixed interval", "chart-text");
  addSvgText(svg, width - 240, 40, "green adaptive guard", "chart-text");
  svg.appendChild(svgElement("line", { x1: width - 272, y1: 18, x2: width - 248, y2: 18, class: "line-naive" }));
  svg.appendChild(svgElement("line", { x1: width - 272, y1: 36, x2: width - 248, y2: 36, class: "line-adaptive" }));

  const cutoffY = voltageScale(ELECTRICAL_MODEL.cutoffVolts);
  svg.appendChild(svgElement("line", { x1: left, y1: cutoffY, x2: right, y2: cutoffY, class: "line-cutoff" }));
  addSvgText(svg, right - 4, cutoffY - 5, `${ELECTRICAL_MODEL.cutoffVolts.toFixed(1)} V cutoff`, "chart-text", "end");

  svg.appendChild(svgElement("path", {
    d: linePath(comparison.naive.series, xScale, voltageScale, "t", "voltage"),
    class: "line-naive",
  }));
  svg.appendChild(svgElement("path", {
    d: linePath(comparison.adaptive.series, xScale, voltageScale, "t", "voltage"),
    class: "line-adaptive",
  }));

  const cumulative = { adaptiveHarvest: [], adaptiveLoad: [], naiveLoad: [] };
  let adaptiveHarvestJ = 0;
  let adaptiveLoadJ = 0;
  let naiveLoadJ = 0;
  const dt = comparison.config.timestepSeconds;
  for (let index = 0; index < comparison.adaptive.series.length; index++) {
    const adaptivePoint = comparison.adaptive.series[index];
    const naivePoint = comparison.naive.series[index];
    adaptiveHarvestJ += (adaptivePoint.harvestMw / 1000) * dt;
    adaptiveLoadJ += (adaptivePoint.loadMw / 1000) * dt;
    naiveLoadJ += (naivePoint.loadMw / 1000) * dt;
    cumulative.adaptiveHarvest.push({ t: adaptivePoint.t, energy: adaptiveHarvestJ });
    cumulative.adaptiveLoad.push({ t: adaptivePoint.t, energy: adaptiveLoadJ });
    cumulative.naiveLoad.push({ t: naivePoint.t, energy: naiveLoadJ });
  }
  const maxEnergy = Math.max(adaptiveHarvestJ, adaptiveLoadJ, naiveLoadJ, 1);
  const energyScale = (joules) => bottomBottom - (joules / maxEnergy) * (bottomBottom - bottomTop);

  for (const fraction of [0, 0.5, 1]) {
    const joules = maxEnergy * fraction;
    const y = energyScale(joules);
    svg.appendChild(svgElement("line", { x1: left, y1: y, x2: right, y2: y, class: "chart-grid" }));
    addSvgText(svg, 58, y + 4, `${joules.toFixed(0)} J`, "chart-text", "end");
  }

  svg.appendChild(svgElement("path", { d: linePath(cumulative.adaptiveHarvest, xScale, energyScale, "t", "energy"), class: "line-harvest" }));
  svg.appendChild(svgElement("path", { d: linePath(cumulative.adaptiveLoad, xScale, energyScale, "t", "energy"), class: "line-adaptive" }));
  svg.appendChild(svgElement("path", { d: linePath(cumulative.naiveLoad, xScale, energyScale, "t", "energy"), class: "line-naive" }));
  addSvgText(svg, width - 240, bottomTop + 4, "amber direct harvest", "chart-text");
  addSvgText(svg, width - 240, bottomTop + 22, "green adaptive load", "chart-text");
  addSvgText(svg, width - 240, bottomTop + 40, "red naive load", "chart-text");
  svg.appendChild(svgElement("line", { x1: width - 272, y1: bottomTop, x2: width - 248, y2: bottomTop, class: "line-harvest" }));
  svg.appendChild(svgElement("line", { x1: width - 272, y1: bottomTop + 18, x2: width - 248, y2: bottomTop + 18, class: "line-adaptive" }));
  svg.appendChild(svgElement("line", { x1: width - 272, y1: bottomTop + 36, x2: width - 248, y2: bottomTop + 36, class: "line-naive" }));

  elements.chartHost.appendChild(svg);
  elements.chartSummary.textContent =
    `Profile ${PROFILES[comparison.config.profile].label}: adaptive final ${formatVolts(comparison.adaptive.finalVoltage)}, ` +
    `naive final ${formatVolts(comparison.naive.finalVoltage)}, direct harvest ${formatJoules(comparison.adaptive.energy.harvestedJ)}, ` +
    `adaptive load ${formatJoules(comparison.adaptive.energy.loadJ)}.`;
}

function padVisibleOnLayer(pad, layer) {
  if (layer === "both") return true;
  return pad.layer === "BOTH" || pad.layer === layer;
}

function inspectText(kind, item) {
  if (kind === "pad") {
    const drill = item.drillMm ? `, drill ${item.drillMm} mm` : "";
    return `${item.id} on net ${item.net}: ${item.widthMm} mm x ${item.heightMm} mm ${item.shape} pad at x ${item.x} mm, y ${item.y} mm, layer ${item.layer}${drill}.`;
  }
  if (kind === "track") {
    return `${item.net} ${item.layer} copper track: width ${item.widthMm} mm with ${item.points.length} routed points.`;
  }
  return `${item.net} via at x ${item.x} mm, y ${item.y} mm: drill ${item.drillMm} mm, diameter ${item.diameterMm} mm.`;
}

function attachInspect(node, kind, item) {
  node.classList.add("pcb-selectable");
  node.setAttribute("tabindex", "0");
  const title = svgElement("title");
  title.textContent = inspectText(kind, item);
  node.appendChild(title);
  const activate = () => {
    elements.pcbDetail.textContent = inspectText(kind, item);
  };
  node.addEventListener("click", activate);
  node.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activate();
    }
  });
}

function pcbY(y) {
  return BOARD_H - y;
}

function renderPcb() {
  clearNode(elements.pcbHost);
  const layer = elements.layerSelect.value;
  const net = elements.netSelect.value;
  const svg = svgElement("svg", { viewBox: "-1.5 -1.5 41 31", role: "img", "aria-labelledby": "pcb-svg-title" });
  const title = svgElement("title", { id: "pcb-svg-title" });
  title.textContent = "SolarPulse Node PCB pad and net viewer";
  svg.appendChild(title);
  svg.appendChild(svgElement("rect", { x: 0, y: 0, width: PCB_DATA.board.widthMm, height: BOARD_H, rx: 0.45, class: "pcb-outline" }));
  if (net === "all" || net === "GND") {
    svg.appendChild(svgElement("rect", { x: 0.35, y: 0.35, width: PCB_DATA.board.widthMm - 0.7, height: BOARD_H - 0.7, class: "pcb-zone" }));
  }

  for (const track of PCB_DATA.tracks) {
    if (net !== "all" && track.net !== net) continue;
    if (layer !== "both" && track.layer !== layer) continue;
    const points = track.points.map(([x, y]) => `${x},${pcbY(y)}`).join(" ");
    const node = svgElement("polyline", {
      points,
      class: track.layer === "F" ? "track-front" : "track-back",
      "stroke-width": track.widthMm,
    });
    attachInspect(node, "track", track);
    svg.appendChild(node);
  }

  for (const via of PCB_DATA.vias) {
    if (net !== "all" && via.net !== net) continue;
    const node = svgElement("circle", { cx: via.x, cy: pcbY(via.y), r: via.diameterMm / 2, class: "via-copper" });
    attachInspect(node, "via", via);
    svg.appendChild(node);
    svg.appendChild(svgElement("circle", { cx: via.x, cy: pcbY(via.y), r: via.drillMm / 2, class: "pad-hole" }));
  }

  for (const pad of PCB_DATA.pads) {
    if (net !== "all" && pad.net !== net) continue;
    if (!padVisibleOnLayer(pad, layer)) continue;
    const className = pad.layer === "B" ? "pad-back" : "pad-front";
    let node;
    if (pad.shape === "circle") {
      node = svgElement("circle", { cx: pad.x, cy: pcbY(pad.y), r: pad.widthMm / 2, class: className });
    } else {
      node = svgElement("rect", {
        x: pad.x - pad.widthMm / 2,
        y: pcbY(pad.y) - pad.heightMm / 2,
        width: pad.widthMm,
        height: pad.heightMm,
        rx: 0.12,
        class: className,
      });
    }
    attachInspect(node, "pad", pad);
    svg.appendChild(node);
    if (pad.drillMm) {
      svg.appendChild(svgElement("circle", { cx: pad.x, cy: pcbY(pad.y), r: pad.drillMm / 2, class: "pad-hole" }));
    }
  }

  for (const component of PCB_DATA.components) {
    if (component.layer === "B" && layer === "F") continue;
    if (component.layer === "F" && layer === "B") continue;
    addSvgText(svg, component.x, pcbY(component.y), component.reference, "pcb-label", "middle");
  }

  elements.pcbHost.appendChild(svg);
  const padCount = PCB_DATA.pads.filter((pad) => (net === "all" || pad.net === net) && padVisibleOnLayer(pad, layer)).length;
  const trackCount = PCB_DATA.tracks.filter((track) => (net === "all" || track.net === net) && (layer === "both" || track.layer === layer)).length;
  elements.pcbDetail.textContent = `Showing ${padCount} pads and ${trackCount} tracks for ${net === "all" ? "all nets" : `net ${net}`} on ${layer === "both" ? "front and back" : layer === "F" ? "front copper" : "back copper"}.`;
}

function populateNetSelect() {
  const names = PCB_DATA.nets.map((net) => net.name).sort();
  for (const name of names) {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    elements.netSelect.appendChild(option);
  }
}

function refreshExportPreview(kind = "json") {
  if (!currentExportBundle) return;
  if (kind === "csv") elements.exportOutput.value = currentExportBundle.csv;
  else if (kind === "markdown") elements.exportOutput.value = currentExportBundle.markdown;
  else elements.exportOutput.value = currentExportBundle.json;
}

function runSimulation() {
  writeControlOutputs();
  const config = readControls();
  currentComparison = compareStrategies(config);
  currentExportBundle = buildExportBundle(currentComparison, HARDWARE_DATA.manifest);
  updateProof(currentComparison);
  updateMetrics(currentComparison);
  renderChart(currentComparison);
  refreshExportPreview("json");
}

function downloadText(filename, text, mimeType) {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadExport(kind) {
  if (!currentExportBundle) runSimulation();
  if (kind === "csv") {
    downloadText("solarpulse-energy-proof.csv", currentExportBundle.csv, "text/csv;charset=utf-8");
  } else if (kind === "markdown") {
    downloadText("solarpulse-energy-proof.md", currentExportBundle.markdown, "text/markdown;charset=utf-8");
  } else {
    downloadText("solarpulse-energy-proof.json", currentExportBundle.json, "application/json;charset=utf-8");
  }
  refreshExportPreview(kind);
}

async function copyBookmark() {
  const bookmark = encodeBookmarkState(readControls());
  const url = `${window.location.origin}${window.location.pathname}${bookmark}`;
  window.history.replaceState(null, "", bookmark);
  let copied = false;
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch (error) {
      copied = false;
    }
  }
  elements.bookmarkStatus.textContent = copied
    ? `Copied bookmark ${bookmark}`
    : `Bookmark applied to the address bar as ${bookmark}; copy the full URL manually.`;
}

function renderSelfTests() {
  clearNode(elements.selftestList);
  const checks = runEngineSelfTests();
  const audit = verifyAudit(HARDWARE_DATA.manifest);
  checks.push({ name: "hardware audit digest verified", pass: audit.ok, detail: audit.digest });
  checks.push({ name: "pcb drc clean", pass: PCB_DATA.drc.status === "pass" && PCB_DATA.drc.violations.length === 0, detail: `${PCB_DATA.drc.summary.padCount} pads` });
  checks.push({ name: "bom cost total present", pass: HARDWARE_DATA.manifest.summary.bomTotalUsd === "16.38", detail: `$${HARDWARE_DATA.manifest.summary.bomTotalUsd}` });
  checks.push({ name: "engine version present", pass: typeof ENGINE_VERSION === "string" && ENGINE_VERSION.length > 0, detail: ENGINE_VERSION });
  let passCount = 0;
  for (const check of checks) {
    const item = document.createElement("li");
    item.className = check.pass ? "pass" : "fail";
    item.textContent = `${check.pass ? "PASS" : "FAIL"}: ${check.name}${check.detail ? ` (${check.detail})` : ""}`;
    elements.selftestList.appendChild(item);
    if (check.pass) passCount += 1;
  }
  const summary = document.createElement("li");
  summary.className = passCount === checks.length ? "pass" : "fail";
  summary.textContent = `${passCount} of ${checks.length} browser self tests passed.`;
  elements.selftestList.appendChild(summary);
}

function applyBookmarkOnLoad() {
  if (!window.location.hash) return;
  const decoded = decodeBookmarkState(window.location.hash);
  if (decoded.ok) {
    writeControls({ ...DEFAULT_CONFIG, ...decoded.state });
    elements.bookmarkStatus.textContent = "Valid bookmark loaded into the bench controls.";
  } else {
    elements.bookmarkStatus.textContent = `Ignored hostile or invalid bookmark: ${decoded.error}.`;
  }
}

function attachEvents() {
  elements.demoRun.addEventListener("click", () => {
    writeControls(DEFAULT_CONFIG);
    runSimulation();
  });
  elements.simulateRun.addEventListener("click", runSimulation);
  for (const input of [elements.capInput, elements.sleepInput, elements.ledInput]) {
    input.addEventListener("input", runSimulation);
  }
  elements.profileSelect.addEventListener("change", runSimulation);
  elements.layerSelect.addEventListener("change", renderPcb);
  elements.netSelect.addEventListener("change", renderPcb);
  elements.bookmarkCopy.addEventListener("click", copyBookmark);
  elements.exportJson.addEventListener("click", () => downloadExport("json"));
  elements.exportCsv.addEventListener("click", () => downloadExport("csv"));
  elements.exportMarkdown.addEventListener("click", () => downloadExport("markdown"));
  elements.selftestRun.addEventListener("click", renderSelfTests);
}

function boot() {
  populateNetSelect();
  writeControls(DEFAULT_CONFIG);
  applyBookmarkOnLoad();
  attachEvents();
  renderPcb();
  runSimulation();
  renderSelfTests();
}

boot();
