"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

type AuthActionResult = {
  error?: string;
  message?: string;
  url?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function firstString(...values: unknown[]) {
  return values.find(
    (value): value is string => typeof value === "string" && value.length > 0,
  );
}

function safeImageUrl(value: unknown) {
  if (typeof value !== "string") return null;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

async function getCallbackUrl() {
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL ?? (await headers()).get("origin");

  if (!origin) {
    throw new Error(
      "Set NEXT_PUBLIC_SITE_URL or provide an Origin header to create the auth callback URL.",
    );
  }

  return new URL("/auth/callback", origin).toString();
}

export async function requestEmailLink(email: string): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Supabase auth is not configured. Add the project URL and publishable key to .env.local.",
    };
  }

  if (typeof email !== "string") {
    return { error: "Enter a valid email address." };
  }

  const normalizedEmail = email.trim();
  if (
    normalizedEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
  ) {
    return { error: "Enter a valid email address." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: normalizedEmail,
    options: {
      emailRedirectTo: await getCallbackUrl(),
      shouldCreateUser: true,
    },
  });

  if (error) return { error: error.message };

  return {
    message:
      "If this email can sign in, you’ll receive a secure link shortly.",
  };
}

export async function startOAuthSignIn(
  provider: "google" | "github",
): Promise<AuthActionResult> {
  if (provider !== "google" && provider !== "github") {
    return { error: "That sign-in provider is not supported." };
  }

  if (!isSupabaseConfigured()) {
    return {
      error:
        "Supabase auth is not configured. Add the project URL and publishable key to .env.local.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: await getCallbackUrl() },
  });

  if (error) return { error: error.message };
  if (!data.url) {
    return { error: "Supabase did not return a sign-in URL. Please try again." };
  }

  return { url: data.url };
}

export async function getCurrentUserAvatar() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error) {
    throw new Error(`Could not load the signed-in user: ${error.message}`);
  }

  const claims = data?.claims;
  if (!claims) return null;

  const metadata = isRecord(claims.user_metadata)
    ? claims.user_metadata
    : {};

  return {
    name:
      firstString(metadata.full_name, metadata.name, claims.name) ?? null,
    email: typeof claims.email === "string" ? claims.email : null,
    imageUrl: safeImageUrl(
      firstString(metadata.avatar_url, metadata.picture, claims.picture),
    ),
  };
}

export async function signOut() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();

  if (error) throw new Error(`Could not sign out: ${error.message}`);

  redirect("/signin?auth=setup");
}
