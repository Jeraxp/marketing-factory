#!/usr/bin/env python3
"""Connect to Hetzner Rescue Mode, mount disk, inject SSH key, fix sshd_config."""
import paramiko
import sys
import time

HOST = "178.156.219.228"
USER = "root"
PASSWORD = "pc9sWXxJbRK3"
PUB_KEY_FILE = r"C:\Users\email\Desktop\taskdun_mvp\hetznervm.pub"

def run_cmd(client, cmd, timeout=30):
    stdin, stdout, stderr = client.exec_command(cmd, timeout=timeout)
    out = stdout.read().decode().strip()
    err = stderr.read().decode().strip()
    exit_code = stdout.channel.recv_exit_status()
    return out, err, exit_code

def main():
    with open(PUB_KEY_FILE, "r") as f:
        pub_key = f.read().strip()

    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())

    print(f"[1/6] Connecting to Rescue Mode at {HOST}...")
    try:
        client.connect(HOST, username=USER, password=PASSWORD, timeout=15,
                       allow_agent=False, look_for_keys=False)
    except Exception as e:
        print(f"FAILED: {e}")
        sys.exit(1)
    print("  -> Connected to Rescue Mode!")

    print("[2/6] Finding main disk partition...")
    out, err, _ = run_cmd(client, "lsblk -o NAME,SIZE,TYPE,MOUNTPOINT -n")
    print(f"  Disks:\n{out}")

    # Try common partition names
    out, err, _ = run_cmd(client, "ls /dev/sda* /dev/vda* /dev/nvme0n1p* 2>/dev/null")
    print(f"  Partitions: {out}")

    print("[3/6] Mounting main filesystem...")
    mount_cmds = [
        "mkdir -p /mnt/root",
        # Try most common partition layouts
        "mount /dev/sda1 /mnt/root 2>/dev/null || mount /dev/vda1 /mnt/root 2>/dev/null || mount /dev/sda2 /mnt/root 2>/dev/null || mount /dev/nvme0n1p1 /mnt/root 2>/dev/null || mount /dev/nvme0n1p2 /mnt/root 2>/dev/null",
    ]
    for cmd in mount_cmds:
        out, err, code = run_cmd(client, cmd)
        if err and code != 0:
            print(f"  WARN: {err}")

    # Verify mount
    out, err, _ = run_cmd(client, "ls /mnt/root/etc/ssh/ 2>/dev/null && echo MOUNT_OK || echo MOUNT_FAIL")
    print(f"  Mount status: {out}")

    if "MOUNT_FAIL" in out:
        # Try to find the right partition
        out, err, _ = run_cmd(client, "fdisk -l 2>/dev/null | grep -E '(Linux|EFI)'")
        print(f"  Partitions detail: {out}")
        print("  Trying alternative mount...")
        run_cmd(client, "umount /mnt/root 2>/dev/null")
        # Try each partition
        for part in ["sda2", "sda3", "vda2", "vda3"]:
            run_cmd(client, f"mount /dev/{part} /mnt/root 2>/dev/null")
            out2, _, _ = run_cmd(client, "ls /mnt/root/etc/ssh/ 2>/dev/null && echo MOUNT_OK || echo MOUNT_FAIL")
            if "MOUNT_OK" in out2:
                print(f"  -> Mounted /dev/{part} successfully!")
                break
            run_cmd(client, "umount /mnt/root 2>/dev/null")

    print("[4/6] Injecting SSH public key...")
    key_cmds = [
        "mkdir -p /mnt/root/root/.ssh",
        f'echo "{pub_key}" > /mnt/root/root/.ssh/authorized_keys',
        "chmod 700 /mnt/root/root/.ssh",
        "chmod 600 /mnt/root/root/.ssh/authorized_keys",
    ]
    for cmd in key_cmds:
        out, err, code = run_cmd(client, cmd)
        if err and code != 0:
            print(f"  WARN: {err}")

    # Verify key
    out, err, _ = run_cmd(client, "wc -c /mnt/root/root/.ssh/authorized_keys")
    print(f"  Key file: {out}")

    print("[5/6] Fixing sshd_config (enabling PasswordAuthentication + fixing sed damage)...")
    fix_cmds = [
        # Fix the cloud-init drop-in that blocks password auth
        "ls /mnt/root/etc/ssh/sshd_config.d/ 2>/dev/null",
    ]
    out, err, _ = run_cmd(client, fix_cmds[0])
    print(f"  Drop-in configs: {out}")

    # Fix any drop-in that disables password auth
    fix_cmds2 = [
        "for f in /mnt/root/etc/ssh/sshd_config.d/*.conf; do sed -i 's/PasswordAuthentication no/PasswordAuthentication yes/' \"$f\" 2>/dev/null; done",
        # Also ensure PermitRootLogin is yes
        "for f in /mnt/root/etc/ssh/sshd_config.d/*.conf; do sed -i 's/PermitRootLogin prohibit-password/PermitRootLogin yes/' \"$f\" 2>/dev/null; done",
        # Fix main sshd_config - restore a clean version with key settings
        "sed -i 's/PermitRootLogin prohibit-password/PermitRootLogin yes/' /mnt/root/etc/ssh/sshd_config 2>/dev/null",
        # Ensure PubkeyAuthentication is enabled
        "grep -q '^PubkeyAuthentication' /mnt/root/etc/ssh/sshd_config || echo 'PubkeyAuthentication yes' >> /mnt/root/etc/ssh/sshd_config",
        "grep -q '^PasswordAuthentication' /mnt/root/etc/ssh/sshd_config || echo 'PasswordAuthentication yes' >> /mnt/root/etc/ssh/sshd_config",
    ]
    for cmd in fix_cmds2:
        out, err, code = run_cmd(client, cmd)
        if out:
            print(f"  {out}")

    # Show final sshd_config state
    out, err, _ = run_cmd(client, "grep -E '^(PasswordAuthentication|PermitRootLogin|PubkeyAuthentication)' /mnt/root/etc/ssh/sshd_config /mnt/root/etc/ssh/sshd_config.d/*.conf 2>/dev/null")
    print(f"  Final SSH config:\n{out}")

    print("[6/6] Unmounting and preparing for reboot...")
    run_cmd(client, "sync")
    run_cmd(client, "umount /mnt/root")
    print("  -> Done! Disk unmounted.")
    print("\n=== SUCCESS! Now disable Rescue Mode in Hetzner panel and reboot. ===")

    client.close()

if __name__ == "__main__":
    main()
