"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { createPortal } from "react-dom";
import AnimatedModal from "../components/AnimatedModal";
import { useNotifications } from "../components/NotificationProvider";
import {
  dismissFeatureAnnouncement,
  getFeatureAnnouncements,
  type FeatureAnnouncement,
} from "./announcement-actions";

type PanelNotification =
  | {
      key: string;
      id: number;
      title: string;
      message: string;
      source: "local";
    }
  | {
      key: string;
      id: string;
      title: string;
      message: string;
      source: "announcement";
    };

export default function NotificationPanel() {
  const { notifications, dismiss } = useNotifications();
  const [announcements, setAnnouncements] = useState<FeatureAnnouncement[]>([]);
  const [announcementError, setAnnouncementError] = useState<string | null>(
    null,
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [openedNotification, setOpenedNotification] =
    useState<PanelNotification | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [fadeEdges, setFadeEdges] = useState({ top: false, bottom: false });

  useEffect(() => {
    let active = true;
    void getFeatureAnnouncements()
      .then((result) => {
        if (!active) return;
        if (result.error) {
          setAnnouncementError(result.error);
          return;
        }
        setAnnouncements(result.announcements);
      })
      .catch((error: unknown) => {
        console.error("Could not load feature announcements:", error);
        if (active) {
          setAnnouncementError("Could not load announcements. Please try again.");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const panelNotifications: PanelNotification[] = [
    ...announcements
      .slice()
      .sort((first, second) =>
        first.created_at.localeCompare(second.created_at),
      )
      .map((announcement) => ({
        key: `announcement:${announcement.id}`,
        id: announcement.id,
        title: announcement.title,
        message: announcement.message,
        source: "announcement" as const,
      })),
    ...notifications
      .slice()
      .sort((first, second) => first.id - second.id)
      .map((notification) => ({
        key: `local:${notification.id}`,
        id: notification.id,
        title: notification.title,
        message: notification.message,
        source: "local" as const,
      })),
  ];

  const isCompact = panelNotifications.length > 5;
  const visibleNotifications =
    isCompact && !isExpanded ? panelNotifications.slice(-5) : panelNotifications;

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
  }, [isExpanded, panelNotifications.length, visibleNotifications.length]);

  async function handleDismiss(notification: PanelNotification) {
    if (notification.source === "local") {
      dismiss(notification.id);
      return;
    }

    try {
      const result = await dismissFeatureAnnouncement(notification.id);
      if (result.error) {
        setAnnouncementError(result.error);
        return;
      }
      setAnnouncements((current) =>
        current.filter((announcement) => announcement.id !== notification.id),
      );
    } catch (error) {
      console.error("Could not dismiss feature announcement:", error);
      setAnnouncementError("Could not dismiss announcement. Please try again.");
    }
  }

  if (panelNotifications.length === 0 && !announcementError) {
    return null;
  }

  return (
    <>
      <div className="mt-auto flex flex-col">
        {announcementError && (
          <p role="alert" className="mb-2 font-semibold text-[10px] leading-4 text-red-600">
            {announcementError}
          </p>
        )}

        {panelNotifications.length > 0 && (
          <div className="relative">
            <div
              ref={scrollContainerRef}
              role="region"
              aria-label="Notifications"
              tabIndex={0}
              className="notification-scroll flex max-h-[60vh] flex-col overflow-y-auto overscroll-contain"
            >
              <div
                className="flex flex-col pt-2"
                aria-live="polite"
                aria-relevant="additions text"
                id="notification-stack"
              >
                {visibleNotifications.map((notification, index) => (
                  <div
                    key={notification.key}
                    style={{
                      position: "relative",
                      marginTop: index === 0 ? 0 : "-1.5rem",
                      zIndex:
                        hoveredId === notification.key
                          ? visibleNotifications.length + 1
                          : index + 1,
                      transform:
                        hoveredId === notification.key
                          ? "translateY(-0.5rem)"
                          : undefined,
                      transition: "transform 160ms ease",
                    }}
                    onMouseEnter={() => setHoveredId(notification.key)}
                    onMouseLeave={() => setHoveredId(null)}
                    className="mb-2 mt-auto flex flex-col gap-1 rounded-xl border border-black/10 bg-white p-1 px-2 shadow-md"
                  >
                    <button
                      type="button"
                      aria-label={`Read notification: ${notification.title}`}
                      onClick={() => setOpenedNotification(notification)}
                      className="flex w-fit max-w-full flex-col text-left"
                    >
                      <h3 className="text-xs mb-1 font-semibold leading-tight">
                        {notification.title}
                      </h3>
                      <p className="text-xs font-semibold line-clamp-10 leading-tight mute">
                        {notification.message}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Dismiss notification: ${notification.title}`}
                      onClick={() => void handleDismiss(notification)}
                      className="absolute right-1 flex h-4 w-4 items-center justify-center rounded-sm bg-[#D9D9D9] mute"
                    >
                      <X size={13} aria-hidden="true" />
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
        )}

        {isCompact && (
          <button
            type="button"
            aria-controls="notification-stack"
            aria-expanded={isExpanded}
            onClick={() => {
              setIsExpanded((expanded) => !expanded);
              setHoveredId(null);
            }}
            className="self-end rounded px-2 py-1 text-[10px] font-semibold capitalize text-black/50 transition hover:bg-black/5 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/30"
          >
            {isExpanded
              ? "Show fewer"
              : `+${panelNotifications.length - visibleNotifications.length} more`}
          </button>
        )}
      </div>

      {openedNotification &&
        typeof document !== "undefined" &&
        createPortal(
          <AnimatedModal onClose={() => setOpenedNotification(null)}>
            {(requestClose, isClosing) => (
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby={`notification-title-${openedNotification.key}`}
                className="modal-dialog max-h-[85vh] w-full max-w-72 overflow-y-auto rounded-2xl border border-black/10 bg-white p-2 text-xs font-medium text-black shadow-xl"
              >
                <h2
                  id={`notification-title-${openedNotification.key}`}
                  className="my-2 px-2 text-xs font-semibold leading-tight"
                >
                  {openedNotification.title}
                </h2>
                <p className="my-2 max-h-[55vh] min-h-0 overflow-y-auto whitespace-pre-wrap break-words px-2 text-xs font-semibold leading-tight text-black/50">
                  {openedNotification.message}
                </p>

                <div className="mt-2 flex w-full justify-between gap-1 pt-2">
                  <button
                    type="button"
                    onClick={requestClose}
                    disabled={isClosing}
                    className="h-7 w-full rounded bg-black/10 px-2 text-xs font-semibold text-black/60 hover:bg-black/20 hover:text-black"
                  >
                    Close
                  </button>
                </div>
              </section>
            )}
          </AnimatedModal>,
          document.body,
        )}
    </>
  );
}
