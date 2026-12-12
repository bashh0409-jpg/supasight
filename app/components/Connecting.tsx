"use client";

import { useEffect, useState } from "react";

type ConnectionStatus = "connecting" | "failed" | "connected";

export default function Connecting() {
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [visible, setVisible] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let connectedTimer: ReturnType<typeof setTimeout> | undefined;

    const checkConnection = async () => {
      setStatus("connecting");
      setVisible(true);

      try {
        const response = await fetch("/api/health", {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Connection check failed with status ${response.status}`);
        }

        if (!active) return;
        setStatus("connected");
        connectedTimer = setTimeout(() => setVisible(false), 1200);
      } catch {
        if (active && !controller.signal.aborted) {
          setStatus("failed");
        }
      }
    };

    const retryWhenOnline = () => setAttempt((current) => current + 1);
    const showOffline = () => {
      setVisible(true);
      setStatus("failed");
    };

    void checkConnection();
    window.addEventListener("online", retryWhenOnline);
    window.addEventListener("offline", showOffline);

    return () => {
      active = false;
      controller.abort();
      if (connectedTimer) clearTimeout(connectedTimer);
      window.removeEventListener("online", retryWhenOnline);
      window.removeEventListener("offline", showOffline);
    };
  }, [attempt]);

  if (!visible) return null;

  return (
    <div className="absolute bottom-20 left-1/2 flex w-fit -translate-x-1/2 items-center gap-2 rounded-xl p-2 px-4 text-xs font-semibold shadow-[0_0_16px_2px_rgba(0,0,0,0.35)]">
      {status === "connecting" && (
        <>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            className="animate-spin"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M12 2V6M12 18V22M6 12H2M22 12H18M19.0784 19.0784L16.25 16.25M19.0784 4.99994L16.25 7.82837M4.92157 19.0784L7.75 16.25M4.92157 4.99994L7.75 7.82837"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <p role="status" aria-live="polite">
            Trying to connect...
          </p>
        </>
      )}
      {status === "failed" && (
        <>
          <p role="status" aria-live="polite" className="text-red-400">
            Connection failed
          </p>
          <button
            type="button"
            className="rounded px-2 py-1 hover:bg-white/10"
            onClick={() => setAttempt((current) => current + 1)}
          >
            Retry
          </button>
        </>
      )}
      {status === "connected" && (
        <p role="status" aria-live="polite" className="text-green-500">
          Connected
        </p>
      )}
    </div>
  );
}
