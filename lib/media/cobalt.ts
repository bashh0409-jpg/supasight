import { Agent as HttpAgent, request as httpRequest } from "node:http";
import type { IncomingMessage } from "node:http";
import { Agent as HttpsAgent, request as httpsRequest } from "node:https";
import { Readable, Transform } from "node:stream";
import { fileNameFromUrl, guessKindFromUrl } from "./enlarge";
import type { ResolvedMediaItem } from "./types";
import { MediaResolveError } from "./types";
import {
  getCanvasMediaMaxSize,
  isCanvasMediaMimeType,
  type CanvasMediaMimeType,
} from "../canvas-media";

type CobaltPickerItem = {
  type?: string;
  url?: string;
  thumb?: string;
};

type CobaltResponse = {
  status?: string;
  url?: string;
  filename?: string;
  picker?: CobaltPickerItem[];
  error?: { code?: string };
};

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1"]);
const SOCKET_HIGH_WATER_MARK = 256 * 1024;

const cobaltHttpAgent = new HttpAgent({
  keepAlive: true,
  keepAliveMsecs: 30_000,
  maxSockets: 8,
  scheduling: "lifo",
});
const cobaltHttpsAgent = new HttpsAgent({
  keepAlive: true,
  keepAliveMsecs: 30_000,
  maxSockets: 8,
  scheduling: "lifo",
});

function cobaltEndpoint() {
  const raw = process.env.COBALT_API_URL?.trim();
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase();
  const loopback = LOOPBACK_HOSTS.has(host);
  if (url.username || url.password || url.href.length > 2048) return null;
  if (loopback) {
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url;
  }
  if (url.protocol !== "https:" || url.port) return null;
  return url;
}

function sameCobaltOrigin(candidate: URL, endpoint: URL) {
  return (
    candidate.protocol === endpoint.protocol &&
    candidate.hostname.toLowerCase() === endpoint.hostname.toLowerCase() &&
    candidate.port === endpoint.port
  );
}

export function isCobaltMediaUrl(value: string) {
  const endpoint = cobaltEndpoint();
  if (!endpoint) return false;
  try {
    return sameCobaltOrigin(new URL(value), endpoint);
  } catch {
    return false;
  }
}

function requestCobalt(
  url: URL,
  method: "GET" | "POST",
  headers: Record<string, string>,
  signal: AbortSignal,
  body?: Buffer,
): Promise<IncomingMessage> {
  const requestImpl = url.protocol === "http:" ? httpRequest : httpsRequest;
  return new Promise((resolve, reject) => {
    const request = requestImpl(
      url,
      {
        method,
        signal,
        agent: url.protocol === "http:" ? cobaltHttpAgent : cobaltHttpsAgent,
        headers: {
          "Accept-Encoding": "identity",
          "User-Agent": "SupasightMediaImporter/1.0",
          ...headers,
        },
      },
      resolve,
    );
    request.on("socket", (socket) => {
      socket.setNoDelay(true);
    });
    request.once("error", () => {
      reject(
        signal.aborted
          ? new MediaResolveError("The request timed out.", 504)
          : new MediaResolveError(
              "Could not reach Cobalt. Is it running on that URL?",
              502,
            ),
      );
    });
    if (body) request.write(body);
    request.end();
  });
}

function readCobaltBody(
  response: IncomingMessage,
  signal: AbortSignal,
  maxBytes: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    response.on("data", (chunk: Buffer | string) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.byteLength;
      if (size > maxBytes) {
        response.destroy();
        reject(
          new MediaResolveError("The Cobalt response was too large.", 413),
        );
      } else {
        chunks.push(buffer);
      }
    });
    response.once("end", () => resolve(Buffer.concat(chunks, size)));
    response.once("error", () => {
      reject(
        signal.aborted
          ? new MediaResolveError("The request timed out.", 504)
          : new MediaResolveError("The Cobalt download was interrupted.", 502),
      );
    });
  });
}

function cobaltAuthHeaders(): Record<string, string> {
  const key = process.env.COBALT_API_KEY?.trim();
  if (!key) return {};
  return { Authorization: `Api-Key ${key}` };
}

