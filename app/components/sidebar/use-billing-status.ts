"use client";

import { useCallback, useEffect, useState } from "react";
import type { BillingPlan } from "@/lib/billing/plans";

export type ClientBillingStatus = {
  plan: BillingPlan;
  remainingCredits: number;
  monthlyAllowance: number;
  extraCredits: number;
  storageBytes: number;
  storageLimitBytes: number;
  allModels: boolean;
  periodEndsAt: string;
  canBuyTopups: boolean;
  checkoutConfigured?: boolean;
};

export function useBillingStatus() {
  const [status, setStatus] = useState<ClientBillingStatus | null>(null);

  const refresh = useCallback(() => {
    return fetch("/api/billing/status", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const body = (await response.json()) as ClientBillingStatus;
        if (body?.plan && typeof body.periodEndsAt === "string") setStatus(body);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { status, refresh };
}
