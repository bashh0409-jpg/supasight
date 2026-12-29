"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BILLING_PLAN_DEFINITIONS,
  type BillingPlan,
} from "@/lib/billing/plans";

type Feature = { text: string; sub?: string[] };

const PLANS: {
  id: BillingPlan;
  intro: string;
  button: string;
  featured?: boolean;
  features: Feature[];
}[] = [
  {
    id: "free",
    intro: "The full Aspect canvas:",
    button: "Sign Up",
    features: [
      {
        text: "Collect and arrange anything",
        sub: [
          "Images, links, text, notes and shapes",
          "Frames and auto layout",
        ],
      },
      { text: "3 projects and 2 GB storage" },
      { text: "Qwen model with 40 AI credits each month" },
      { text: "Image cropping" },
    ],
  },
  {
    id: "pro",
    intro: "Everything in Free, plus:",
    button: "Get Pro",
    featured: true,
    features: [
      { text: "50 projects and 50 GB storage" },
      { text: "All AI models" },
      { text: "800 AI credits each month" },
      {
        text: "Editing and sharing",
        sub: [
          "Colour grading",
          "Video trim, speed and volume",
          "Imports from Pinterest, Instagram and Behance",
          "Project sharing and credit top-ups",
        ],
      },
    ],
  },
  {
    id: "studio",
    intro: "Everything in Pro, plus:",
    button: "Get Studio",
    features: [
      { text: "Unlimited projects" },
      { text: "200 GB storage" },
      { text: "2,500 AI credits each month" },
      { text: "AI agent that suggests edits you approve" },
    ],
  },
];

function priceLabel(planId: BillingPlan, yearly: boolean) {
  const plan = BILLING_PLAN_DEFINITIONS[planId];
  if (plan.monthlyPrice === 0) return { price: "Free", suffix: null };
  if (yearly) {
    return { price: `$${plan.yearlyPrice}`, suffix: "/yr. USD" };
  }
  return { price: `$${plan.monthlyPrice}`, suffix: "/mo. USD" };
}

function checkoutProduct(planId: BillingPlan, yearly: boolean) {
  if (planId === "pro") return yearly ? "pro-yearly" : "pro-monthly";
  if (planId === "studio") return yearly ? "studio-yearly" : "studio-monthly";
  return null;
}

export default function PricingPlans({
  signedIn,
  freeHref,
}: {
  signedIn: boolean;
  freeHref: string;
}) {
  const [yearly, setYearly] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex justify-center">
        <div className="flex w-fit rounded-full bg-[#d6dcd6] p-1 text-sm font-medium">
          <button
            type="button"
            aria-pressed={!yearly}
            onClick={() => setYearly(false)}
            className={`rounded-full px-3 py-1 ${
              yearly ? "text-[#2f372f]/70" : "bg-[#171917] text-[#fafaf8]"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            aria-pressed={yearly}
            onClick={() => setYearly(true)}
            className={`rounded-full px-3 py-1 ${
              yearly ? "bg-[#171917] text-[#fafaf8]" : "text-[#2f372f]/70"
            }`}
          >
            Yearly
          </button>
        </div>
      </div>

      <div className="grid w-full items-stretch gap-4 md:grid-cols-3">
        {PLANS.map((plan) => {
          const definition = BILLING_PLAN_DEFINITIONS[plan.id];
          const { price, suffix } = priceLabel(plan.id, yearly);
          const product = checkoutProduct(plan.id, yearly);
          const buttonClass = `inline-flex rounded-full px-4 py-2 text-[13px] font-medium ${
            plan.featured
              ? "bg-[#171917] text-[#fafaf8] hover:bg-[#171917]/90"
              : "bg-[#d6dcd6] text-[#2f372f] hover:bg-[#cdd4cd]"
          }`;

          return (
            <article
              key={plan.id}
              className="pricing-card flex min-w-0 flex-1 flex-col rounded-lg p-5"
            >
              <div className="space-y-1.5">
                <h2 className="text-[1.365rem] font-medium tracking-tight text-[#111614]">
                  {definition.name}
                </h2>
                <p className="flex min-h-6 flex-wrap items-baseline gap-x-2 text-[1.365rem] font-semibold tracking-tight text-blue-700/85">
                  {price}
                  {suffix && (
                    <span className="text-sm font-medium text-[#61655f]">
                      {suffix}
                    </span>
                  )}
                </p>
              </div>

              <div className="mt-6 flex-1 space-y-3 text-sm text-[#61655f]">
                <p>{plan.intro}</p>
                {plan.features.map((feature) => (
                  <div key={feature.text} className="relative pl-5 text-[#111614]">
                    <span
                      aria-hidden="true"
                      className="absolute left-0 text-[#111614]"
                    >
                      ✓
                    </span>
                    <p>{feature.text}</p>
                    {feature.sub && (
                      <div className="mt-1 space-y-1 text-[#61655f]">
                        {feature.sub.map((item) => (
                          <p key={item}>{item}</p>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-6 flex min-h-16 flex-col items-start justify-end">
                {plan.id === "free" ? (
                  <Link href={freeHref} className={buttonClass}>
                    {signedIn ? "Open projects" : plan.button}
                  </Link>
                ) : signedIn && product ? (
                  <form action="/api/billing/checkout" method="get">
                    <input type="hidden" name="product" value={product} />
                    <button type="submit" className={buttonClass}>
                      {plan.button}
                    </button>
                  </form>
                ) : (
                  <Link href="/signin" className={buttonClass}>
                    {plan.button}
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
