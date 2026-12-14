import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createPageMetadata } from "../metadata";
import SignInForm from "./SignInForm";
import SignInBackground from "./SignInBackground";

export const metadata = createPageMetadata(
  "Sign in",
  "Sign in to your Supasight visual workspace.",
  true,
);

export default function SignInPage({ searchParams }: PageProps<"/signin">) {
  const isConfigured = isSupabaseConfigured();

  return (
    <Suspense fallback={<SignInFallback />}>
      <SignInContent
        searchParams={searchParams}
        isConfigured={isConfigured}
      />
    </Suspense>
  );
}

async function SignInContent({
  searchParams,
  isConfigured,
}: {
  searchParams: PageProps<"/signin">["searchParams"];
  isConfigured: boolean;
}) {
  const { auth, error } = await searchParams;

  if (!isConfigured || error) {
    if (error !== "setup") redirect("/signin?error=setup");
  } else if (auth !== "setup") {
    redirect("/signin?auth=setup");
  }

  return (
    <SignInForm
      isConfigured={isConfigured}
      hasSetupError={error === "setup"}
    />
  );
}

function SignInFallback() {
  return (
    <main className="relative isolate flex min-h-screen w-full flex-col items-center justify-center bg-black px-4 font-sans antialiased">
      <SignInBackground />
      <div className="relative z-10 flex w-full max-w-[300px] flex-col items-center text-center">
        <h1 className="text-xl font-medium leading-tight tracking-tighter text-zinc-50">
          Welcome to Supasight
        </h1>
        <p className="text-xl font-medium leading-tight tracking-tighter text-zinc-400">
          The web design tool
        </p>
        <div
          role="status"
          aria-label="Loading sign-in"
          className="mt-6 w-full"
        >
          <span className="sr-only">Loading sign-in</span>
          <div aria-hidden="true" className="animate-pulse">
            <div className="flex w-full flex-col gap-2">
              <div className="h-7 w-full rounded-md bg-white/15" />
              <div className="h-7 w-full rounded-md bg-white/15" />
            </div>
            <div className="my-5 flex w-full items-center gap-3">
              <span className="h-px flex-1 bg-white/10" />
              <span className="h-3 w-32 rounded bg-white/15" />
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <div className="flex w-full flex-col gap-2">
              <div className="h-8 w-full rounded-md bg-white/15" />
              <div className="h-7 w-full rounded-md bg-white/15" />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
