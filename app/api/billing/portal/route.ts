import { CustomerPortal } from "@polar-sh/nextjs";
import { NextRequest, NextResponse } from "next/server";
import {
  getPolarAccessToken,
  getPolarEnvironment,
  getSiteUrl,
  isPolarCheckoutConfigured,
} from "@/lib/billing/config";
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

  const portal = CustomerPortal({
    accessToken: getPolarAccessToken(),
    getExternalCustomerId: async () => user.id,
    returnUrl: `${getSiteUrl()}/projects`,
    environment: getPolarEnvironment(),
  });

  return portal(request);
}
