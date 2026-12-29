"use client";

import Link from "next/link";
import type { BillingPlan } from "@/lib/billing/plans";

const actionButtonClass =
  "mt-2 w-fit cursor-pointer rounded-md bg-black p-1 px-2 text-xs font-semibold text-white hover:opacity-60";

export type CreditsLimitStatus = {
  plan: BillingPlan;
  remainingCredits: number;
  monthlyAllowance: number;
  periodEndsAt: string;
  canBuyTopups: boolean;
  checkoutConfigured?: boolean;
};

export function creditsAreLow(
  remainingCredits: number,
  monthlyAllowance?: number | null,
) {
  if (remainingCredits <= 0) return true;
  const allowance =
    typeof monthlyAllowance === "number" && monthlyAllowance > 0
      ? monthlyAllowance
      : remainingCredits;
  return remainingCredits <= Math.max(5, Math.ceil(allowance * 0.1));
}

function formatCreditReset(periodEndsAt: string) {
  const date = new Date(periodEndsAt);
  if (Number.isNaN(date.getTime())) return null;
  const month = date.toLocaleString("en-GB", { month: "long" });
  const minutes = date.getMinutes().toString().padStart(2, "0");
  return `${date.getDate()} ${month} ${date.getFullYear()} at ${date.getHours()}:${minutes}`;
}

function upgradeActions(status: CreditsLimitStatus) {
  if (status.plan === "free") {
    return [
      { product: "pro-monthly" as const, label: "Upgrade to Pro" },
      { product: "studio-monthly" as const, label: "Upgrade to Studio" },
    ];
  }
  if (status.plan === "pro") {
    return [{ product: "studio-monthly" as const, label: "Upgrade to Studio" }];
  }
  if (status.canBuyTopups) {
    return [{ product: "credits-500" as const, label: "Buy 500 credits" }];
  }
  return [];
}

export default function CreditsLimitNotice({
  status,
}: {
  status: CreditsLimitStatus;
}) {
  const resetAt = formatCreditReset(status.periodEndsAt);
  const actions = upgradeActions(status);
  const outOfCredits = status.remainingCredits <= 0;
  const upgradeHint =
    status.plan === "free"
      ? "Upgrade to Pro or Studio"
      : status.plan === "pro"
        ? "Upgrade to Studio"
        : "Buy more credits";
  const resetHint = resetAt
    ? ` or wait until your credits reset on ${resetAt}.`
    : ".";
  const title = outOfCredits ? "Credit limit" : "AI credits";
  const message = outOfCredits
    ? `You've reached your monthly credit limit. ${upgradeHint}${resetHint}`
    : `Your AI credits are running low. ${status.remainingCredits.toLocaleString("en-US")} left. ${upgradeHint}${resetHint}`;

  return (
    <div
      role="status"
      className="flex w-full flex-col gap-1 rounded-xl border border-black/10 bg-white py-2 px-2 text-black shadow-md"
    >
      <div className="flex w-full max-w-full flex-col">
        <h3 className="mb-1 text-xs font-semibold capitalize leading-tight">{title}</h3>
        <p className="text-xs font-semibold leading-tight mute">{message}</p>
        {actions.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {actions.map((action) =>
              status.checkoutConfigured === false ? (
                <Link
                  key={action.product}
                  href="/pricing"
                  className={actionButtonClass}
                >
                  {action.label}
                </Link>
              ) : (
                <form
                  key={action.product}
                  action="/api/billing/checkout"
                  method="get"
                >
                  <input type="hidden" name="product" value={action.product} />
                  <button type="submit" className={actionButtonClass}>
                    {action.label}
                  </button>
                </form>
              ),
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
