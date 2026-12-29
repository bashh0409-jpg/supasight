"use client";

import { useEffect, useState } from "react";
import {
  BILLING_PLAN_DEFINITIONS,
  type BillingPlan,
} from "@/lib/billing/plans";

export type SuccessBillingStatus = {
  plan: BillingPlan;
  remainingCredits: number;
};

export default function SuccessStatus({
  initial,
}: {
  initial: SuccessBillingStatus | null;
}) {
  const [status, setStatus] = useState(initial);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const response = await fetch("/api/billing/status", {
          cache: "no-store",
        });
        if (!response.ok) return;
        const body = (await response.json()) as SuccessBillingStatus;
        if (!cancelled && body?.plan) setStatus(body);
      } catch {
        // Keep the last known billing status if a refresh fails.
      }
    };

    void load();
    const interval = window.setInterval(() => {
      void load();
    }, 2000);
    const timeout = window.setTimeout(() => {
      window.clearInterval(interval);
    }, 12000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, []);

  if (!status) {
    return (
      <p className="text-center text-sm text-black/55">
        Payment received. Your plan will update in a moment.
      </p>
    );
  }

  const plan = BILLING_PLAN_DEFINITIONS[status.plan];

  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <p className="font-animo text-xl font-semibold uppercase"> {plan.name}</p>
      <p className="text-sm font-semibold capitalize text-black/55">
        {status.remainingCredits} credits granted.
      </p>
    </div>
  );
}
