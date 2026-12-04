import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const serve = join(root, "serve.mjs");

function status(port, path) {
  return new Promise((resolve, reject) => {
    const request = http.request({ host: "127.0.0.1", port, path, method: "GET" }, (response) => {
      response.resume();
      response.on("end", () => resolve(response.statusCode));
    });
    request.on("error", reject);
    request.end();
  });
}

test("dev server rejects malformed escapes and traversal without crashing", async () => {
  const child = spawn(process.execPath, [serve], {
    env: { ...process.env, PORT: "0" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const port = await new Promise((resolve, reject) => {
    let buffer = "";
    const timer = setTimeout(() => reject(new Error("server port timeout")), 8000);
    child.stdout.on("data", (data) => {
      buffer += data;
      const match = buffer.match(/127\.0\.0\.1:(\d+)/);
      if (match) {
        clearTimeout(timer);
        resolve(Number(match[1]));
      }
    });
    child.once("error", reject);
  });

  try {
    assert.equal(await status(port, "/"), 200);
    assert.equal(await status(port, "/%"), 400);
    assert.equal(await status(port, "/%2e%2e%2fpackage.json"), 403);
    assert.equal(await status(port, "/"), 200, "server survives malformed requests");
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGTERM");
    if (child.exitCode === null && child.signalCode === null) {
      await new Promise((resolve) => child.once("exit", resolve));
    }
  }
});
