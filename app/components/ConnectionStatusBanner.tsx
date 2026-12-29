"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import {
  classifyConnection,
  connectionMessage,
  needsSlowConfirmation,
  PROBE_TIMEOUT_MS,
  type ConnectionSample,
  type ConnectionState,
} from "@/lib/connection-status";

type NetworkInformation = EventTarget & {
  effectiveType?: string;
  rtt?: number;
  downlink?: number;
};

const PROBE_INTERVAL_OK_MS = 15_000;
const PROBE_INTERVAL_SLOW_MS = 5_000;
const FIRST_PROBE_DELAY_MS = 1_500;

function readNetworkHint(): Pick<
  ConnectionSample,
  "online" | "effectiveType" | "rtt" | "downlink"
> {
  const connection = (
    navigator as Navigator & { connection?: NetworkInformation }
  ).connection;
  return {
    online: navigator.onLine,
    effectiveType: connection?.effectiveType,
    rtt: connection?.rtt,
    downlink: connection?.downlink,
  };
}

async function probeHealth(): Promise<
  Pick<ConnectionSample, "probeMs" | "probeFailed" | "probeTimedOut">
> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  const started = performance.now();
  try {
    await fetch("/api/health", {
      cache: "no-store",
      signal: controller.signal,
    });
    return {
      probeMs: performance.now() - started,
      probeFailed: false,
      probeTimedOut: false,
    };
  } catch {
    const probeMs = performance.now() - started;
    if (controller.signal.aborted) {
      return { probeMs, probeFailed: false, probeTimedOut: true };
    }
    return { probeMs, probeFailed: true, probeTimedOut: false };
  } finally {
    window.clearTimeout(timeout);
  }
}

export default function ConnectionStatusBanner() {
  const [state, setState] = useState<ConnectionState>("ok");

  useEffect(() => {
    let active = true;
    let slowHits = 0;
    let timer = 0;
    let probing = false;

    const applyState = (next: ConnectionState) => {
      if (active) setState(next);
    };

    const schedule = (delay: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void runCheck();
      }, delay);
    };

    const runCheck = async () => {
      if (!active || probing || document.hidden) {
        schedule(PROBE_INTERVAL_OK_MS);
        return;
      }

      probing = true;
      const hint = readNetworkHint();
      if (!hint.online) {
        slowHits = 0;
        applyState("offline");
        probing = false;
        schedule(PROBE_INTERVAL_SLOW_MS);
        return;
      }

      const probe = await probeHealth();
      if (!active) return;

      const sample = { ...readNetworkHint(), ...probe };
      const next = classifyConnection(sample);
      if (next === "slow" && needsSlowConfirmation(sample)) {
        slowHits += 1;
        if (slowHits >= 2) applyState("slow");
      } else {
        slowHits = next === "slow" ? 2 : 0;
        applyState(next);
      }

      probing = false;
      schedule(next === "ok" ? PROBE_INTERVAL_OK_MS : PROBE_INTERVAL_SLOW_MS);
    };

    const applyHint = () => {
      const next = classifyConnection(readNetworkHint());
      if (next !== "ok") {
        slowHits = next === "slow" ? 2 : 0;
        applyState(next);
      }
    };
    const handleOnline = () => {
      applyHint();
      void runCheck();
    };
    const handleOffline = () => {
      slowHits = 0;
      applyState("offline");
      schedule(PROBE_INTERVAL_SLOW_MS);
    };
    const handleVisibility = () => {
      if (!document.hidden) void runCheck();
    };
    const connection = (
      navigator as Navigator & { connection?: NetworkInformation }
    ).connection;

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibility);
    connection?.addEventListener("change", handleOnline);

    applyHint();
    schedule(FIRST_PROBE_DELAY_MS);

    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
      connection?.removeEventListener("change", handleOnline);
    };
  }, []);

  const message = connectionMessage(state);
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-2 z-[80] flex max-w-[min(28rem,calc(100vw-1.5rem))] -translate-x-1/2 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs font-semibold text-amber-950 shadow-lg"
    >
      <WifiOff size={14} aria-hidden="true" className="shrink-0" />
      <p>{message}</p>
    </div>
  );
}
