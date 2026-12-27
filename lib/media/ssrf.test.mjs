import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";

register("./safe-fetch.test-hooks.mjs", import.meta.url);

const { hostnameForIpCheck, isPublicIpv4, resolvePublicIpv4 } = await import(
  "./ssrf.ts"
);

const resolveErrors = {
  timeout: () => new Error("timed out"),
  notPublicLiteral: () => new Error("literal blocked"),
  ipv6: () => new Error("ipv6 blocked"),
  resolveFailed: () => new Error("resolve failed"),
  notPublicResolved: () => new Error("resolved blocked"),
  isOwnError: (error) => error instanceof Error && error.message === "timed out",
};

test("strips IPv6 hostname brackets", () => {
  assert.equal(hostnameForIpCheck("[::1]"), "::1");
  assert.equal(hostnameForIpCheck("example.com"), "example.com");
});

test("accepts a public IPv4 address", () => {
  assert.equal(isPublicIpv4("8.8.8.8"), true);
});

test("rejects private, loopback, and non-IPv4 addresses", () => {
  assert.equal(isPublicIpv4("127.0.0.1"), false);
  assert.equal(isPublicIpv4("10.0.0.1"), false);
  assert.equal(isPublicIpv4("192.168.1.1"), false);
  assert.equal(isPublicIpv4("172.16.0.1"), false);
  assert.equal(isPublicIpv4("::1"), false);
});

test("uses caller error text when resolving a blocked host", async () => {
  await assert.rejects(
    () => resolvePublicIpv4("127.0.0.1", AbortSignal.timeout(5_000), resolveErrors),
    /literal blocked/,
  );
  await assert.rejects(
    () => resolvePublicIpv4("[::1]", AbortSignal.timeout(5_000), resolveErrors),
    /ipv6 blocked/,
  );
  await assert.rejects(
    () => resolvePublicIpv4("localhost", AbortSignal.timeout(5_000), resolveErrors),
    /resolved blocked/,
  );
});
