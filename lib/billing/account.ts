import "server-only";

import type { AiModelId } from "@/lib/ai/models";
import {
  createAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  BACKGROUND_REMOVAL_CREDITS,
  TRANSCRIBE_CREDITS,
  estimateAgentCredits,
  settleAgentCredits,
  type TokenUsage,
} from "./credits";
import { BillingError, billingErrorFromUnknown } from "./errors";
import { isBillingPlan, type BillingPlan } from "./plans";

export type BillingStatus = {
  plan: BillingPlan;
  monthlyCredits: number;
  extraCredits: number;
  remainingCredits: number;
  monthlyAllowance: number;
  projectCount: number;
  projectLimit: number | null;
  storageBytes: number;
  storageLimitBytes: number;
  periodEndsAt: string;
  allModels: boolean;
  canBuyTopups: boolean;
};

type CreditReservation = {
  id: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function parseBillingStatus(value: unknown): BillingStatus | null {
  if (!isRecord(value) || !isBillingPlan(value.plan)) return null;
  const monthlyCredits = readNumber(value.monthlyCredits);
  const extraCredits = readNumber(value.extraCredits);
  const remainingCredits = readNumber(value.remainingCredits);
  const monthlyAllowance = readNumber(value.monthlyAllowance);
  const projectCount = readNumber(value.projectCount);
  const storageBytes = readNumber(value.storageBytes);
  const storageLimitBytes = readNumber(value.storageLimitBytes);
  if (
    monthlyCredits === null ||
    extraCredits === null ||
    remainingCredits === null ||
    monthlyAllowance === null ||
    projectCount === null ||
    storageBytes === null ||
    storageLimitBytes === null ||
    typeof value.periodEndsAt !== "string" ||
    typeof value.allModels !== "boolean" ||
    typeof value.canBuyTopups !== "boolean"
  ) {
    return null;
  }

  return {
    plan: value.plan,
    monthlyCredits,
    extraCredits,
    remainingCredits,
    monthlyAllowance,
    projectCount,
    projectLimit:
      value.projectLimit === null ? null : readNumber(value.projectLimit),
    storageBytes,
    storageLimitBytes,
    periodEndsAt: value.periodEndsAt,
    allModels: value.allModels,
    canBuyTopups: value.canBuyTopups,
  };
}

async function rpc(
  name: string,
  args?: Record<string, unknown>,
  asAdmin = false,
): Promise<unknown> {
  const supabase = asAdmin ? createAdminClient() : await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    throw billingErrorFromUnknown(error, "Could not update billing.");
  }
  return data;
}

export async function getBillingStatus(): Promise<BillingStatus> {
  const status = parseBillingStatus(await rpc("get_billing_status"));
  if (!status) {
    throw new BillingError("Could not read billing status.", 500);
  }
  return status;
}

export async function assertProjectLimit() {
  await rpc("assert_billing_project_limit");
}

export async function assertStorageLimit(additionalBytes: number) {
  await rpc("assert_billing_storage_limit", {
    additional_bytes: additionalBytes,
  });
}

export async function assertModelAccess(modelId: string) {
  await rpc("assert_billing_model_access", { model_id: modelId });
}

export async function reserveCredits(
  credits: number,
  kind: "agent" | "transcribe" | "background_removal",
  modelId?: string,
): Promise<CreditReservation> {
  // Only the server can settle or release credits, so don't reserve any that
  // it couldn't settle.
  if (!isSupabaseAdminConfigured()) {
    console.error("Set SUPABASE_SERVICE_ROLE_KEY to use AI credits.");
    throw new BillingError("Tokens are not configured on the server.", 503);
  }
  const id = await rpc("reserve_billing_credits", {
    credit_count: credits,
    usage_kind: kind,
    usage_model_id: modelId ?? null,
  });
  if (typeof id !== "string") {
    throw new BillingError("Could not reserve tokens.", 500);
  }
  return { id };
}

export async function settleCredits(
  reservationId: string,
  credits: number,
  inputTokens?: number | null,
  outputTokens?: number | null,
) {
  await rpc(
    "settle_billing_credits",
    {
      reservation_id: reservationId,
      actual_credits: credits,
      usage_input_tokens: inputTokens ?? null,
      usage_output_tokens: outputTokens ?? null,
    },
    true,
  );
}

export async function releaseCredits(reservationId: string) {
  await rpc(
    "release_billing_credits",
    { reservation_id: reservationId },
    true,
  );
}

export async function beginAgentBilling(
  modelId: AiModelId,
  attachmentCount: number,
) {
  await assertModelAccess(modelId);
  return reserveCredits(
    estimateAgentCredits(modelId, attachmentCount),
    "agent",
    modelId,
  );
}

export async function finishAgentBilling(
  reservationId: string,
  modelId: AiModelId,
  usage: TokenUsage,
  attachmentCount: number,
) {
  const settled = settleAgentCredits(modelId, usage, attachmentCount);
  await settleCredits(
    reservationId,
    settled.credits,
    settled.inputTokens,
    settled.outputTokens,
  );
}

export async function beginTranscribeBilling() {
  return reserveCredits(TRANSCRIBE_CREDITS, "transcribe");
}

export async function beginBackgroundRemovalBilling() {
  return reserveCredits(BACKGROUND_REMOVAL_CREDITS, "background_removal");
}
