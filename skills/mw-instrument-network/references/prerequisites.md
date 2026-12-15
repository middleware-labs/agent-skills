# Prerequisites

Source: https://docs.middleware.io/get-started/agent/linux.md (Cloud Network Monitoring and eBPF APM), https://docs.middleware.io/get-started/agent/kubernetes/kubernetes-agent.md

| Check | Needed |
|---|---|
| Kernel | 5.8 or later. 4.18 on RHEL-based systems (Red Hat, CentOS, Rocky Linux, AlmaLinux) |
| BTF | `/sys/kernel/btf/vmlinux` exists |
| Architecture | x86_64 or aarch64 (arm64) |
| Kernel lockdown | Not in `confidentiality` mode |
| Memory | Up to about 65 MB extra for the agent |

## Linux and Docker hosts

Read-only. Run on the host itself, not inside a container:

```bash
uname -sr; uname -m
. /etc/os-release && echo "$ID ${ID_LIKE:-} $VERSION_ID"
[ -e /sys/kernel/btf/vmlinux ] && echo "BTF: ok" || echo "BTF: missing"
cat /sys/kernel/security/lockdown 2>/dev/null || echo "lockdown: not reported"   # [confidentiality] is a fail
free -m | sed -n 2p
```

The agent installer runs the same checks. It logs `eBPF preflight passed`, or a warning, **but installs either way**. Don't rely on it as a gate.

Rough number of remote addresses right now, to judge a public-facing host:

```bash
ss -Htn state established | awk '{print $4}' | sed -E 's/:[0-9]+$//' | sort -u | wc -l
```

This is one moment only. The total over a day can be far higher.

## Kubernetes nodes

```bash
kubectl config current-context
kubectl get nodes -o custom-columns='NODE:.metadata.name,OS:.status.nodeInfo.operatingSystem,ARCH:.status.nodeInfo.architecture,KERNEL:.status.nodeInfo.kernelVersion,IMAGE:.status.nodeInfo.osImage'
kubectl get ns mw-agent-ns --show-labels    # look for pod-security.kubernetes.io/enforce
```

- **Check every node pool.** CNM is one setting for the whole DaemonSet, so a pool with an old kernel is put at risk too.
- **BTF isn't visible through the API.** Check it on one node per pool, over SSH or with `kubectl debug node/<name>`. The second creates a pod, so ask first.
- **Privileged pods must be allowed** in `mw-agent-ns`. A `baseline` or `restricted` Pod Security level, or an admission policy (Kyverno, Gatekeeper, OpenShift SCCs), can block them.
- **GKE Autopilot** isn't supported. The chart refuses to install (*verified*, chart 1.8.8).
