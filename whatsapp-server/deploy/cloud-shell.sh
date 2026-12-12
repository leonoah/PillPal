#!/usr/bin/env bash
# Run this in Oracle Cloud Shell (Console > Developer tools > Cloud Shell), not on the server.
# It finds your existing Ubuntu VM (the "leadsmng" one by default), connects with the key that
# LeadsMng's script made, and runs setup.sh there.
#
#   curl -fsSL https://raw.githubusercontent.com/leonoah/PillPal/main/whatsapp-server/deploy/cloud-shell.sh | bash
#   curl -fsSL .../cloud-shell.sh | bash -s -- <vm-name>     # another VM name
set -euo pipefail
NAME="${1:-leadsmng}"
KEY="$HOME/.ssh/leadsmng"
say() { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
T="${OCI_TENANCY:?Run this in Oracle Cloud Shell}"

[ -f "$KEY" ] || { echo "No SSH key at $KEY. Run it from the same Cloud Shell where you set up LeadsMng."; exit 1; }

say "Finding the VM \"$NAME\""
ID=$(oci compute instance list -c "$T" --display-name "$NAME" --lifecycle-state RUNNING --query 'data[0].id' --raw-output 2>/dev/null || true)
if [ -z "$ID" ] || [ "$ID" = "null" ]; then
  echo "No running VM named \"$NAME\". Running VMs:"
  oci compute instance list -c "$T" --lifecycle-state RUNNING --query 'data[].["display-name"]' --raw-output 2>/dev/null || true
  echo "Run again with the name:  curl -fsSL <this url> | bash -s -- <name>"
  exit 1
fi
IP=$(oci compute instance list-vnics --instance-id "$ID" --query 'data[0]."public-ip"' --raw-output)
echo "Public IP: $IP"

say "Installing the PillPal WhatsApp server on the VM (a few minutes)"
ssh -i "$KEY" -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15 -o ServerAliveInterval=30 "ubuntu@$IP" \
  "curl -fsSL https://raw.githubusercontent.com/leonoah/PillPal/main/whatsapp-server/deploy/setup.sh -o pillpal-wa.sh && NEEDRESTART_MODE=a bash pillpal-wa.sh"
