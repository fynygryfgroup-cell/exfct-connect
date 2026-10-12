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
docker cp /opt/rtfct-cloud/rtfctbrand/img/rtfct-logo.svg rtfct-cloud-app:/tmp/rtfct-logo.svg
$O theming:config logo /tmp/rtfct-logo.svg
$O theming:config logoheader /tmp/rtfct-logo.svg
