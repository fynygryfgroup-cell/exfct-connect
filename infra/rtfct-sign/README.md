# RTFCT SIGN: SIGNATURE FIRST

Signers draw their signature before LibreSign opens the agreement. Lives on the RTFCT Nextcloud (VM 3214, 10.10.20.214, `/opt/rtfct-cloud`).

- `rtfct-start.conf` is mounted to `/etc/apache2/conf-enabled/rtfct-start.conf`. A GET to `/apps/libresign/p/sign/<uuid>` without the `rtfct-sig-ready` cookie is sent to `/rtfct-start/?uuid=<uuid>`.
- `site/` is mounted to `/var/www/rtfct-start`. Copy `public/invoice-assets/Montserrat-{Regular,Medium}.ttf` next to `index.html`. The page shows the saved signature, or a pad to draw one. It saves the drawing through LibreSign's own API (`POST /ocs/v2.php/apps/libresign/api/v1/signature/elements`, header `libresign-sign-request-uuid`), which stores it in the signer's session. It then sets the cookie for that one document path and opens the document, which already has the signature.
- Reload after edits: `sudo docker exec rtfct-cloud-app apache2ctl graceful`.
- If signing moves to sign.rtfct.net, update the absolute host in `rtfct-start.conf`.
