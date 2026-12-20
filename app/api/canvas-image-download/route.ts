import { lookup } from "node:dns/promises";
import type { IncomingMessage } from "node:http";
import { isIP } from "node:net";
import { request as httpsRequest } from "node:https";
import { downloadCobaltMedia, isCobaltMediaUrl } from "@/lib/media/cobalt";
import { MediaResolveError } from "@/lib/media/types";
import { createClient } from "@/lib/supabase/server";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const DOWNLOAD_TIMEOUT_MS = 90_000;
const STALL_TIMEOUT_MS = 20_000;
const IMAGE_EXTENSIONS = {
  "image/avif": "avif",
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
} as const;

const BLOCKED_IPV4_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0x00000000, 8],
  [0x0a000000, 8],
  [0x64400000, 10],
  [0x7f000000, 8],
  [0xa9fe0000, 16],
  [0xac100000, 12],
  [0xc0000000, 24],
  [0xc0000200, 24],
  [0xc0586300, 24],
  [0xc0a80000, 16],
  [0xc6120000, 15],
  [0xc6336400, 24],
  [0xcb007100, 24],
  [0xe0000000, 4],
  [0xf0000000, 4],
];

class ImageDownloadError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

type DownloadedImage = {
  buffer: Buffer;
  mimeType: keyof typeof IMAGE_EXTENSIONS;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseImageUrl(value: unknown) {
  if (typeof value !== "string") {
    throw new ImageDownloadError("Enter a valid HTTPS image URL.", 400);
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ImageDownloadError("Enter a valid HTTPS image URL.", 400);
  }

  if (
    url.protocol !== "https:" ||
    !url.hostname ||
    url.username ||
    url.password ||
    url.port ||
    url.href.length > 2048
  ) {
    throw new ImageDownloadError("Enter a valid HTTPS image URL.", 400);
  }

  return url;
}

function refererForHost(hostname: string) {
  const host = hostname.toLowerCase();
  if (host.includes("pinimg.com") || host.includes("pinterest.com")) {
    return "https://www.pinterest.com/";
  }
  return `https://${host}/`;
}

function isSupportedMimeType(value: string): value is keyof typeof IMAGE_EXTENSIONS {
  return Object.prototype.hasOwnProperty.call(IMAGE_EXTENSIONS, value);
}

function ipv4ToNumber(address: string) {
  return address
    .split(".")
    .reduce((value, octet) => (value << 8) | Number(octet), 0) >>> 0;
}

function isPublicIpv4(address: string) {
  if (isIP(address) !== 4) return false;

  const value = ipv4ToNumber(address);
  return !BLOCKED_IPV4_RANGES.some(([network, prefix]) => {
    const mask = (0xffffffff << (32 - prefix)) >>> 0;
    return (value & mask) >>> 0 === network;
  });
}

function raceWithAbort<T>(promise: Promise<T>, signal: AbortSignal) {
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) {
      reject(new ImageDownloadError("The image download timed out.", 504));
      return;
    }

    const onAbort = () => {
      signal.removeEventListener("abort", onAbort);
      reject(new ImageDownloadError("The image download timed out.", 504));
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

async function resolvePublicIpv4(hostname: string, signal: AbortSignal) {
  if (isIP(hostname) === 4) {
    if (!isPublicIpv4(hostname)) {
      throw new ImageDownloadError(
        "Only publicly reachable image hosts are supported.",
        400,
      );
    }
    return hostname;
  }
  if (isIP(hostname) === 6) {
    throw new ImageDownloadError(
      "The image host must resolve to a public IPv4 address.",
      400,
    );
  }

  let addresses: { address: string; family: number }[];
  try {
    addresses = await raceWithAbort(
      lookup(hostname, { all: true, verbatim: true }),
      signal,
    );
  } catch (error) {
    if (error instanceof ImageDownloadError) throw error;
    throw new ImageDownloadError("Could not resolve the image host.", 502);
  }

  const ipv4Addresses = addresses.filter((address) => address.family === 4);
  if (
    ipv4Addresses.length === 0 ||
    ipv4Addresses.some((address) => !isPublicIpv4(address.address))
  ) {
    throw new ImageDownloadError(
      "The image host must resolve only to publicly reachable IPv4 addresses.",
      400,
    );
  }

  return ipv4Addresses[0].address;
}

function requestImage(
  url: URL,
  address: string,
  signal: AbortSignal,
): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const request = httpsRequest(
      url,
      {
        method: "GET",
        signal,
        headers: {
          Accept:
            "image/avif,image/webp,image/gif,image/png,image/jpeg,video/mp4,video/webm,video/quicktime,*/*;q=0.8",
          "Accept-Encoding": "identity",
          "Accept-Language": "en",
          Referer: refererForHost(url.hostname),
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        },
        lookup: (_hostname, options, callback) =>
          options.all
            ? callback(null, [{ address, family: 4 }])
            : callback(null, address, 4),
      },
      (response) => {
        const clearStallTimer = () => request.setTimeout(0);
        response.once("end", clearStallTimer);
        response.once("close", clearStallTimer);
        resolve(response);
      },
    );

    let stalled = false;
    request.setTimeout(STALL_TIMEOUT_MS, () => {
      stalled = true;
      request.destroy();
    });
    request.once("error", (error) => {
      reject(
        stalled
          ? new ImageDownloadError("The image host stopped responding.", 504)
          : signal.aborted
            ? new ImageDownloadError("The image download timed out.", 504)
            : new ImageDownloadError("Could not reach the image host.", 502),
      );
      if (!signal.aborted && !stalled) {
        console.error("Remote image request failed:", error.message);
      }
    });
    request.end();
  });
}

