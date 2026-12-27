import assert from "node:assert/strict";
import test from "node:test";
import {
  formatColor,
  parseColorInput,
  parseColorValue,
  parseHex,
  serializeColor,
} from "./color.ts";

test("parses short and long hex colors", () => {
  assert.deepEqual(parseHex("#0a0"), {
    red: 0,
    green: 170,
    blue: 0,
    opacity: 1,
  });
  assert.deepEqual(parseHex("33669980"), {
    red: 51,
    green: 102,
    blue: 153,
    opacity: 128 / 255,
  });
  assert.equal(parseHex("not-a-color"), null);
});

test("round-trips HEX, RGB, HSL, and HSB input", () => {
  const hex = parseColorInput("#336699", "HEX");
  assert.ok(hex);
  assert.equal(formatColor(hex, "HEX"), "#336699");

  const rgb = parseColorInput("rgb(51, 102, 153)", "RGB");
  assert.deepEqual(rgb, hex);

  const hsl = parseColorInput(formatColor(hex, "HSL"), "HSL");
  assert.ok(hsl);
  assert.equal(formatColor(hsl, "HEX"), "#336699");

  const hsb = parseColorInput(formatColor(hex, "HSB"), "HSB");
  assert.ok(hsb);
  assert.ok(Math.abs(hsb.red - hex.red) <= 1);
  assert.ok(Math.abs(hsb.green - hex.green) <= 1);
  assert.ok(Math.abs(hsb.blue - hex.blue) <= 1);
});

test("keeps opacity in serialized picker values", () => {
  const color = parseColorValue("rgba(10, 20, 30, 0.5)");
  assert.equal(serializeColor(color), "rgba(10, 20, 30, 0.5)");
  assert.equal(formatColor(color, "HEX"), "#0a141e80");
});

test("falls back to black for an unreadable stored color", () => {
  assert.deepEqual(parseColorValue("nope"), {
    red: 0,
    green: 0,
    blue: 0,
    opacity: 1,
  });
});
