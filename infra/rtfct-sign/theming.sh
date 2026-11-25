#!/bin/sh
# Apply RTFCT theming on the signing host. Run on the VM: sh theming.sh
set -e
O="docker exec -u www-data rtfct-cloud-app php occ"
$O theming:config name "RTFCT"
$O theming:config url "https://rtfct.net"
$O theming:config slogan "AI accountability, enforced"
$O theming:config primary_color "#C9A227"
$O theming:config background_color "#050505"
$O theming:config background backgroundColor
$O theming:config disable-user-theming yes
docker cp /opt/rtfct-cloud/rtfctbrand/img/rtfct-wordmark.svg rtfct-cloud-app:/tmp/rtfct-logo.svg
$O theming:config logo /tmp/rtfct-logo.svg
$O theming:config logoheader /tmp/rtfct-logo.svg
docker cp /opt/rtfct-cloud/rtfctbrand/img/favicon.ico rtfct-cloud-app:/tmp/rtfct-favicon.ico
$O theming:config favicon /tmp/rtfct-favicon.ico
# PDF footer stamp and LibreSign mail subjects read RTFCT, not LibreSign.
$O config:app:set libresign footer_signed_by --value "Signed electronically through RTFCT."
$O config:app:set libresign footer_link_to_site --value "https://rtfct.net"
docker exec rtfct-cloud-app mkdir -p /var/www/html/themes/rtfct
docker cp /opt/rtfct-cloud/theme/custom_apps rtfct-cloud-app:/var/www/html/themes/rtfct/
docker exec rtfct-cloud-app chown -R www-data:www-data /var/www/html/themes/rtfct
$O config:system:set theme --value rtfct
