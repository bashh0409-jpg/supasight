"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import { createClient } from "../../lib/supabase/client";

export type CanvasTabStatus = "checking" | "active" | "paused" | "error";

type CanvasTabGuardProps = {
  onStatusChange: (status: CanvasTabStatus) => void;
};

type CanvasTabClaimResult = {
  active_tab_id: string;
};

type CanvasTabStatusResult = {
  active_tab_id: string | null;
};

const CANVAS_TAB_HEARTBEAT_MS = 5_000;
const CANVAS_TAB_ID_SESSION_KEY = "supasight:canvas-tab-id";

function subscribeToNothing() {
  return () => {};
}

function getClientMountedSnapshot() {
  return true;
}

function getServerMountedSnapshot() {
  return false;
}

function getCanvasTabId() {
  const storedTabId = window.sessionStorage.getItem(CANVAS_TAB_ID_SESSION_KEY);
  if (
    storedTabId &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      storedTabId,
    )
  ) {
    return storedTabId;
  }

  const tabId = crypto.randomUUID();
  window.sessionStorage.setItem(CANVAS_TAB_ID_SESSION_KEY, tabId);
  return tabId;
}

function isCanvasTabClaimResult(value: unknown): value is CanvasTabClaimResult {
  return (
    typeof value === "object" &&
    value !== null &&
    "active_tab_id" in value &&
    typeof value.active_tab_id === "string"
  );
}

function isCanvasTabStatusResult(
  value: unknown,
): value is CanvasTabStatusResult {
  return (
    typeof value === "object" &&
    value !== null &&
    "active_tab_id" in value &&
    (typeof value.active_tab_id === "string" ||
      value.active_tab_id === null)
  );
}

function getErrorCode(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }
  return null;
}

function getLockErrorMessage(error: unknown) {
  if (["42883", "PGRST202"].includes(getErrorCode(error) ?? "")) {
    return "Canvas tab protection is not configured yet. Run the pending canvas tab lock migrations in your Supabase SQL Editor, then try again.";
  }
  return "Could not verify which canvas tab is active. Check your connection and try again.";
}

function isLockBroadcastMessage(
  value: unknown,
): value is { type: "canvas-tab-lock-changed"; tabId: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    value.type === "canvas-tab-lock-changed" &&
    "tabId" in value &&
    typeof value.tabId === "string"
  );
}

