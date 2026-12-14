"use client";

import { AtSign } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { requestEmailLink, startOAuthSignIn } from "@/app/auth/actions";
import SignInBackground from "./SignInBackground";
import Link from "next/link";

const primaryButton =
  "flex h-8 w-full items-center justify-center gap-2 rounded-md bg-white text-sm font-semibold text-black transition hover:bg-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-black active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

function isValidEmail(value: string) {
  const email = value.trim();
  return (
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

type SignInFormProps = {
  isConfigured: boolean;
  hasSetupError: boolean;
};

export default function SignInForm({
  isConfigured,
  hasSetupError,
}: SignInFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [pasteError, setPasteError] = useState("");
  const [pendingProvider, setPendingProvider] = useState<
    "google" | "github" | null
  >(null);
  const [isEmailPending, setIsEmailPending] = useState(false);
  const [error, setError] = useState(
    hasSetupError
      ? isConfigured
        ? "There was a problem setting up sign-in. Please try again."
        : "Supabase auth is not configured. Add your project URL and publishable key."
      : "",
  );
  const [message, setMessage] = useState("");
  const emailIsValid = isValidEmail(email);
  const emailError = pasteError || (
    emailTouched && !emailIsValid
      ? email.trim()
        ? "Enter a valid email address."
        : "Enter your email address."
      : ""
  );

  const setAuthError = (message: string) => {
    router.replace("/signin?error=setup");
    setError(message);
  };

  const handleOAuth = async (provider: "google" | "github") => {
    setError("");
    setMessage("");
    router.replace("/signin?auth=setup");
    setPendingProvider(provider);

    try {
      const result = await startOAuthSignIn(provider);
      if (result.error) {
        setAuthError(result.error);
      } else if (result.url) {
        window.location.assign(result.url);
      }
    } catch {
      setAuthError("Unable to start sign-in. Please try again.");
    } finally {
      setPendingProvider(null);
    }
  };

  const handleEmailSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setEmailTouched(true);
    if (!emailIsValid) return;

    setError("");
    setMessage("");
    router.replace("/signin?auth=setup");
    setIsEmailPending(true);

    try {
      const result = await requestEmailLink(email);
      if (result.error) setAuthError(result.error);
      if (result.message) setMessage(result.message);
    } catch {
      setAuthError("Unable to send a sign-in link. Please try again.");
    } finally {
      setIsEmailPending(false);
    }
  };

  return (
    <main className="relative isolate flex min-h-screen w-full flex-col items-center justify-center bg-black px-4 font-sans antialiased">
      <SignInBackground />
      <div className="relative z-10 flex w-full max-w-[300px] flex-col items-center text-center">
        <h1 className="text-xl font-medium leading-tight tracking-tighter text-zinc-50">
          Welcome to Supasight
        </h1>
        <p className="text-xl font-medium leading-tight tracking-tighter text-zinc-400">
          A space for ideas.
        </p>

        <div className="mt-6 flex w-full flex-col gap-2">
          <button
            type="button"
            onClick={() => void handleOAuth("google")}
            disabled={
              !isConfigured || pendingProvider !== null || isEmailPending
            }
            className={primaryButton}
          >
            <svg
              role="img"
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5 shrink-0"
              fill="currentColor"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <title>Google</title>
              <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" />
            </svg>
            Continue with Google
          </button>
        </div>

        <div className="my-5 flex w-full items-center gap-3">
          <span className="h-px flex-1 bg-white/10" />
          <p className="text-xs font-mono font-medium tracking-tighter text-zinc-400">
            Or continue with email
          </p>
          <span className="h-px flex-1 bg-white/10" />
        </div>

        <form
          className="flex w-full flex-col gap-2"
          onSubmit={handleEmailSubmit}
        >
          <label className="flex h-8 w-full items-center gap-2 rounded-md bg-white/20 px-2 text-white transition focus-within:bg-white/25 focus-within:ring-2 focus-within:ring-white/40">
            <span className="sr-only">Email</span>
            <AtSign size={16} className="shrink-0" aria-hidden="true" />
            <input
              type="email"
              name="email"
              placeholder="Enter your email"
              autoComplete="email"
              required
              value={email}
              disabled={isEmailPending}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "email-error" : undefined}
              onChange={(event) => {
                setEmail(event.target.value);
                setPasteError("");
              }}
              onBlur={() => setEmailTouched(true)}
              onPaste={(event) => {
                event.preventDefault();
                setPasteError("Pasting is disabled. Please type your email.");
              }}
              className="h-full w-full bg-transparent text-sm font-semibold text-white placeholder:text-zinc-400 focus:outline-none"
            />
          </label>
          {emailError && (
            <p
              id="email-error"
              role="alert"
              className="text-left font-semibold text-xs text-red-300"
            >
              {emailError}
            </p>
          )}
          <button
            type="submit"
            disabled={!isConfigured || isEmailPending || !emailIsValid}
            className={primaryButton}
          >
            {isEmailPending ? "Please wait..." : "Continue"}
          </button>{" "}
          <p className="text-[10px] font-semibold text-white mt-2">
            By signing in, you agree to our <Link href="/terms" className="hover:underline">Terms of Service</Link> and <Link href="/privacy" className="hover:underline">Privacy Policy</Link>.
          </p>
        </form>
        {!isConfigured && !hasSetupError && (
          <p
            role="status"
            className="mt-3 text-xs font-semibold text-amber-300"
          >
            Add your Supabase URL and publishable key to .env.local to enable
            sign-in.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-xs font-semibold text-red-300">
            {error}
          </p>
        )}
        {message && (
          <p
            role="status"
            className="mt-3 text-xs font-semibold text-emerald-300"
          >
            {message}
          </p>
        )}
      </div>
    </main>
  );
}
