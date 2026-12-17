# Zero-code instrumentation: OBI (eBPF) and the OTel Injector

Source: https://docs.middleware.io/get-started/agent/linux.md · agent source 2.0.0 to 2.0.3 and install scripts checked 2026-12-15

OBI traces HTTP, gRPC and database calls from the kernel, with no code change or app restart. The host agent supports it in every version below, but **how you turn it on changed in 2.0.1**. Check the version first:

```bash
dpkg-query -W mw-agent 2>/dev/null || rpm -q mw-agent
systemctl is-active mw-agent mw-agent-opamp obi-agent
```

## By agent version

| | Before 2.0.1 | 2.0.1 and later |
|---|---|---|
| Where OBI runs | Separate `obi-agent` service | Inside the `mw-agent` binary |
| Installed by | The installer, by default. `MW_ENABLE_OBI=false` skips it | Always included. `MW_ENABLE_OBI` has no effect |
| Turned on by | Running `obi-agent` | `MW_AGENT_FEATURES_EBPF_APM=true` (off by default) |
| Choose services with | `sudo mw-agent instrument --type obi …` | Middleware: Linux agent installation page → **Configuration** tab → Mode **OBI** |
| Config | `/etc/obi-agent/config.yaml` | Sent by Middleware. Nothing to edit on the host |
| Network monitoring | Not available | Same engine, separate flag: see `mw-instrument-network` |
| `mw-agent services list` | Works | Works |
| `--type systemd` (OTel Injector) | Works | Works |

**`--type obi` on 2.0.1 and later** (*verified* in source): the command is still in the CLI and its help, but it only manages the old standalone `obi-agent`. Without that service it fails with `OBI validation failed: …`. Don't use it there, and don't install the standalone service to make it work.

**Needs, all versions:** Linux kernel 5.8+ (4.18+ on RHEL-based) with BTF. For 2.0.1+, run every check in `mw-instrument-network/references/prerequisites.md` first: on a host that fails them, the agent's collector doesn't start while the feature is on, and all its data stops.

**Docker agent and Kubernetes:** the docs describe eBPF APM for the Linux package only. It isn't available in Kubernetes: use `mw-instrument-k8s` auto-instrumentation.

## Agent 2.0.1 and later

**1. Turn on the feature.** Two settings are needed: `ebpf-apm`, and `service-reporting`, which sends the list of services to Middleware so they can be selected. The installer sets service reporting to `false` unless told otherwise.

New install: add both to the install command in `linux.md`:

```bash
MW_AGENT_FEATURES_EBPF_APM=true \
MW_AGENT_FEATURES_REPORT_SERVICES=true \
```

Existing agent: re-running the installer doesn't change an existing config (*verified*, although the docs say it does). Edit it, after confirming with the user, because the agent restarts:

```bash
f=/etc/mw-agent/agent-config.yaml
sudo cp -p "$f" "$f.bak-obi"
sudo grep -qE '^agent-features:' "$f" || printf '\nagent-features:\n' | sudo tee -a "$f" >/dev/null
for k in ebpf-apm service-reporting; do
  if sudo grep -qE "^ +$k:" "$f"; then
    sudo sed -i -E "s/^( +$k:).*/\1 true/" "$f"
  else
    sudo sed -i "/^agent-features:/a\  $k: true" "$f"
  fi
done
sudo sed -n '/^agent-features:/,/^[^ ]*:/p' "$f"     # each key once, same indentation
sudo systemctl restart mw-agent
```

Managed install (`mw-agent-opamp`): set the two `MW_AGENT_FEATURES_*` variables above to `true` in `/etc/mw-agent/mw-supervisor.env`, then `sudo systemctl restart mw-agent-opamp`.

The backup contains the ingestion key. Delete it once the change is confirmed.

**2. Select the services.** There's no CLI command for this step. Run `sudo mw-agent services list` to agree which ones, then ask the user to open the Linux agent installation page in Middleware → **Configuration**, tick them, set Mode to **OBI** and click **Save Changes**. The list can take a few minutes to appear.

**3. Verify.** Within a few minutes the agent fetches the new config. Send a request to the service, then check APM → Services, or `query` traces with MCP.

A service must listen on a TCP port. Java can also be matched by its jar or main class. A worker with no port can't be traced this way: use the SDK (`mw-instrument-apm`).

**Stop tracing:** clear the service in the same screen and save.

## Agents before 2.0.1

```bash
sudo mw-agent services list [--language python] [--all]
sudo mw-agent instrument --type obi --language python orders-api     # restarts obi-agent
sudo mw-agent uninstrument --type obi orders-api
```

If it reports that `obi-agent` isn't active or its binary is missing, OBI wasn't installed. Prefer upgrading the agent over installing the old service.

## Upgrading a host that uses the old OBI

The upgrade leaves the standalone `obi-agent` running, and services traced through it don't move over by themselves. If both run, requests are traced twice. With the user's agreement:

1. Record what's instrumented: `sudo mw-agent services list` and a copy of `/etc/obi-agent/config.yaml`.
2. Run the prerequisite checks, then upgrade the agent (`linux.md`).
3. Remove the old service. Tracing for those services pauses until step 4:
   ```bash
   D="$HOME/.cache/mw-install"; mkdir -p -m 700 "$D"
   curl -fsSL -o "$D/install-obi.sh" https://install.middleware.io/scripts/install-obi.sh
   ls -l "$D/install-obi.sh"; grep -nE 'uninstall|rm |systemctl' "$D/install-obi.sh" | head -30
   # after the user approves:
   sudo bash "$D/install-obi.sh" --uninstall
   ```
4. Turn on eBPF APM and select the same services, as above.
5. Confirm traces are back before doing the next host.

## OTel Injector (`--type systemd`), all versions

For Java, Python and Node.js apps that run as systemd services. It loads the full language agent, so it gives more detail than OBI. It **restarts the service**: confirm first.

```bash
sudo mw-agent instrument --type systemd --language java book-service-java
sudo mw-agent uninstrument --type systemd book-service-java
```

It needs the injector installed. The current install scripts skip it unless `MW_ENABLE_INJECTOR=true` is set, although the docs say it's installed by default (*verified* in the deb and rpm scripts).

Use one method per service: OBI, the injector or an SDK. Two of them trace every request twice.
