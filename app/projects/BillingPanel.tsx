"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BILLING_PLAN_DEFINITIONS,
  BILLING_TOPUPS,
  formatStorageBytes,
  type BillingPlan,
} from "@/lib/billing/plans";

type BillingStatusResponse = {
  plan: BillingPlan;
  remainingCredits: number;
  monthlyAllowance: number;
  extraCredits: number;
  projectCount: number;
  projectLimit: number | null;
  storageBytes: number;
  storageLimitBytes: number;
  periodEndsAt: string;
  canBuyTopups: boolean;
  checkoutConfigured: boolean;
  products: string[];
  error?: string;
};

export default function BillingPanel() {
  const [status, setStatus] = useState<BillingStatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/billing/status", { cache: "no-store" })
      .then(async (response) => {
        const body = (await response.json()) as BillingStatusResponse;
        if (!response.ok) {
          throw new Error(body.error || "Could not load billing.");
        }
        if (!cancelled) setStatus(body);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load billing.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <p role="alert" className="mt-3 text-sm text-red-700">
        {error}
      </p>
    );
  }

  if (!status) {
    return <p className="mt-3 text-sm text-black/50">Loading billing…</p>;
  }

  const plan = BILLING_PLAN_DEFINITIONS[status.plan];
  const periodEnd = new Date(status.periodEndsAt);

  return (
    <div className="mt-3 flex flex-col gap-4">
      <div className="rounded-xl bg-black/5 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-black/45">
          Current plan
        </p>
        <p className="mt-1 text-lg font-semibold">{plan.name}</p>
        <p className="mt-2 text-sm text-black/60">
          {status.remainingCredits} credits left
          {status.extraCredits > 0
            ? ` · ${status.extraCredits} top-up credits`
            : ""}
        </p>
        <p className="text-sm text-black/60">
          {status.projectCount}
          {status.projectLimit === null
            ? " projects"
            : ` / ${status.projectLimit} projects`}
        </p>
        <p className="text-sm text-black/60">
          {formatStorageBytes(status.storageBytes)} /{" "}
          {formatStorageBytes(status.storageLimitBytes)} storage
        </p>
        {!Number.isNaN(periodEnd.getTime()) && (
          <p className="mt-2 text-xs text-black/45">
            Monthly credits reset on{" "}
            {periodEnd.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
            .
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {status.plan !== "pro" && (
          <form action="/api/billing/checkout" method="get">
            <input type="hidden" name="product" value="pro-monthly" />
            <button
              type="submit"
              className="inline-flex h-8 items-center rounded-md bg-black px-3 text-xs font-semibold text-white hover:bg-black/80"
            >
              Upgrade to Pro
            </button>
          </form>
        )}
        {status.plan !== "studio" && (
          <form action="/api/billing/checkout" method="get">
            <input type="hidden" name="product" value="studio-monthly" />
            <button
              type="submit"
              className="inline-flex h-8 items-center rounded-md bg-black/10 px-3 text-xs font-semibold text-black hover:bg-black/15"
            >
              Upgrade to Studio
            </button>
          </form>
        )}
        <Link
          href="/pricing"
          className="inline-flex h-8 items-center rounded-md bg-black/10 px-3 text-xs font-semibold text-black hover:bg-black/15"
        >
          View plans
        </Link>
        {status.plan !== "free" && (
          <form action="/api/billing/portal" method="get">
            <button
              type="submit"
              className="inline-flex h-8 items-center rounded-md bg-black/10 px-3 text-xs font-semibold text-black hover:bg-black/15"
            >
              Manage billing
            </button>
          </form>
        )}
      </div>

      {status.canBuyTopups && (
        <div>
          <p className="text-xs font-semibold text-black/50">Top up credits</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {BILLING_TOPUPS.map((topup) => (
              <form
                key={topup.key}
                action="/api/billing/checkout"
                method="get"
              >
                <input type="hidden" name="product" value={topup.key} />
                <button
                  type="submit"
                  className="inline-flex h-8 items-center rounded-md border border-black/10 px-3 text-xs font-semibold hover:bg-black/5"
                >
                  {topup.credits} credits · ${topup.price}
                </button>
              </form>
            ))}
          </div>
        </div>
      )}

      {!status.checkoutConfigured && (
        <p className="text-xs text-black/45">
          Polar checkout is not configured yet. Plan limits still apply.
        </p>
      )}
    </div>
  );
}
