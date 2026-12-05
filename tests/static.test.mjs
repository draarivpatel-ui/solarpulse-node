import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const html = readFileSync(join(root, "index.html"), "utf8");
const css = readFileSync(join(root, "styles.css"), "utf8");
const app = readFileSync(join(root, "src/app.js"), "utf8");
const engine = readFileSync(join(root, "src/solar-engine.js"), "utf8");
const serve = readFileSync(join(root, "serve.mjs"), "utf8");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const readme = readFileSync(join(root, "README.md"), "utf8");
const submission = readFileSync(join(root, "TINDIE_PCBWAY_SUBMISSION.md"), "utf8");
const license = readFileSync(join(root, "LICENSE"), "utf8");
const browserFiles = [html, css, app, engine];

function csp() {
  const match = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
  return match ? match[1] : "";
}

test("html starts with doctype", () => {
  assert.ok(html.startsWith("<!doctype html>"));
});

test("html root declares english language", () => {
  assert.ok(html.includes('<html lang="en">'));
});

test("html has exactly one title", () => {
  assert.equal((html.match(/<title>/g) || []).length, 1);
  assert.ok(html.includes("SolarPulse Node open hardware workbench"));
});

test("html has viewport meta", () => {
  assert.ok(html.includes('<meta name="viewport" content="width=device-width, initial-scale=1">'));
});

test("csp meta exists exactly once", () => {
  assert.equal((html.match(/Content-Security-Policy/g) || []).length, 1);
  assert.ok(csp().length > 40);
});

for (const directive of [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "connect-src 'none'",
  "font-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "manifest-src 'none'",
  "worker-src 'none'",
]) {
  test(`csp includes ${directive}`, () => {
    assert.ok(csp().includes(directive));
  });
}


test("meta csp omits frame ancestors because meta delivery ignores it", () => {
  assert.ok(!csp().includes("frame-ancestors"));
});

test("dev server csp keeps frame ancestors in the http header", () => {
  assert.ok(serve.includes("frame-ancestors 'none'"));
});

test("html uses a local data favicon", () => {
  assert.ok(html.includes('<link rel="icon" href="data:image/svg+xml,'));
});

test("headings do not carry eyebrow labels", () => {
  assert.ok(!/class="eyebrow"/i.test(html));
});

test("csp does not allow unsafe inline", () => {
  assert.ok(!csp().includes("unsafe-inline"));
});

test("csp does not allow unsafe eval", () => {
  assert.ok(!csp().includes("unsafe-eval"));
});

test("csp does not contain external hosts", () => {
  assert.ok(!/https?:/.test(csp()));
});

test("html uses one local module script", () => {
  const scripts = [...html.matchAll(/<script([^>]*)><\/script>/g)];
  assert.equal(scripts.length, 1);
  assert.ok(scripts[0][1].includes('type="module"'));
  assert.ok(scripts[0][1].includes('src="src/app.js"'));
});

test("html has no inline script bodies", () => {
  const blocks = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
  for (const block of blocks) assert.equal(block[1].trim(), "");
});

test("html has no inline event handler attributes", () => {
  assert.equal(/\son[a-zA-Z]+\s*=/.test(html), false);
});

test("html has no inline style attributes", () => {
  assert.equal(/\sstyle\s*=/.test(html), false);
});

