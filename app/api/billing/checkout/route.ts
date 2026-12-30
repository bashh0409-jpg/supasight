import { Checkout } from "@polar-sh/nextjs";
import { NextRequest, NextResponse } from "next/server";
import { getBillingStatus } from "@/lib/billing/account";
import {
  getPolarAccessToken,
  getPolarEnvironment,
  getPolarProductId,
  getSiteUrl,
  isPolarCheckoutConfigured,
} from "@/lib/billing/config";
import { BillingError } from "@/lib/billing/errors";
import { isBillingProductKey } from "@/lib/billing/plans";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/signin", getSiteUrl()));
  }

  if (!isPolarCheckoutConfigured()) {
    return NextResponse.redirect(
      new URL("/pricing?billing=unconfigured", getSiteUrl()),
    );
  }

  const product = request.nextUrl.searchParams.get("product");
  if (!isBillingProductKey(product)) {
    return NextResponse.json({ error: "Choose a valid billing product." }, { status: 400 });
  }

  const productId = getPolarProductId(product);
  if (!productId) {
    return NextResponse.redirect(
      new URL("/pricing?billing=unconfigured", getSiteUrl()),
    );
  }

  if (product === "credits-500" || product === "credits-1200") {
    try {
      const status = await getBillingStatus();
      if (!status.canBuyTopups) {
        return NextResponse.json(
          { error: "Token top-ups are available on Pro and Studio." },
          { status: 402 },
        );
      }
    } catch (error) {
      const status = error instanceof BillingError ? error.status : 500;
      const message =
        error instanceof BillingError
          ? error.message
          : "Could not verify your billing plan.";
      return NextResponse.json({ error: message }, { status });
    }
  }

  // The Polar helper also reads discounts, seats, and metadata from the URL, so
  // don't pass on parameters from the original request.
  const checkoutUrl = new URL(request.nextUrl.pathname, request.nextUrl.origin);
  checkoutUrl.searchParams.set("products", productId);
  checkoutUrl.searchParams.set("external_customer_id", user.id);
  if (user.email) checkoutUrl.searchParams.set("customer_email", user.email);

  const checkout = Checkout({
    accessToken: getPolarAccessToken(),
    successUrl: `${getSiteUrl()}/success`,
    returnUrl: `${getSiteUrl()}/pricing`,
    environment: getPolarEnvironment(),
    theme: "light",
  });

  return checkout(new NextRequest(checkoutUrl, request));
}
