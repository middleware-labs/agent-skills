---
name: mw-instrument-network
description: Turn on Middleware Cloud Network Monitoring (CNM), which uses eBPF in the Middleware agent to show which services, hosts, containers and pods talk to each other, plus slow or failing TCP connections, retransmits, latency and DNS lookup errors, with no code changes. Covers Linux hosts (deb/rpm), Docker on Linux, and Kubernetes (Helm chart mw-kube-agent-v3). Checks kernel, BTF and agent or chart version first, warns about high-cardinality public-facing hosts, enables it on new or existing agents, and verifies data arrived. Use when asked to set up, enable, fix or verify network monitoring, network or service dependency maps, DNS monitoring, cross-zone or egress traffic visibility, or connection failures between services in Middleware.
metadata:
  version: "0.1.1"
  author: middleware-labs
  repository: https://github.com/middleware-labs/agent-skills
  tags: middleware,network,network-monitoring,cnm,ebpf,dns,tcp,linux,docker,kubernetes
  alwaysApply: "false"
---

# Middleware Cloud Network Monitoring

Cloud Network Monitoring (CNM) is a feature of the Middleware agent, not a separate install. It's **off by default**. This skill decides where it's safe to turn on, enables it and checks the data. Installing the agent itself belongs to `mw-instrument-host` and `mw-instrument-k8s`.

It shows traffic, TCP health and DNS between endpoints. It doesn't show request contents, URLs or code-level timing: that's APM (`mw-instrument-apm`).

## Ground rules

- **Never enable it on a host that fails the checks.** The agent's collector doesn't start there while CNM is on, so the host loses *all* its Middleware data, not only network data.
- **Confirm before changing anything.** Show the exact command, host, container or kube context, and say that the agent restarts. Reading versions and config is fine once the user has agreed to the checks.
- **Say what access it needs.** The agent runs privileged as root. On Kubernetes, CNM changes the DaemonSet's agent container from unprivileged to privileged. Some security teams must approve that.
- **Warn about public-facing machines.** Every remote IP address creates its own metric series. See Phase 1.
- **One agent per host.** Never add the host agent to Kubernetes nodes to get CNM.
- **Never print keys.** Agent config, container environments and `helm get values` contain the ingestion key.
- **Never type a key into a command.** Load it with the `mw-setup` loader and use `"$MW_API_KEY"`. **Never pipe a downloaded script into a shell**: download it, show the user what it is, and run it after they approve.
- **Check the live docs.** Before applying a setup, fetch the docs page named on the reference's `Source:` line (`.md` URL) or find it via https://docs.middleware.io/llms.txt. Items the reference marks *verified* win over the docs. Otherwise prefer the docs and tell the user about any difference. See `mw-setup/references/docs.md`.

## Phase 1: Check

1. **Platform.** Linux host, Docker on Linux, or Kubernetes with Linux nodes. Not supported: Windows, macOS, Docker Desktop on macOS, and GKE Autopilot. For ECS and other managed platforms, the docs don't list support: say so and don't improvise.
2. **Prerequisites.** Run the checks in `references/prerequisites.md` on every host or node type. If one fails, stop for that machine and explain why.
3. **Existing agent.** Find its version and whether CNM is already on. If there's no agent, get credentials through `mw-setup` and install with CNM on from the start.
4. **Exposure.** Ask which machines take traffic from the public internet: web servers, load balancers, API gateways, ingress nodes. The number of series there can be high. Recommend starting with internal machines, and let the user decide about public ones. Don't estimate cost: refer them to their Middleware contact or plan.
5. **Scope.** Start with one non-production host or cluster, then widen. On Kubernetes, the setting covers every node the DaemonSet runs on.

Both ends of a connection are named best when both run the agent. If the user cares about one path, such as API to database, enable both ends first.

## Phase 2: Enable

| Platform | Reference | Minimum version |
|---|---|---|
| Linux (deb/rpm) | `references/linux.md` | Agent 2.0.1 |
| Docker on Linux | `references/docker.md` | Agent image 2.0.1 |
| Kubernetes | `references/kubernetes.md` | Chart `mw-kube-agent-v3` 1.8.8 |

Each reference separates a **new install** from an **existing agent**. Pick the right one: the new-install command doesn't turn CNM on for an agent that's already installed.

Enable only CNM. eBPF APM is a separate feature (`MW_AGENT_FEATURES_EBPF_APM`). The docs' Linux example turns both on, so leave that flag out unless the user wants it.

For fleets, put the same change in their config management (Ansible, Terraform, GitOps), with the prerequisite checks as a gate on every host.

## Phase 3: Verify

1. **The agent is healthy.** It's running, isn't restarting, and its logs have no eBPF or `obi` errors. Check this first, because a failed start stops all data.
2. **Existing data still arrives.** Host or cluster metrics are current in Middleware.
3. **Network data arrives**, usually within 1 to 2 minutes of collection starting, though the agent can take up to its config check interval (default 5 minutes) to pick up the change:
   - With the Middleware MCP server, look for `obi.stat.bytes` with `get_metrics`, then `query` it for that host or cluster.
   - Otherwise, ask the user to open **Network Monitoring → Cloud Network**. The **Health** tab shows host coverage.
4. **No DNS rows or failures** can simply mean no such traffic. Generate some, such as one `curl` from the host, before calling it broken.

Never claim data arrived unless you or the user saw it.

## Phase 4: Show and report

Help the user read the first result, in plain words if they're new to this:

| They want to know | Where to look in Cloud Network |
|---|---|
| What talks to what | Analytics → **Map** |
| Which connections fail or are slow | **Health**, or Analytics → Table sorted by Failures or RTT |
| Who moves the most data, or crosses zones | Table sorted by Volume, or the **CNM Use Case Overview** dashboard |
| Whether DNS is the problem | Analytics → **DNS**, sorted by % SERVFAIL or % Timeouts |

Two things that look like faults but often aren't:
- **N/A** means one end couldn't be named, such as an external IP or a host without CNM.
- **High NXDOMAIN on Kubernetes** is often normal DNS search-domain behaviour. Check whether the final lookup succeeds.

Then report what was enabled and where, versions before and after, what was skipped and why, where the config or backup is, and how to turn it off. If data doesn't arrive, use the Troubleshooting section of https://docs.middleware.io/features/network-monitoring.md, then `mw-troubleshoot`.
