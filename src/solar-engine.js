// SolarPulse Node deterministic physics, audit, export, and bookmark engine.
// This module is dependency free and runs in both a browser and Node.js.

export const ENGINE_VERSION = "1.0.0";

export const LIMITS = Object.freeze({
  capacitanceMinF: 0.47,
  capacitanceMaxF: 5.0,
  sleepMinSeconds: 8,
  sleepMaxSeconds: 180,
  ledDutyMin: 0,
  ledDutyMax: 1.5,
  daysMin: 1,
  daysMax: 14,
});

export const ELECTRICAL_MODEL = Object.freeze({
  panelPeakWatts: 0.3,
  panelRatedIrradiance: 1000,
  schottkyDropVolts: 0.28,
  panelOpenCircuitVolts: 5.0,
  maxChargeVolts: 4.72,
  supercapRatedVolts: 5.5,
  initialVolts: 4.55,
  cutoffVolts: 2.3,
  recoveryVolts: 2.45,
  minimumEnergyVoltage: 1.7,
  logicRailVolts: 3.3,
  dividerResistanceOhms: 3700000,
  mcuRtcSleepAmps: 0.0000011,
  ldoQuiescentAmps: 0.0000016,
  sensorIdleAmps: 0.00000008,
  boardLeakageAmps: 0.00000035,
  supercapLeakageBaseAmps: 0.0000012,
  supercapLeakagePerVoltAmps: 0.00000075,
  measurementCurrentAmps: 0.00172,
  measurementSeconds: 0.025,
  processingCurrentAmps: 0.0009,
  processingSeconds: 0.018,
  adcCurrentAmps: 0.0007,
  adcSecondsPerWake: 0.016,
  fixedWakeOverheadJ: 0.00002,
  ledCurrentAmps: 0.00064,
  nominalLedPulseMs: 110,
  directHarvestFloorEfficiency: 0.3,
  directHarvestSlope: 1.2,
  directHarvestMaxEfficiency: 0.68,
  mpptFloorEfficiency: 0.45,
  mpptSlope: 1.0,
  mpptMaxEfficiency: 0.82,
});

export const PROFILES = Object.freeze({
  sunny: Object.freeze({
    key: "sunny",
    label: "Sunny",
    peakIrradiance: 850,
    sunriseHour: 6.5,
    sunsetHour: 18.5,
    cloudMean: 0.92,
    cloudAmplitude: 0.08,
    stormDays: 0,
    description: "clear summer exposure",
  }),
  overcast: Object.freeze({
    key: "overcast",
    label: "Overcast",
    peakIrradiance: 180,
    sunriseHour: 7.0,
    sunsetHour: 17.0,
    cloudMean: 0.62,
    cloudAmplitude: 0.25,
    stormDays: 0,
    description: "continuous bright cloud cover",
  }),
  "winter-indoor": Object.freeze({
    key: "winter-indoor",
    label: "Winter Indoor",
    peakIrradiance: 12,
    sunriseHour: 8.0,
    sunsetHour: 17.0,
    cloudMean: 0.55,
    cloudAmplitude: 0.15,
    stormDays: 0,
    description: "short low indoor illumination",
  }),
  storm: Object.freeze({
    key: "storm",
    label: "5-Day Storm",
    peakIrradiance: 2.5,
    recoveryPeakIrradiance: 5,
    sunriseHour: 7.5,
    sunsetHour: 16.5,
    cloudMean: 0.38,
    cloudAmplitude: 0.28,
    stormDays: 5,
    description: "five deep indoor storm days followed by two brightening days",
  }),
});

export const DEFAULT_CONFIG = Object.freeze({
  profile: "storm",
  capacitanceFarads: 1.0,
  sleepSeconds: 18,
  ledDuty: 1.0,
  days: 7,
  startHour: 9,
  timestepSeconds: 300,
});

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value, digits = 6) {
  const scale = 10 ** digits;
  return Math.round((value + Number.EPSILON) * scale) / scale;
}

export function energyStoredJ(voltage, capacitanceFarads) {
  return 0.5 * capacitanceFarads * voltage * voltage;
}