function itemFromCobalt(
  url: string,
  type?: string,
  filename?: string,
): ResolvedMediaItem | null {
  if (!/^https?:\/\//i.test(url)) return null;
  const kind =
    type === "video" ? "video" : type === "gif" ? "gif" : guessKindFromUrl(url);
  // Keep Cobalt's URL. Rewriting Pinterest originals and similar CDNs points at
  // a different, often much larger file than the one Cobalt resolved.
  return {
    url,
    kind,
    fileName: filename || fileNameFromUrl(url),
  };
}

export function isCobaltConfigured() {
  return cobaltEndpoint() !== null;
}

export async function resolveWithCobalt(
  sourceUrl: URL,
  signal?: AbortSignal,
): Promise<ResolvedMediaItem[]> {
  const endpoint = cobaltEndpoint();
  if (!endpoint) {
    throw new MediaResolveError(
      "This site needs a Cobalt instance. Set COBALT_API_URL in .env.local.",
      501,
    );
  }

  const activeSignal = signal ?? AbortSignal.timeout(25_000);
  const payload = Buffer.from(
    JSON.stringify({
      url: sourceUrl.href,
      videoQuality: "720",
      filenameStyle: "basic",
      downloadMode: "auto",
      // Metadata tagging and GIF conversion run ffmpeg on Cobalt and force the
      // file through its tunnel. Direct URLs download from the source CDN.
      disableMetadata: true,
      alwaysProxy: false,
      convertGif: false,
    }),
  );
  const start = Date.now();
  const rawResponse = await requestCobalt(
    endpoint,
    "POST",
    {
      Accept: "application/json",
      "Content-Type": "application/json",
      "Content-Length": String(payload.byteLength),
      ...cobaltAuthHeaders(),
    },
    activeSignal,
    payload,
  );
  console.log(`[cobalt] resolve took ${Date.now() - start} ms`);
  const status = rawResponse.statusCode ?? 0;
  const responseText = (
    await readCobaltBody(rawResponse, activeSignal, 2 * 1024 * 1024)
  ).toString("utf8");
  if (status < 200 || status >= 300) {
    throw new MediaResolveError(`Cobalt returned HTTP ${status}.`, 502);
  }
  let response: CobaltResponse;
  try {
    response = JSON.parse(responseText) as CobaltResponse;
  } catch {
    throw new MediaResolveError("Cobalt returned an unreadable response.", 502);
  }

  if (response.status === "error") {
    throw new MediaResolveError(
      `Could not resolve media (${response.error?.code ?? "unknown"}).`,
      422,
    );
  }

  if (response.status === "picker" && Array.isArray(response.picker)) {
    const items = response.picker
      .map((entry) =>
        entry.url ? itemFromCobalt(entry.url, entry.type) : null,
      )
      .filter((item): item is ResolvedMediaItem => item !== null);
    if (items.length > 0) return items;
  }

  if (
    (response.status === "tunnel" || response.status === "redirect") &&
    response.url
  ) {
    const item = itemFromCobalt(
      response.url,
      guessKindFromUrl(response.url),
      response.filename,
    );
    if (item) return [item];
  }

  throw new MediaResolveError("Cobalt did not return downloadable media.", 422);
}

export type CobaltMediaDownload = {
  body: ReadableStream<Uint8Array>;
  mimeType: CanvasMediaMimeType;
  contentLength: number | null;
};

function headerValue(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.split(",")[0]?.trim();
}

function streamCobaltBody(
  response: IncomingMessage,
  maxBytes: number,
  startedAt: number,
  signal: AbortSignal,
) {
  let size = 0;
  const limiter = new Transform({
    highWaterMark: SOCKET_HIGH_WATER_MARK,
    transform(chunk: Buffer | string, _encoding, callback) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.byteLength;
      if (size > maxBytes) {
        response.destroy();
        callback(
          new MediaResolveError(
            maxBytes > 10 * 1024 * 1024
              ? "Videos must be 50 MB or smaller."
              : "Images must be 10 MB or smaller.",
            413,
          ),
        );
        return;
      }
      callback(null, buffer);
    },
    flush(callback) {
      if (size === 0) {
        callback(new MediaResolveError("Cobalt returned an empty file.", 422));
        return;
      }
      const secs = Math.max(Date.now() - startedAt, 1) / 1000;
      const mb = size / 1024 / 1024;
      console.log(
        `[cobalt] ${mb.toFixed(1)} MB in ${secs.toFixed(1)} s (${(mb / secs).toFixed(2)} MB/s)`,
      );
      callback();
    },
  });
  response.once("error", (error: Error) => {
    limiter.destroy(
      signal.aborted
        ? new MediaResolveError("The request timed out.", 504)
        : error,
    );
  });
  limiter.on("error", () => {
    if (!response.destroyed) response.destroy();
  });
  limiter.on("close", () => {
    if (!response.readableEnded && !response.destroyed) response.destroy();
  });
  response.pipe(limiter);
  return Readable.toWeb(limiter) as ReadableStream<Uint8Array>;
}

export async function downloadCobaltMedia(
  value: string,
  signal: AbortSignal,
): Promise<CobaltMediaDownload> {
  const endpoint = cobaltEndpoint();
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new MediaResolveError("Enter a valid Cobalt media URL.", 400);
  }
  if (!endpoint || !sameCobaltOrigin(url, endpoint)) {
    throw new MediaResolveError(
      "That file is not from the configured Cobalt instance.",
      400,
    );
  }

  const start = Date.now();
  const response = await requestCobalt(
    url,
    "GET",
    {
      Accept:
        "image/avif,image/webp,image/gif,image/png,image/jpeg,video/mp4,video/webm,video/quicktime",
      ...cobaltAuthHeaders(),
    },
    signal,
  );
  console.log(`[cobalt] first response after ${Date.now() - start} ms`);
  const status = response.statusCode ?? 0;
  if (status !== 200) {
    response.destroy();
    throw new MediaResolveError(`Cobalt returned HTTP ${status}.`, 502);
  }

  const mimeType = headerValue(response.headers["content-type"])
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();
  if (!isCanvasMediaMimeType(mimeType)) {
    response.destroy();
    throw new MediaResolveError(
      "Cobalt did not return a supported image or video.",
      422,
    );
  }

  const maxBytes = getCanvasMediaMaxSize(mimeType);
  const contentLength = Number(headerValue(response.headers["content-length"]));
  if (contentLength === 0) {
    response.destroy();
    throw new MediaResolveError("Cobalt returned an empty file.", 422);
  }
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    response.destroy();
    throw new MediaResolveError(
      mimeType.startsWith("video/")
        ? "Videos must be 50 MB or smaller."
        : "Images must be 10 MB or smaller.",
      413,
    );
  }

  return {
    body: streamCobaltBody(response, maxBytes, start, signal),
    mimeType,
    contentLength:
      Number.isFinite(contentLength) && contentLength >= 0
        ? contentLength
        : null,
  };
}
