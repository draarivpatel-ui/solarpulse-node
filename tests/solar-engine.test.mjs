import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CONFIG,
  ELECTRICAL_MODEL,
  LIMITS,
  PROFILES,
  adaptivePolicy,
  clamp,
  compareStrategies,
  energyStoredJ,
  harvestWatts,
  irradianceAt,
  naivePolicy,
  quiescentCurrentAmps,
  roundTo,
  simulateEnergyBalance,
  validateConfig,
  voltageFromEnergy,
  wakeEnergyBreakdownJ,
} from "../src/solar-engine.js";

test("energy stored at 4.55 V in 1 F is exact model value", () => {
  assert.equal(roundTo(energyStoredJ(4.55, 1), 6), 10.35125);
});

test("energy stored scales linearly with capacitance", () => {
  assert.equal(roundTo(energyStoredJ(3, 2), 6), 9);
});

test("voltage from zero energy is zero", () => {
  assert.equal(voltageFromEnergy(0, 1), 0);
});

for (const [capacitance, voltage] of [[0.47, 2.4], [1, 3.3], [2.2, 4.1], [5, 4.7]]) {
  test(`energy voltage round trip C=${capacitance} V=${voltage}`, () => {
    assert.ok(Math.abs(voltageFromEnergy(energyStoredJ(voltage, capacitance), capacitance) - voltage) < 1e-10);
  });
}

test("clamp enforces lower bound", () => assert.equal(clamp(-2, 0, 10), 0));
test("clamp enforces upper bound", () => assert.equal(clamp(20, 0, 10), 10));
test("clamp preserves in range value", () => assert.equal(clamp(5, 0, 10), 5));
test("roundTo rounds deterministically", () => assert.equal(roundTo(1.23456789, 4), 1.2346));

test("default configuration validates", () => {
  const result = validateConfig(DEFAULT_CONFIG);
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, []);
});

for (const [name, patch] of [
  ["unknown profile", { profile: "hostile" }],
  ["capacitance too low", { capacitanceFarads: LIMITS.capacitanceMinF - 0.01 }],
  ["capacitance too high", { capacitanceFarads: LIMITS.capacitanceMaxF + 0.01 }],
  ["sleep too low", { sleepSeconds: LIMITS.sleepMinSeconds - 1 }],
  ["sleep too high", { sleepSeconds: LIMITS.sleepMaxSeconds + 1 }],
  ["negative LED duty", { ledDuty: -0.1 }],
  ["LED duty too high", { ledDuty: LIMITS.ledDutyMax + 0.1 }],
  ["zero days", { days: 0 }],
  ["too many days", { days: 15 }],
  ["bad start hour", { startHour: 24 }],
  ["bad timestep", { timestepSeconds: 30 }],
  ["non finite capacitance", { capacitanceFarads: Number.NaN }],
]) {
  test(`configuration rejects ${name}`, () => {
    const result = validateConfig({ ...DEFAULT_CONFIG, ...patch });
    assert.equal(result.ok, false);
    assert.ok(result.errors.length > 0);
  });
}

for (const key of Object.keys(PROFILES)) {
  test(`${key} irradiance is deterministic`, () => {
    assert.equal(irradianceAt(123456, key), irradianceAt(123456, key));
  });
  test(`${key} irradiance remains non negative over a week`, () => {
    for (let t = 0; t < 7 * 86400; t += 3600) assert.ok(irradianceAt(t, key) >= 0);
  });
  test(`${key} irradiance is zero at 2 AM`, () => {
    assert.equal(irradianceAt(2 * 3600, key), 0);
  });
  test(`${key} irradiance is finite at noon`, () => {
    assert.ok(Number.isFinite(irradianceAt(12 * 3600, key)));
  });
}

test("sunny noon exceeds overcast noon", () => {
  assert.ok(irradianceAt(12 * 3600, "sunny") > irradianceAt(12 * 3600, "overcast"));
});

test("overcast noon exceeds storm noon", () => {
  assert.ok(irradianceAt(12 * 3600, "overcast") > irradianceAt(12 * 3600, "storm"));
});

