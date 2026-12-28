export const VOICE_SAMPLE_RATE = 16_000;
export const MAX_VOICE_SECONDS = 60;
// 16 kHz mono 16-bit PCM, plus room for the header and timer drift.
export const MAX_VOICE_BYTES = (MAX_VOICE_SECONDS + 5) * VOICE_SAMPLE_RATE * 2 + 44;

export function encodeVoiceWav(samples: Float32Array, sampleRate = VOICE_SAMPLE_RATE) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  return buffer;
}

export function isVoiceWav(bytes: Uint8Array) {
  if (bytes.byteLength <= 44 || bytes.byteLength > MAX_VOICE_BYTES) return false;
  const text = (offset: number) =>
    String.fromCharCode(...bytes.subarray(offset, offset + 4));
  return text(0) === "RIFF" && text(8) === "WAVE";
}

export function appendTranscript(prompt: string, transcript: string, maxLength: number) {
  const spoken = transcript.trim();
  if (!spoken) return prompt;
  const separator = prompt && !/\s$/.test(prompt) ? " " : "";
  return `${prompt}${separator}${spoken}`.slice(0, maxLength);
}
