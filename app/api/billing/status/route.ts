import { getBillingStatus } from "@/lib/billing/account";
import { BillingError } from "@/lib/billing/errors";
import {
  getConfiguredPolarProducts,
  isPolarCheckoutConfigured,
} from "@/lib/billing/config";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  if (authError || !auth?.claims.sub) {
    return Response.json({ error: "Sign in to view billing." }, { status: 401 });
  }

  try {
    const status = await getBillingStatus();
    return Response.json(
      {
        ...status,
        checkoutConfigured: isPolarCheckoutConfigured(),
        products: getConfiguredPolarProducts(),
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      },
    );
  } catch (error) {
    const status = error instanceof BillingError ? error.status : 500;
    const message =
      error instanceof BillingError
        ? error.message
        : "Could not load billing status.";
    return Response.json({ error: message }, { status });
  }
}
