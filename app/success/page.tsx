import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getBillingStatus } from "@/lib/billing/account";
import { createPageMetadata } from "../metadata";
import BottomNav from "../pricing/BottomNav";
import SuccessStatus, { type SuccessBillingStatus } from "./SuccessStatus";

export const metadata = createPageMetadata(
  "Success",
  "Your Aspect payment was successful.",
  true,
);

export default function SuccessPage() {
  return (
    <Suspense
      fallback={<main className="min-h-screen bg-white px-6 py-10 font-sans" />}
    >
      <SuccessContent />
    </Suspense>
  );
}

async function SuccessContent() {
  await io();

  if (!isSupabaseConfigured()) {
    redirect("/signin?error=setup");
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) {
    redirect("/signin");
  }

  let initial: SuccessBillingStatus | null = null;
  try {
    const status = await getBillingStatus();
    initial = {
      plan: status.plan,
      remainingCredits: status.remainingCredits,
    };
  } catch {
    initial = null;
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-white px-6 font-sans text-black">
      <div className="flex w-full max-w-sm flex-col items-center gap-5 text-center">
        <p className="font-animo text-sm font-semibold uppercase tracking-wide text-black/45">
          Success
        </p>
        <h1 className="font-animo text-3xl font-semibold uppercase tracking-tight">
          Payment received
        </h1>
        <SuccessStatus initial={initial} />
        <Link
          href="/projects"
          className="inline-flex min-h-16 min-w-28 items-center justify-center rounded-2xl bg-black px-4 py-3 font-animo text-xl font-semibold uppercase text-white hover:bg-black/80"
        >
          Projects
        </Link>
      </div>
      <BottomNav />
    </main>
  );
}
