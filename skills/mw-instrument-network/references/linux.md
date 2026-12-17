# Linux hosts (deb / rpm)

Source: https://docs.middleware.io/get-started/agent/linux.md · installer and package scripts checked for agent 2.0.3 on 2026-12-15

Pass `references/prerequisites.md` first. Needs agent **2.0.1 or later**.

| Setting | Where |
|---|---|
| `MW_AGENT_FEATURES_CLOUD_NETWORK_MONITORING=true` | Environment variable for a **new** install |
| `agent-features.cloud-network-monitoring: true` | `/etc/mw-agent/agent-config.yaml`, standard install (`mw-agent` service) |
| `MW_AGENT_FEATURES_CLOUD_NETWORK_MONITORING=true` | `/etc/mw-agent/mw-supervisor.env`, managed install (`mw-agent-opamp` service) |

## New install

Download and review the install script as in `mw-instrument-host/references/linux.md` (never pipe it into a shell), then, after the user approves, run it with the variable added. The key comes from the `mw-setup` loader, never typed into the command:

```bash
mw_load   # paste the loader from mw-setup/references/discovery.md
MW_AGENT_FEATURES_CLOUD_NETWORK_MONITORING=true \
bash "$HOME/.cache/mw-install/deb-install.sh"   # rpm-install.sh on RPM systems
```

## Existing agent

> **The docs are wrong here (*verified*).** They say to run the installer again with the new flag. When a config already exists, the package prints `Configuration file(s) already exist. Not modifying them.` and the flag is ignored. Edit the config instead.

**1. Check the version and install type.**

```bash
dpkg-query -W mw-agent 2>/dev/null || rpm -q mw-agent
systemctl is-active mw-agent mw-agent-opamp
```

**2. Upgrade if it's older than 2.0.1.** Re-run the installer as in `mw-instrument-host`. It keeps the config. On a managed host (`mw-agent-opamp`), also pass `MW_REMOTE_MANAGEMENT=true`: the installer defaults to `false`, which switches the host to the standard service.

From 2.0.1, eBPF runs inside the agent. If the installer warns about an old standalone `obi-agent` service, follow "Upgrading a host that uses the old OBI" in `mw-instrument-host/references/obi.md`: removing it stops the traces it collects until those services are selected again.

**3. Turn it on.**

Standard install:

```bash
f=/etc/mw-agent/agent-config.yaml
sudo cp -p "$f" "$f.bak-cnm"
if sudo grep -qE '^ +cloud-network-monitoring:' "$f"; then
  sudo sed -i -E 's/^( +cloud-network-monitoring:).*/\1 true/' "$f"
elif sudo grep -qE '^agent-features:' "$f"; then
  sudo sed -i '/^agent-features:/a\  cloud-network-monitoring: true' "$f"
else
  printf '\nagent-features:\n  cloud-network-monitoring: true\n' | sudo tee -a "$f" >/dev/null
fi
sudo sed -n '/^agent-features:/,/^[^ ]*:/p' "$f"     # exactly one cloud-network-monitoring line, indented like the others
sudo systemctl restart mw-agent
```

Managed install:

```bash
f=/etc/mw-agent/mw-supervisor.env; k=MW_AGENT_FEATURES_CLOUD_NETWORK_MONITORING
sudo cp -p "$f" "$f.bak-cnm"
if sudo grep -q "^$k=" "$f"; then sudo sed -i "s/^$k=.*/$k=true/" "$f"; else echo "$k=true" | sudo tee -a "$f" >/dev/null; fi
sudo grep "^$k=" "$f"
sudo systemctl restart mw-agent-opamp
```

The backups contain the ingestion key. Delete them once the change is confirmed.

## Verify on the host

```bash
systemctl is-active mw-agent mw-agent-opamp
sudo journalctl -u mw-agent -u mw-agent-opamp --since "-10 min" --no-pager | grep -iE 'obi|ebpf|btf|error' | tail -30
```

The agent asks Middleware for a config that includes network collection, so egress to the target must work.

## Turn it off

Set the value to `false` and restart the service. If the collector stopped after enabling CNM, do this first to restore the other data, then investigate.
