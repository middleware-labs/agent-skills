# Linux host agent

Source: https://docs.middleware.io/get-started/agent/linux.md · scripts at install.middleware.io · repo github.com/middleware-labs/mw-agent

## Install

Debian / Ubuntu:
```bash
MW_API_KEY="<MW_API_KEY>" \
MW_TARGET="https://<MW_UID>.middleware.io:443" \
bash -c "$(curl -L https://install.middleware.io/scripts/deb-install.sh)"
```
RHEL / CentOS / Amazon Linux:
```bash
MW_API_KEY="<MW_API_KEY>" \
MW_TARGET="https://<MW_UID>.middleware.io:443" \
bash -c "$(curl -L https://install.middleware.io/scripts/rpm-install.sh)"
```
The script exits with an error if `MW_API_KEY` or `MW_TARGET` is missing. Install log: `/var/log/mw-agent/apt-installation-<epoch>.log`.

Optional installer env vars (prefix the command):

| Var | Effect |
|---|---|
| `MW_HOST_TAGS="env:prod,role:web"` | Host tags |
| `MW_VERSION=<x.y.z>` | Pin version (default latest release) |
| `MW_AUTO_START=false` | Don't start after install |
| `MW_AGENT_HOME` | Install dir (default `/opt/mw-agent`) |
| `MW_AGENT_FEATURES_EBPF_APM=true` | Agent 2.0.1+: turn on built-in OBI tracing (off by default). See `obi.md` |
| `MW_AGENT_FEATURES_REPORT_SERVICES=true` | Report discovered services to Middleware. The installer defaults to `false`. Needed to select services for OBI |
| `MW_AGENT_FEATURES_CLOUD_NETWORK_MONITORING=true` | Agent 2.0.1+: network monitoring. See `mw-instrument-network` |
| `MW_ENABLE_OBI=false` | Agents before 2.0.1 only: skip the separate OBI service. No effect from 2.0.1 |
| `MW_ENABLE_INJECTOR=true` | Install the OpenTelemetry injector, for `--type systemd`. Current scripts skip it by default |
| `HTTP_PROXY` / `HTTPS_PROXY` (and lowercase) | Proxy |
| `MW_REMOTE_MANAGEMENT=true` | OpAMP mode (agent ≥2.0.0, service `mw-agent-opamp`, conflicts with `mw-agent`) |

APT repo: `deb [...] https://apt.middleware.io/public stable main`, key `https://apt.middleware.io/gpg-keys/mw-agent-apt-public.key`.

## Files & service

| Item | Value |
|---|---|
| systemd unit | `mw-agent` — `ExecStart=/opt/mw-agent/bin/mw-agent start --config-file=/etc/mw-agent/agent-config.yaml`, `EnvironmentFile=/etc/mw-agent/mw-agent.env`, `MemoryMax=1G`, `User=root` |
| Config | `/etc/mw-agent/agent-config.yaml` — keys `api-key`, `target`, `config-check-interval` (e.g. `"5m"`), `host-tags`, `agent-internal-metrics-port` (8888), `logfile`, `fetch-account-otel-config`, `agent-features.{metric-collection,log-collection,service-reporting}`, and from 2.0.1 `agent-features.{ebpf-apm,cloud-network-monitoring}` |
| OpAMP mode config | `/etc/mw-agent/supervisor-config.yaml`, `/etc/mw-agent/mw-supervisor.env` |
| Logs | `journalctl -u mw-agent -f`, `/var/log/mw-agent/mw-agent.log` |

Fix key/target after install: edit `api-key` / `target` in `agent-config.yaml`, then `sudo systemctl restart mw-agent`.

## Ports

| Port | Purpose | Override env |
|---|---|---|
| 9319 | OTLP gRPC (`[::]:9319`) | `MW_AGENT_GRPC_PORT` |
| 9320 | OTLP HTTP (`[::]:9320`) | `MW_AGENT_HTTP_PORT` |
| 8006 | Fluent Forward (`127.0.0.1:8006`) | `MW_AGENT_FLUENT_PORT` |
| 8888 | Agent internal metrics | config `agent-internal-metrics-port` |

⚠️ Not 4317/4318. Apps sending to the default OTel ports won't reach the agent. Outbound: HTTPS 443 to the target.

## Version history

| Agent | What changed |
|---|---|
| 1.5 and earlier | Service is `mwservice`. Migrated on upgrade |
| Before 2.0.1 | OBI is a separate `obi-agent` service, used through `mw-agent instrument --type obi` |
| 2.0.0 | Managed (OpAMP) mode: service `mw-agent-opamp` |
| 2.0.1 | OBI is built into `mw-agent`. Adds `ebpf-apm` and `cloud-network-monitoring`, both off by default |
| 2.0.3 | Latest stable on 2026-12-15 (2.0.4 is a pre-release) |

Installed version: `dpkg-query -W mw-agent` or `rpm -q mw-agent`. Releases: https://github.com/middleware-labs/mw-agent/releases

## Manage

```bash
sudo systemctl status|start|stop|restart mw-agent
```
Upgrade: re-run the install script (existing config is kept: "Configuration file(s) already exist. Not modifying them."). That also means new `MW_AGENT_FEATURES_*` values are ignored on an existing install: edit the config instead. On a managed host, pass `MW_REMOTE_MANAGEMENT=true` again, or the installer switches it to the standard service. Before crossing 2.0.1, check whether the host uses the old OBI service (`obi.md`). Legacy `mwservice` units (≤1.5) are migrated automatically.

## Uninstall

```bash
bash -c "$(curl -L https://install.middleware.io/scripts/deb-uninstall.sh)"   # Debian/Ubuntu
bash -c "$(curl -L https://install.middleware.io/scripts/rpm-uninstall.sh)"   # RHEL family
```
