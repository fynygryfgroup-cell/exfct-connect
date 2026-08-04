/**
 * connect.rtfct.net router (FYNYGRYF zone -> CIVITAS LLC Pages).
 *
 * The rtfct.net zone lives in the FYNYGRYF account, but Connect's sovereign
 * primary now runs on Cloudflare Pages in the CIVITAS LLC account. This worker
 * sits on connect.rtfct.net (FYNYGRYF) and reverse-proxies every request to the
 * LLC Pages deployment. Reversible: delete the route and connect.rtfct.net falls
 * back to the intact FYNYGRYF Pages project.
 *
 * It is intentionally account-agnostic — ORIGIN is a var — so the same shape can
 * later route different hostnames/tenants to different account deployments.
 */
export interface Env {
  ORIGIN: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = new URL(env.ORIGIN);
    const incoming = new URL(request.url);
    const clientHost = incoming.host;

    const target = new URL(incoming.toString());
    target.protocol = origin.protocol;
    target.host = origin.host;
    target.port = origin.port;

    const proxyReq = new Request(target.toString(), request);
    proxyReq.headers.set("host", origin.host);
    proxyReq.headers.set("x-forwarded-host", clientHost);
    proxyReq.headers.set("x-forwarded-proto", "https");

    const upstream = await fetch(proxyReq, { redirect: "manual" });
    const resp = new Response(upstream.body, upstream);
    resp.headers.set("x-rtfct-router", "civitas-llc");

    // Rewrite any origin-host redirect back to the public hostname.
    const loc = resp.headers.get("location");
    if (loc) {
      try {
        const locUrl = new URL(loc, `${origin.protocol}//${origin.host}`);
        if (locUrl.host === origin.host) {
          locUrl.protocol = "https:";
          locUrl.host = clientHost;
          resp.headers.set("location", locUrl.toString());
        }
      } catch {
        /* leave relative/opaque Location untouched */
      }
    }
    return resp;
  },
};
