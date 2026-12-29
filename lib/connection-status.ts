export type ConnectionState = "ok" | "slow" | "offline";

export const SLOW_PROBE_MS = 1_800;
export const SLOW_RTT_MS = 450;
export const SLOW_DOWNLINK_MBPS = 0.7;
export const PROBE_TIMEOUT_MS = 8_000;

export type ConnectionSample = {
  online: boolean;
  probeMs?: number | null;
  probeFailed?: boolean;
  probeTimedOut?: boolean;
  effectiveType?: string;
  rtt?: number;
  downlink?: number;
};

export function classifyConnection(sample: ConnectionSample): ConnectionState {
  if (!sample.online || sample.probeFailed) return "offline";
  if (sample.probeTimedOut) return "slow";
  if (typeof sample.probeMs === "number") {
    return sample.probeMs >= SLOW_PROBE_MS ? "slow" : "ok";
  }

  const type = sample.effectiveType;
  if (type === "slow-2g" || type === "2g") return "slow";
  if (typeof sample.rtt === "number" && sample.rtt >= SLOW_RTT_MS) return "slow";
  if (
    typeof sample.downlink === "number" &&
    sample.downlink > 0 &&
    sample.downlink < SLOW_DOWNLINK_MBPS
  ) {
    return "slow";
  }
  return "ok";
}

export function connectionMessage(state: ConnectionState) {
  if (state === "offline") {
    return "You're offline. Changes may not save until the connection returns.";
  }
  if (state === "slow") {
    return "Slow connection. Loading and saving may take longer.";
  }
  return null;
}

export function needsSlowConfirmation(sample: ConnectionSample) {
  if (sample.effectiveType === "slow-2g" || sample.effectiveType === "2g") {
    return false;
  }
  if (typeof sample.rtt === "number" && sample.rtt >= SLOW_RTT_MS) return false;
  if (
    typeof sample.downlink === "number" &&
    sample.downlink > 0 &&
    sample.downlink < SLOW_DOWNLINK_MBPS
  ) {
    return false;
  }
  return true;
}
