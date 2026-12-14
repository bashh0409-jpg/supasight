"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { createPortal } from "react-dom";
import AnimatedModal from "../components/AnimatedModal";
import { useNotifications } from "../components/NotificationProvider";

export default function NotificationPanel() {
  const { notifications, dismiss } = useNotifications();
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [openedNotification, setOpenedNotification] = useState<{
    id: number;
    title: string;
    message: string;
  } | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [fadeEdges, setFadeEdges] = useState({ top: false, bottom: false });
  const oldestFirst = [...notifications].sort(
    (first, second) => first.id - second.id,
  );

  const isCompact = oldestFirst.length > 5;
  const visibleNotifications =
    isCompact && !isExpanded ? oldestFirst.slice(-5) : oldestFirst;

  useEffect(() => {
    const scrollContainer = scrollContainerRef.current;
    if (!scrollContainer) return;

    const updateFadeEdges = () => {
      const hasOverflow =
        scrollContainer.scrollHeight > scrollContainer.clientHeight + 1;
      const top = hasOverflow && scrollContainer.scrollTop > 1;
      const bottom =
        hasOverflow &&
        scrollContainer.scrollTop + scrollContainer.clientHeight <
          scrollContainer.scrollHeight - 1;

      setFadeEdges((current) =>
        current.top === top && current.bottom === bottom
          ? current
          : { top, bottom },
      );
    };

    updateFadeEdges();
    scrollContainer.addEventListener("scroll", updateFadeEdges, {
      passive: true,
    });
    window.addEventListener("resize", updateFadeEdges);

    return () => {
      scrollContainer.removeEventListener("scroll", updateFadeEdges);
      window.removeEventListener("resize", updateFadeEdges);
    };
  }, [isExpanded, oldestFirst.length, visibleNotifications.length]);

  if (oldestFirst.length === 0) return null;

  return (
    <>
      <div className="mt-auto flex flex-col">
        <div className="relative">
          <div
            ref={scrollContainerRef}
            role="region"
            aria-label="Notifications"
            tabIndex={0}
            className="notification-scroll flex max-h-[60vh] flex-col overflow-y-auto overscroll-contain"
          >
            <div
              className="flex mt-6 flex-col"
              aria-live="polite"
              aria-relevant="additions text"
              id="notification-stack"
            >
              {visibleNotifications.map((notification, index) => (
                <div
                  key={notification.id}
                  style={{
                    position: "relative",
                    marginTop: index === 0 ? 0 : "-1.5rem",
                    zIndex:
                      hoveredId === notification.id
                        ? visibleNotifications.length + 1
                        : index + 1,
                    transform:
                      hoveredId === notification.id
                        ? "translateY(-0.5rem)"
                        : undefined,
                    transition: "transform 160ms ease",
                  }}
                  onMouseEnter={() => setHoveredId(notification.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className="flex shadow-md px-2 bg-white mt-auto border p-1 rounded-xl border-black/10 flex-col mb-2 gap-1"
                >
                  <button
                    type="button"
                    aria-label={`Read notification: ${notification.title}`}
                    onClick={() => setOpenedNotification(notification)}
                    className="flex w-fit max-w-full flex-col text-left"
                  >
                    <h2 className=" text-xs  font-semibold leading-tight">
                      {notification.title}
                    </h2>
                    <p
                      role="status"
                      aria-atomic="true"
                      className=" text-xs font-semibold leading-tight mute"
                    >
                      {notification.message}
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label={`Dismiss notification: ${notification.title}`}
                    onClick={() => dismiss(notification.id)}
                    className="w-4 bg-[#D9D9D9] h-4 flex items-center justify-center rounded-sm mute absolute right-1"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
          {fadeEdges.top && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 z-[100] h-5 bg-gradient-to-b from-white to-transparent"
            />
          )}
          {fadeEdges.bottom && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-[100] h-5 bg-gradient-to-t from-white to-transparent"
            />
          )}
        </div>
        {isCompact && (
          <button
            type="button"
            aria-controls="notification-stack"
            aria-expanded={isExpanded}
            onClick={() => {
              setIsExpanded((expanded) => !expanded);
              setHoveredId(null);
            }}
            className="self-end rounded capitalize px-2 py-1 text-[10px] font-semibold text-black/50 transition hover:bg-black/5 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/30"
          >
            {isExpanded
              ? "Show fewer"
              : `+${oldestFirst.length - visibleNotifications.length} more`}
          </button>
        )}
      </div>
      {openedNotification && (
        typeof document !== "undefined" &&
        createPortal(
          <AnimatedModal onClose={() => setOpenedNotification(null)}>
            {(requestClose, isClosing) => (
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby={`notification-title-${openedNotification.id}`}
                className="modal-dialog max-h-[85vh] w-full max-w-72 overflow-y-auto rounded-2xl border border-black/10 bg-white p-2 text-xs font-medium text-black shadow-xl"
              >
                <h2
                  id={`notification-title-${openedNotification.id}`}
                  className="my-2 px-2 text-xs font-semibold leading-tight"
                >
                  {openedNotification.title}
                </h2>
                <p className="my-2 max-h-[55vh] min-h-0 overflow-y-auto px-2 text-xs whitespace-pre-wrap break-words font-semibold leading-tight text-black/50">
                  {openedNotification.message}
                </p>

                <div className="mt-2 flex w-full justify-between gap-1 pt-2">
                  <button
                    type="button"
                    onClick={requestClose}
                    disabled={isClosing}
                    className="h-7 w-full font-semibold rounded bg-black/10 px-2 text-xs font-medium text-black/60 hover:bg-black/20 hover:text-black"
                  >
                    Close
                  </button>
                </div>
              </section>
            )}
          </AnimatedModal>,
          document.body,
        )
      )}
    </>
  );
}
