import "server-only";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { CanvasMediaMimeType } from "@/lib/canvas-media";

const UPLOAD_URL_TTL_SECONDS = 15 * 60;
const READ_URL_TTL_SECONDS = 60 * 60 * 24;

export class R2ConfigurationError extends Error {
  constructor() {
    super(
      "Cloudflare R2 is not configured. Set CLOUDFLARE_R2_ACCOUNT_ID, CLOUDFLARE_R2_BUCKET, CLOUDFLARE_R2_ACCESS_KEY_ID, and CLOUDFLARE_R2_SECRET_ACCESS_KEY.",
    );
  }
}

let client: S3Client | null = null;
let bucket: string | null = null;
let clientEndpoint: string | null = null;

function getR2() {
  const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
  const bucketName = process.env.CLOUDFLARE_R2_BUCKET;
  const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;

  if (!accountId || !bucketName || !accessKeyId || !secretAccessKey) {
    throw new R2ConfigurationError();
  }

  const endpoint =
    process.env.CLOUDFLARE_R2_ENDPOINT ||
    `https://${accountId}.r2.cloudflarestorage.com`;

  if (!client || bucket !== bucketName || clientEndpoint !== endpoint) {
    client = new S3Client({
      region: "auto",
      endpoint,
      credentials: { accessKeyId, secretAccessKey },
    });
    bucket = bucketName;
    clientEndpoint = endpoint;
  }

  return { client, bucket };
}

export async function createR2UploadUrl(
  objectKey: string,
  mimeType: CanvasMediaMimeType,
  fileSize: number,
) {
  const r2 = getR2();
  return getSignedUrl(
    r2.client,
    new PutObjectCommand({
      Bucket: r2.bucket,
      Key: objectKey,
      ContentType: mimeType,
      ContentLength: fileSize,
    }),
    {
      expiresIn: UPLOAD_URL_TTL_SECONDS,
      signableHeaders: new Set(["content-length", "content-type"]),
    },
  );
}

export async function createR2ReadUrl(objectKey: string) {
  const r2 = getR2();
  return getSignedUrl(
    r2.client,
    new GetObjectCommand({ Bucket: r2.bucket, Key: objectKey }),
    { expiresIn: READ_URL_TTL_SECONDS },
  );
}

export async function deleteR2Object(objectKey: string) {
  const r2 = getR2();
  await r2.client.send(
    new DeleteObjectCommand({ Bucket: r2.bucket, Key: objectKey }),
  );
}

export async function listR2Objects(prefix: string, limit: number) {
  const r2 = getR2();
  const objects: { key: string; lastModified: Date }[] = [];
  let continuationToken: string | undefined;

  do {
    const page = await r2.client.send(
      new ListObjectsV2Command({
        Bucket: r2.bucket,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      }),
    );
    for (const object of page.Contents ?? []) {
      if (object.Key && object.LastModified) {
        objects.push({ key: object.Key, lastModified: object.LastModified });
      }
    }
    continuationToken = page.IsTruncated
      ? page.NextContinuationToken
      : undefined;
  } while (continuationToken && objects.length < limit);

  return objects.slice(0, limit);
}

export async function getR2ObjectLastModified(objectKey: string) {
  const r2 = getR2();
  try {
    const object = await r2.client.send(
      new HeadObjectCommand({ Bucket: r2.bucket, Key: objectKey }),
    );
    return object.LastModified ?? null;
  } catch (error) {
    if (error instanceof Error && error.name === "NotFound") return null;
    throw error;
  }
}
