import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

class FakeClassList {
  constructor() {
    this.values = new Set();
  }
  add(name) {
    this.values.add(name);
  }
  toggle(name, force) {
    if (force) this.values.add(name);
    else this.values.delete(name);
  }
  contains(name) {
    return this.values.has(name);
  }
}

class FakeNode {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.attributes = new Map();
    this.listeners = new Map();
    this.classList = new FakeClassList();
    this.value = "";
    this.textContent = "";
    this.className = "";
    this.parentNode = null;
  }
  get firstChild() {
    return this.children.length ? this.children[0] : null;
  }
  appendChild(node) {
    this.children.push(node);
    node.parentNode = this;
    return node;
  }
  removeChild(node) {
    const index = this.children.indexOf(node);
    if (index >= 0) this.children.splice(index, 1);
    node.parentNode = null;
    return node;
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === "class") this.className = String(value);
  }
  getAttribute(name) {
    return this.attributes.get(name) || null;
  }
  addEventListener(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(listener);
  }
  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }
}

const root = fileURLToPath(new URL("..", import.meta.url));
const html = readFileSync(join(root, "index.html"), "utf8");
const ids = [...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]);
const elements = new Map(ids.map((id) => [id, new FakeNode(id.includes("input") || id.includes("select") ? "input" : "div")]));
const documentNodes = [];

const documentMock = {
  body: new FakeNode("body"),
  getElementById(id) {
    return elements.get(id) || null;
  },
  createElement(tagName) {
    const node = new FakeNode(tagName);
    documentNodes.push(node);
    return node;
  },
  createElementNS(namespace, tagName) {
    const node = new FakeNode(tagName);
    node.namespace = namespace;
    documentNodes.push(node);
    return node;
  },
};

Object.defineProperty(globalThis, "document", { value: documentMock, configurable: true });
Object.defineProperty(globalThis, "window", {
  value: {
    location: { hash: "", origin: "http://127.0.0.1", pathname: "/index.html" },
    history: { replaceState() {} },
    setTimeout,
    isSecureContext: false,
  },
  configurable: true,
});
Object.defineProperty(globalThis, "navigator", { value: {}, configurable: true });

await import("../src/app.js");

test("app boots without throwing under a deterministic dom smoke harness", () => {
  assert.ok(true);
});

test("app renders chart svg on boot", () => {
  const host = elements.get("chart-host");
  assert.equal(host.children.length, 1);
  assert.equal(host.children[0].tagName, "svg".toUpperCase());
});

test("app renders pcb svg on boot", () => {
  const host = elements.get("pcb-host");
  assert.equal(host.children.length, 1);
  assert.equal(host.children[0].tagName, "svg".toUpperCase());
});

test("app populates proof card on boot", () => {
  assert.match(elements.get("proof-adaptive").textContent, /7\.00 days/);
  assert.match(elements.get("proof-naive").textContent, /2\.59 days/);
  assert.match(elements.get("proof-audit").textContent, /verified/);
});

test("app populates net filter beyond the default option", () => {
  assert.ok(elements.get("net-select").children.length >= 10);
});

test("app populates export preview with json", () => {
  const preview = elements.get("export-output").value;
  assert.ok(preview.includes('"project": "SolarPulse Node"'));
  assert.ok(preview.includes('"auditVerified": true'));
});

test("app populates pcb detail summary", () => {
  assert.match(elements.get("pcb-detail").textContent, /Showing \d+ pads and \d+ tracks/);
});

test("app runs browser self tests on boot", () => {
  const list = elements.get("selftest-list");
  assert.ok(list.children.length >= 10);
  assert.match(list.children[list.children.length - 1].textContent, /passed/);
});

test("app wrote deterministic control outputs", () => {
  assert.equal(elements.get("cap-output").value, "1.00 F");
  assert.equal(elements.get("sleep-output").value, "18 s");
  assert.equal(elements.get("led-output").value, "1.00 x");
});
