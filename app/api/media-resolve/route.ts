import { createClient } from "@/lib/supabase/server";
import {
  MediaResolveError,
  resolveMediaFromUrl,
} from "@/lib/media";

export const maxDuration = 90;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const client = await createClient();
  const { data: auth, error: authError } = await client.auth.getClaims();
  const userId = auth?.claims.sub;
  if (authError || !userId) {
    return Response.json(
      { error: "Sign in before importing media." },
      { status: 401 },
    );
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > 8192) {
    return Response.json({ error: "Invalid request body." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!isRecord(body) || typeof body.url !== "string") {
    return Response.json({ error: "Enter a page or media URL." }, { status: 400 });
  }

  const projectId = typeof body.projectId === "string" ? body.projectId : "";
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      projectId,
    )
  ) {
    return Response.json(
      { error: "Open a saved project before importing media." },
      { status: 400 },
    );
  }

  const { data: project, error: projectError } = await client
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  if (projectError) {
    console.error("Could not check media import project access:", projectError);
    return Response.json(
      { error: "Could not verify access to this project." },
      { status: 500 },
    );
  }
  if (!project) {
    return Response.json(
      { error: "You do not have permission to add media to this project." },
      { status: 403 },
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 75_000);

  try {
    const result = await resolveMediaFromUrl(body.url, controller.signal);
    return Response.json(result);
  } catch (error) {
    if (error instanceof MediaResolveError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error("Could not resolve media URL:", error);
    return Response.json(
      { error: "Could not resolve media from that URL." },
      { status: 502 },
    );
  } finally {
    clearTimeout(timeout);
  }
}
