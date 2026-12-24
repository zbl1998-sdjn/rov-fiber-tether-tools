#!/usr/bin/env bash
# Starts a real BlueOS next to the extension and asks it whether it found the page.
# Usage: blueos/test-in-blueos.sh <image of the extension> [run|install] [version of BlueOS]
#   run      start the image beside BlueOS (for an image that was built here)
#   install  let BlueOS download and install it, as with the plus sign on its Extensions page
set -euo pipefail
image=$1
how=${2:-run}
core="bluerobotics/blueos-core:${3:-1.4.7}"
work=$(mktemp -d)
mkdir -p "$work"/{logs,config,etc,userdata,extensions,bin}

[ "$how" = install ] || docker run -d --name tether-planner -p 8080 "$image"
docker run -d --privileged --network=host --pid=host --name=blueos-core \
  -v /dev:/dev -v /sys:/sys -v /var/run/docker.sock:/var/run/docker.sock -v /run/udev:/run/udev:ro \
  -v /etc/machine-id:/etc/machine-id:ro -v /var/run/dbus:/var/run/dbus \
  -v "$work/logs:/var/logs/blueos" -v "$work/config:/root/.config" -v "$work/etc:/etc/blueos" \
  -v "$work/userdata:/usr/blueos/userdata" -v "$work/extensions:/usr/blueos/extensions" -v "$work/bin:/usr/blueos/bin" \
  -e BLUEOS_DISABLE_MEMORY_LIMIT=true -e BLUEOS_DISABLE_STARTUP_UPDATE=true "$core"

if [ "$how" = install ]; then
  for _ in $(seq 60); do curl -fsS -m 5 http://localhost/kraken/v1.0/installed_extensions > /dev/null 2>&1 && break; sleep 3; done
  here=$(dirname "$0")
  permissions=$(sed -n "/^LABEL permissions='/,/^}'/p" "$here/Dockerfile" | sed "s/^LABEL permissions='//; s/^}'/}/; s/ *\\\\$//" | jq -c .)
  jq -n --arg docker "${image%:*}" --arg tag "${image##*:}" --arg permissions "$permissions" \
    '{identifier: "optyron.tether-planner", name: "Tether Planner", docker: $docker, tag: $tag, permissions: $permissions, enabled: true}' > "$work/install.json"
  cat "$work/install.json"
  curl -sS -m 180 -o "$work/answer.txt" -w 'BlueOS answers the installation with %{http_code}\n' \
    -H 'Content-Type: application/json' --data @"$work/install.json" http://localhost/kraken/v1.0/extension/install
  tail -c 400 "$work/answer.txt"; echo
fi

echo "Waiting for BlueOS to list the page"
for _ in $(seq 60); do
  found=$(curl -fsS -m 10 http://localhost/helper/v1.0/web_services 2>/dev/null \
    | jq -c '.[] | select(.metadata.name == "Tether Planner")' || true)
  [ -n "$found" ] && break
  sleep 5
done
[ -n "${found:-}" ] || { echo "BlueOS did not list the page"; docker logs --tail 80 blueos-core; exit 1; }
echo "$found" | jq '{title, port, path, metadata}'

name=$(echo "$found" | jq -r .metadata.sanitized_name)
# BlueOS writes the address of a new extension into its web server a moment after it found the page.
for _ in $(seq 30); do
  page=$(curl -fsSL -m 20 "http://localhost/extensionv2/$name/" 2>/dev/null || true)
  grep -q "<title>Tether Planner</title>" <<<"$page" && break
  page=
  sleep 3
done
[ -n "$page" ] || { echo "BlueOS lists the page but does not open it"; docker exec blueos-core ls /home/pi/tools/nginx/extensions; docker logs --tail 60 blueos-core; exit 1; }
echo "BlueOS opens the page at /extensionv2/$name/"
