"use client";

import { useEffect } from "react";

type CanvasTabMessageType = "hello" | "presence" | "leave";

type CanvasTabMessage = {
  type: CanvasTabMessageType;
  tabId: string;
};

const CANVAS_TAB_HEARTBEAT_MS = 2_500;
const CANVAS_TAB_STALE_MS = 7_500;

function isCanvasTabMessage(value: unknown): value is CanvasTabMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    typeof value.type === "string" &&
    ["hello", "presence", "leave"].includes(value.type) &&
    "tabId" in value &&
    typeof value.tabId === "string"
  );
}

export default function CanvasTabWarning({
  projectId,
  onDuplicateChange,
}: {
  projectId: string | null;
  onDuplicateChange: (hasOtherTabOpen: boolean) => void;
}) {
  useEffect(() => {
    if (!projectId || typeof BroadcastChannel === "undefined") {
      onDuplicateChange(false);
      return;
    }

    const tabId = crypto.randomUUID();
    const channel = new BroadcastChannel(
      `supasight-canvas-project:${projectId}`,
    );
    const peers = new Map<string, number>();
    let active = true;

    const announce = (type: CanvasTabMessageType) => {
      channel.postMessage({ type, tabId } satisfies CanvasTabMessage);
    };

    const updatePeers = () => {
      const staleBefore = Date.now() - CANVAS_TAB_STALE_MS;
      for (const [peerId, lastSeen] of peers) {
        if (lastSeen < staleBefore) peers.delete(peerId);
      }
      if (active) onDuplicateChange(peers.size > 0);
    };

    const handleMessage = (event: MessageEvent<unknown>) => {
      if (!isCanvasTabMessage(event.data) || event.data.tabId === tabId) {
        return;
      }

      if (event.data.type === "leave") {
        peers.delete(event.data.tabId);
      } else {
        peers.set(event.data.tabId, Date.now());
        if (event.data.type === "hello") announce("presence");
      }
      updatePeers();
    };

    channel.addEventListener("message", handleMessage);
    announce("hello");
    const heartbeat = window.setInterval(() => {
      announce("presence");
      updatePeers();
    }, CANVAS_TAB_HEARTBEAT_MS);

    return () => {
      active = false;
      window.clearInterval(heartbeat);
      announce("leave");
      channel.removeEventListener("message", handleMessage);
      channel.close();
    };
  }, [onDuplicateChange, projectId]);

  return null;
}