test("storm recovery day is brighter than first storm day at noon", () => {
  assert.ok(irradianceAt(6 * 86400 + 12 * 3600, "storm") > irradianceAt(12 * 3600, "storm"));
});

test("unknown irradiance profile throws", () => {
  assert.throws(() => irradianceAt(0, "unknown"), /unknown irradiance profile/);
});

test("harvest is zero at zero irradiance", () => {
  assert.equal(harvestWatts(0, 3.5).directWatts, 0);
});

test("harvest is zero at maximum charge voltage", () => {
  assert.equal(harvestWatts(100, ELECTRICAL_MODEL.maxChargeVolts).directWatts, 0);
});

test("harvest is positive in dim light", () => {
  assert.ok(harvestWatts(2.5, 3.5).directWatts > 0);
});

test("ideal mppt estimate exceeds direct coupled harvest in dim light", () => {
  const result = harvestWatts(2.5, 3.5);
  assert.ok(result.mpptWatts > result.directWatts);
});

test("direct efficiency remains below maximum", () => {
  const result = harvestWatts(1000, 3.0);
  assert.ok(result.directEfficiency <= ELECTRICAL_MODEL.directHarvestMaxEfficiency);
});

test("mppt efficiency remains below maximum", () => {
  const result = harvestWatts(1000, 3.0);
  assert.ok(result.mpptEfficiency <= ELECTRICAL_MODEL.mpptMaxEfficiency);
});

test("sunny harvest exceeds dim storm harvest", () => {
  assert.ok(harvestWatts(800, 3.5).directWatts > harvestWatts(2.5, 3.5).directWatts);
});

test("headroom factor reduces direct harvest near charge ceiling", () => {
  const low = harvestWatts(10, 3.0);
  const high = harvestWatts(10, 4.6);
  assert.ok(high.headroomFactor < low.headroomFactor);
});

test("naive policy uses fixed sleep interval", () => {
  assert.equal(naivePolicy({ ...DEFAULT_CONFIG, sleepSeconds: 18 }).sleepSeconds, 18);
});

test("healthy adaptive policy uses base interval", () => {
  assert.equal(adaptivePolicy(4.5, DEFAULT_CONFIG).sleepSeconds, 18);
});

test("caution adaptive policy doubles base interval", () => {
  assert.equal(adaptivePolicy(4.0, DEFAULT_CONFIG).sleepSeconds, 45);
});

test("guard adaptive policy stretches interval", () => {
  assert.equal(adaptivePolicy(3.3, DEFAULT_CONFIG).sleepSeconds, 150);
});

test("low adaptive policy disables LED", () => {
  const policy = adaptivePolicy(2.9, DEFAULT_CONFIG);
  assert.equal(policy.sleepSeconds, 240);
  assert.equal(policy.ledPulseMs, 0);
});

test("reserve adaptive policy uses 360 second sleep", () => {
  assert.equal(adaptivePolicy(2.5, DEFAULT_CONFIG).sleepSeconds, 360);
});

test("critical adaptive policy uses 600 second sleep", () => {
  assert.equal(adaptivePolicy(2.3, DEFAULT_CONFIG).sleepSeconds, 600);
});

test("adaptive LED pulse never exceeds naive pulse at equal duty", () => {
  for (const voltage of [2.4, 2.7, 3.3, 4.0, 4.5]) {
    assert.ok(adaptivePolicy(voltage, DEFAULT_CONFIG).ledPulseMs <= naivePolicy(DEFAULT_CONFIG).ledPulseMs);
  }
});

test("quiescent current increases with capacitor voltage", () => {
  assert.ok(quiescentCurrentAmps(4.5) > quiescentCurrentAmps(2.5));
});

test("brownout quiescent current is lower than operating current", () => {
  assert.ok(quiescentCurrentAmps(3.5, true) < quiescentCurrentAmps(3.5, false));
});

test("electrical model divider resistance matches the fitted 1.5M plus 2.2M BOM divider", () => {
  assert.equal(ELECTRICAL_MODEL.dividerResistanceOhms, 3700000);
});

