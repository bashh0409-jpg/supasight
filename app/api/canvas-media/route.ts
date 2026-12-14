import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import {
  CANVAS_IMAGE_EXTENSIONS,
  getCanvasMediaMaxSize,
  isCanvasMediaMimeType,
} from "@/lib/canvas-media";
import {
  createR2ReadUrl,
  createR2UploadUrl,
  deleteR2Object,
  R2ConfigurationError,
} from "@/lib/cloudflare/r2";

const MAX_REQUEST_BODY_BYTES = 64 * 1024;
const MAX_READ_URLS = 250;

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null;
}

function isProjectId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

function isObjectKeyForProject(projectId: string, value: unknown): value is string {
  if (typeof value !== "string" || value.length > 160) return false;
  const prefix = `${projectId}/`;
  if (!value.startsWith(prefix)) return false;

  const fileName = value.slice(prefix.length);
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.[a-z0-9]{1,8}$/i.test(
    fileName,
  );
}

function errorResponse(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return errorResponse("Invalid request origin.", 403);
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) {
    return errorResponse("Invalid request body.", 413);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid request body.", 400);
  }
  if (!isRecord(body) || !isProjectId(body.projectId)) {
    return errorResponse("Open a saved project before managing media.", 400);
  }
  const projectId = body.projectId;

  const client = await createClient();
  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser();
  if (authError || !user) {
    return errorResponse("Sign in before managing project media.", 401);
  }

  const action = body.action;
  const ownerOnly = action !== "read";
  let projectQuery = client
    .from("projects")
    .select("id, user_id")
    .eq("id", projectId);
  if (ownerOnly) projectQuery = projectQuery.eq("user_id", user.id);

  const { data: project, error: projectError } =
    await projectQuery.maybeSingle();
  if (projectError) {
    console.error("Could not verify project media access:", projectError);
    return errorResponse("Could not verify access to this project.", 500);
  }
  if (!project) {
    return errorResponse(
      ownerOnly
        ? "You do not have permission to change media in this project."
        : "This project could not be found or you do not have access.",
      ownerOnly ? 403 : 404,
    );
  }

  try {
    if (action === "upload") {
      if (
        !isCanvasMediaMimeType(body.mimeType) ||
        typeof body.fileSize !== "number" ||
        !Number.isInteger(body.fileSize) ||
        body.fileSize < 1 ||
        body.fileSize > getCanvasMediaMaxSize(body.mimeType)
      ) {
        return errorResponse("The media type or file size is not supported.", 400);
      }

      const objectKey =
        body.storagePath === undefined
          ? `${projectId}/${randomUUID()}.${CANVAS_IMAGE_EXTENSIONS[body.mimeType]}`
          : body.storagePath;
      if (!isObjectKeyForProject(projectId, objectKey)) {
        return errorResponse("The media storage key is invalid.", 400);
      }

      const [uploadUrl, signedUrl] = await Promise.all([
        createR2UploadUrl(objectKey, body.mimeType, body.fileSize),
        createR2ReadUrl(objectKey),
      ]);
      return Response.json({ storagePath: objectKey, uploadUrl, signedUrl });
    }

    if (action === "read") {
      if (!Array.isArray(body.storagePaths)) {
        return errorResponse("The media storage keys are invalid.", 400);
      }
      if (body.storagePaths.length > MAX_READ_URLS) {
        return errorResponse("Too many media objects were requested.", 400);
      }

      const storagePaths = body.storagePaths.filter(
        (path): path is string => isObjectKeyForProject(projectId, path),
      );
      if (storagePaths.length !== body.storagePaths.length) {
        return errorResponse("The media storage keys are invalid.", 400);
      }

      const signedUrls = await Promise.all(
        storagePaths.map(async (storagePath) => ({
          storagePath,
          url: await createR2ReadUrl(storagePath),
        })),
      );
      return Response.json({ signedUrls });
    }

    if (action === "delete") {
      if (!isObjectKeyForProject(projectId, body.storagePath)) {
        return errorResponse("The media storage key is invalid.", 400);
      }

      await deleteR2Object(body.storagePath);
      return Response.json({ deleted: true });
    }

    return errorResponse("Unsupported media operation.", 400);
  } catch (error) {
    if (error instanceof R2ConfigurationError) {
      return errorResponse(error.message, 503);
    }
    console.error("Could not complete Cloudflare R2 media operation:", error);
    return errorResponse("Could not complete the media operation.", 502);
  }
}
