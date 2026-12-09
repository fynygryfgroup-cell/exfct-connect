import { loadConnectBrand, themeCss } from "@/lib/brand-theme";

export const runtime = "edge";

export async function GET(request: Request): Promise<Response> {
  const { theme } = await loadConnectBrand(request.headers.get("host"));
  return new Response(themeCss(theme), {
    headers: { "content-type": "text/css; charset=utf-8", "cache-control": "public, max-age=300", vary: "host" },
  });
}
