import {
  BILLING_PLAN_DEFINITIONS,
  BILLING_TOPUPS,
  formatStorageBytes,
  type BillingPlan,
} from "@/lib/billing/plans";

type BillingInfoStatus = {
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
};

const actionButtonClass =
  "mt-3 w-fit cursor-pointer rounded-md bg-black p-1 px-2 text-xs font-semibold text-white hover:opacity-60";

function usagePercent(used: number, limit: number) {
  if (limit <= 0) return 0;
  return Math.min(100, Math.max(0, (used / limit) * 100));
}

function formatCredits(value: number) {
  return value.toLocaleString("en-US");
}

function projectLimitLabel(limit: number | null) {
  if (limit === null) return "unlimited projects";
  return `${limit} ${limit === 1 ? "project" : "projects"}`;
}

function UsageGraph({
  label,
  value,
  percent,
}: {
  label: string;
  value: string;
  percent: number;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold">{label}</span>
        <span className="text-xs font-semibold mute">{value}</span>
      </div>
      <div
        className="mt-1 h-2 overflow-hidden rounded bg-black/10"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
      >
        <div
          className="h-full rounded bg-black"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export default function BillingInfoRow({
  status,
}: {
  status: BillingInfoStatus;
}) {
  const plan = BILLING_PLAN_DEFINITIONS[status.plan];
  const monthlyRemaining = Math.max(
    0,
    status.remainingCredits - status.extraCredits,
  );
  const monthlyUsed = Math.max(0, status.monthlyAllowance - monthlyRemaining);
  const monthlyUsedPercent = Math.round(
    usagePercent(monthlyUsed, status.monthlyAllowance),
  );
  const upgradeActions =
    status.plan === "free"
      ? [
          { product: "pro-monthly" as const, label: "Upgrade to Pro" },
          { product: "studio-monthly" as const, label: "Upgrade to Studio" },
        ]
      : status.plan === "pro"
        ? [{ product: "studio-monthly" as const, label: "Upgrade to Studio" }]
        : [];
  const periodEnd = new Date(status.periodEndsAt);
  const nextBillingDate = Number.isNaN(periodEnd.getTime())
    ? null
    : periodEnd.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
  const currentPlanMessage = `You are currently on the ${plan.name} plan. It includes ${projectLimitLabel(plan.projectLimit)}, ${formatStorageBytes(plan.storageBytes)} storage, and ${formatCredits(plan.monthlyCredits)} AI credits each month.`;
  const usageMessage = `You have used ${monthlyUsedPercent}% of your monthly credits (${formatCredits(monthlyUsed)} of ${formatCredits(status.monthlyAllowance)}). ${formatCredits(status.remainingCredits)} credits left${
    status.extraCredits > 0
      ? `, including ${formatCredits(status.extraCredits)} top-up credits`
      : ""
  }.`;
  const storageMessage = `${plan.name} includes ${formatStorageBytes(status.storageLimitBytes)}. You are using ${formatStorageBytes(status.storageBytes)}.`;
  const topupMessage = status.canBuyTopups
    ? `You have ${formatCredits(status.extraCredits)} extra credits. Top-ups stay available after monthly credits run out.`
    : "Credit top-ups are available on Pro and Studio.";
  const cards = [
    { id: "credits", title: "Current plan", message: currentPlanMessage },
    { id: "projects", title: "Usage", message: usageMessage },
    { id: "storage", title: "Storage", message: storageMessage },
    { id: "topups", title: "Credit top-ups", message: topupMessage },
  ] as const;

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((card) => (
        <div
          key={card.id}
          className="relative flex flex-col gap-1 rounded-xl border border-black/10 bg-white p-2 px-2 shadow-md"
        >
          <div className="flex w-full max-w-full flex-col text-left">
            <h3 className="mb-1 text-xs font-semibold leading-tight">
              {card.title}
            </h3>
            <p className="line-clamp-10 text-xs font-semibold leading-tight mute">
              {card.message}
            </p>
            {card.id === "credits" && nextBillingDate ? (
              <p className="mt-3 line-clamp-10 text-xs font-semibold leading-tight mute">
                {status.plan === "free"
                  ? "Credits reset"
                  : "Next billing date"}
                : {nextBillingDate}
              </p>
            ) : null}
            {card.id === "projects" ? (
              <div className="mt-3 flex flex-col gap-2">
                <UsageGraph
                  label="AI credits"
                  value={`${formatCredits(monthlyUsed)} / ${formatCredits(status.monthlyAllowance)}`}
                  percent={usagePercent(monthlyUsed, status.monthlyAllowance)}
                />
                <UsageGraph
                  label="Projects"
                  value={
                    status.projectLimit === null
                      ? `${status.projectCount}`
                      : `${status.projectCount} / ${status.projectLimit}`
                  }
                  percent={
                    status.projectLimit === null
                      ? 0
                      : usagePercent(status.projectCount, status.projectLimit)
                  }
                />
                <UsageGraph
                  label="Storage"
                  value={`${formatStorageBytes(status.storageBytes)} / ${formatStorageBytes(status.storageLimitBytes)}`}
                  percent={usagePercent(
                    status.storageBytes,
                    status.storageLimitBytes,
                  )}
                />
              </div>
            ) : null}
            {card.id === "storage" ? (
              <div className="mt-3">
                <UsageGraph
                  label="Storage"
                  value={`${formatStorageBytes(status.storageBytes)} / ${formatStorageBytes(status.storageLimitBytes)}`}
                  percent={usagePercent(
                    status.storageBytes,
                    status.storageLimitBytes,
                  )}
                />
              </div>
            ) : null}
            {card.id === "credits" && upgradeActions.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {upgradeActions.map((action) => (
                  <form
                    key={action.product}
                    action="/api/billing/checkout"
                    method="get"
                  >
                    <input type="hidden" name="product" value={action.product} />
                    <button type="submit" className={actionButtonClass}>
                      {action.label}
                    </button>
                  </form>
                ))}
              </div>
            ) : null}
            {card.id === "topups" && status.canBuyTopups ? (
              <div className="flex flex-wrap gap-2">
                {BILLING_TOPUPS.map((topup) => (
                  <form
                    key={topup.key}
                    action="/api/billing/checkout"
                    method="get"
                  >
                    <input type="hidden" name="product" value={topup.key} />
                    <button type="submit" className={actionButtonClass}>
                      {topup.credits} credits · ${topup.price}
                    </button>
                  </form>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