export function voltageFromEnergy(energyJ, capacitanceFarads) {
  if (energyJ <= 0) return 0;
  return Math.sqrt((2 * energyJ) / capacitanceFarads);
}

export function validateConfig(input = {}) {
  const merged = { ...DEFAULT_CONFIG, ...input };
  const errors = [];
  if (!Object.prototype.hasOwnProperty.call(PROFILES, merged.profile)) {
    errors.push("unknown irradiance profile");
  }
  const numericFields = [
    "capacitanceFarads",
    "sleepSeconds",
    "ledDuty",
    "days",
    "startHour",
    "timestepSeconds",
  ];
  for (const field of numericFields) {
    if (!Number.isFinite(merged[field])) errors.push(`${field} must be finite`);
  }
  if (merged.capacitanceFarads < LIMITS.capacitanceMinF || merged.capacitanceFarads > LIMITS.capacitanceMaxF) {
    errors.push("capacitance out of range");
  }
  if (merged.sleepSeconds < LIMITS.sleepMinSeconds || merged.sleepSeconds > LIMITS.sleepMaxSeconds) {
    errors.push("sleep interval out of range");
  }
  if (merged.ledDuty < LIMITS.ledDutyMin || merged.ledDuty > LIMITS.ledDutyMax) {
    errors.push("LED duty out of range");
  }
  if (merged.days < LIMITS.daysMin || merged.days > LIMITS.daysMax) errors.push("days out of range");
  if (merged.startHour < 0 || merged.startHour >= 24) errors.push("start hour out of range");
  if (!Number.isInteger(merged.timestepSeconds) || merged.timestepSeconds < 60 || merged.timestepSeconds > 900) {
    errors.push("timestep out of range");
  }
  if (errors.length) {
    return { ok: false, errors, config: null };
  }
  return {
    ok: true,
    errors: [],
    config: {
      profile: merged.profile,
      capacitanceFarads: roundTo(merged.capacitanceFarads, 6),
      sleepSeconds: roundTo(merged.sleepSeconds, 6),
      ledDuty: roundTo(merged.ledDuty, 6),
      days: roundTo(merged.days, 6),
      startHour: roundTo(merged.startHour, 6),
      timestepSeconds: merged.timestepSeconds,
    },
  };
}

function positiveSine(progress) {
  return Math.max(0, Math.sin(Math.PI * progress));
}

function deterministicCloudFactor(timeSeconds, profile) {
  const day = Math.floor(timeSeconds / 86400);
  const hour = (timeSeconds % 86400) / 3600;
  const wave =
    Math.sin((day + 1) * 2.173 + hour * 0.71) * 0.52 +
    Math.sin((day + 1) * 0.881 + hour * 1.93) * 0.34 +
    Math.sin((day + 3) * 1.319 + hour * 0.37) * 0.14;
  return clamp(profile.cloudMean + wave * profile.cloudAmplitude, 0.08, 1.0);
}

export function irradianceAt(timeSeconds, profileKey = "storm") {
  const profile = PROFILES[profileKey];
  if (!profile) throw new Error("unknown irradiance profile");
  if (timeSeconds < 0) return 0;
  const day = Math.floor(timeSeconds / 86400);
  const hour = (timeSeconds % 86400) / 3600;
  if (hour < profile.sunriseHour || hour > profile.sunsetHour) return 0;
  const span = profile.sunsetHour - profile.sunriseHour;
  const progress = (hour - profile.sunriseHour) / span;
  let peak = profile.peakIrradiance;
  if (profile.stormDays && day >= profile.stormDays) peak = profile.recoveryPeakIrradiance;
  const shape = positiveSine(progress);
  const cloud = deterministicCloudFactor(timeSeconds, profile);
  return roundTo(peak * shape * cloud, 6);
}

