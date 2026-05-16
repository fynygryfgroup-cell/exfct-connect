import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

/** Cloudflare R2 staging for Connect pre-flight intake (S3-compatible). */
export type R2PreFlightStagingEnv = {
  accountId: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
};

/** Returns parsed config only when all required variables are present and non-empty. */
export function readR2PreFlightStagingEnv(): R2PreFlightStagingEnv | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const bucket = process.env.R2_STAGING_BUCKET_NAME?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();

  if (!accountId || !bucket || !accessKeyId || !secretAccessKey) return null;

  return { accountId, bucket, accessKeyId, secretAccessKey };
}

/**
 * Ensures all R2 staging env vars are present. Call only when policy or branding binaries must persist.
 */
export function requireR2PreFlightStagingEnv(): R2PreFlightStagingEnv {
  const parsed = readR2PreFlightStagingEnv();
  if (!parsed) {
    throw new Error("r2_staging_env_incomplete");
  }
  return parsed;
}

export function createR2StagingS3Client(config: R2PreFlightStagingEnv): S3Client {
  return new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

/** Collapse path segments and replace characters unsafe for single object-key segments. */
export function sanitizePreFlightFilenameForKey(original: string, maxChars: number): string {
  const base = original.split(/[/\\]/).pop() || "";
  const withoutTraversal = base.replace(/\.\.+/g, "_");
  const cleaned = withoutTraversal.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, Math.max(1, maxChars));
  return cleaned || "file";
}

/** `pre-flight/${checkoutId}/${sha256}-${safeFilename}` — hash prefix avoids ambiguous duplicate names. */
export function buildPreFlightObjectKey(checkoutId: string, sha256Hex: string, sanitizedFilename: string): string {
  const safeCheckout = checkoutId.replace(/[^\w.-]/g, "_").slice(0, 256);
  return `pre-flight/${safeCheckout}/${sha256Hex}-${sanitizedFilename}`;
}

export async function putPreFlightObject(input: {
  client: S3Client;
  bucket: string;
  key: string;
  body: Uint8Array | Buffer;
  contentType: string;
}): Promise<void> {
  await input.client.send(
    new PutObjectCommand({
      Bucket: input.bucket,
      Key: input.key,
      Body: input.body,
      ContentType: input.contentType,
    }),
  );
}