export default function CanvasTabGuard({
  onStatusChange,
}: CanvasTabGuardProps) {
  const [status, setStatus] = useState<CanvasTabStatus>("checking");
  const hasMounted = useSyncExternalStore(
    subscribeToNothing,
    getClientMountedSnapshot,
    getServerMountedSnapshot,
  );
  const [authResolved, setAuthResolved] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [authRetryKey, setAuthRetryKey] = useState(0);
  const [isResuming, setIsResuming] = useState(false);
  const statusRef = useRef(status);
  const userIdRef = useRef<string | null>(null);
  const authResolvedRef = useRef(false);
  const claimRef = useRef<(takeover: boolean) => Promise<void>>(
    async () => {},
  );
  const checkStatusRef = useRef<() => Promise<void>>(async () => {});
  const lastVerifiedStatusRef = useRef<"active" | "paused" | null>(null);
  const resumeButtonRef = useRef<HTMLButtonElement>(null);
  const retryButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);

  const updateStatus = useCallback(
    (nextStatus: CanvasTabStatus) => {
      statusRef.current = nextStatus;
      setStatus(nextStatus);
      onStatusChange(nextStatus);
    },
    [onStatusChange],
  );

  useEffect(() => {
    const client = createClient();
    let active = true;
    let authEventCount = 0;

    const applySession = (session: {
      user: { id: string };
    } | null) => {
      const nextUserId = session?.user.id ?? null;
      const accountChanged = userIdRef.current !== nextUserId;
      if (accountChanged || !authResolvedRef.current) {
        updateStatus(nextUserId ? "checking" : "active");
      }
      userIdRef.current = nextUserId;
      authResolvedRef.current = true;
      setAuthResolved(true);
      setErrorMessage(null);
      setUserId(nextUserId);
    };

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      authEventCount += 1;
      applySession(session);
    });

    const initialAuthEventCount = authEventCount;
    void client.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active || authEventCount !== initialAuthEventCount) return;
        if (error) {
          console.error("Could not check the canvas tab account:", error);
          authResolvedRef.current = false;
          setAuthResolved(false);
          setErrorMessage(
            "Could not verify your account session. Check your connection and try again.",
          );
          updateStatus("error");
          return;
        }
        applySession(data.session);
      })
      .catch((error: unknown) => {
        if (!active || authEventCount !== initialAuthEventCount) return;
        console.error("Could not check the canvas tab account:", error);
        authResolvedRef.current = false;
        setAuthResolved(false);
        setErrorMessage(
          "Could not verify your account session. Check your connection and try again.",
        );
        updateStatus("error");
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [authRetryKey, updateStatus]);

  useEffect(() => {
    if (!authResolved || !userId) return;

    const client = createClient();
    const tabId = getCanvasTabId();
    let active = true;
    let request: Promise<void> | null = null;
    const channel =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel(`supasight-canvas-tab-lock:${userId}`);

    const claim = async (takeover: boolean): Promise<void> => {
      if (!active) return;
      if (request) {
        const pendingRequest = request;
        await pendingRequest;
        if (takeover && active) return claim(true);
        return;
      }

      const currentRequest = (async () => {
        try {
          const { data, error } = await client.rpc("claim_canvas_tab", {
            p_tab_id: tabId,
            p_takeover: takeover,
          });
          if (error) throw error;

          const result = Array.isArray(data) ? data[0] : data;
          if (!isCanvasTabClaimResult(result)) {
            throw new Error("The canvas tab lock response was invalid.");
          }

          if (!active) return;
          setErrorMessage(null);
          const nextStatus =
            result.active_tab_id === tabId ? "active" : "paused";
          lastVerifiedStatusRef.current = nextStatus;
          const wasActive = statusRef.current === "active";
          updateStatus(nextStatus);
          if (nextStatus === "active" && !wasActive) {
            channel?.postMessage({
              type: "canvas-tab-lock-changed",
              tabId,
            });
          }
        } catch (error: unknown) {
          if (!active) return;
          console.error("Could not verify the active canvas tab:", error);
          setErrorMessage(getLockErrorMessage(error));
          updateStatus("error");
        }
      })();
      request = currentRequest;
      try {
        await currentRequest;
      } finally {
        if (request === currentRequest) request = null;
      }
    };

    const checkStatus = async (): Promise<void> => {
      if (!active || request) return;

      const currentRequest = (async () => {
        try {
          const { data, error } = await client.rpc(
            "get_canvas_tab_lock_status",
          );
          if (error) throw error;

          const result = Array.isArray(data) ? data[0] : data;
          if (!isCanvasTabStatusResult(result)) {
            throw new Error("The canvas tab status response was invalid.");
          }

          if (!active) return;
          setErrorMessage(null);
          const nextStatus =
            result.active_tab_id === tabId ? "active" : "paused";
          lastVerifiedStatusRef.current = nextStatus;
          const wasActive = statusRef.current === "active";
          updateStatus(nextStatus);
          if (nextStatus === "active" && !wasActive) {
            channel?.postMessage({
              type: "canvas-tab-lock-changed",
              tabId,
            });
          }
        } catch (error: unknown) {
          if (!active) return;
          console.error("Could not check the active canvas tab:", error);
          setErrorMessage(getLockErrorMessage(error));
          updateStatus("error");
        }
      })();
      request = currentRequest;
      try {
        await currentRequest;
      } finally {
        if (request === currentRequest) request = null;
      }
    };

    claimRef.current = claim;
    checkStatusRef.current = checkStatus;

    const refreshStatus = () => {
      if (statusRef.current === "active") {
        void claim(false);
      } else if (statusRef.current === "paused") {
        void checkStatus();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshStatus();
    };
    const handleBroadcast = (event: MessageEvent<unknown>) => {
      if (
        isLockBroadcastMessage(event.data) &&
        event.data.tabId !== tabId
      ) {
        refreshStatus();
      }
    };
    channel?.addEventListener("message", handleBroadcast);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const heartbeat = window.setInterval(
      refreshStatus,
      CANVAS_TAB_HEARTBEAT_MS,
    );
    void claim(false);

    return () => {
      active = false;
      window.clearInterval(heartbeat);
      channel?.removeEventListener("message", handleBroadcast);
      channel?.close();
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );
      claimRef.current = async () => {};
      checkStatusRef.current = async () => {};
    };
  }, [authResolved, userId, updateStatus]);

  useEffect(() => {
    if (status === "active") return;
    if (status === "paused") {
      resumeButtonRef.current?.focus();
    } else if (status === "error") {
      retryButtonRef.current?.focus();
    } else {
      dialogRef.current?.focus();
    }
  }, [status]);

  useEffect(() => {
    if (status === "active") return;

    const root = document.documentElement;
    const body = document.body;
    const previousRootOverflow = root.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    const previousRootOverscroll = root.style.overscrollBehavior;
    const previousBodyOverscroll = body.style.overscrollBehavior;

    root.style.overflow = "hidden";
    body.style.overflow = "hidden";
    root.style.overscrollBehavior = "none";
    body.style.overscrollBehavior = "none";

    const preventBackgroundScroll = (event: WheelEvent | TouchEvent) => {
      if (
        event.target instanceof Node &&
        dialogRef.current?.contains(event.target)
      ) {
        return;
      }
      event.preventDefault();
    };

    document.addEventListener("wheel", preventBackgroundScroll, {
      capture: true,
      passive: false,
    });
    document.addEventListener("touchmove", preventBackgroundScroll, {
      capture: true,
      passive: false,
    });

    return () => {
      root.style.overflow = previousRootOverflow;
      body.style.overflow = previousBodyOverflow;
      root.style.overscrollBehavior = previousRootOverscroll;
      body.style.overscrollBehavior = previousBodyOverscroll;
      document.removeEventListener("wheel", preventBackgroundScroll, true);
      document.removeEventListener(
        "touchmove",
        preventBackgroundScroll,
        true,
      );
    };
  }, [status]);

  function handleRetry() {
    setErrorMessage(null);
    if (authResolved) {
      updateStatus("checking");
      if (lastVerifiedStatusRef.current === "paused") {
        void checkStatusRef.current();
      } else {
        void claimRef.current(false);
      }
    } else {
      authResolvedRef.current = false;
      updateStatus("checking");
      setAuthRetryKey((current) => current + 1);
    }
  }

  async function handleResume() {
    if (isResuming) return;
    setIsResuming(true);
    try {
      await claimRef.current(true);
    } finally {
      setIsResuming(false);
    }
  }

  function handleDialogKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event.key !== "Tab") return;

    const focusable = event.currentTarget.querySelectorAll<HTMLElement>(
      "button:not(:disabled)",
    );
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (
      event.shiftKey &&
      (document.activeElement === first ||
        !event.currentTarget.contains(document.activeElement))
    ) {
      event.preventDefault();
      last.focus();
    } else if (
      !event.shiftKey &&
      (document.activeElement === last ||
        !event.currentTarget.contains(document.activeElement))
    ) {
      event.preventDefault();
      first.focus();
    }
  }

  if (
    !hasMounted ||
    status === "active" ||
    typeof document === "undefined"
  ) {
    return null;
  }

  if (status === "checking") {
    return createPortal(
      <div
        aria-hidden="true"
        className="fixed inset-0 z-[1000] bg-transparent"
      />,
      document.body,
    );
  }

  return createPortal(
    <div
      className="modal-backdrop fixed inset-0 z-[1000] flex items-center justify-center bg-white/30 p-4 backdrop-blur-lg modal-backdrop-enter"
      onKeyDownCapture={handleDialogKeyDown}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="canvas-tab-guard-title"
        aria-describedby="canvas-tab-guard-description"
        tabIndex={-1}
        className="modal-dialog w-full max-w-62  rounded-xl border border-black/10 bg-white p-1 text-xs font-medium text-black shadow-xl"
      >
        {status === "paused" ? (
          <button
            ref={resumeButtonRef}
            type="button"
            onClick={() => void handleResume()}
            disabled={isResuming}
            className="mt- h-9 w-full rounded-lg bg-black px-3 text-xs font-semibold text-white hover:bg-black/80 disabled:cursor-wait disabled:opacity-60"
          >
            {isResuming ? "Resuming…" : "Resume In This Tab"}
          </button>
        ) : status === "error" ? (
          <button
            ref={retryButtonRef}
            type="button"
            onClick={handleRetry}
            className=" h-9 w-full rounded-md bg-black px-3 text-xs font-semibold text-white hover:bg-black/80"
          >
            Try again
          </button>
        ) : null}
      </section>
    </div>,
    document.body,
  );
}