test("brownout quiescent current still includes regulator sensor leakage and divider drain", () => {
  const brownout = quiescentCurrentAmps(3.5, true);
  const dividerOnly = 3.5 / ELECTRICAL_MODEL.dividerResistanceOhms;
  assert.ok(brownout > dividerOnly);
  assert.ok(Math.abs(brownout - (
    ELECTRICAL_MODEL.supercapLeakageBaseAmps +
    ELECTRICAL_MODEL.supercapLeakagePerVoltAmps * 3.5 +
    ELECTRICAL_MODEL.ldoQuiescentAmps +
    ELECTRICAL_MODEL.sensorIdleAmps +
    ELECTRICAL_MODEL.boardLeakageAmps +
    dividerOnly
  )) < 1e-12);
});

test("wake energy breakdown sums exactly", () => {
  const parts = wakeEnergyBreakdownJ(3.5, 110);
  const sum = parts.measurementJ + parts.processingJ + parts.adcJ + parts.ledJ + parts.overheadJ;
  assert.ok(Math.abs(parts.totalJ - sum) < 1e-12);
});

test("zero LED pulse removes LED energy", () => {
  assert.equal(wakeEnergyBreakdownJ(3.5, 0).ledJ, 0);
});

test("wake energy increases with LED pulse duration", () => {
  assert.ok(wakeEnergyBreakdownJ(3.5, 110).totalJ > wakeEnergyBreakdownJ(3.5, 20).totalJ);
});

test("seven day simulation produces expected step count", () => {
  const result = simulateEnergyBalance(DEFAULT_CONFIG, "adaptive");
  assert.equal(result.series.length, 2016);
});

test("simulation rejects invalid mode", () => {
  assert.throws(() => simulateEnergyBalance(DEFAULT_CONFIG, "bad"), /mode must be adaptive or naive/);
});

test("simulation rejects invalid configuration", () => {
  assert.throws(() => simulateEnergyBalance({ ...DEFAULT_CONFIG, capacitanceFarads: 0.1 }, "adaptive"), /capacitance out of range/);
});

test("simulation is deterministic across repeated runs", () => {
  const first = simulateEnergyBalance(DEFAULT_CONFIG, "adaptive");
  const second = simulateEnergyBalance(DEFAULT_CONFIG, "adaptive");
  assert.deepEqual(first, second);
});

test("comparison is deterministic across repeated runs", () => {
  assert.deepEqual(compareStrategies(DEFAULT_CONFIG), compareStrategies(DEFAULT_CONFIG));
});

test("judge demo naive autonomy exact deterministic value", () => {
  assert.equal(compareStrategies(DEFAULT_CONFIG).naive.autonomyDays, 2.604167);
});

test("judge demo adaptive autonomy exact deterministic value", () => {
  assert.equal(compareStrategies(DEFAULT_CONFIG).adaptive.autonomyDays, 7);
});

test("judge demo naive brownouts", () => {
  const result = compareStrategies(DEFAULT_CONFIG).naive;
  assert.equal(result.survived, false);
  assert.ok(result.brownouts >= 1);
});

test("judge demo adaptive survives", () => {
  const result = compareStrategies(DEFAULT_CONFIG).adaptive;
  assert.equal(result.survived, true);
  assert.equal(result.brownouts, 0);
});

test("judge demo adaptive minimum voltage stays above cutoff", () => {
  const result = compareStrategies(DEFAULT_CONFIG).adaptive;
  assert.equal(result.minVoltage, 2.822866);
  assert.ok(result.minVoltage > ELECTRICAL_MODEL.cutoffVolts);
});

test("judge demo naive minimum voltage falls below cutoff", () => {
  const result = compareStrategies(DEFAULT_CONFIG).naive;
  assert.equal(result.minVoltage, 2.067881);
  assert.ok(result.minVoltage < ELECTRICAL_MODEL.cutoffVolts);
});

test("judge demo adaptive outlives naive", () => {
  const result = compareStrategies(DEFAULT_CONFIG);
  assert.equal(result.adaptiveSurvivesLonger, true);
  assert.ok(result.deltaAutonomyDays > 4);
});

