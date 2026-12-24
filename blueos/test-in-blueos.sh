#!/usr/bin/env bash
# Starts a real BlueOS next to the extension and asks it whether it found the page.
# Usage: blueos/test-in-blueos.sh <image of the extension> [version of BlueOS]
set -euo pipefail
image=$1
core="bluerobotics/blueos-core:${2:-1.4.7}"
work=$(mktemp -d)
mkdir -p "$work"/{logs,config,etc,userdata,extensions,bin}

docker run -d --name tether-planner -p 8080 "$image"
docker run -d --privileged --network=host --pid=host --name=blueos-core \
  -v /dev:/dev -v /sys:/sys -v /var/run/docker.sock:/var/run/docker.sock -v /run/udev:/run/udev:ro \
  -v /etc/machine-id:/etc/machine-id:ro -v /var/run/dbus:/var/run/dbus \
  -v "$work/logs:/var/logs/blueos" -v "$work/config:/root/.config" -v "$work/etc:/etc/blueos" \
  -v "$work/userdata:/usr/blueos/userdata" -v "$work/extensions:/usr/blueos/extensions" -v "$work/bin:/usr/blueos/bin" \
  -e BLUEOS_DISABLE_MEMORY_LIMIT=true -e BLUEOS_DISABLE_STARTUP_UPDATE=true "$core"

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
