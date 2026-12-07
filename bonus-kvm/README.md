# Bonus — Linux virtualization and hypervisor (KVM)

A VM created with raw QEMU/KVM — no libvirt layer — run on the operator's own
machine (where real hardware virtualization is available), separate from the
Azure VM used in Tasks 3–7. Reproducible via `create-vm.sh`.

## Resource allocation

| Resource | Allocation | Why |
| --- | --- | --- |
| vCPU | 1 (`-smp 1`, `-cpu host`) | Modest on purpose — this ran on the operator's own desktop alongside everything else already using it |
| RAM | 768 MB | Same reason; sized down from a more typical 1–2 GB test VM |
| Disk | 8 GB, qcow2, backed by a 234 MB base image | A copy-on-write overlay (`-b <base>`) keeps the downloaded base image untouched and reusable |

`VCPUS`/`RAM_MB`/`DISK_GB` env vars on `create-vm.sh` override these if you have more headroom.

## Setup

```bash
./create-vm.sh
# ... wait ~15-30s for boot ...
ssh -i ~/.ssh/biasharabooks_kvm_bonus -p 2222 kvmuser@127.0.0.1
```

Downloads Ubuntu 24.04's official minimal cloud image (if not already cached), builds a cloud-init `NoCloud` seed ISO (hostname, SSH key, a non-root sudo user with password login disabled), creates a qcow2 overlay disk, and boots it KVM-accelerated with `-display none` (serial console logged to `.cache/console.log` instead).

## What was verified (not just configured)

```
$ lsb_release -d / nproc / free -h / systemd-detect-virt / lsblk -d
Description:  Ubuntu 24.04.5 LTS
nproc:        1
RAM total:    709Mi  (the 768MB requested, minus firmware/early-boot reservation)
Virtualization: kvm
vda   8G disk     <- the qcow2 overlay, via virtio
vdb 370K disk     <- the cloud-init seed ISO, via virtio
```

SSH access confirmed working (key-only; `ssh_pwauth: false`).

## Virtualization features actually used, not just claimed

- **Hardware acceleration**: `-enable-kvm -cpu host` — confirmed from inside the guest via `systemd-detect-virt` → `kvm` (not `qemu`/TCG software emulation).
- **virtio paravirtualized devices**: disk (`virtio-blk`), network (`virtio-net-pci`), memory balloon (`virtio-balloon`) — all confirmed present via `lspci`/`lsblk` inside the guest, not just requested on the command line.
- **virtio-serial guest-agent channel**: a `qemu-guest-agent` channel (`-chardev socket ... -device virtserialport,...,name=org.qemu.guest_agent.0`) was wired up and queried **directly from the host over the QEMU socket — not over SSH/network at all**:
  ```
  guest-ping  -> {"return": {}}
  guest-info  -> {"return": {"version": "8.2.2", ...}}
  ```
- **Live filesystem freeze/thaw** (`guest-fsfreeze-freeze` / `-status` / `-thaw`), driven through that same out-of-band channel — the real mechanism a host-side backup tool uses to get a consistent snapshot of a *running* VM's disk:
  ```
  freeze  -> {"return": 2}        (2 filesystems frozen)
  status  -> {"return": "frozen"}
  thaw    -> {"return": 2}
  ```

This was a real, deliberate finding during setup: the guest-agent *package* installed cleanly via cloud-init, but the service stayed `inactive` on first boot because the QEMU command line was missing the virtio-serial channel device for it to bind to. Relaunched with `-device virtio-serial` + `-device virtserialport,...` added; confirmed `active` afterward — not left as a silent gap.

## Teardown

The VM is not left running: `ssh ... sudo shutdown -h now` after verification. `create-vm.sh` is idempotent and reuses the cached base image/overlay on a later run.
