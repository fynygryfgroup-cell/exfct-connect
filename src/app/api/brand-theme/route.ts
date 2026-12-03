import { loadBrand, themeCss } from "@/lib/brand-theme";
import { storefrontForHost } from "@/lib/storefront";

export const runtime = "edge";

export async function GET(request: Request): Promise<Response> {
  const { theme } = await loadBrand(storefrontForHost(request.headers.get("host")).key);
  return new Response(themeCss(theme), {
    headers: { "content-type": "text/css; charset=utf-8", "cache-control": "public, max-age=300", vary: "host" },
  });
}
