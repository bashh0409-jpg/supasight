import assert from "node:assert/strict";
import { register } from "node:module";
import { isIP } from "node:net";
import test from "node:test";

register("./safe-fetch.test-hooks.mjs", import.meta.url);

const { parseHttpsUrl, resolvePublicIpv4 } = await import("./safe-fetch.ts");

function resolveUrl(value) {
  const url = parseHttpsUrl(value);
  return resolvePublicIpv4(url.hostname, AbortSignal.timeout(5_000));
}

test("rejects the IPv6 loopback literal [::1]", async () => {
  await assert.rejects(
    () => resolveUrl("https://[::1]/"),
    /public IPv4 address/,
  );
});

test("rejects a public IPv6 literal", async () => {
  await assert.rejects(
    () => resolveUrl("https://[2001:4860:4860::8888]/"),
    /public IPv4 address/,
  );
});

test("rejects localhost", async () => {
  await assert.rejects(
    () => resolveUrl("https://localhost/"),
    /publicly reachable/,
  );
});

test("accepts a normal HTTPS URL", async () => {
  const address = await resolveUrl("https://example.com/");
  assert.equal(isIP(address), 4);
});
