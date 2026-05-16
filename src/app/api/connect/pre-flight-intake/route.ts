import { NextResponse } from "next/server";
import {
  buildPreFlightObjectKey,
  createR2StagingS3Client,
  putPreFlightObject,
  requireR2PreFlightStagingEnv,
  sanitizePreFlightFilenameForKey,
} from "@/lib/r2-pre-flight-staging";
import {
  findMsaExecution,
  getRtfctConnectTier,
  getRequestIp,
  patchConnectOrgMatrix,
  recordConnectEvent,
  RTFCT_CONNECT_ENTITY,
} from "@/lib/rtfct-connect";
import { isEmail } from "@/lib/briefing";
import { sha256HexFromArrayBuffer } from "@/lib/edge-crypto";

export const runtime = "edge";

const MAX_POLICY_FILES = 20;
const MAX_FILE_BYTES = 15 * 1024 * 1024;
const SAFE_NAME_MAX = 240;

const POLICY_EXTENSIONS = new Set(["pdf", "docx", "txt"]);
const BRAND_EXTENSIONS = new Set(["png", "svg"]);

function extOfFilename(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "";
}

type StagedBlobMeta = {
  filename: string;
  bytes: number;
  mime: string;
  ext: string;
  sha256_hex: string;
  r2_object_key: string;
};

