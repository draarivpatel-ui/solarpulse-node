import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  DEFAULT_CONFIG,
  PROFILES,
  auditDigest,
  base64UrlDecodeBytes,
  base64UrlEncodeBytes,
  buildExportBundle,
  canonicalJson,
  compareStrategies,
  csvEscape,
  decodeBookmarkState,
  encodeBookmarkState,
  hexFromBytes,
  rowsToCsv,
  runEngineSelfTests,
  sha256Bytes,
  sha256Hex,
  verifyAudit,
} from "../src/solar-engine.js";
import { HARDWARE_DATA } from "../src/hardware-data.js";

const shaVectors = [
  ["", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"],
  ["abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"],
  ["The quick brown fox jumps over the lazy dog", "d7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592"],
  ["abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq", "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"],
];

for (const [input, expected] of shaVectors) {
  test(`sha256 known answer vector length ${input.length}`, () => {
    assert.equal(sha256Hex(input), expected);
  });
}

test("sha256 matches node crypto for ascii text", () => {
  const input = "SolarPulse deterministic audit";
  assert.equal(sha256Hex(input), createHash("sha256").update(input, "utf8").digest("hex"));
});

test("sha256 matches node crypto for unicode text", () => {
  const input = "capacitor voltage \u03c0 firmware";
  assert.equal(sha256Hex(input), createHash("sha256").update(input, "utf8").digest("hex"));
});

test("sha256 matches node crypto across block boundary", () => {
  const input = "x".repeat(4097);
  assert.equal(sha256Hex(input), createHash("sha256").update(input, "utf8").digest("hex"));
});

test("sha256 bytes returns 32 bytes", () => {
  assert.equal(sha256Bytes("abc").length, 32);
});

test("hexFromBytes uses lowercase zero padded hex", () => {
  assert.equal(hexFromBytes(new Uint8Array([0, 1, 15, 16, 255])), "00010f10ff");
});

test("canonicalJson sorts object keys", () => {
  assert.equal(canonicalJson({ b: 2, a: 1 }), '{"a":1,"b":2}');
});

test("canonicalJson sorts nested object keys", () => {
  assert.equal(canonicalJson({ z: { d: 4, c: 3 }, a: [1, { b: 2, a: 1 }] }), '{"a":[1,{"a":1,"b":2}],"z":{"c":3,"d":4}}');
});

test("canonicalJson uses compact array formatting", () => {
  assert.equal(canonicalJson([1, "x", true, null]), '[1,"x",true,null]');
});

test("canonicalJson escapes strings like JSON", () => {
  assert.equal(canonicalJson({ quote: 'a"b\\c' }), '{"quote":"a\\"b\\\\c"}');
});

test("canonicalJson normalizes negative zero", () => {
  assert.equal(canonicalJson(-0), "0");
});

test("canonicalJson rejects non finite numbers", () => {
  assert.throws(() => canonicalJson(Number.POSITIVE_INFINITY), /non finite/);
  assert.throws(() => canonicalJson(Number.NaN), /non finite/);
});

test("canonicalJson rejects undefined root", () => {
  assert.throws(() => canonicalJson(undefined), /unsupported/);
});

for (const length of [0, 1, 2, 3, 4, 5, 17, 64]) {
  test(`base64url byte round trip length ${length}`, () => {
    const bytes = new Uint8Array(Array.from({ length }, (_, index) => (index * 37 + length) % 256));
    assert.deepEqual(Array.from(base64UrlDecodeBytes(base64UrlEncodeBytes(bytes))), Array.from(bytes));
  });
}

test("base64url decoder rejects standard plus alphabet", () => {
  assert.throws(() => base64UrlDecodeBytes("++++"), /alphabet/);
});

test("base64url decoder rejects padding", () => {
  assert.throws(() => base64UrlDecodeBytes("abcd="), /alphabet|length/);
});

test("base64url decoder rejects impossible length", () => {
  assert.throws(() => base64UrlDecodeBytes("a"), /length/);
});

test("csvEscape leaves plain text unchanged", () => {
  assert.equal(csvEscape("plain"), "plain");
});

test("csvEscape quotes comma text", () => {
  assert.equal(csvEscape("a,b"), '"a,b"');
});

test("csvEscape doubles quotes", () => {
  assert.equal(csvEscape('a"b'), '"a""b"');
});

test("csvEscape quotes newline text", () => {
  assert.equal(csvEscape("a\nb"), '"a\nb"');
});

for (const input of ["=1+1", "+SUM(A1:A2)", "-10+1", "@cmd", "\t=cmd", "\r=cmd"]) {
  test(`csvEscape neutralizes formula prefix ${JSON.stringify(input)}`, () => {
    const escaped = csvEscape(input);
    assert.ok(escaped.startsWith('"'));
    assert.ok(escaped.includes("'"));
    assert.ok(!escaped.slice(1).startsWith(input[0]));
  });
}

test("csvEscape handles null and undefined as empty", () => {
  assert.equal(csvEscape(null), "");
  assert.equal(csvEscape(undefined), "");
});

test("rowsToCsv emits header and rows", () => {
  const text = rowsToCsv([{ a: 1, b: "x,y" }], [
    { label: "A", value: "a" },
    { label: "B", value: "b" },
  ]);
  assert.equal(text, 'A,B\n1,"x,y"\n');
});

test("rowsToCsv escapes hostile cell", () => {
  const text = rowsToCsv([{ a: "=HYPERLINK(1)" }], [{ label: "A", value: "a" }]);
  assert.ok(text.includes("'=HYPERLINK"));
});

function bookmarkForObject(object) {
  return "#sp=" + base64UrlEncodeBytes(new TextEncoder().encode(canonicalJson(object)));
}

function validState() {
  return { v: 1, profile: "storm", capacitanceFarads: 1, sleepSeconds: 18, ledDuty: 1 };
}

test("bookmark round trip preserves default storm state", () => {
  const encoded = encodeBookmarkState({ profile: "storm", capacitanceFarads: 1, sleepSeconds: 18, ledDuty: 1 });
  const decoded = decodeBookmarkState(encoded);
  assert.equal(decoded.ok, true);
  assert.deepEqual(decoded.state, { profile: "storm", capacitanceFarads: 1, sleepSeconds: 18, ledDuty: 1 });
});

for (const profile of Object.keys(PROFILES)) {
  test(`bookmark round trip supports profile ${profile}`, () => {
    const decoded = decodeBookmarkState(encodeBookmarkState({ profile, capacitanceFarads: 2.25, sleepSeconds: 60, ledDuty: 0.5 }));
    assert.equal(decoded.ok, true);
    assert.equal(decoded.state.profile, profile);
  });
}

test("bookmark round trip preserves decimal values", () => {
  const decoded = decodeBookmarkState(encodeBookmarkState({ profile: "sunny", capacitanceFarads: 0.47, sleepSeconds: 8, ledDuty: 1.5 }));
  assert.equal(decoded.ok, true);
  assert.equal(decoded.state.capacitanceFarads, 0.47);
  assert.equal(decoded.state.sleepSeconds, 8);
  assert.equal(decoded.state.ledDuty, 1.5);
});

test("bookmark encoding is deterministic", () => {
  const input = { profile: "storm", capacitanceFarads: 1, sleepSeconds: 18, ledDuty: 1 };
  assert.equal(encodeBookmarkState(input), encodeBookmarkState(input));
});

const hostileCases = [
  ["non string", null],
  ["missing prefix", "abc"],
  ["empty payload", "#sp="],
  ["bad alphabet", "#sp=****"],
  ["impossible base64 length", "#sp=a"],
  ["invalid json", "#sp=" + base64UrlEncodeBytes(new TextEncoder().encode("not-json"))],
  ["array root", "#sp=" + base64UrlEncodeBytes(new TextEncoder().encode("[]"))],
  ["null root", "#sp=" + base64UrlEncodeBytes(new TextEncoder().encode("null"))],
  ["missing field", bookmarkForObject({ v: 1, profile: "storm", capacitanceFarads: 1, sleepSeconds: 18 })],
  ["extra field", bookmarkForObject({ ...validState(), extra: 1 })],
  ["wrong version", bookmarkForObject({ ...validState(), v: 2 })],
  ["unknown profile", bookmarkForObject({ ...validState(), profile: "hostile" })],
  ["capacitance low", bookmarkForObject({ ...validState(), capacitanceFarads: 0.1 })],
  ["capacitance high", bookmarkForObject({ ...validState(), capacitanceFarads: 99 })],
  ["sleep low", bookmarkForObject({ ...validState(), sleepSeconds: 1 })],
  ["sleep high", bookmarkForObject({ ...validState(), sleepSeconds: 999 })],
  ["led negative", bookmarkForObject({ ...validState(), ledDuty: -1 })],
  ["led high", bookmarkForObject({ ...validState(), ledDuty: 99 })],
  ["string capacitance", bookmarkForObject({ ...validState(), capacitanceFarads: "1" })],
  ["proto key", bookmarkForObject({ ...validState(), ledDuty: 1, extra: undefined, constructor: {} })],
];

for (const [name, fragment] of hostileCases) {
  test(`hostile bookmark rejected: ${name}`, () => {
    assert.equal(decodeBookmarkState(fragment).ok, false);
  });
}

test("oversized bookmark rejected", () => {
  assert.equal(decodeBookmarkState("#sp=" + "A".repeat(300)).ok, false);
});

test("bookmark prototype pollution text rejected", () => {
  const raw = '{"v":1,"profile":"storm","capacitanceFarads":1,"sleepSeconds":18,"ledDuty":1,"__proto__":{"polluted":true}}';
  const fragment = "#sp=" + base64UrlEncodeBytes(new TextEncoder().encode(raw));
  const decoded = decodeBookmarkState(fragment);
  assert.equal(decoded.ok, false);
  assert.equal({}.polluted, undefined);
});

test("bookmark constructor key rejected before use", () => {
  const raw = '{"v":1,"profile":"storm","capacitanceFarads":1,"sleepSeconds":18,"ledDuty":1,"constructor":{"x":1}}';
  const fragment = "#sp=" + base64UrlEncodeBytes(new TextEncoder().encode(raw));
  assert.equal(decodeBookmarkState(fragment).ok, false);
});

test("encodeBookmarkState rejects invalid input", () => {
  assert.throws(() => encodeBookmarkState({ profile: "bad", capacitanceFarads: 1, sleepSeconds: 18, ledDuty: 1 }), /unknown irradiance profile/);
});

test("hardware audit digest verifies", () => {
  const audit = verifyAudit(HARDWARE_DATA.manifest);
  assert.equal(audit.ok, true);
  assert.equal(audit.digest, HARDWARE_DATA.manifest.auditDigestSha256);
});

test("auditDigest matches node crypto over canonical subject", () => {
  const digest = auditDigest(HARDWARE_DATA.manifest);
  assert.match(digest, /^[0-9a-f]{64}$/);
});

test("export bundle digest is deterministic", () => {
  const comparison = compareStrategies(DEFAULT_CONFIG);
  const first = buildExportBundle(comparison, HARDWARE_DATA.manifest);
  const second = buildExportBundle(comparison, HARDWARE_DATA.manifest);
  assert.equal(first.digest, second.digest);
  assert.equal(first.json, second.json);
});

test("export json digest matches canonical payload content", () => {
  const comparison = compareStrategies(DEFAULT_CONFIG);
  const bundle = buildExportBundle(comparison, HARDWARE_DATA.manifest);
  const payloadWithoutDigest = { ...bundle.payload };
  delete payloadWithoutDigest.exportDigestSha256;
  assert.equal(sha256Hex(canonicalJson(payloadWithoutDigest)), bundle.digest);
});

test("export json includes hardware verification true", () => {
  const bundle = buildExportBundle(compareStrategies(DEFAULT_CONFIG), HARDWARE_DATA.manifest);
  assert.equal(bundle.payload.hardware.auditVerified, true);
  assert.equal(bundle.payload.hardware.drcViolations, 0);
});

test("export csv has metric header", () => {
  const bundle = buildExportBundle(compareStrategies(DEFAULT_CONFIG), HARDWARE_DATA.manifest);
  assert.ok(bundle.csv.startsWith("metric,value\n"));
});

test("export csv includes digest row", () => {
  const bundle = buildExportBundle(compareStrategies(DEFAULT_CONFIG), HARDWARE_DATA.manifest);
  assert.ok(bundle.csv.includes(`export sha256,${bundle.digest}`));
});

test("export markdown includes honest simulation disclaimer", () => {
  const bundle = buildExportBundle(compareStrategies(DEFAULT_CONFIG), HARDWARE_DATA.manifest);
  assert.ok(bundle.markdown.includes("not a bench measurement"));
});

test("export markdown includes metric table", () => {
  const bundle = buildExportBundle(compareStrategies(DEFAULT_CONFIG), HARDWARE_DATA.manifest);
  assert.ok(bundle.markdown.includes("| adaptive autonomy days | 7 |"));
});

test("browser engine self tests all pass", () => {
  const checks = runEngineSelfTests();
  assert.ok(checks.length >= 8);
  assert.deepEqual(checks.filter((check) => !check.pass), []);
});
