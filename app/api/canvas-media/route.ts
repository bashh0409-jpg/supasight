import { randomUUID } from "node:crypto";
import { isUuid } from "@/lib/ids";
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
  getR2ObjectLastModified,
  listR2Objects,
  R2ConfigurationError,
} from "@/lib/cloudflare/r2";
import { assertStorageLimit } from "@/lib/billing/account";
import { BillingError } from "@/lib/billing/errors";

const MAX_REQUEST_BODY_BYTES = 64 * 1024;
const MAX_READ_URLS = 250;
const MAX_UPLOADS = 50;
const MAX_DELETES = 100;
const MAX_SWEEP_OBJECTS = 2000;
// Files younger than this may belong to an upload that has not saved its row yet.
const ORPHAN_MIN_AGE_MS = 24 * 60 * 60 * 1000;

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null;
}

function isProjectId(value: unknown): value is string {
  return isUuid(value);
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
  const { data: auth, error: authError } = await client.auth.getClaims();
  const userId = auth?.claims.sub;
  if (authError || !userId) {
    return errorResponse("Sign in before managing project media.", 401);
  }

  const action = body.action;
  const ownerOnly = action !== "read" && action !== "download";
  let projectQuery = client
    .from("projects")
    .select("id, user_id")
    .eq("id", projectId);
  if (ownerOnly) projectQuery = projectQuery.eq("user_id", userId);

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
    if (action === "download") {
      if (typeof body.storagePath !== "string" || body.storagePath.length > 160) {
        return errorResponse("The media storage key is invalid.", 400);
      }

      const { data: media, error: mediaError } = await client
        .from("project_canvas_images")
        .select("storage_provider, mime_type, file_size")
        .eq("project_id", projectId)
        .eq("storage_path", body.storagePath)
        .maybeSingle();
      if (mediaError) {
        console.error("Could not verify canvas media:", mediaError);
        return errorResponse("Could not verify the stored media.", 500);
      }
      if (!media || !isCanvasMediaMimeType(media.mime_type)) {
        return errorResponse("The stored media could not be found.", 404);
      }

      const maxSize = getCanvasMediaMaxSize(media.mime_type);
      if (typeof media.file_size === "number" && media.file_size > maxSize) {
        return errorResponse("The stored media exceeds its allowed size.", 413);
      }

      if (media.storage_provider === "r2") {
        if (!isObjectKeyForProject(projectId, body.storagePath)) {
          return errorResponse("The media storage key is invalid.", 400);
        }

        const signedUrl = await createR2ReadUrl(body.storagePath);
        const response = await fetch(signedUrl);
        const contentLength = Number(response.headers.get("content-length"));
        if (!response.ok || !response.body) {
          return errorResponse("Could not read the stored media.", 502);
        }
        if (Number.isFinite(contentLength) && contentLength > maxSize) {
          await response.body.cancel();
          return errorResponse("The stored media exceeds its allowed size.", 413);
        }
        return new Response(response.body, {
          headers: {
            "Cache-Control": "private, no-store",
            "Content-Type": media.mime_type,
          },
        });
      }

      if (media.storage_provider === "supabase") {
        const { data, error: downloadError } = await client.storage
          .from("project-inspiration")
          .download(body.storagePath);
        if (downloadError) {
          console.error("Could not download stored canvas media:", downloadError);
          return errorResponse("Could not read the stored media.", 502);
        }
        if (data.size > maxSize) {
          return errorResponse("The stored media exceeds its allowed size.", 413);
        }
        return new Response(data.stream(), {
          headers: {
            "Cache-Control": "private, no-store",
            "Content-Type": media.mime_type,
          },
        });
      }

      return errorResponse("The stored media provider is unsupported.", 400);
    }

    if (action === "upload") {
      if (
        !Array.isArray(body.files) ||
        body.files.length === 0 ||
        body.files.length > MAX_UPLOADS
      ) {
        return errorResponse("The media upload request is invalid.", 400);
      }

      const files: { objectKey: string; mimeType: keyof typeof CANVAS_IMAGE_EXTENSIONS; fileSize: number }[] = [];
      for (const file of body.files) {
        if (
          !isRecord(file) ||
          !isCanvasMediaMimeType(file.mimeType) ||
          typeof file.fileSize !== "number" ||
          !Number.isInteger(file.fileSize) ||
          file.fileSize < 1 ||
          file.fileSize > getCanvasMediaMaxSize(file.mimeType)
        ) {
          return errorResponse("The media type or file size is not supported.", 400);
        }

        const objectKey =
          file.storagePath === undefined
            ? `${projectId}/${randomUUID()}.${CANVAS_IMAGE_EXTENSIONS[file.mimeType]}`
            : file.storagePath;
        if (!isObjectKeyForProject(projectId, objectKey)) {
          return errorResponse("The media storage key is invalid.", 400);
        }
        files.push({ objectKey, mimeType: file.mimeType, fileSize: file.fileSize });
      }

      try {
        await assertStorageLimit(
          files.reduce((total, file) => total + file.fileSize, 0),
        );
      } catch (error) {
        if (error instanceof BillingError) {
          return errorResponse(error.message, error.status);
        }
        throw error;
      }

      const uploads = await Promise.all(
        files.map(async ({ objectKey, mimeType, fileSize }) => {
          const [uploadUrl, signedUrl] = await Promise.all([
            createR2UploadUrl(objectKey, mimeType, fileSize),
            createR2ReadUrl(objectKey),
          ]);
          return { storagePath: objectKey, uploadUrl, signedUrl };
        }),
      );
      return Response.json({ uploads });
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
      if (
        !Array.isArray(body.storagePaths) ||
        body.storagePaths.length === 0 ||
        body.storagePaths.length > MAX_DELETES ||
        !body.storagePaths.every((path) => isObjectKeyForProject(projectId, path))
      ) {
        return errorResponse("The media storage keys are invalid.", 400);
      }

      await Promise.all(
        body.storagePaths.map((storagePath) => deleteR2Object(storagePath)),
      );
      return Response.json({ deleted: body.storagePaths.length });
    }

    if (action === "sweep") {
      const cutoff = Date.now() - ORPHAN_MIN_AGE_MS;
      const candidates = (
        await listR2Objects(`${projectId}/`, MAX_SWEEP_OBJECTS)
      )
        .filter(
          (object) =>
            object.lastModified.getTime() < cutoff &&
            isObjectKeyForProject(projectId, object.key),
        )
        .map((object) => object.key);
      if (candidates.length === 0) return Response.json({ deleted: 0 });

      const { data: unreferenced, error: unreferencedError } = await client.rpc(
        "find_unreferenced_canvas_media",
        { target_project_id: projectId, candidate_paths: candidates },
      );
      if (unreferencedError || !Array.isArray(unreferenced)) {
        console.error("Could not find orphaned canvas media:", unreferencedError);
        return errorResponse("Could not check this project's stored media.", 500);
      }

      let deleted = 0;
      for (const storagePath of unreferenced) {
        if (!isObjectKeyForProject(projectId, storagePath)) continue;
        // Re-check the age: an undo may have re-uploaded this file since the listing.
        const lastModified = await getR2ObjectLastModified(storagePath);
        if (!lastModified || lastModified.getTime() >= cutoff) continue;
        await deleteR2Object(storagePath);
        deleted += 1;
      }
      return Response.json({ deleted });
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