export function harvestWatts(irradiance, capacitorVoltage, model = ELECTRICAL_MODEL) {
  const g = Math.max(0, irradiance);
  const fraction = g / model.panelRatedIrradiance;
  const rawPanelWatts = model.panelPeakWatts * fraction;
  if (rawPanelWatts <= 0 || capacitorVoltage >= model.maxChargeVolts) {
    return {
      rawPanelWatts: 0,
      directWatts: 0,
      mpptWatts: 0,
      directEfficiency: 0,
      mpptEfficiency: 0,
      headroomFactor: 0,
    };
  }
  const directBase = clamp(
    model.directHarvestFloorEfficiency + fraction * model.directHarvestSlope,
    model.directHarvestFloorEfficiency,
    model.directHarvestMaxEfficiency,
  );
  const mpptBase = clamp(
    model.mpptFloorEfficiency + fraction * model.mpptSlope,
    model.mpptFloorEfficiency,
    model.mpptMaxEfficiency,
  );
  const headroom = clamp((model.maxChargeVolts - capacitorVoltage) / 1.2, 0.06, 1);
  const directWatts = rawPanelWatts * directBase * headroom;
  const mpptWatts = rawPanelWatts * mpptBase;
  return {
    rawPanelWatts,
    directWatts,
    mpptWatts,
    directEfficiency: directBase * headroom,
    mpptEfficiency: mpptBase,
    headroomFactor: headroom,
  };
}

export function adaptivePolicy(voltage, config = DEFAULT_CONFIG) {
  const baseSleep = clamp(config.sleepSeconds, LIMITS.sleepMinSeconds, LIMITS.sleepMaxSeconds);
  const duty = clamp(config.ledDuty, LIMITS.ledDutyMin, LIMITS.ledDutyMax);
  if (voltage < 2.35) {
    return { sleepSeconds: 600, ledPulseMs: 0, ledDuty: 0, state: "critical" };
  }
  if (voltage < 2.6) {
    return { sleepSeconds: 360, ledPulseMs: 0, ledDuty: 0, state: "reserve" };
  }
  if (voltage < 3.0) {
    return { sleepSeconds: 240, ledPulseMs: 0, ledDuty: 0, state: "low" };
  }
  if (voltage < 3.55) {
    return {
      sleepSeconds: Math.max(150, roundTo(baseSleep * 6, 6)),
      ledPulseMs: 10 * duty,
      ledDuty: 0.12 * duty,
      state: "guard",
    };
  }
  if (voltage < 4.2) {
    return {
      sleepSeconds: Math.max(45, roundTo(baseSleep * 2, 6)),
      ledPulseMs: 30 * duty,
      ledDuty: 0.32 * duty,
      state: "caution",
    };
  }
  return {
    sleepSeconds: baseSleep,
    ledPulseMs: ELECTRICAL_MODEL.nominalLedPulseMs * duty,
    ledDuty: duty,
    state: "healthy",
  };
}

export function naivePolicy(config = DEFAULT_CONFIG) {
  const duty = clamp(config.ledDuty, LIMITS.ledDutyMin, LIMITS.ledDutyMax);
  return {
    sleepSeconds: clamp(config.sleepSeconds, LIMITS.sleepMinSeconds, LIMITS.sleepMaxSeconds),
    ledPulseMs: ELECTRICAL_MODEL.nominalLedPulseMs * duty,
    ledDuty: duty,
    state: "fixed",
  };
}

export function quiescentCurrentAmps(voltage, brownout = false, model = ELECTRICAL_MODEL) {
  const leakage = model.supercapLeakageBaseAmps + model.supercapLeakagePerVoltAmps * voltage;
  if (brownout) {
    return (
      leakage +
      model.ldoQuiescentAmps +
      model.sensorIdleAmps +
      model.boardLeakageAmps +
      voltage / model.dividerResistanceOhms
    );
  }
  return (
    leakage +
    model.mcuRtcSleepAmps +
    model.ldoQuiescentAmps +
    model.sensorIdleAmps +
    model.boardLeakageAmps +
    voltage / model.dividerResistanceOhms
  );
}

