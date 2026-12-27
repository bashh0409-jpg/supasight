import { lookup } from "node:dns/promises";
import type { IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";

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

export function hostnameForIpCheck(hostname: string) {
  return hostname.startsWith("[") && hostname.endsWith("]")
    ? hostname.slice(1, -1)
    : hostname;
}

function ipv4ToNumber(address: string) {
  return (
    address
      .split(".")
      .reduce((value, octet) => (value << 8) | Number(octet), 0) >>> 0
  );
}

export function isPublicIpv4(address: string) {
  if (isIP(address) !== 4) return false;
  const value = ipv4ToNumber(address);
  return !BLOCKED_IPV4_RANGES.some(([network, prefix]) => {
    const mask = (0xffffffff << (32 - prefix)) >>> 0;
    return (value & mask) >>> 0 === network;
  });
}

export type PublicIpv4ResolveErrors = {
  timeout: () => Error;
  notPublicLiteral: () => Error;
  ipv6: () => Error;
  resolveFailed: () => Error;
  notPublicResolved: () => Error;
  isOwnError: (error: unknown) => boolean;
};

function raceWithAbort<T>(
  promise: Promise<T>,
  signal: AbortSignal,
  timeoutError: () => Error,
) {
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) {
      reject(timeoutError());
      return;
    }
    const onAbort = () => {
      signal.removeEventListener("abort", onAbort);
      reject(timeoutError());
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

export async function resolvePublicIpv4(
  hostname: string,
  signal: AbortSignal,
  errors: PublicIpv4ResolveErrors,
) {
  const addressHost = hostnameForIpCheck(hostname);
  if (isIP(addressHost) === 4) {
    if (!isPublicIpv4(addressHost)) {
      throw errors.notPublicLiteral();
    }
    return addressHost;
  }
  if (isIP(addressHost) === 6) {
    throw errors.ipv6();
  }

  let addresses: { address: string; family: number }[];
  try {
    addresses = await raceWithAbort(
      lookup(hostname, { all: true, verbatim: true }),
      signal,
      errors.timeout,
    );
  } catch (error) {
    if (errors.isOwnError(error)) throw error;
    throw errors.resolveFailed();
  }

  const ipv4Addresses = addresses.filter((address) => address.family === 4);
  if (
    ipv4Addresses.length === 0 ||
    ipv4Addresses.some((address) => !isPublicIpv4(address.address))
  ) {
    throw errors.notPublicResolved();
  }

  return ipv4Addresses[0].address;
}

export type PinnedHttpsRequestErrors = {
  timeout: () => Error;
  unreachable: () => Error;
  stalled?: () => Error;
};

export function requestPinnedHttps(
  url: URL,
  address: string,
  signal: AbortSignal,
  headers: Record<string, string>,
  errors: PinnedHttpsRequestErrors,
  stallTimeoutMs?: number,
  onRequestError?: (
    error: Error,
    state: { stalled: boolean; aborted: boolean },
  ) => void,
): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const request = httpsRequest(
      url,
      {
        method: "GET",
        signal,
        headers,
        lookup: (_hostname, options, callback) =>
          options.all
            ? callback(null, [{ address, family: 4 }])
            : callback(null, address, 4),
      },
      (response) => {
        if (stallTimeoutMs != null) {
          const clearStallTimer = () => request.setTimeout(0);
          response.once("end", clearStallTimer);
          response.once("close", clearStallTimer);
        }
        resolve(response);
      },
    );

    let stalled = false;
    if (stallTimeoutMs != null) {
      request.setTimeout(stallTimeoutMs, () => {
        stalled = true;
        request.destroy();
      });
    }
    request.once("error", (error) => {
      const aborted = signal.aborted;
      reject(
        stalled && errors.stalled
          ? errors.stalled()
          : aborted
            ? errors.timeout()
            : errors.unreachable(),
      );
      onRequestError?.(error, { stalled, aborted });
    });
    request.end();
  });
}

export function discardResponse(
  response: IncomingMessage,
  signal: AbortSignal,
  timeoutError: () => Error,
) {
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => signal.removeEventListener("abort", onAbort);
    const onAbort = () => {
      cleanup();
      response.destroy();
      reject(timeoutError());
    };
    response.once("end", () => {
      cleanup();
      resolve();
    });
    response.once("error", (error) => {
      cleanup();
      reject(signal.aborted ? timeoutError() : error);
    });
    signal.addEventListener("abort", onAbort, { once: true });
    if (signal.aborted) onAbort();
    response.resume();
  });
}
