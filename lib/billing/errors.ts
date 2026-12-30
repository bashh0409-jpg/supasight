export class BillingError extends Error {
  status: number;

  constructor(message: string, status = 402) {
    super(message);
    this.name = "BillingError";
    this.status = status;
  }
}

const SETUP_CODES = new Set(["42P01", "PGRST205", "42883", "PGRST202"]);

export function isBillingSetupError(code: string | undefined) {
  return Boolean(code && SETUP_CODES.has(code));
}

export function billingSetupMessage() {
  return "Billing is not set up. Run supabase/migrations/20261229110000_billing.sql in your Supabase SQL Editor.";
}

export function billingErrorFromUnknown(
  error: { code?: string; message?: string } | null,
  fallback: string,
) {
  if (isBillingSetupError(error?.code)) {
    return new BillingError(billingSetupMessage(), 503);
  }
  const message = error?.message?.trim();
  if (!message) return new BillingError(fallback, 500);
  // The database calls them credits, but users see them as tokens.
  const userMessage = message.replace(/\b(?:AI )?credit(s?)\b/g, "token$1");
  if (
    message.includes("project limit") ||
    message.includes("storage limit") ||
    message.includes("AI credits") ||
    message.includes("Qwen only")
  ) {
    return new BillingError(userMessage, 402);
  }
  return new BillingError(userMessage, 500);
}
