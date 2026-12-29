"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import type { BillingPlan } from "@/lib/billing/plans";
import ProfileTabLayout from "../ProfileTabLayout";
import BillingInfoRow from "./BillingInfoRow";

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

export default function BillingUsageTab({ user }: { user: User }) {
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
      <ProfileTabLayout user={user}>
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      </ProfileTabLayout>
    );
  }

  if (!status) {
    return (
      <ProfileTabLayout user={user}>
        <p className="text-sm font-semibold mute">Loading billing…</p>
      </ProfileTabLayout>
    );
  }

  return (
    <ProfileTabLayout user={user}>
      {!status.checkoutConfigured && (
        <p className="mb-3 text-xs font-semibold mute">
          Polar checkout is not configured yet. Plan limits still apply.
        </p>
      )}

      <BillingInfoRow status={status} />
    </ProfileTabLayout>
  );
}
