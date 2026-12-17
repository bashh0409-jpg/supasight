import type { IncomingMessage } from "node:http";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { enlargeMediaUrl, fileNameFromUrl, guessKindFromUrl } from "./enlarge";
import type { ResolvedMediaItem } from "./types";
import { MediaResolveError } from "./types";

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
        headers: {
          "Accept-Encoding": "identity",
          "User-Agent": "SupasightMediaImporter/1.0",
          ...headers,
        },
      },
      resolve,
    );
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
  const enlarged = enlargeMediaUrl(url, kind === "gif" ? "image" : kind);
  return {
    url: enlarged,
    kind,
    fileName: filename || fileNameFromUrl(enlarged),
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

const COBALT_MEDIA_TYPES = new Set([
  "image/avif",
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

export async function downloadCobaltMedia(value: string, signal: AbortSignal) {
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

  const rawType = response.headers["content-type"];
  const mimeType = (Array.isArray(rawType) ? rawType[0] : rawType)
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();
  if (!mimeType || !COBALT_MEDIA_TYPES.has(mimeType)) {
    response.destroy();
    throw new MediaResolveError(
      "Cobalt did not return a supported image or video.",
      422,
    );
  }

  const maxBytes = mimeType.startsWith("video/")
    ? 50 * 1024 * 1024
    : 10 * 1024 * 1024;
  const buffer = await readCobaltBody(response, signal, maxBytes);
  if (buffer.byteLength === 0) {
    throw new MediaResolveError("Cobalt returned an empty file.", 422);
  }
  const secs = Math.max(Date.now() - start, 1) / 1000;
  const mb = buffer.byteLength / 1024 / 1024;
  console.log(
    `[cobalt] ${mb.toFixed(1)} MB in ${secs.toFixed(1)} s (${(mb / secs).toFixed(2)} MB/s)`,
  );
  return { buffer, mimeType: mimeType as keyof typeof IMAGE_SAFE };
}

const IMAGE_SAFE = {
  "image/avif": true,
  "image/gif": true,
  "image/jpeg": true,
  "image/png": true,
  "image/webp": true,
  "video/mp4": true,
  "video/webm": true,
  "video/quicktime": true,
} as const;
