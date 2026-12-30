"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  playNotificationSound,
  unlockNotificationSound,
  type NotificationKind,
} from "@/lib/notification-sound";

type Notification = {
  id: number;
  title: string;
  message: string;
};

type NotificationContextValue = {
  notifications: Notification[];
  notify: (title: string, message: string, kind?: NotificationKind) => void;
  dismiss: (id: number) => void;
};

const NotificationContext = createContext<NotificationContextValue | null>(
  null,
);

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotifications must be used within NotificationProvider.");
  }
  return context;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const nextId = useRef(0);

  useEffect(() => {
    const unlock = () => void unlockNotificationSound();
    window.addEventListener("pointerup", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerup", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const dismiss = useCallback((id: number) => {
    setNotifications((current) =>
      current.filter((notification) => notification.id !== id),
    );
  }, []);

  const notify = useCallback(
    (title: string, message: string, kind: NotificationKind = "info") => {
      const trimmedTitle = title.trim();
      const trimmedMessage = message.trim();
      if (!trimmedTitle || !trimmedMessage) return;

      const id = ++nextId.current;
      setNotifications((current) => [
        { id, title: trimmedTitle, message: trimmedMessage },
        ...current,
      ]);
      playNotificationSound(kind);
    },
    [],
  );

  const contextValue = useMemo(
    () => ({ notifications, notify, dismiss }),
    [notifications, notify, dismiss],
  );

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
    </NotificationContext.Provider>
  );
}
