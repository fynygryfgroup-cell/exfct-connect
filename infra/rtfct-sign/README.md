# RTFCT SIGN: SIGNATURE FIRST

Signers draw their signature before LibreSign opens the agreement. Lives on the RTFCT Nextcloud (VM 3214, 10.10.20.214, `/opt/rtfct-cloud`).

- `rtfct-start.conf` is mounted to `/etc/apache2/conf-enabled/rtfct-start.conf`. It no longer redirects: signers open `/apps/libresign/p/sign/<uuid>`, read the document, and draw their signature in LibreSign's own dialog when they click Sign. The old cookie-gated redirect to `/rtfct-start/` looped inside Connect's embedded signing frame, because browsers drop a SameSite=Lax cookie in a cross-site iframe.
- `site/` is mounted to `/var/www/rtfct-start`. It holds the retired signature-first page and nothing links to it.
- Reload after edits: `sudo docker exec rtfct-cloud-app apache2ctl graceful`.
- Public host is `https://sign.exfct.com`: tunnel `exfct-sign-164` (CIVITAS GROUP LLC account a68c…, ingress to `http://localhost:8080`), run on VM 3214 by `cloudflared-exfct-sign.service` with its token in `/etc/cloudflared/exfct-sign-token`. It sits on the same site as connect.exfct.com, so the embedded signer keeps its cookies. `rtfct-sign.fynygryfgroup.com` (tunnel `rtfct-cloud-164`, FYNYGRYF account) still serves older links.
