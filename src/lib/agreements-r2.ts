import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { createR2StagingS3Client, type R2PreFlightStagingEnv } from "@/lib/r2-pre-flight-staging";

/** R2 bucket for executed signing packets; same S3 credentials as pre-flight staging. */
export function readR2AgreementsEnv(): R2PreFlightStagingEnv | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const bucket = process.env.R2_AGREEMENTS_BUCKET_NAME?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  if (!accountId || !bucket || !accessKeyId || !secretAccessKey) return null;
  return { accountId, bucket, accessKeyId, secretAccessKey };
}

export function executedAgreementKey(dealId: string, sha256: string): string {
  return `executed-agreements/${dealId}/${sha256}.pdf`;
}

export function clientExportKey(clientOrgId: string, sha256: string): string {
  return `client-exports/${clientOrgId}/${sha256}.json`;
}

export async function putSealedObject(
  cfg: R2PreFlightStagingEnv,
  key: string,
  bytes: Uint8Array,
  sha256: string,
  contentType: string,
): Promise<void> {
  await createR2StagingS3Client(cfg).send(
    new PutObjectCommand({ Bucket: cfg.bucket, Key: key, Body: bytes, ContentType: contentType, Metadata: { sha256 } }),
  );
}

export async function putExecutedPacket(cfg: R2PreFlightStagingEnv, key: string, bytes: Uint8Array, sha256: string): Promise<void> {
  await putSealedObject(cfg, key, bytes, sha256, "application/pdf");
}

export async function getExecutedPacket(cfg: R2PreFlightStagingEnv, key: string): Promise<Uint8Array | null> {
  try {
    const out = await createR2StagingS3Client(cfg).send(new GetObjectCommand({ Bucket: cfg.bucket, Key: key }));
    return out.Body ? await out.Body.transformToByteArray() : null;
  } catch {
    return null;
  }
}
