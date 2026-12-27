import type { IncomingMessage } from "node:http";
import {
  discardResponse as discardSharedResponse,
  requestPinnedHttps,
  resolvePublicIpv4 as resolveSharedPublicIpv4,
} from "./ssrf";
import { MediaResolveError } from "./types";

const MAX_REDIRECTS = 5;
const DEFAULT_TIMEOUT_MS = 20_000;
const MAX_HTML_BYTES = 2 * 1024 * 1024;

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

export async function resolvePublicIpv4(hostname: string, signal: AbortSignal) {
  return resolveSharedPublicIpv4(hostname, signal, {
    timeout: () => new MediaResolveError("The request timed out.", 504),
    notPublicLiteral: () =>
      new MediaResolveError(
        "Only publicly reachable hosts are supported.",
        400,
      ),
    ipv6: () =>
      new MediaResolveError(
        "The host must resolve to a public IPv4 address.",
        400,
      ),
    resolveFailed: () =>
      new MediaResolveError("Could not resolve the host.", 502),
    notPublicResolved: () =>
      new MediaResolveError(
        "The host must resolve only to publicly reachable IPv4 addresses.",
        400,
      ),
    isOwnError: (error) => error instanceof MediaResolveError,
  });
}

function requestHttps(
  url: URL,
  address: string,
  signal: AbortSignal,
  headers: Record<string, string>,
): Promise<IncomingMessage> {
  return requestPinnedHttps(
    url,
    address,
    signal,
    {
      "Accept-Encoding": "identity",
      "User-Agent":
        "Mozilla/5.0 (compatible; SupasightMediaImporter/1.0; +https://localhost)",
      ...headers,
    },
    {
      timeout: () => new MediaResolveError("The request timed out.", 504),
      unreachable: () =>
        new MediaResolveError("Could not reach the host.", 502),
    },
  );
}

function discardResponse(response: IncomingMessage, signal: AbortSignal) {
  return discardSharedResponse(
    response,
    signal,
    () => new MediaResolveError("The request timed out.", 504),
  );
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
