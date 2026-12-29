import { type ReactNode } from "react";
import { Geist } from "next/font/google";

const geist = Geist({ subsets: ["latin"] });

type Feature = { text: string; sub?: string[] };

const models: Feature = {
  text: "Use models from anywhere",
  sub: [
    "Connect your AI subscriptions",
    "Bring your own API keys",
    "Buy credits from us",
  ],
};

const plans = [
  {
    name: "Hobby",
    price: "Free",
    intro: "The full experience:",
    button: "Sign up",
    features: [
      models,
      {
        text: "Pay as you go for cloud runners",
        sub: ["Self-hosted runners are free"],
      },
      { text: "Previews, shared spaces and more" },
      { text: "Public and private repositories" },
    ],
  },
  {
    name: "Pro",
    price: "$19",
    suffix: "/mo. USD",
    intro: "Everything in Hobby, plus:",
    button: "Get Pro",
    features: [
      { text: "$19 of credits each month" },
      { text: "38,000 runner minutes each month" },
      { text: "Unlimited repositories" },
      { text: "Email support" },
    ],
  },
  {
    name: "Studio",
    price: "$49",
    suffix: "/mo. USD",
    intro: "Everything in Pro, plus:",
    button: "Get Studio",
    features: [
      { text: "$49 of credits each month" },
      { text: "98,000 runner minutes each month" },
      { text: "Custom domains for previews" },
      { text: "Priority support" },
    ],
  },
];

function FeatureList({ features }: { features: Feature[] }): ReactNode {
  return (
    <ul className="mb-6 space-y-2.5">
      {features.map((f) => (
        <li key={f.text} className="flex gap-2">
          <span aria-hidden="true">✓</span>
          <div className="font-medium text-neutral-500 capitalize">
            <p>{f.text}</p>
            {f.sub?.map((s) => (
              <p key={s} className="font-medium text-neutral-500">
                {s}
              </p>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

const compare: { title: string; rows: [string, ...(string | boolean)[]][] }[] =
  [
    {
      title: "Runners",
      rows: [
        ["Cloud-hosted", "Pay as you go", "38,000 min/mo.", "98,000 min/mo."],
        ["Self-hosted", "Free", "Free", "Free"],
      ],
    },
    {
      title: "Models",
      rows: [
        ["Credits", "List price", "$19/mo. included", "$49/mo. included"],
        ["Your AI subscriptions", true, true, true],
        ["Your own API keys", true, true, true],
      ],
    },
    {
      title: "Features",
      rows: [
        ["Previews and shared spaces", true, true, true],
        ["Public and private repositories", true, true, true],
        ["Unlimited repositories", false, true, true],
        ["Custom domains for previews", false, false, true],
        ["Support", "Community", "Email", "Priority"],
      ],
    },
  ];

const bestFor = [
  "Trying it out and paying only for what you use",
  "Daily work on your own projects",
  "Heavy daily use across several projects",
];

function ComparePlans() {
  return (
    <div className="">
      <h2 className="mb-6 text-2xl font-semibold">Compare plans</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] table-fixed text-left">
          <thead>
            <tr className="border-b border-neutral-200 align-top">
              <td className="w-[31%]" />
              {plans.map((p) => (
                <th
                  key={p.name}
                  scope="col"
                  className="pb-3 pr-4 text-sm font-semibold"
                >
                  {p.name}
                  <span className="block font-semibold text-xs font-mono text-[#0000EE]">
                    {p.price}
                    {p.suffix && "/mo."}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="align-top">
              <th scope="row" className="py-4 font-medium text-neutral-500">
                Best for
              </th>
              {bestFor.map((text) => (
                <td key={text} className="py-4 pr-4">
                  {text}
                </td>
              ))}
            </tr>
          </tbody>
          {compare.map((group) => (
            <tbody key={group.title}>
              <tr className="border-b border-neutral-200">
                <th
                  scope="colgroup"
                  colSpan={4}
                  className="pb-3 pt-10 font-semibold"
                >
                  {group.title}
                </th>
              </tr>
              {group.rows.map(([label, ...values]) => (
                <tr key={label} className="border-b border-neutral-100">
                  <th scope="row" className="py-3 font-medium text-neutral-500">
                    {label}
                  </th>
                  {values.map((v, i) => (
                    <td key={i} className="py-3 pr-4">
                      {typeof v === "string" ? (
                        v
                      ) : (
                        <span
                          role="img"
                          aria-label={v ? "Included" : "Not included"}
                        >
                          {v ? "✓" : "–"}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
}

export default function PricingPage() {
  return (
    <main
      className={`${geist.className} min-h-screen bg-white px-6 py-12 text-neutral-900`}
    >
      <div className="mx-auto max-w-4xl text-sm">
        <h1 className="mb-6 text-2xl font-semibold">Pricing</h1>

        <div className="grid gap-2 md:grid-cols-3">
          {plans.map((plan) => (
            <section
              key={plan.name}
              className="flex flex-col rounded-lg border border-neutral-200 bg-neutral-50 p-5 shadow-sm"
            >
              <h2 className="text-xl font-semibold">{plan.name}</h2>
              <p className="mb-6 text-xl font-semibold text-[#0000EE]">
                {plan.price}
                {plan.suffix && (
                  <span className="text-xs font-normal">{plan.suffix}</span>
                )}
              </p>

              <p className="mb-4 font-medium text-neutral-500">{plan.intro}</p>
              <FeatureList features={plan.features} />

              <button
                type="button"
                className="mt-auto self-start rounded-full bg-neutral-200 px-3 py-1 text-sm font-medium"
              >
                {plan.button}
              </button>
            </section>
          ))}
        </div>

       
          </div>
      
          <div className="mx-auto mt-16 rounded-4xl max-w-6xl border p-4 text-sm">
          <ComparePlans />
          </div>    
    </main>
  );
}