function discardResponse(response: IncomingMessage, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => signal.removeEventListener("abort", onAbort);
    const onAbort = () => {
      cleanup();
      response.destroy();
      reject(new ImageDownloadError("The image download timed out.", 504));
    };
    response.once("end", () => {
      cleanup();
      resolve();
    });
    response.once("error", (error) => {
      cleanup();
      reject(
        signal.aborted
          ? new ImageDownloadError("The image download timed out.", 504)
          : error,
      );
    });
    signal.addEventListener("abort", onAbort, { once: true });
    if (signal.aborted) onAbort();
    response.resume();
  });
}

function maxBytesForMime(mimeType: keyof typeof IMAGE_EXTENSIONS) {
  return mimeType.startsWith("video/") ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE;
}

function readImageResponse(
  response: IncomingMessage,
  signal: AbortSignal,
  maxBytes: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let settled = false;
    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };

    response.on("data", (chunk: Buffer | string) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.byteLength;
      if (size > maxBytes) {
        response.destroy();
        fail(
          new ImageDownloadError(
            maxBytes === MAX_VIDEO_SIZE
              ? "Videos must be 50 MB or smaller."
              : "Images must be 10 MB or smaller.",
            413,
          ),
        );
        return;
      }
      chunks.push(buffer);
    });
    response.once("end", () => {
      if (settled) return;
      settled = true;
      if (size === 0) {
        reject(new ImageDownloadError("The media URL returned an empty file.", 422));
        return;
      }
      resolve(Buffer.concat(chunks, size));
    });
    response.once("aborted", () => {
      fail(
        signal.aborted
          ? new ImageDownloadError("The image download timed out.", 504)
          : new ImageDownloadError("The image download was interrupted.", 502),
      );
    });
    response.once("error", () => {
      fail(
        signal.aborted
          ? new ImageDownloadError("The image download timed out.", 504)
          : new ImageDownloadError("The image download was interrupted.", 502),
      );
    });
  });
}

async function downloadImage(
  url: URL,
  signal: AbortSignal,
  redirectCount = 0,
): Promise<DownloadedImage> {
  const address = await resolvePublicIpv4(url.hostname, signal);
  const response = await requestImage(url, address, signal);
  const status = response.statusCode ?? 0;

  if ([301, 302, 303, 307, 308].includes(status)) {
    const location = response.headers.location;
    await discardResponse(response, signal);
    if (!location || redirectCount >= MAX_REDIRECTS) {
      throw new ImageDownloadError("The image URL redirected too many times.", 502);
    }
    let redirectedUrl: URL;
    try {
      redirectedUrl = parseImageUrl(new URL(location, url).href);
    } catch (error) {
      if (error instanceof ImageDownloadError) throw error;
      throw new ImageDownloadError("The image URL redirected to an invalid address.", 502);
    }
    return downloadImage(redirectedUrl, signal, redirectCount + 1);
  }

  if (status !== 200) {
    response.destroy();
    throw new ImageDownloadError(`The image host returned HTTP ${status}.`, 502);
  }

  const rawContentType = response.headers["content-type"];
  const mimeType = (Array.isArray(rawContentType)
    ? rawContentType[0]
    : rawContentType
  )
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (!mimeType || !isSupportedMimeType(mimeType)) {
    response.destroy();
    throw new ImageDownloadError(
      "That URL did not return a supported image or video.",
      422,
    );
  }
  const contentEncoding = response.headers["content-encoding"];
  if (
    contentEncoding &&
    (Array.isArray(contentEncoding) ? contentEncoding[0] : contentEncoding) !==
      "identity"
  ) {
    response.destroy();
    throw new ImageDownloadError("The image host returned an unsupported encoding.", 422);
  }

  const maxBytes = maxBytesForMime(mimeType);
  const rawContentLength = response.headers["content-length"];
  const contentLength = Number(
    Array.isArray(rawContentLength) ? rawContentLength[0] : rawContentLength,
  );
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    response.destroy();
    throw new ImageDownloadError(
      mimeType.startsWith("video/")
        ? "Videos must be 50 MB or smaller."
        : "Images must be 10 MB or smaller.",
      413,
    );
  }

  const buffer = await readImageResponse(response, signal, maxBytes);
  return { buffer, mimeType };
}

