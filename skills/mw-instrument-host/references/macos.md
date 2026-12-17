# macOS agent

Source: https://docs.middleware.io/get-started/agent/macos.md

No checksum is published for the script, so don't pipe it into a shell. Download it, show the user the URL, size, SHA-256 and what it runs, and run it only after they approve:
```bash
D="$HOME/.cache/mw-install"; mkdir -p -m 700 "$D"
curl -fsSL -o "$D/mw-macos-agent-install.sh" https://install.middleware.io/scripts/mw-macos-agent-install.sh
ls -l "$D/mw-macos-agent-install.sh"; shasum -a 256 "$D/mw-macos-agent-install.sh"
grep -nE 'https?://|sudo ' "$D/mw-macos-agent-install.sh" | head -40
```
It needs sudo, which an agent session usually can't answer. After approval, give the user this to run in their own terminal (`mw_load` is the `mw-setup` loader; the key never appears in the command):
```bash
mw_load   # paste the loader first
bash "$HOME/.cache/mw-install/mw-macos-agent-install.sh"
```
Alternative: `.pkg` installers `mw-macos-agent-setup-arm64.pkg` / `mw-macos-agent-setup-amd64.pkg` from the mw-agent GitHub releases.

| Item | Value |
|---|---|
| Binaries | `/opt/mw-agent` |
| Config | `/etc/mw-agent/mw-agent.yaml`, `/etc/mw-agent/conf.d/` |
| Logs | `/var/log/mw-agent/`, install log `/var/log/mw-agent/install.log` |
| Verify | `sudo launchctl list \| grep mw-agent` → `io.middleware.mw-agent` |
| Uninstall | `sudo /opt/mw-agent/uninstall.sh` |
