import "server-only";

import { createFalClient } from "@fal-ai/client";

import { CANVAS_IMAGE_MAX_SIZE } from "@/lib/canvas-media";

const BACKGROUND_REMOVAL_MODEL = "fal-ai/birefnet/v2";

export class FalImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FalImageError";
  }
}

async function readLimitedImage(response: Response) {
  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > CANVAS_IMAGE_MAX_SIZE) {
    await response.body?.cancel();
    throw new FalImageError(
      "The background-removal result exceeds the app's 10 MB image limit.",
    );
  }
  if (!response.ok || !response.body) {
    throw new FalImageError("Could not retrieve the background-removal result.");
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > CANVAS_IMAGE_MAX_SIZE) {
      await reader.cancel();
      throw new FalImageError(
        "The background-removal result exceeds the app's 10 MB image limit.",
      );
    }
    chunks.push(value);
  }

  if (totalBytes === 0) {
    throw new FalImageError("fal.ai returned an empty background-removal image.");
  }
  return Buffer.concat(chunks).toString("base64");
}

export async function removeImageBackground(
  source: Blob,
  sourceName: string,
  onProgress: (message: string) => void,
) {
  const credentials = process.env.FAL_KEY;
  if (!credentials) {
    throw new FalImageError(
      "Background removal is not configured. Set FAL_KEY on the server.",
    );
  }
  if (source.size < 1 || source.size > CANVAS_IMAGE_MAX_SIZE) {
    throw new FalImageError("The selected image must be 10 MB or smaller.");
  }

  try {
    const fal = createFalClient({
      credentials,
      retry: { maxRetries: 0 },
    });
    onProgress("Preparing the selected image for fal.ai...");
    const imageUrl = await fal.storage.upload(source, {
      lifecycle: { expiresIn: "1h" },
    });
    onProgress("Removing the background with BiRefNet...");
    const result = await fal.subscribe(BACKGROUND_REMOVAL_MODEL, {
      input: {
        image_url: imageUrl,
        model: "General Use (Light 2K)",
        operating_resolution: "2048x2048",
        output_format: "png",
        refine_foreground: true,
      },
      timeout: 50_000,
      onQueueUpdate: (status) => {
        if (status.status === "IN_QUEUE") {
          onProgress("Waiting for fal.ai to start...");
        } else if (status.status === "IN_PROGRESS") {
          onProgress("Removing the background with BiRefNet...");
        }
      },
    });

    const image = result.data.image;
    if (!image?.url) {
      throw new FalImageError("fal.ai did not return a background-removal image.");
    }
    const resultUrl = new URL(image.url);
    if (
      resultUrl.protocol !== "https:" ||
      !(
        resultUrl.hostname === "fal.media" ||
        resultUrl.hostname.endsWith(".fal.media") ||
        resultUrl.hostname === "storage.googleapis.com"
      )
    ) {
      throw new FalImageError("fal.ai returned an unsupported image URL.");
    }

    onProgress("Retrieving the processed image...");
    const response = await fetch(resultUrl, { redirect: "error" });
    const mediaType = response.headers.get("content-type")?.split(";")[0];
    if (mediaType !== "image/png") {
      await response.body?.cancel();
      throw new FalImageError("fal.ai returned an unsupported image format.");
    }
    const data = await readLimitedImage(response);
    const baseName = sourceName
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .slice(0, 220);

    return {
      fileName: `${baseName || "image"}-no-background.png`,
      mediaType,
      data,
    };
  } catch (error) {
    if (error instanceof FalImageError) throw error;
    throw new FalImageError(
      "fal.ai background removal failed. The original image is unchanged; no automatic retry was made.",
    );
  }
}
