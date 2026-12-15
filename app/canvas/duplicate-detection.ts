const SAMPLE_SIZE = 32;
const LOW_FREQUENCY_SIZE = 8;
const VISUAL_HASH_DISTANCE_LIMIT = 6;

const COSINE_TABLE = Array.from({ length: SAMPLE_SIZE }, (_, position) =>
  Array.from({ length: LOW_FREQUENCY_SIZE }, (_, frequency) =>
    Math.cos(((2 * position + 1) * frequency * Math.PI) / (2 * SAMPLE_SIZE)),
  ),
);

export type CanvasMediaFingerprint = {
  contentHash: string | null;
  visualHash: string | null;
  contentHashFailed: boolean;
  visualHashFailed: boolean;
};

async function getContentHash(file: Blob) {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Secure content hashing is unavailable.");
  }

  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

async function getVisualHash(file: Blob) {
  if (typeof createImageBitmap !== "function") {
    throw new Error("Image decoding is unavailable.");
  }

  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = SAMPLE_SIZE;
    canvas.height = SAMPLE_SIZE;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Could not read image pixels.");

    context.fillStyle = "#fff";
    context.fillRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
    context.drawImage(bitmap, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
    const pixels = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
    const grayscale = new Float64Array(SAMPLE_SIZE * SAMPLE_SIZE);

    for (let index = 0; index < grayscale.length; index += 1) {
      const pixelOffset = index * 4;
      grayscale[index] =
        0.299 * pixels[pixelOffset] +
        0.587 * pixels[pixelOffset + 1] +
        0.114 * pixels[pixelOffset + 2];
    }

    const coefficients: number[] = [];
    for (let verticalFrequency = 0; verticalFrequency < LOW_FREQUENCY_SIZE; verticalFrequency += 1) {
      for (let horizontalFrequency = 0; horizontalFrequency < LOW_FREQUENCY_SIZE; horizontalFrequency += 1) {
        let coefficient = 0;
        for (let y = 0; y < SAMPLE_SIZE; y += 1) {
          for (let x = 0; x < SAMPLE_SIZE; x += 1) {
            coefficient +=
              grayscale[y * SAMPLE_SIZE + x] *
              COSINE_TABLE[x][horizontalFrequency] *
              COSINE_TABLE[y][verticalFrequency];
          }
        }
        coefficients.push(coefficient);
      }
    }

    // The low-frequency DCT coefficients form a compact perceptual hash.
    const medianValues = coefficients.slice(1).sort((left, right) => left - right);
    const median = medianValues[Math.floor(medianValues.length / 2)];
    return coefficients
      .slice(1)
      .map((coefficient) => (coefficient > median ? "1" : "0"))
      .join("");
  } finally {
    bitmap.close();
  }
}

export async function fingerprintCanvasMedia(
  file: Blob,
): Promise<CanvasMediaFingerprint> {
  const contentHashPromise = getContentHash(file);
  const isImage = file.type.startsWith("image/");
  const visualHashPromise = isImage ? getVisualHash(file) : Promise.resolve(null);
  const [contentResult, visualResult] = await Promise.allSettled([
    contentHashPromise,
    visualHashPromise,
  ]);

  return {
    contentHash:
      contentResult.status === "fulfilled" ? contentResult.value : null,
    visualHash:
      visualResult.status === "fulfilled" ? visualResult.value : null,
    contentHashFailed: contentResult.status === "rejected",
    visualHashFailed: visualResult.status === "rejected",
  };
}

export function areCanvasImagesVisuallySimilar(
  leftHash: string | null,
  rightHash: string | null,
) {
  if (!leftHash || !rightHash || leftHash.length !== rightHash.length) {
    return false;
  }

  let distance = 0;
  for (let index = 0; index < leftHash.length; index += 1) {
    if (leftHash[index] !== rightHash[index]) distance += 1;
    if (distance > VISUAL_HASH_DISTANCE_LIMIT) return false;
  }
  return true;
}

export function normalizeCanvasSourceUrl(value: string | null) {
  if (!value) return null;

  try {
    const url = new URL(value);
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}
