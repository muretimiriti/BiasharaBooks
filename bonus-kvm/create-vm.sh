#!/usr/bin/env bash
# Bonus task: a KVM-accelerated VM via raw QEMU/KVM (no libvirt layer --
# this is literally "using KVM", the most direct reading of the task).
# Idempotent: re-running reuses the downloaded base image and seed ISO.
set -euo pipefail
cd "$(dirname "$0")"

VCPUS="${VCPUS:-1}"
RAM_MB="${RAM_MB:-768}"
DISK_GB="${DISK_GB:-8}"
SSH_PORT="${SSH_PORT:-2222}"
PUBKEY_PATH="${PUBKEY_PATH:-$HOME/.ssh/biasharabooks_kvm_bonus.pub}"

mkdir -p .cache cloud-init

BASE_IMG=".cache/noble-base.img"
if [ ! -f "$BASE_IMG" ]; then
  echo "Downloading Ubuntu 24.04 minimal cloud image..."
  curl -sSL -o "$BASE_IMG" \
    https://cloud-images.ubuntu.com/minimal/releases/noble/release/ubuntu-24.04-minimal-cloudimg-amd64.img
fi

if [ ! -f "$PUBKEY_PATH" ]; then
  echo "No SSH keypair found at $PUBKEY_PATH -- generating one." >&2
  ssh-keygen -t ed25519 -f "${PUBKEY_PATH%.pub}" -N "" -C "biasharabooks-kvm-bonus"
fi

# Bake the real public key into user-data so the committed cloud-init/
# files are still a readable, honest template (placeholder key) while the
# actual boot uses the real one.
sed "s#ssh-ed25519 PLACEHOLDER.*#$(cat "$PUBKEY_PATH")#" \
  cloud-init/user-data.template > cloud-init/user-data

xorriso -as genisoimage -output cloud-init/seed.iso -volid cidata -joliet -rock \
  cloud-init/user-data cloud-init/meta-data

OVERLAY=".cache/vm-disk.qcow2"
if [ ! -f "$OVERLAY" ]; then
  qemu-img create -f qcow2 -F qcow2 -b "$(pwd)/$BASE_IMG" "$OVERLAY" "${DISK_GB}G"
fi

rm -f .cache/vm.pid .cache/console.log .cache/qga.sock

qemu-system-x86_64 \
  -name biasharabooks-kvm-bonus \
  -enable-kvm \
  -cpu host \
  -smp "$VCPUS" \
  -m "$RAM_MB" \
  -drive file="$OVERLAY",if=virtio,format=qcow2 \
  -drive file=cloud-init/seed.iso,if=virtio,format=raw \
  -netdev user,id=net0,hostfwd=tcp::"${SSH_PORT}"-:22 \
  -device virtio-net-pci,netdev=net0 \
  -device virtio-balloon \
  -chardev socket,path=.cache/qga.sock,server=on,wait=off,id=qga0 \
  -device virtio-serial \
  -device virtserialport,chardev=qga0,name=org.qemu.guest_agent.0 \
  -display none \
  -serial file:.cache/console.log \
  -pidfile .cache/vm.pid \
  -daemonize

echo "VM launched (PID $(cat .cache/vm.pid)). SSH once booted (~15-30s):"
echo "  ssh -i ${PUBKEY_PATH%.pub} -p ${SSH_PORT} kvmuser@127.0.0.1"
echo "Shut down: ssh ... sudo shutdown -h now"
