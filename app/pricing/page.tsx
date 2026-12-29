import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createPageMetadata } from "../metadata";
import PricingPlans from "./PricingPlans";

export const metadata = createPageMetadata(
  "Pricing",
  "Free, Pro, and Studio plans for Aspect.",
);

const PLAN_HEADERS = [
  { name: "Free", price: "Free" },
  { name: "Pro", price: "$19/mo." },
  { name: "Studio", price: "$49/mo." },
] as const;

const BEST_FOR = [
  "Trying Aspect and paying only for what you use",
  "Daily work on your own projects",
  "Heavy daily use across several projects",
] as const;

type CompareValue = string | boolean;

const COMPARE_GROUPS: {
  title: string;
  rows: [string, CompareValue, CompareValue, CompareValue][];
}[] = [
  {
    title: "Canvas",
    rows: [
      ["Projects", "3", "50", "Unlimited"],
      ["Storage", "2 GB", "50 GB", "200 GB"],
      ["Infinite canvas", true, true, true],
      ["Images, links, text, notes and shapes", true, true, true],
      ["Frames and auto layout", true, true, true],
      ["Imports from Pinterest, Instagram and Behance", false, true, true],
    ],
  },
  {
    title: "Editing",
    rows: [
      ["Image cropping", true, true, true],
      ["Colour grading", false, true, true],
      ["Video trim, speed and volume", false, true, true],
    ],
  },
  {
    title: "AI",
    rows: [
      ["Models", "Qwen", "All models", "All models"],
      ["Monthly credits", "40", "800", "2,500"],
      ["Credit top-ups", false, true, true],
      ["AI agent that suggests edits you approve", false, false, true],
    ],
  },
  {
    title: "Sharing",
    rows: [["Project sharing", false, true, true]],
  },
];

function CompareCell({ value }: { value: CompareValue }) {
  if (typeof value === "string") {
    return <>{value}</>;
  }

  return (
    <>
      <span aria-hidden="true">{value ? "✓" : "—"}</span>
      <span className="sr-only">{value ? "Included" : "Not included"}</span>
    </>
  );
}

export default function PricingPage({
  searchParams,
}: PageProps<"/pricing">) {
  return (
    <Suspense
      fallback={<main className="min-h-screen bg-[#eef0ea] px-6 py-10" />}
    >
      <PricingContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PricingContent({
  searchParams,
}: {
  searchParams: PageProps<"/pricing">["searchParams"];
}) {
  await io();
  const { billing } = await searchParams;
  let signedIn = false;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    signedIn = Boolean(data?.claims.sub);
  }

  const freeHref = signedIn ? "/projects" : "/signin";

  return (
    <main className="min-h-screen bg-[#eef0ea] px-6 py-12 text-[#0b0d0b] md:py-20">
      <header className="mx-auto mb-16 flex w-full max-w-6xl items-center justify-between text-sm">
        <Link href="/" className="font-animo text-sm font-semibold uppercase">
          aspect
        </Link>
        <nav className="flex items-center gap-4 font-medium">
          <Link href="/pricing" className="text-[#0b0d0b]">
            Pricing
          </Link>
          <Link
            href={signedIn ? "/projects" : "/signin"}
            className="text-[#61655f] hover:text-[#0b0d0b]"
          >
            {signedIn ? "Projects" : "Sign In"}
          </Link>
        </nav>
      </header>

      <div className="mx-auto w-full max-w-6xl">
        <header className="mx-auto mb-12 max-w-3xl text-center">
          <h1 className="font-animo text-7xl font-light tracking-tight md:text-8xl">
            Pricing
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-xl leading-7 text-[#0b0d0b]/90">
            Start free. Upgrade when your projects need more.
          </p>
        </header>

        {billing === "unconfigured" && (
          <p role="alert" className="mb-6 text-center text-sm text-[#61655f]">
            Polar checkout is not configured yet.
          </p>
        )}

        <PricingPlans signedIn={signedIn} freeHref={freeHref} />

        <section aria-labelledby="compare" className="mt-20">
          <h2
            id="compare"
            className="font-animo uppercase text-3xl font-medium tracking-tight"
          >
            Compare Plans
          </h2>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] table-fixed border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#878b86]/20 align-top">
                  <th scope="col" className="w-[28%] py-3 pr-3 font-normal lg:pr-4">
                    <span className="sr-only">Feature</span>
                  </th>
                  {PLAN_HEADERS.map((plan) => (
                    <th
                      key={plan.name}
                      scope="col"
                      className="py-3 pr-3 font-normal last:pr-0 lg:pr-4"
                    >
                      <div className="font-medium text-[#111614]">{plan.name}</div>
                      <div className="font-medium text-blue-700/85">
                        {plan.price}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="align-top">
                  <th
                    scope="row"
                    className="py-3 pr-3 font-normal text-[#61655f] lg:pr-4"
                  >
                    Best for
                  </th>
                  {BEST_FOR.map((text) => (
                    <td
                      key={text}
                      className="py-3 pr-3 text-pretty last:pr-0 lg:pr-4"
                    >
                      {text}
                    </td>
                  ))}
                </tr>
              </tbody>
              {COMPARE_GROUPS.map((group) => (
                <tbody key={group.title}>
                  <tr>
                    <th
                      scope="colgroup"
                      colSpan={4}
                      className="pb-2 pt-8 text-base font-medium text-[#111614]"
                    >
                      {group.title}
                    </th>
                  </tr>
                  {group.rows.map(([label, ...values]) => (
                    <tr
                      key={label}
                      className="border-t border-[#878b86]/15"
                    >
                      <th
                        scope="row"
                        className="py-2.5 pr-3 font-normal text-[#61655f] lg:pr-4"
                      >
                        {label}
                      </th>
                      {values.map((value, index) => (
                        <td
                          key={`${label}-${PLAN_HEADERS[index].name}`}
                          className="py-2.5 pr-3 last:pr-0 lg:pr-4"
                        >
                          <CompareCell value={value} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