export function wakeEnergyBreakdownJ(voltage, ledPulseMs, model = ELECTRICAL_MODEL) {
  const measurementJ = voltage * model.measurementCurrentAmps * model.measurementSeconds;
  const processingJ = voltage * model.processingCurrentAmps * model.processingSeconds;
  const adcJ = voltage * model.adcCurrentAmps * model.adcSecondsPerWake;
  const ledJ = voltage * model.ledCurrentAmps * (Math.max(0, ledPulseMs) / 1000);
  return {
    measurementJ,
    processingJ,
    adcJ,
    ledJ,
    overheadJ: model.fixedWakeOverheadJ,
    totalJ: measurementJ + processingJ + adcJ + ledJ + model.fixedWakeOverheadJ,
  };
}

export function simulateEnergyBalance(input = {}, mode = "adaptive") {
  if (mode !== "adaptive" && mode !== "naive") throw new Error("mode must be adaptive or naive");
  const validation = validateConfig(input);
  if (!validation.ok) throw new Error(validation.errors.join("; "));
  const config = validation.config;
  const model = ELECTRICAL_MODEL;
  const totalSeconds = Math.round(config.days * 86400);
  const dt = config.timestepSeconds;
  let energyJ = energyStoredJ(model.initialVolts, config.capacitanceFarads);
  const maxEnergyJ = energyStoredJ(model.maxChargeVolts, config.capacitanceFarads);
  const minimumEnergyJ = energyStoredJ(model.minimumEnergyVoltage, config.capacitanceFarads);
  const initialEnergyJ = energyJ;

  let brownout = false;
  let firstBrownoutSeconds = null;
  let brownoutCount = 0;
  let brownoutSeconds = 0;
  let harvestedJ = 0;
  let mpptHarvestedJ = 0;
  let loadJ = 0;
  let quiescentJ = 0;
  let measurementTotalJ = 0;
  let processingTotalJ = 0;
  let adcTotalJ = 0;
  let ledTotalJ = 0;
  let overheadTotalJ = 0;
  let curtailedJ = 0;
  let wakeCount = 0;
  let minVoltage = model.initialVolts;
  let maxVoltage = model.initialVolts;
  let minSleep = Infinity;
  let maxSleep = 0;
  const series = [];

  for (let localStep = 0; localStep * dt < totalSeconds; localStep++) {
    const elapsed = localStep * dt;
    const sampleTime = elapsed + dt / 2 + config.startHour * 3600;
    const voltageBefore = voltageFromEnergy(energyJ, config.capacitanceFarads);
    const policy = mode === "adaptive" ? adaptivePolicy(voltageBefore, config) : naivePolicy(config);
    const effectivePolicy = brownout ? { sleepSeconds: Infinity, ledPulseMs: 0 } : policy;
    if (!brownout) {
      minSleep = Math.min(minSleep, effectivePolicy.sleepSeconds);
      maxSleep = Math.max(maxSleep, effectivePolicy.sleepSeconds);
    }

    const quiescentAmps = quiescentCurrentAmps(voltageBefore, brownout, model);
    const quiescentStepJ = voltageBefore * quiescentAmps * dt;
    let wakeStep = { measurementJ: 0, processingJ: 0, adcJ: 0, ledJ: 0, overheadJ: 0, totalJ: 0 };
    let wakes = 0;
    if (!brownout) {
      wakes = dt / effectivePolicy.sleepSeconds;
      wakeStep = wakeEnergyBreakdownJ(voltageBefore, effectivePolicy.ledPulseMs, model);
      wakeStep = {
        measurementJ: wakeStep.measurementJ * wakes,
        processingJ: wakeStep.processingJ * wakes,
        adcJ: wakeStep.adcJ * wakes,
        ledJ: wakeStep.ledJ * wakes,
        overheadJ: wakeStep.overheadJ * wakes,
        totalJ: wakeStep.totalJ * wakes,
      };
      wakeCount += wakes;
    }
    const loadStepJ = quiescentStepJ + wakeStep.totalJ;

    const irradiance = irradianceAt(sampleTime, config.profile);
    const harvest = harvestWatts(irradiance, voltageBefore, model);
    const harvestStepJ = harvest.directWatts * dt;
    const mpptStepJ = harvest.mpptWatts * dt;

    energyJ += harvestStepJ - loadStepJ;
    harvestedJ += harvestStepJ;
    mpptHarvestedJ += mpptStepJ;
    loadJ += loadStepJ;
    quiescentJ += quiescentStepJ;
    measurementTotalJ += wakeStep.measurementJ;
    processingTotalJ += wakeStep.processingJ;
    adcTotalJ += wakeStep.adcJ;
    ledTotalJ += wakeStep.ledJ;
    overheadTotalJ += wakeStep.overheadJ;

    if (energyJ > maxEnergyJ) {
      curtailedJ += energyJ - maxEnergyJ;
      energyJ = maxEnergyJ;
    }
    if (energyJ < 0) energyJ = 0;

    let voltageAfter = voltageFromEnergy(energyJ, config.capacitanceFarads);
    if (!brownout && voltageAfter < model.cutoffVolts) {
      brownout = true;
      brownoutCount += 1;
      if (firstBrownoutSeconds === null) firstBrownoutSeconds = elapsed + dt;
    }
    if (brownout) {
      brownoutSeconds += dt;
      if (voltageAfter >= model.recoveryVolts) brownout = false;
    }
    minVoltage = Math.min(minVoltage, voltageAfter);
    maxVoltage = Math.max(maxVoltage, voltageAfter);

    series.push({
      t: roundTo((elapsed + dt) / 3600, 4),
      voltage: roundTo(voltageAfter, 5),
      irradiance: roundTo(irradiance, 4),
      harvestMw: roundTo(harvest.directWatts * 1000, 5),
      loadMw: roundTo((loadStepJ / dt) * 1000, 5),
      brownout: brownout ? 1 : 0,
      energyJ: roundTo(energyJ, 5),
    });
  }

  const finalVoltage = voltageFromEnergy(energyJ, config.capacitanceFarads);
  const survived = firstBrownoutSeconds === null;
  const autonomyDays = survived ? config.days : firstBrownoutSeconds / 86400;
  return {
    engineVersion: ENGINE_VERSION,
    mode,
    profile: config.profile,
    config,
    initialVoltage: model.initialVolts,
    finalVoltage: roundTo(finalVoltage, 6),
    minVoltage: roundTo(minVoltage, 6),
    maxVoltage: roundTo(maxVoltage, 6),
    survived,
    brownouts: brownoutCount,
    brownoutSeconds,
    firstBrownoutSeconds,
    autonomyDays: roundTo(autonomyDays, 6),
    energy: {
      initialJ: roundTo(initialEnergyJ, 6),
      finalJ: roundTo(energyJ, 6),
      usableJ: roundTo(initialEnergyJ - energyStoredJ(model.cutoffVolts, config.capacitanceFarads), 6),
      harvestedJ: roundTo(harvestedJ, 6),
      mpptEstimatedJ: roundTo(mpptHarvestedJ, 6),
      mpptOpportunityJ: roundTo(Math.max(0, mpptHarvestedJ - harvestedJ), 6),
      loadJ: roundTo(loadJ, 6),
      quiescentJ: roundTo(quiescentJ, 6),
      measurementJ: roundTo(measurementTotalJ, 6),
      processingJ: roundTo(processingTotalJ, 6),
      adcJ: roundTo(adcTotalJ, 6),
      ledJ: roundTo(ledTotalJ, 6),
      overheadJ: roundTo(overheadTotalJ, 6),
      curtailedJ: roundTo(curtailedJ, 6),
      netJ: roundTo(energyJ - initialEnergyJ, 6),
    },
    wake: {
      count: roundTo(wakeCount, 3),
      minSleepSeconds: Number.isFinite(minSleep) ? roundTo(minSleep, 6) : 0,
      maxSleepSeconds: roundTo(maxSleep, 6),
    },
    series,
  };
}