export async function POST(request: Request): Promise<Response> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "invalid_form_data" }, { status: 400 });
  }

  const checkoutId = typeof form.get("checkoutId") === "string" ? form.get("checkoutId")!.toString().trim() : "";
  const tierPayload = typeof form.get("tierId") === "string" ? form.get("tierId")!.toString().trim() : "";
  const legalComplianceEmailRaw =
    typeof form.get("legalComplianceEmail") === "string" ? form.get("legalComplianceEmail")!.toString().trim() : "";
  const technicalIntegratorEmailRaw =
    typeof form.get("technicalIntegratorEmail") === "string" ? form.get("technicalIntegratorEmail")!.toString().trim() : "";

  const legalComplianceEmailNorm = legalComplianceEmailRaw.toLowerCase();
  const technicalIntegratorEmailNorm = technicalIntegratorEmailRaw.toLowerCase();

  if (!checkoutId || !isEmail(legalComplianceEmailNorm) || !isEmail(technicalIntegratorEmailNorm)) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  const msa = await findMsaExecution(checkoutId);
  if (!msa) {
    return NextResponse.json({ error: "msa_not_found" }, { status: 404 });
  }

  const tier = getRtfctConnectTier(tierPayload || msa.tierId);
  if (!tier || tier.id !== msa.tierId) {
    return NextResponse.json({ error: "tier_mismatch" }, { status: 409 });
  }

  const policyEntries = form.getAll("policyFiles").filter((v): v is File => typeof v !== "string" && v instanceof File);
  if (policyEntries.length > MAX_POLICY_FILES) {
    return NextResponse.json({ error: "policy_file_limit" }, { status: 400 });
  }

  const sovereign = msa.tierId === "sovereign_vault";
  const brandingField = form.get("branding");
  const brandingFile = typeof brandingField !== "string" && brandingField instanceof File && brandingField.size > 0 ? brandingField : null;

  if (!sovereign && brandingFile) {
    return NextResponse.json({ error: "branding_not_applicable" }, { status: 400 });
  }

  type PreparedUpload =
    | { kind: "policy"; file: File; ext: string }
    | { kind: "branding"; file: File; ext: string; mime: string };

  const prepared: PreparedUpload[] = [];

  for (const file of policyEntries) {
    if (!file.name || file.size === 0) continue;
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: "policy_file_too_large" }, { status: 400 });
    }
    const ext = extOfFilename(file.name);
    if (!POLICY_EXTENSIONS.has(ext)) {
      return NextResponse.json({ error: "policy_file_type" }, { status: 400 });
    }
    prepared.push({ kind: "policy", file, ext });
  }

  let brandingPrep: PreparedUpload | null = null;
  if (sovereign && brandingFile) {
    if (brandingFile.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: "branding_file_too_large" }, { status: 400 });
    }
    const ext = extOfFilename(brandingFile.name);
    if (!BRAND_EXTENSIONS.has(ext)) {
      return NextResponse.json({ error: "branding_file_type" }, { status: 400 });
    }
    const mime = brandingFile.type || "";
    const mimeOk =
      ext === "png"
        ? mime === "" || mime === "image/png"
        : mime === "" || mime === "image/svg+xml" || ext === "svg";
    if (!mimeOk && mime !== "") {
      return NextResponse.json({ error: "branding_mime_mismatch" }, { status: 400 });
    }
    brandingPrep = {
      kind: "branding",
      file: brandingFile,
      ext,
      mime: mime || (ext === "png" ? "image/png" : "image/svg+xml"),
    };
  }

  let stagingClient: ReturnType<typeof createR2StagingS3Client> | undefined;
  let stagingBucket: string | undefined;
  if (prepared.length > 0 || brandingPrep) {
    let env: ReturnType<typeof requireR2PreFlightStagingEnv>;
    try {
      env = requireR2PreFlightStagingEnv();
    } catch {
      console.error(
        "r2_staging_not_configured: set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_STAGING_BUCKET_NAME.",
      );
      return NextResponse.json({ error: "r2_staging_not_configured" }, { status: 500 });
    }
    stagingClient = createR2StagingS3Client(env);
    stagingBucket = env.bucket;
  }

  const policyManifest: StagedBlobMeta[] = [];

  async function stageOne(file: File, ext: string, contentTypeGuess: string): Promise<StagedBlobMeta> {
    const ab = await file.arrayBuffer();
    const buf = new Uint8Array(ab);
    const sha256Hex = await sha256HexFromArrayBuffer(ab);
    const safeSegment = sanitizePreFlightFilenameForKey(file.name.slice(0, 512), SAFE_NAME_MAX);
    const key = buildPreFlightObjectKey(msa!.id, sha256Hex, safeSegment);

    try {
      await putPreFlightObject({
        client: stagingClient!,
        bucket: stagingBucket!,
        key,
        body: buf,
        contentType: contentTypeGuess || "application/octet-stream",
      });
    } catch (err) {
      console.error("r2_upload_failed", err);
      throw new Error("r2_upload_failed");
    }

    return {
      filename: file.name.slice(0, 512),
      bytes: buf.byteLength,
      mime: contentTypeGuess || "application/octet-stream",
      ext,
      sha256_hex: sha256Hex,
      r2_object_key: key,
    };
  }

  try {
    for (const row of prepared) {
      policyManifest.push(
        await stageOne(row.file, row.ext, row.file.type || "application/octet-stream"),
      );
    }
  } catch (e) {
    if (e instanceof Error && e.message === "r2_upload_failed") {
      return NextResponse.json({ error: "r2_upload_failed" }, { status: 500 });
    }
    throw e;
  }

  let brandingManifest: StagedBlobMeta | null = null;
  if (brandingPrep && stagingClient && stagingBucket) {
    try {
      brandingManifest = await stageOne(brandingPrep.file, brandingPrep.ext, brandingPrep.mime);
    } catch (e) {
      if (e instanceof Error && e.message === "r2_upload_failed") {
        return NextResponse.json({ error: "r2_upload_failed" }, { status: 500 });
      }
      throw e;
    }
  }

  await patchConnectOrgMatrix(msa.id, {
    signatoryEmail: legalComplianceEmailNorm,
    cisoEmail: technicalIntegratorEmailNorm,
  });

  await recordConnectEvent({
    checkoutId: msa.id,
    kind: "pre_flight_configuration_secured",
    detail: {
      entity: RTFCT_CONNECT_ENTITY,
      tier_id: tier.id,
      tier_name: tier.name,
      signer_name: msa.signerName,
      company: msa.admin.company,
      legal_compliance_admin_email: legalComplianceEmailNorm,
      technical_integrator_email: technicalIntegratorEmailNorm,
      policy_files: policyManifest,
      institutional_branding: brandingManifest
        ? {
            filename: brandingManifest.filename,
            bytes: brandingManifest.bytes,
            mime: brandingManifest.mime,
            ext: brandingManifest.ext,
            sha256_hex: brandingManifest.sha256_hex,
            r2_object_key: brandingManifest.r2_object_key,
          }
        : null,
      client_ip: getRequestIp(),
      transport_note: "https_tls_in_transit",
    },
  });

  return NextResponse.json({ ok: true });
}