test("html has no external http or protocol relative resources", () => {
  const canonicalLink = '<link rel="canonical" href="https://aariv.xyz/solarpulse-node/" />';
  assert.ok(html.includes(canonicalLink));
  assert.equal(/(?:src|href)=["'](?:https?:)?\/\//.test(html.replace(canonicalLink, "")), false);
});

test("proof card uses aria-live polite", () => {
  assert.ok(html.includes('id="proof-card" class="proof-card" aria-live="polite"'));
});

test("proof card is atomic for screen readers", () => {
  assert.ok(html.includes('aria-atomic="true"'));
});

test("judge demo button is present and type button", () => {
  assert.ok(html.includes('id="demo-run" type="button"'));
  assert.ok(html.includes('Run 30s judge demo'));
});

test("problem statement is above the bench controls", () => {
  assert.ok(html.indexOf('class="problem"') < html.indexOf('id="bench"'));
});

test("all required control ids are present", () => {
  for (const id of ["profile-select", "cap-input", "sleep-input", "led-input", "chart-host", "pcb-host", "export-output", "selftest-run"]) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
});

test("html id attributes are unique", () => {
  const ids = [...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length);
});

for (const [label, target] of [
  ["Solar irradiance profile", "profile-select"],
  ["Supercapacitor capacitance", "cap-input"],
  ["Base sleep interval", "sleep-input"],
  ["LED duty scale", "led-input"],
  ["Layer", "layer-select"],
  ["Net", "net-select"],
  ["Export preview", "export-output"],
]) {
  test(`label ${label} is attached to ${target}`, () => {
    assert.ok(html.includes(`for="${target}"`));
    assert.ok(html.includes(`id="${target}"`));
  });
}

test("all buttons explicitly use type button", () => {
  const buttons = [...html.matchAll(/<button\b([^>]*)>/g)];
  assert.ok(buttons.length >= 7);
  for (const button of buttons) assert.ok(button[1].includes('type="button"'), button[0]);
});

test("chart host is exposed as an image with accessible label", () => {
  assert.ok(html.includes('id="chart-host" class="chart-host" role="img" aria-label='));
});

test("pcb host is exposed as an image with accessible label", () => {
  assert.ok(html.includes('id="pcb-host" class="pcb-host" role="img" aria-label='));
});

test("export textarea is readonly", () => {
  assert.ok(html.includes('id="export-output" readonly'));
});

test("self test list uses aria live", () => {
  assert.ok(html.includes('id="selftest-list" class="selftest-list" aria-live="polite"'));
});

test("html heading hierarchy starts with h1 then h2", () => {
  assert.ok(html.indexOf("<h1>") < html.indexOf("<h2>"));
  assert.equal((html.match(/<h1>/g) || []).length, 1);
});

test("source files do not use innerHTML", () => {
  assert.ok(!app.includes("innerHTML"));
  assert.ok(!engine.includes("innerHTML"));
});

test("source files do not use outerHTML or document.write", () => {
  assert.ok(!app.includes("outerHTML"));
  assert.ok(!app.includes("document.write"));
});

test("source files do not use eval or function constructor", () => {
  assert.ok(!/\beval\s*\(/.test(app + engine));
  assert.ok(!/new\s+Function\s*\(/.test(app + engine));
});

test("source files do not mutate inline element styles", () => {
  assert.ok(!/\.style\s*=/.test(app));
  assert.ok(!/\.style\.[a-zA-Z]+\s*=/.test(app));
});

test("browser source has no network client APIs", () => {
  for (const token of ["fetch(", "XMLHttpRequest", "WebSocket", "EventSource", "sendBeacon"]) {
    assert.ok(!app.includes(token), token);
    assert.ok(!engine.includes(token), token);
  }
});

test("browser modules import only local modules", () => {
  const imports = [...app.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);
  assert.ok(imports.length >= 3);
  for (const specifier of imports) assert.ok(specifier.startsWith("./"), specifier);
});

test("css has no imports or remote urls", () => {
  assert.ok(!css.includes("@import"));
  assert.ok(!/url\s*\(/i.test(css));
});

test("css includes visible focus styling", () => {
  assert.ok(css.includes(":focus-visible"));
  assert.ok(css.includes("outline: 3px solid var(--accent-strong)"));
});

test("interactive controls keep a 44px touch floor", () => {
  assert.ok(/button,\n\.secondary-action \{[\s\S]*?min-height: 44px;/.test(css));
  assert.ok(/select \{[\s\S]*?min-height: 44px;/.test(css));
  assert.ok(/input\[type="range"\] \{[\s\S]*?min-height: 44px;/.test(css));
});


test("main grid constrains panels to the mobile viewport", () => {
  assert.ok(/main \{[\s\S]*?grid-template-columns: minmax\(0, 1fr\);/.test(css));
});

test("control blocks can shrink inside their grid tracks", () => {
  assert.ok(/\.control-block \{[\s\S]*?min-width: 0;/.test(css));
  assert.ok(/\.control-block \{[\s\S]*?grid-template-columns: minmax\(0, 1fr\);/.test(css));
});

test("self test digests wrap instead of widening mobile layout", () => {
  assert.ok(/\.selftest-list li \{[\s\S]*?overflow-wrap: anywhere;/.test(css));
});

test("css includes responsive small screen rules", () => {
  assert.ok(css.includes("@media (max-width: 580px)"));
});

test("css includes pass and fail self test states", () => {
  assert.ok(css.includes(".selftest-list li.pass"));
  assert.ok(css.includes(".selftest-list li.fail"));
});

for (const [name, text] of [["index.html", html], ["styles.css", css], ["src/app.js", app], ["src/solar-engine.js", engine]]) {
  test(`${name} is ascii only`, () => {
    assert.ok([...text].every((char) => char.charCodeAt(0) < 128));
  });
  test(`${name} has no emoji`, () => {
    assert.equal(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(text), false);
  });
  test(`${name} has no em dash or en dash`, () => {
    assert.equal(text.includes("\u2014"), false);
    assert.equal(text.includes("\u2013"), false);
  });
}

test("package uses exact zero dependency test command", () => {
  assert.equal(pkg.scripts.test, "node --test tests/*.test.mjs");
});

test("package is type module", () => {
  assert.equal(pkg.type, "module");
});

test("package has zero dependencies", () => {
  assert.deepEqual(pkg.dependencies, {});
});

test("package has zero dev dependencies", () => {
  assert.deepEqual(pkg.devDependencies, {});
});

test("project has no node_modules directory", () => {
  assert.equal(existsSync(join(root, "node_modules")), false);
});

test("server binds localhost only", () => {
  assert.ok(serve.includes('server.listen(port, "127.0.0.1"'));
});

test("server sends strict csp header", () => {
  assert.ok(serve.includes("default-src 'none'; script-src 'self'"));
  assert.ok(serve.includes("connect-src 'none'"));
});

test("server rejects non get and head methods", () => {
  assert.ok(serve.includes('request.method !== "GET" && request.method !== "HEAD"'));
});

test("server prevents path traversal outside root", () => {
  assert.ok(serve.includes("target.startsWith(root + sep)"));
});

test("server serves back silkscreen gerbers as text", () => {
  assert.ok(serve.includes('[".gbo", "text/plain; charset=utf-8"]'));
});

test("server uses zero dependencies beyond node builtins", () => {
  const imports = [...serve.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);
  assert.ok(imports.length > 0);
  for (const specifier of imports) assert.ok(specifier.startsWith("node:"), specifier);
});

test("readme includes the live demo url", () => {
  assert.ok(readme.includes("https://aariv.xyz/solarpulse-node/"));
});

test("readme includes honest design only framing", () => {
  assert.ok(readme.includes("not been physically fabricated or bench tested"));
  assert.ok(readme.includes("engineering estimates"));
});

test("readme includes ai disclosure", () => {
  assert.ok(readme.includes("## AI disclosure"));
  assert.ok(readme.includes("AI assistance was used"));
});

test("submission includes honest fabrication statement", () => {
  assert.ok(submission.includes("## Honest fabrication and testing statement"));
  assert.ok(submission.includes("not physically fabricated"));
});

test("submission includes required ai disclosure", () => {
  assert.ok(submission.includes("## AI disclosure"));
  assert.ok(submission.includes("AI assistance was used"));
});

test("submission includes the live demo url", () => {
  assert.ok(submission.includes("https://aariv.xyz/solarpulse-node/"));
});

test("docs use updated BOM subtotal", () => {
  assert.ok(readme.includes("$16.38"));
  assert.ok(submission.includes("$16.38"));
});

test("license is mit", () => {
  assert.ok(license.startsWith("MIT License"));
  assert.ok(license.includes("Permission is hereby granted"));
});

test("top level expected files exist", () => {
  for (const name of ["index.html", "styles.css", "serve.mjs", "package.json", "README.md", "TINDIE_PCBWAY_SUBMISSION.md", "LICENSE"]) {
    assert.ok(existsSync(join(root, name)), name);
  }
});

test("test suite itself contains at least four test files", () => {
  const files = readdirSync(join(root, "tests")).filter((name) => name.endsWith(".test.mjs"));
  assert.ok(files.length >= 4);
});

test("project text files do not contain replacement characters", () => {
  for (const name of ["index.html", "styles.css", "src/app.js", "src/solar-engine.js", "README.md", "TINDIE_PCBWAY_SUBMISSION.md", "LICENSE"]) {
    assert.ok(!readFileSync(join(root, name), "utf8").includes("\ufffd"), name);
  }
});

test("no external cdn hostnames appear in browser source", () => {
  for (const host of ["cdn", "unpkg", "jsdelivr", "googleapis", "cloudflare"]) {
    assert.ok(!(html + css + app + engine).toLowerCase().includes(host), host);
  }
});

test("workbench files are reasonably compact for offline use", () => {
  const total = ["index.html", "styles.css", "src/app.js", "src/solar-engine.js"].reduce((sum, name) => sum + statSync(join(root, name)).size, 0);
  assert.ok(total < 300000);
});