test("adaptive simulation reaches stretched sleep states", () => {
  const result = simulateEnergyBalance(DEFAULT_CONFIG, "adaptive");
  assert.equal(result.wake.minSleepSeconds, 18);
  assert.ok(result.wake.maxSleepSeconds >= 240);
});

test("adaptive energy accounting closes within numerical tolerance", () => {
  const result = simulateEnergyBalance(DEFAULT_CONFIG, "adaptive");
  const expected = result.energy.initialJ + result.energy.harvestedJ - result.energy.loadJ - result.energy.curtailedJ;
  assert.ok(Math.abs(expected - result.energy.finalJ) < 0.02);
});

test("adaptive direct harvest is below ideal mppt estimate", () => {
  const result = simulateEnergyBalance(DEFAULT_CONFIG, "adaptive");
  assert.ok(result.energy.harvestedJ < result.energy.mpptEstimatedJ);
  assert.ok(result.energy.mpptOpportunityJ > 0);
});

test("series voltage never exceeds maximum charge voltage", () => {
  const result = simulateEnergyBalance({ ...DEFAULT_CONFIG, profile: "sunny" }, "adaptive");
  for (const point of result.series) assert.ok(point.voltage <= ELECTRICAL_MODEL.maxChargeVolts + 1e-6);
});

test("sunny profile clamps supercapacitor at or below charge ceiling", () => {
  const result = simulateEnergyBalance({ ...DEFAULT_CONFIG, profile: "sunny" }, "naive");
  assert.ok(result.maxVoltage <= ELECTRICAL_MODEL.maxChargeVolts + 1e-6);
});

test("sunny profile produces curtailed energy", () => {
  const result = simulateEnergyBalance({ ...DEFAULT_CONFIG, profile: "sunny" }, "adaptive");
  assert.ok(result.energy.curtailedJ > 0);
});

test("larger capacitance increases initial energy", () => {
  const small = simulateEnergyBalance({ ...DEFAULT_CONFIG, capacitanceFarads: 0.47 }, "adaptive");
  const large = simulateEnergyBalance({ ...DEFAULT_CONFIG, capacitanceFarads: 5 }, "adaptive");
  assert.ok(large.energy.initialJ > small.energy.initialJ);
});

test("larger capacitance reduces voltage swing for same energy withdrawal", () => {
  const small = simulateEnergyBalance({ ...DEFAULT_CONFIG, capacitanceFarads: 0.47 }, "adaptive");
  const large = simulateEnergyBalance({ ...DEFAULT_CONFIG, capacitanceFarads: 5 }, "adaptive");
  assert.ok(large.minVoltage > small.minVoltage);
});

test("zero LED duty reduces naive LED energy to zero", () => {
  const result = simulateEnergyBalance({ ...DEFAULT_CONFIG, ledDuty: 0 }, "naive");
  assert.equal(result.energy.ledJ, 0);
});

test("higher LED duty increases naive LED energy", () => {
  const low = simulateEnergyBalance({ ...DEFAULT_CONFIG, ledDuty: 0.5 }, "naive");
  const high = simulateEnergyBalance({ ...DEFAULT_CONFIG, ledDuty: 1.5 }, "naive");
  assert.ok(high.energy.ledJ > low.energy.ledJ);
});

test("longer base sleep reduces naive measurement energy", () => {
  const fast = simulateEnergyBalance({ ...DEFAULT_CONFIG, sleepSeconds: 8 }, "naive");
  const slow = simulateEnergyBalance({ ...DEFAULT_CONFIG, sleepSeconds: 180 }, "naive");
  assert.ok(slow.energy.measurementJ < fast.energy.measurementJ);
});

test("every series point has finite physics values", () => {
  const result = simulateEnergyBalance(DEFAULT_CONFIG, "adaptive");
  for (const point of result.series) {
    assert.ok(Number.isFinite(point.voltage));
    assert.ok(Number.isFinite(point.irradiance));
    assert.ok(Number.isFinite(point.harvestMw));
    assert.ok(Number.isFinite(point.loadMw));
    assert.ok(Number.isFinite(point.energyJ));
  }
});