export function compareStrategies(input = {}) {
  const validation = validateConfig(input);
  if (!validation.ok) throw new Error(validation.errors.join("; "));
  const naive = simulateEnergyBalance(validation.config, "naive");
  const adaptive = simulateEnergyBalance(validation.config, "adaptive");
  return {
    engineVersion: ENGINE_VERSION,
    config: validation.config,
    naive,
    adaptive,
    deltaAutonomyDays: roundTo(adaptive.autonomyDays - naive.autonomyDays, 6),
    adaptiveSurvivesLonger: adaptive.autonomyDays > naive.autonomyDays,
    proof: {
      naiveAutonomyDays: naive.autonomyDays,
      adaptiveAutonomyDays: adaptive.autonomyDays,
      naiveMinVoltage: naive.minVoltage,
      adaptiveMinVoltage: adaptive.minVoltage,
      naiveSurvived: naive.survived,
      adaptiveSurvived: adaptive.survived,
    },
  };
}

function encodeUtf8(text) {
  return new TextEncoder().encode(text);
}

function decodeUtf8(bytes) {
  return new TextDecoder().decode(bytes);
}

export function canonicalJson(value) {
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("non finite number in canonical JSON");
    if (Object.is(value, -0)) return "0";
    return String(value);
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  if (Array.isArray(value)) return "[" + value.map((item) => canonicalJson(item)).join(",") + "]";
  if (typeof value === "object") {
    const keys = Object.keys(value).filter((key) => value[key] !== undefined).sort();
    return "{" + keys.map((key) => JSON.stringify(key) + ":" + canonicalJson(value[key])).join(",") + "}";
  }
  throw new Error("unsupported value in canonical JSON");
}

