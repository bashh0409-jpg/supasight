import { lookup } from "node:dns/promises";
import type { IncomingMessage } from "node:http";
import { isIP } from "node:net";
import { request as httpsRequest } from "node:https";
import { MediaResolveError } from "./types";

const MAX_REDIRECTS = 5;
const DEFAULT_TIMEOUT_MS = 20_000;
const MAX_HTML_BYTES = 2 * 1024 * 1024;
const MAX_BINARY_BYTES = 50 * 1024 * 1024;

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

export function parseHttpsUrl(value: string, label = "URL") {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new MediaResolveError(`Enter a valid HTTPS ${label}.`, 400);
  }

  if (
    url.protocol !== "https:" ||
    !url.hostname ||
    url.username ||
    url.password ||
    url.port ||
    url.href.length > 2048
  ) {
    throw new MediaResolveError(`Enter a valid HTTPS ${label}.`, 400);
  }

  return url;
}

function ipv4ToNumber(address: string) {
  return (
    address
      .split(".")
      .reduce((value, octet) => (value << 8) | Number(octet), 0) >>> 0
  );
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
      reject(new MediaResolveError("The request timed out.", 504));
      return;
    }
    const onAbort = () => {
      signal.removeEventListener("abort", onAbort);
      reject(new MediaResolveError("The request timed out.", 504));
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
      throw new MediaResolveError(
        "Only publicly reachable hosts are supported.",
        400,
      );
    }
    return hostname;
  }
  if (isIP(hostname) === 6) {
    throw new MediaResolveError(
      "The host must resolve to a public IPv4 address.",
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
    if (error instanceof MediaResolveError) throw error;
    throw new MediaResolveError("Could not resolve the host.", 502);
  }

  const ipv4Addresses = addresses.filter((address) => address.family === 4);
  if (
    ipv4Addresses.length === 0 ||
    ipv4Addresses.some((address) => !isPublicIpv4(address.address))
  ) {
    throw new MediaResolveError(
      "The host must resolve only to publicly reachable IPv4 addresses.",
      400,
    );
  }

  return ipv4Addresses[0].address;
}

function requestHttps(
  url: URL,
  address: string,
  signal: AbortSignal,
  headers: Record<string, string>,
): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const request = httpsRequest(
      url,
      {
        method: "GET",
        signal,
        headers: {
          "Accept-Encoding": "identity",
          "User-Agent":
            "Mozilla/5.0 (compatible; SupasightMediaImporter/1.0; +https://localhost)",
          ...headers,
        },
        lookup: (_hostname, options, callback) =>
          options.all
            ? callback(null, [{ address, family: 4 }])
            : callback(null, address, 4),
      },
      resolve,
    );

    request.once("error", () => {
      reject(
        signal.aborted
          ? new MediaResolveError("The request timed out.", 504)
          : new MediaResolveError("Could not reach the host.", 502),
      );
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
      reject(new MediaResolveError("The request timed out.", 504));
    };
    response.once("end", () => {
      cleanup();
      resolve();
    });
    response.once("error", (error) => {
      cleanup();
      reject(
        signal.aborted
          ? new MediaResolveError("The request timed out.", 504)
          : error,
      );
    });
    signal.addEventListener("abort", onAbort, { once: true });
    if (signal.aborted) onAbort();
    response.resume();
  });
}

function readBody(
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
        fail(new MediaResolveError("The response was too large.", 413));
        return;
      }
      chunks.push(buffer);
    });
    response.once("end", () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks, size));
    });
    response.once("aborted", () => {
      fail(
        signal.aborted
          ? new MediaResolveError("The request timed out.", 504)
          : new MediaResolveError("The download was interrupted.", 502),
      );
    });
    response.once("error", () => {
      fail(
        signal.aborted
          ? new MediaResolveError("The request timed out.", 504)
          : new MediaResolveError("The download was interrupted.", 502),
      );
    });
  });
}

type FetchedResponse = {
  url: URL;
  status: number;
  headers: IncomingMessage["headers"];
  body: Buffer;
};

async function fetchHttps(
  input: URL,
  signal: AbortSignal,
  headers: Record<string, string>,
  maxBytes: number,
  redirectCount = 0,
): Promise<FetchedResponse> {
  const address = await resolvePublicIpv4(input.hostname, signal);
  const response = await requestHttps(input, address, signal, headers);
  const status = response.statusCode ?? 0;

  if ([301, 302, 303, 307, 308].includes(status)) {
    const location = response.headers.location;
    await discardResponse(response, signal);
    if (!location || redirectCount >= MAX_REDIRECTS) {
      throw new MediaResolveError("Too many redirects.", 502);
    }
    const redirected = parseHttpsUrl(new URL(location, input).href);
    return fetchHttps(redirected, signal, headers, maxBytes, redirectCount + 1);
  }

  if (status !== 200) {
    response.destroy();
    throw new MediaResolveError(`The host returned HTTP ${status}.`, 502);
  }

  const body = await readBody(response, signal, maxBytes);
  return { url: input, status, headers: response.headers, body };
}

export async function fetchHtml(url: URL, signal?: AbortSignal) {
  const controller = signal ? null : new AbortController();
  const activeSignal = signal ?? controller!.signal;
  const timeout =
    signal != null
      ? null
      : setTimeout(() => controller!.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetchHttps(
      url,
      activeSignal,
      {
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      },
      MAX_HTML_BYTES,
    );
    return {
      finalUrl: response.url,
      html: response.body.toString("utf8"),
    };
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export async function fetchJson<T = unknown>(url: URL, signal?: AbortSignal) {
  const controller = signal ? null : new AbortController();
  const activeSignal = signal ?? controller!.signal;
  const timeout =
    signal != null
      ? null
      : setTimeout(() => controller!.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetchHttps(
      url,
      activeSignal,
      {
        Accept: "application/json,text/plain;q=0.9,*/*;q=0.8",
      },
      MAX_HTML_BYTES,
    );
    return JSON.parse(response.body.toString("utf8")) as T;
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export async function postJson<T = unknown>(
  endpoint: URL,
  body: unknown,
  headers: Record<string, string> = {},
  signal?: AbortSignal,
) {
  const controller = signal ? null : new AbortController();
  const activeSignal = signal ?? controller!.signal;
  const timeout =
    signal != null
      ? null
      : setTimeout(() => controller!.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const address = await resolvePublicIpv4(endpoint.hostname, activeSignal);
    const payload = Buffer.from(JSON.stringify(body));

    const response = await new Promise<IncomingMessage>((resolve, reject) => {
      const request = httpsRequest(
        endpoint,
        {
          method: "POST",
          signal: activeSignal,
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "Content-Length": String(payload.byteLength),
            "Accept-Encoding": "identity",
            "User-Agent": "SupasightMediaImporter/1.0",
            ...headers,
          },
          lookup: (_hostname, options, callback) =>
            options.all
              ? callback(null, [{ address, family: 4 }])
              : callback(null, address, 4),
        },
        resolve,
      );
      request.once("error", () => {
        reject(
          activeSignal.aborted
            ? new MediaResolveError("The request timed out.", 504)
            : new MediaResolveError("Could not reach the resolver.", 502),
        );
      });
      request.write(payload);
      request.end();
    });

    const status = response.statusCode ?? 0;
    const responseBody = await readBody(response, activeSignal, MAX_HTML_BYTES);
    if (status < 200 || status >= 300) {
      throw new MediaResolveError(
        `The media resolver returned HTTP ${status}.`,
        502,
      );
    }
    return JSON.parse(responseBody.toString("utf8")) as T;
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export { MAX_BINARY_BYTES };
