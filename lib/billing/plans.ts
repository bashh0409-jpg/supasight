export const BILLING_PLANS = ["free", "pro", "studio"] as const;

export type BillingPlan = (typeof BILLING_PLANS)[number];

export type BillingProductKey =
  | "pro-monthly"
  | "pro-yearly"
  | "studio-monthly"
  | "studio-yearly"
  | "credits-500"
  | "credits-1200";

export type BillingPlanDefinition = {
  id: BillingPlan;
  name: string;
  monthlyPrice: number;
  yearlyPrice: number;
  projectLimit: number | null;
  storageBytes: number;
  monthlyCredits: number;
  allModels: boolean;
  topups: boolean;
};

export const BILLING_PLAN_DEFINITIONS: Record<BillingPlan, BillingPlanDefinition> =
  {
    free: {
      id: "free",
      name: "Free",
      monthlyPrice: 0,
      yearlyPrice: 0,
      projectLimit: 3,
      storageBytes: 2 * 1024 * 1024 * 1024,
      monthlyCredits: 40,
      allModels: false,
      topups: false,
    },
    pro: {
      id: "pro",
      name: "Pro",
      monthlyPrice: 19,
      yearlyPrice: 190,
      projectLimit: 50,
      storageBytes: 50 * 1024 * 1024 * 1024,
      monthlyCredits: 800,
      allModels: true,
      topups: true,
    },
    studio: {
      id: "studio",
      name: "Studio",
      monthlyPrice: 49,
      yearlyPrice: 490,
      projectLimit: null,
      storageBytes: 200 * 1024 * 1024 * 1024,
      monthlyCredits: 2500,
      allModels: true,
      topups: true,
    },
  };

export const BILLING_TOPUPS = [
  { key: "credits-500" as const, credits: 500, price: 8 },
  { key: "credits-1200" as const, credits: 1200, price: 15 },
];

export function isBillingPlan(value: unknown): value is BillingPlan {
  return BILLING_PLANS.includes(value as BillingPlan);
}

export function isBillingProductKey(value: unknown): value is BillingProductKey {
  return (
    value === "pro-monthly" ||
    value === "pro-yearly" ||
    value === "studio-monthly" ||
    value === "studio-yearly" ||
    value === "credits-500" ||
    value === "credits-1200"
  );
}

export function formatStorageBytes(bytes: number) {
  if (bytes >= 1024 * 1024 * 1024) {
    const gigabytes = bytes / (1024 * 1024 * 1024);
    return `${gigabytes >= 10 ? gigabytes.toFixed(0) : gigabytes.toFixed(1)} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
  }
  return `${Math.max(0, Math.round(bytes / 1024))} KB`;
}