const SHA256_K = Object.freeze([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(value, bits) {
  return ((value >>> bits) | (value << (32 - bits))) >>> 0;
}

export function sha256Bytes(input) {
  const bytes = typeof input === "string" ? encodeUtf8(input) : new Uint8Array(input);
  const bitLengthLow = (bytes.length * 8) >>> 0;
  const bitLengthHigh = Math.floor((bytes.length * 8) / 4294967296);
  const paddedLength = (((bytes.length + 9 + 63) >> 6) << 6);
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 8, bitLengthHigh >>> 0, false);
  view.setUint32(paddedLength - 4, bitLengthLow, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = (rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
      const s1 = (rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;
    for (let i = 0; i < 64; i++) {
      const s1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const temp1 = (h + s1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const s0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = (s0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  [h0, h1, h2, h3, h4, h5, h6, h7].forEach((word, index) => outView.setUint32(index * 4, word, false));
  return out;
}

export function hexFromBytes(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function sha256Hex(input) {
  return hexFromBytes(sha256Bytes(input));
}

const BASE64URL_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function base64UrlEncodeBytes(bytes) {
  let output = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    output += BASE64URL_ALPHABET[b0 >> 2];
    output += BASE64URL_ALPHABET[((b0 & 3) << 4) | (b1 >> 4)];
    if (i + 1 < bytes.length) output += BASE64URL_ALPHABET[((b1 & 15) << 2) | (b2 >> 6)];
    if (i + 2 < bytes.length) output += BASE64URL_ALPHABET[b2 & 63];
  }
  return output;
}

export function base64UrlDecodeBytes(text) {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) throw new Error("invalid base64url alphabet");
  if (text.length % 4 === 1) throw new Error("invalid base64url length");
  const values = new Map(Array.from(BASE64URL_ALPHABET, (char, index) => [char, index]));
  const output = [];
  for (let i = 0; i < text.length; i += 4) {
    const chunk = text.slice(i, i + 4);
    const a = values.get(chunk[0]);
    const b = values.get(chunk[1]);
    const c = chunk.length > 2 ? values.get(chunk[2]) : 0;
    const d = chunk.length > 3 ? values.get(chunk[3]) : 0;
    if (a === undefined || b === undefined || c === undefined || d === undefined) throw new Error("invalid base64url data");
    output.push((a << 2) | (b >> 4));
    if (chunk.length > 2) output.push(((b & 15) << 4) | (c >> 2));
    if (chunk.length > 3) output.push(((c & 3) << 6) | d);
  }
  return new Uint8Array(output);
}

const BOOKMARK_FIELDS = Object.freeze(["profile", "capacitanceFarads", "sleepSeconds", "ledDuty"]);

export function encodeBookmarkState(input) {
  const validation = validateConfig({ ...input, days: DEFAULT_CONFIG.days, startHour: DEFAULT_CONFIG.startHour, timestepSeconds: DEFAULT_CONFIG.timestepSeconds });
  if (!validation.ok) throw new Error(validation.errors.join("; "));
  const state = {
    v: 1,
    profile: validation.config.profile,
    capacitanceFarads: validation.config.capacitanceFarads,
    sleepSeconds: validation.config.sleepSeconds,
    ledDuty: validation.config.ledDuty,
  };
  return "#sp=" + base64UrlEncodeBytes(encodeUtf8(canonicalJson(state)));
}

function hasForbiddenKey(value) {
  if (!value || typeof value !== "object") return false;
  for (const key of Object.keys(value)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") return true;
    if (hasForbiddenKey(value[key])) return true;
  }
  return false;
}

export function decodeBookmarkState(fragment) {
  try {
    if (typeof fragment !== "string") return { ok: false, error: "bookmark is not text" };
    if (fragment.length > 260) return { ok: false, error: "bookmark too long" };
    if (!fragment.startsWith("#sp=")) return { ok: false, error: "missing #sp= prefix" };
    const encoded = fragment.slice(4);
    if (!encoded) return { ok: false, error: "empty bookmark" };
    let parsed;
    try {
      parsed = JSON.parse(decodeUtf8(base64UrlDecodeBytes(encoded)));
    } catch (error) {
      return { ok: false, error: "bookmark is not valid encoded JSON" };
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { ok: false, error: "bookmark root must be an object" };
    if (hasForbiddenKey(parsed)) return { ok: false, error: "forbidden object key" };
    const expected = ["v", ...BOOKMARK_FIELDS].sort();
    const actual = Object.keys(parsed).sort();
    if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
      return { ok: false, error: "unexpected bookmark fields" };
    }
    if (parsed.v !== 1) return { ok: false, error: "unsupported bookmark version" };
    const validation = validateConfig({
      profile: parsed.profile,
      capacitanceFarads: parsed.capacitanceFarads,
      sleepSeconds: parsed.sleepSeconds,
      ledDuty: parsed.ledDuty,
    });
    if (!validation.ok) return { ok: false, error: validation.errors.join("; ") };
    return {
      ok: true,
      state: {
        profile: validation.config.profile,
        capacitanceFarads: validation.config.capacitanceFarads,
        sleepSeconds: validation.config.sleepSeconds,
        ledDuty: validation.config.ledDuty,
      },
    };
  } catch (error) {
    return { ok: false, error: "bookmark rejected" };
  }
}

export function csvEscape(value) {
  let text = value === null || value === undefined ? "" : String(value);
  const formulaLike = /^[=+\-@\t\r]/.test(text);
  if (formulaLike) text = "'" + text;
  if (formulaLike || /[",\n\r]/.test(text)) {
    return '"' + text.replace(/"/g, '""') + '"';
  }
  return text;
}

export function rowsToCsv(rows, columns) {
  const lines = [columns.map((column) => csvEscape(column.label)).join(",")];
  for (const row of rows) {
    lines.push(columns.map((column) => csvEscape(typeof column.value === "function" ? column.value(row) : row[column.value])).join(","));
  }
  return lines.join("\n") + "\n";
}

export function buildAuditSubject(manifest) {
  if (!manifest || typeof manifest !== "object") throw new Error("manifest missing");
  return {
    bomRows: String(manifest.auditSubject.bomRows),
    bomTotalUsd: String(manifest.auditSubject.bomTotalUsd),
    drcViolations: String(manifest.auditSubject.drcViolations),
    fileCount: String(manifest.auditSubject.fileCount),
    generator: String(manifest.auditSubject.generator),
    hashes: manifest.auditSubject.hashes,
  };
}

export function auditDigest(manifest) {
  return sha256Hex(canonicalJson(buildAuditSubject(manifest)));
}

export function verifyAudit(manifest) {
  const digest = auditDigest(manifest);
  return {
    ok: digest === manifest.auditDigestSha256,
    digest,
    expected: manifest.auditDigestSha256,
    fileCount: Object.keys(manifest.fabricationFiles || {}).length,
  };
}

function metricRows(comparison) {
  return [
    ["naive autonomy days", comparison.naive.autonomyDays],
    ["adaptive autonomy days", comparison.adaptive.autonomyDays],
    ["autonomy gain days", comparison.deltaAutonomyDays],
    ["naive minimum volts", comparison.naive.minVoltage],
    ["adaptive minimum volts", comparison.adaptive.minVoltage],
    ["naive harvested joules", comparison.naive.energy.harvestedJ],
    ["adaptive harvested joules", comparison.adaptive.energy.harvestedJ],
    ["naive load joules", comparison.naive.energy.loadJ],
    ["adaptive load joules", comparison.adaptive.energy.loadJ],
    ["adaptive mppt opportunity joules", comparison.adaptive.energy.mpptOpportunityJ],
  ];
}

export function buildExportBundle(comparison, manifest) {
  const audit = verifyAudit(manifest);
  const payload = {
    project: "SolarPulse Node",
    engineVersion: ENGINE_VERSION,
    deterministic: true,
    profile: comparison.config.profile,
    capacitanceFarads: comparison.config.capacitanceFarads,
    sleepSeconds: comparison.config.sleepSeconds,
    ledDuty: comparison.config.ledDuty,
    results: comparison.proof,
    energy: {
      naive: comparison.naive.energy,
      adaptive: comparison.adaptive.energy,
    },
    hardware: {
      bomRows: manifest.summary.bomRows,
      bomTotalUsd: manifest.summary.bomTotalUsd,
      drcStatus: manifest.summary.drcStatus,
      drcViolations: manifest.summary.drcViolations,
      auditDigestSha256: audit.digest,
      auditVerified: audit.ok,
    },
  };
  const digest = sha256Hex(canonicalJson(payload));
  payload.exportDigestSha256 = digest;
  const json = JSON.stringify(payload, null, 2) + "\n";
  const csv = rowsToCsv(metricRows(comparison).map(([metric, value]) => ({ metric, value })), [
    { label: "metric", value: "metric" },
    { label: "value", value: "value" },
  ]) + rowsToCsv([{ metric: "export sha256", value: digest }], [
    { label: "metric", value: "metric" },
    { label: "value", value: "value" },
  ]).split("\n").slice(1).join("\n");
  const markdown = [
    "# SolarPulse Node proof export",
    "",
    "Deterministic offline simulation export. This is a design and physics model result, not a bench measurement.",
    "",
    "| Metric | Value |",
    "| --- | ---: |",
    ...metricRows(comparison).map(([metric, value]) => `| ${metric} | ${value} |`),
    `| export sha256 | ${digest} |`,
    "",
  ].join("\n");
  return { payload, digest, json, csv, markdown };
}

export function runEngineSelfTests() {
  const checks = [];
  const add = (name, pass, detail = "") => checks.push({ name, pass: Boolean(pass), detail });
  add("sha256 empty vector", sha256Hex("") === "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  add("sha256 abc vector", sha256Hex("abc") === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  const roundTrip = voltageFromEnergy(energyStoredJ(3.75, 1.2), 1.2);
  add("energy voltage round trip", Math.abs(roundTrip - 3.75) < 1e-9);
  const encoded = encodeBookmarkState({ profile: "storm", capacitanceFarads: 1, sleepSeconds: 18, ledDuty: 1 });
  const decoded = decodeBookmarkState(encoded);
  add("bookmark round trip", decoded.ok && decoded.state.profile === "storm");
  add("bookmark hostile key rejected", !decodeBookmarkState("#sp=" + base64UrlEncodeBytes(encodeUtf8('{"v":1,"profile":"storm","capacitanceFarads":1,"sleepSeconds":18,"ledDuty":1,"__proto__":{}}'))).ok);
  add("csv formula escaped", csvEscape("=1+1").includes("'="));
  const comparison = compareStrategies(DEFAULT_CONFIG);
  add("adaptive outlives naive in judge scenario", comparison.adaptive.autonomyDays > comparison.naive.autonomyDays, `${comparison.adaptive.autonomyDays} vs ${comparison.naive.autonomyDays}`);
  add("simulation deterministic", JSON.stringify(compareStrategies(DEFAULT_CONFIG).proof) === JSON.stringify(comparison.proof));
  return checks;
}
