import assert from "node:assert/strict";
import test from "node:test";
import { appendTranscript, encodeVoiceWav, isVoiceWav, MAX_VOICE_BYTES } from "./voice.ts";

test("encodes mono 16 kHz WAV audio", () => {
  const buffer = encodeVoiceWav(new Float32Array([0, 1, -1, 2]));
  const view = new DataView(buffer);
  assert.equal(buffer.byteLength, 52);
  assert.equal(view.getUint32(24, true), 16_000);
  assert.equal(view.getUint32(40, true), 8);
  assert.equal(view.getInt16(46, true), 32767);
  assert.equal(view.getInt16(48, true), -32768);
  assert.equal(view.getInt16(50, true), 32767);
  assert.ok(isVoiceWav(new Uint8Array(buffer)));
});

test("rejects empty, foreign, and oversized recordings", () => {
  assert.equal(isVoiceWav(new Uint8Array(encodeVoiceWav(new Float32Array()))), false);
  assert.equal(isVoiceWav(new Uint8Array(100)), false);
  const large = new Uint8Array(MAX_VOICE_BYTES + 1);
  large.set(new Uint8Array(encodeVoiceWav(new Float32Array(1))));
  assert.equal(isVoiceWav(large), false);
});

test("appends a transcript to the prompt", () => {
  assert.equal(appendTranscript("", " Hello ", 100), "Hello");
  assert.equal(appendTranscript("Hi", "there", 100), "Hi there");
  assert.equal(appendTranscript("Hi\n", "there", 100), "Hi\nthere");
  assert.equal(appendTranscript("Hi", "  ", 100), "Hi");
  assert.equal(appendTranscript("Hi", "there", 5), "Hi th");
});
