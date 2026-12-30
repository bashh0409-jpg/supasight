"use client";

import { useState } from "react";
import { AsteriskIcon } from "lucide-react";
import { useNotifications } from "../components/NotificationProvider";
import type { ClientBillingStatus } from "../components/sidebar/use-billing-status";
import { formatStorageBytes } from "@/lib/billing/plans";
import { formatDate } from "@/lib/format-date";

const NOTIFICATION_TITLE = "Tokens and Storage";

function getUsageMessage(status: ClientBillingStatus) {
  const remaining = status.remainingCredits.toLocaleString("en-US");
  const topups =
    status.extraCredits > 0
      ? `, including ${status.extraCredits.toLocaleString("en-US")} from top-ups`
      : "";
  const resetDate = formatDate(status.periodEndsAt, { fallback: "" });
  const reset = resetDate ? ` Monthly tokens reset on ${resetDate}.` : "";
  return `You have ${remaining} ${status.remainingCredits === 1 ? "token" : "tokens"} left${topups}.${reset} You are using ${formatStorageBytes(status.storageBytes)} of ${formatStorageBytes(status.storageLimitBytes)} storage.`;
}

export default function CreditsButton() {
  const { notifications, notify, dismiss } = useNotifications();
  const [isPending, setIsPending] = useState(false);

  async function showCredits() {
    setIsPending(true);
    let message = "Could not load your tokens and storage. Please try again.";
    let failed = true;
    try {
      const response = await fetch("/api/billing/status", { cache: "no-store" });
      const body = (await response.json()) as ClientBillingStatus & {
        error?: string;
      };
      if (response.ok) {
        message = getUsageMessage(body);
        failed = false;
      } else if (body.error) {
        message = body.error;
      }
    } catch (error) {
      console.error("Could not load credits and storage:", error);
    }

    // Replace the last usage notification instead of stacking another one.
    for (const notification of notifications) {
      if (notification.title === NOTIFICATION_TITLE) dismiss(notification.id);
    }
    notify(NOTIFICATION_TITLE, message, failed ? "error" : "info");
    setIsPending(false);
  }

  return (
    <button
      type="button"
      aria-label="Show tokens and storage"
      title="Show tokens and storage"
      disabled={isPending}
      onClick={() => void showCredits()}
      className="flex h-7 items-center justify-center rounded-md p-1 text-xs transition hover:bg-black/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40 disabled:opacity-50"
    >
      <AsteriskIcon size={18} aria-hidden="true" />
    </button>
  );
}
