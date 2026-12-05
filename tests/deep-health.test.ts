import assert from "node:assert/strict";
import test from "node:test";
import { checkService, configuredFeatures, healthSecretMatches } from "../lib/deepHealth";

const SECRET = "0123456789abcdef0123456789abcdef";

test("health secret: fails closed when unset, short or wrong", () => {
  assert.equal(healthSecretMatches(SECRET, undefined), false);
  assert.equal(healthSecretMatches("", ""), false);
  assert.equal(healthSecretMatches("short", "short"), false);
  assert.equal(healthSecretMatches(null, SECRET), false);
  assert.equal(healthSecretMatches(`${SECRET}x`, SECRET), false);
  assert.equal(healthSecretMatches(SECRET, SECRET), true);
});

test("service check reports host and status, never the path, credentials or error text", async () => {
  const down = await checkService("https://user:pw@svc.example/base", "/health", async () => {
    throw new Error("connect ECONNREFUSED secret-detail");
  });
  assert.deepEqual({ ...down, ms: 0 }, { configured: true, ok: false, host: "svc.example", status: null, ms: 0 });
  const up = await checkService("https://svc.example", "/health", async () => new Response("ok"));
  assert.equal(up.ok, true);
  assert.equal(up.status, 200);
  assert.equal((await checkService(undefined)).configured, false);
});

test("configured features are booleans and never echo values", () => {
  const out = configuredFeatures({ GEMINI_API_KEY: "real-key", IMAGEKIT_PUBLIC_KEY: "x" });
  assert.equal(out.gemini, true);
  assert.equal(out.imagekit, false);
  assert.ok(Object.values(out).every((v) => typeof v === "boolean"));
  assert.equal(JSON.stringify(out).includes("real-key"), false);
});
