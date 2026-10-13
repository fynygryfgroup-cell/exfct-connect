import { reply } from "@/lib/accounts/http";
import { endSession, sameOriginJson } from "@/lib/accounts/session";

export const runtime = "edge";

export async function POST(request: Request): Promise<Response> {
  if (!sameOriginJson(request)) return reply({ error: "forbidden" }, 403);
  await endSession();
  return reply({ ok: true });
}