function finishWhenStreamEnds(
  stream: ReadableStream<Uint8Array>,
  onDone: () => void,
) {
  const reader = stream.getReader();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          onDone();
          controller.close();
          return;
        }
        controller.enqueue(value);
      } catch (error) {
        onDone();
        controller.error(error);
      }
    },
    cancel(reason) {
      onDone();
      return reader.cancel(reason);
    },
  });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const client = await createClient();
  const { data: auth, error: authError } = await client.auth.getClaims();
  const userId = auth?.claims.sub;
  if (authError || !userId) {
    return Response.json({ error: "Sign in before importing images." }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > 8192) {
    return Response.json({ error: "Invalid request body." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!isRecord(body)) {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const projectId =
    typeof body.projectId === "string" ? body.projectId : "";
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      projectId,
    )
  ) {
    return Response.json({ error: "Open a saved project before importing images." }, { status: 400 });
  }

  const cobaltMedia =
    typeof body.url === "string" && isCobaltMediaUrl(body.url);
  let imageUrl: URL | null = null;
  if (!cobaltMedia) {
    try {
      imageUrl = parseImageUrl(body.url);
    } catch (error) {
      return Response.json(
        {
          error:
            error instanceof ImageDownloadError
              ? error.message
              : "Enter a valid HTTPS image URL.",
        },
        { status: error instanceof ImageDownloadError ? error.status : 400 },
      );
    }
  }

  const { data: project, error: projectError } = await client
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  if (projectError) {
    console.error("Could not check image import project access:", projectError);
    return Response.json(
      { error: "Could not verify access to this project." },
      { status: 500 },
    );
  }
  if (!project) {
    return Response.json(
      { error: "You do not have permission to add images to this project." },
      { status: 403 },
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);
  const stopTimeout = () => clearTimeout(timeout);
  if (request.signal.aborted) controller.abort();
  else request.signal.addEventListener("abort", () => controller.abort(), { once: true });

  if (cobaltMedia) {
    try {
      const download = await downloadCobaltMedia(
        typeof body.url === "string" ? body.url : "",
        controller.signal,
      );
      return new Response(finishWhenStreamEnds(download.body, stopTimeout), {
        headers: {
          "Cache-Control": "no-store",
          ...(download.contentLength !== null
            ? { "Content-Length": String(download.contentLength) }
            : {}),
          "Content-Type": download.mimeType,
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch (error) {
      stopTimeout();
      if (error instanceof MediaResolveError) {
        return Response.json({ error: error.message }, { status: error.status });
      }
      console.error("Could not download Cobalt media:", error);
      return Response.json(
        { error: "Could not download that media from Cobalt." },
        { status: 502 },
      );
    }
  }

  let downloadedImage: DownloadedImage;
  try {
    downloadedImage = await downloadImage(imageUrl as URL, controller.signal);
  } catch (error) {
    if (error instanceof ImageDownloadError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error("Could not download remote image:", error);
    return Response.json(
      { error: "Could not download that image. Try another direct image URL." },
      { status: 502 },
    );
  } finally {
    stopTimeout();
  }

  const responseBody = new Uint8Array(downloadedImage.buffer);
  return new Response(responseBody, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Length": String(responseBody.byteLength),
      "Content-Type": downloadedImage.mimeType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
