import "server-only";

import { isUuid } from "@/lib/ids";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getPlanForPolarProduct,
  getTopupCreditsForPolarProduct,
} from "./config";
import type { BillingPlan } from "./plans";

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null;
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

function readDate(value: unknown) {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function planRank(plan: BillingPlan) {
  return plan === "studio" ? 2 : plan === "pro" ? 1 : 0;
}

// Failing the webhook makes Polar retry it, so a missing product ID can be fixed
// without the customer losing what they paid for.
function unknownProductError(productId: string) {
  const message = `Polar product ${productId} does not match any POLAR_PRODUCT_* setting.`;
  console.error(message);
  return new Error(message);
}

async function adminRpc(name: string, args: Record<string, unknown>) {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function recordPolarEvent(eventId: string, eventType: string) {
  const inserted = await adminRpc("record_billing_polar_event", {
    polar_event_id: eventId,
    polar_event_type: eventType,
  });
  return inserted === true;
}

function readCustomerUserId(customer: unknown) {
  if (!isRecord(customer)) return null;
  const externalId = readString(customer.external_id) ?? readString(customer.externalId);
  return externalId && isUuid(externalId) ? externalId : null;
}

function readProductIds(value: unknown) {
  if (!isRecord(value)) return [];
  const ids = new Set<string>();
  const direct = readString(value.product_id) ?? readString(value.productId);
  if (direct) ids.add(direct);
  if (isRecord(value.product)) {
    const nested = readString(value.product.id);
    if (nested) ids.add(nested);
  }
  if (Array.isArray(value.items)) {
    for (const item of value.items) {
      if (!isRecord(item)) continue;
      const itemId = readString(item.product_id) ?? readString(item.productId);
      if (itemId) ids.add(itemId);
      if (isRecord(item.product)) {
        const nested = readString(item.product.id);
        if (nested) ids.add(nested);
      }
    }
  }
  return [...ids];
}

export async function applyCustomerState(state: unknown) {
  if (!isRecord(state)) return;
  const userId = readCustomerUserId(state);
  if (!userId) return;

  const subscriptions = Array.isArray(state.active_subscriptions)
    ? state.active_subscriptions
    : Array.isArray(state.activeSubscriptions)
      ? state.activeSubscriptions
      : [];

  let plan: BillingPlan = "free";
  let subscriptionId: string | null = null;
  let periodStart: string | null = null;
  let periodEnd: string | null = null;

  for (const subscription of subscriptions) {
    if (!isRecord(subscription)) continue;
    const status = readString(subscription.status);
    if (status && status !== "active" && status !== "trialing") continue;
    for (const productId of readProductIds(subscription)) {
      const nextPlan = getPlanForPolarProduct(productId);
      if (!nextPlan) throw unknownProductError(productId);
      if (planRank(nextPlan) >= planRank(plan)) {
        plan = nextPlan;
        subscriptionId = readString(subscription.id);
        periodStart =
          readDate(subscription.current_period_start) ??
          readDate(subscription.currentPeriodStart);
        periodEnd =
          readDate(subscription.current_period_end) ??
          readDate(subscription.currentPeriodEnd);
      }
    }
  }

  await adminRpc("apply_billing_plan", {
    target_user_id: userId,
    next_plan: plan,
    polar_customer: readString(state.id),
    polar_subscription: subscriptionId,
    next_period_start: periodStart,
    next_period_end: periodEnd,
  });
}

export async function fulfillPaidOrder(order: unknown) {
  if (!isRecord(order)) return;
  const userId =
    readCustomerUserId(order.customer) ??
    (isRecord(order.customer) ? null : readCustomerUserId(order));
  const orderId = readString(order.id);
  if (!userId || !orderId) return;

  for (const productId of readProductIds(order)) {
    const credits = getTopupCreditsForPolarProduct(productId);
    if (!credits) {
      // Subscription orders are handled by applyCustomerState.
      if (getPlanForPolarProduct(productId)) continue;
      throw unknownProductError(productId);
    }
    await adminRpc("grant_billing_topup", {
      target_user_id: userId,
      polar_order: orderId,
      credit_count: credits,
    });
  }
}

export async function refundPaidOrder(order: unknown) {
  if (!isRecord(order)) return;
  const orderId = readString(order.id);
  if (!orderId) return;
  await adminRpc("refund_billing_topup", { polar_order: orderId });
}
