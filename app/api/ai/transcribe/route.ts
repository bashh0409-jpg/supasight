import { AiProviderError } from "@/lib/ai/provider";
import { transcribeVoice } from "@/lib/ai/transcribe";
import { isVoiceWav, MAX_VOICE_BYTES } from "@/lib/ai/voice";
import {
  beginTranscribeBilling,
  releaseCredits,
  settleCredits,
} from "@/lib/billing/account";
import { TRANSCRIBE_CREDITS } from "@/lib/billing/credits";
import { BillingError } from "@/lib/billing/errors";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const usage = new Map<string, { count: number; resetAt: number }>();

function consumeRateLimit(userId: string) {
  const now = Date.now();
  for (const [id, entry] of usage) {
    if (entry.resetAt <= now) usage.delete(id);
  }
  const entry = usage.get(userId) ?? { count: 0, resetAt: now + RATE_WINDOW_MS };
  if (entry.count >= RATE_LIMIT) return false;
  entry.count += 1;
  usage.set(userId, entry);
  return true;
}

function json(body: { text: string } | { error: string }, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function readAudio(request: Request) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_VOICE_BYTES) {
      await reader.cancel();
      throw new AiProviderError("The recording is too long.", 413);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return json({ error: "Invalid request origin." }, 403);
  }

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  if (authError || !auth?.claims.sub) {
    return json({ error: "Sign in before using voice input." }, 401);
  }

  if (request.headers.get("content-type")?.split(";")[0] !== "audio/wav") {
    return json({ error: "Unsupported recording format." }, 415);
  }
  if (Number(request.headers.get("content-length")) > MAX_VOICE_BYTES) {
    return json({ error: "The recording is too long." }, 413);
  }

  const timeout = AbortSignal.timeout(45_000);
  try {
    const audio = await readAudio(request);
    if (!audio || !isVoiceWav(audio)) {
      return json({ error: "The recording is empty or invalid." }, 400);
    }
    if (!consumeRateLimit(auth.claims.sub)) {
      return json(
        { error: "Too many voice recordings. Wait a few minutes before trying again." },
        429,
      );
    }
    const reservation = await beginTranscribeBilling();
    try {
      const text = await transcribeVoice(audio, AbortSignal.any([request.signal, timeout]));
      await settleCredits(reservation.id, TRANSCRIBE_CREDITS);
      return json({ text });
    } catch (error) {
      await releaseCredits(reservation.id).catch(() => undefined);
      throw error;
    }
  } catch (error) {
    if (error instanceof BillingError) {
      return json({ error: error.message }, error.status);
    }
    if (error instanceof AiProviderError) {
      return json({ error: error.message }, error.status);
    }
    if (timeout.aborted) {
      return json({ error: "Transcription timed out. Please try again." }, 504);
    }
    if (!request.signal.aborted) {
      console.error(
        "Could not transcribe voice recording:",
        error instanceof Error ? error.name : "Unknown error",
      );
    }
    return json({ error: "Could not transcribe the recording." }, 502);
  }
}
