import { Webhooks } from "@polar-sh/nextjs";
import { NextRequest, NextResponse } from "next/server";
import { getPolarWebhookSecret } from "@/lib/billing/config";
import {
  applyCustomerState,
  fulfillPaidOrder,
  recordPolarEvent,
  refundPaidOrder,
} from "@/lib/billing/webhook";
import { isSupabaseAdminConfigured } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  const webhookSecret = getPolarWebhookSecret();
  if (!webhookSecret || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Polar webhooks are not configured." },
      { status: 503 },
    );
  }

  const eventId = request.headers.get("webhook-id") ?? "";
  const handler = Webhooks({
    webhookSecret,
    onCustomerStateChanged: async (payload) => {
      await applyCustomerState(payload.data);
      if (eventId) await recordPolarEvent(eventId, payload.type);
    },
    onOrderPaid: async (payload) => {
      await fulfillPaidOrder(payload.data);
      if (eventId) await recordPolarEvent(`${eventId}:order`, payload.type);
    },
    onOrderRefunded: async (payload) => {
      await refundPaidOrder(payload.data);
      if (eventId) await recordPolarEvent(`${eventId}:refund`, payload.type);
    },
  });

  return handler(request);
}
