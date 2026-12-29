import "server-only";

import type { BillingPlan, BillingProductKey } from "./plans";

export type PolarEnvironment = "sandbox" | "production";

const PRODUCT_ENV: Record<BillingProductKey, string> = {
  "pro-monthly": "POLAR_PRODUCT_PRO_MONTHLY",
  "pro-yearly": "POLAR_PRODUCT_PRO_YEARLY",
  "studio-monthly": "POLAR_PRODUCT_STUDIO_MONTHLY",
  "studio-yearly": "POLAR_PRODUCT_STUDIO_YEARLY",
  "credits-500": "POLAR_PRODUCT_CREDITS_500",
  "credits-1200": "POLAR_PRODUCT_CREDITS_1200",
};

export function getSiteUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "http://localhost:3000";
}

export function getPolarAccessToken() {
  return process.env.POLAR_ACCESS_TOKEN?.trim() || "";
}

export function getPolarWebhookSecret() {
  return process.env.POLAR_WEBHOOK_SECRET?.trim() || "";
}

export function getPolarEnvironment(): PolarEnvironment {
  return process.env.POLAR_ENVIRONMENT === "production" ? "production" : "sandbox";
}

export function isPolarCheckoutConfigured() {
  return Boolean(getPolarAccessToken());
}

export function isPolarWebhookConfigured() {
  return Boolean(getPolarAccessToken() && getPolarWebhookSecret());
}

export function getPolarProductId(product: BillingProductKey) {
  return process.env[PRODUCT_ENV[product]]?.trim() || "";
}

export function getConfiguredPolarProducts() {
  return (Object.keys(PRODUCT_ENV) as BillingProductKey[]).filter((key) =>
    Boolean(getPolarProductId(key)),
  );
}

export function getPlanForPolarProduct(productId: string): BillingPlan | null {
  if (
    productId === getPolarProductId("pro-monthly") ||
    productId === getPolarProductId("pro-yearly")
  ) {
    return "pro";
  }
  if (
    productId === getPolarProductId("studio-monthly") ||
    productId === getPolarProductId("studio-yearly")
  ) {
    return "studio";
  }
  return null;
}

export function getTopupCreditsForPolarProduct(productId: string) {
  if (productId === getPolarProductId("credits-500")) return 500;
  if (productId === getPolarProductId("credits-1200")) return 1200;
  return null;
}
