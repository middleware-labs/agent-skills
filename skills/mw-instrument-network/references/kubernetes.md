# Kubernetes

Source: https://docs.middleware.io/get-started/agent/kubernetes/kubernetes-agent.md · chart `mw-kube-agent-v3` 1.8.8 rendered and checked 2026-12-15

Pass `references/prerequisites.md` for every node pool first. Needs chart **1.8.8 or later**, which ships agent 2.0.2. Earlier charts accept the value silently and do nothing (*verified*, 1.8.7).

## What changes

`cloudNetworkMonitoring.enabled=true`:
- makes the `mw-agent` DaemonSet's agent container privileged and root, and mounts `/sys/kernel/tracing`;
- adds a `mw-obi-k8s-cache` Deployment and Service (port 50055), so nodes don't each watch the API server.

| Value | Default |
|---|---|
| `cloudNetworkMonitoring.enabled` | `false` |
| `cloudNetworkMonitoring.k8sCache.enabled` | `true` |
| `cloudNetworkMonitoring.k8sCache.replicas` | `1` |
| `cloudNetworkMonitoring.k8sCache.resources` | requests `100m`/`128Mi`, limits `500m`/`512Mi` |

## New install

Follow `mw-instrument-k8s` and add one value to its `helm install`:

```
--set cloudNetworkMonitoring.enabled=true
```

CNM doesn't need cert-manager, auto-instrumentation or OpsAI. The network monitoring docs page includes them in its example, so leave them out unless the user wants them.

## Existing install

> **Don't use `--reuse-values` from a chart older than 1.8.8**, although the docs show it (*verified* by rendering 1.8.8 with 1.8.7's values). It keeps the old chart's defaults: the upgrade fails with `nil pointer evaluating interface {}.enabled`, and with the cache turned off it renders but keeps agent image 1.21.5, which can't collect network data.

```bash
kubectl config current-context
helm list -n mw-agent-ns                              # release name and chart version
helm version --short                                  # --reset-then-reuse-values needs Helm 3.14+
helm get values mw-agent -n mw-agent-ns | sed -E 's/(apiKey:).*/\1 <redacted>/'   # look for a pinned image tag
```

If the user's values pin an image tag below 2.0.1, that pin has to go. Then, after confirming:

```bash
helm repo update middleware-labs
helm upgrade mw-agent middleware-labs/mw-kube-agent-v3 -n mw-agent-ns \
  --reset-then-reuse-values \
  --set cloudNetworkMonitoring.enabled=true
```

This takes the new chart's defaults and keeps the user's own settings. On older Helm, use the values-file upgrade in `mw-instrument-k8s/references/helm.md`.

The upgrade also moves the agent to a new version and restarts it on each node in turn. Tell the user both.

**GitOps or Terraform:** set the chart version to 1.8.8 or later and `cloudNetworkMonitoring.enabled: true` in the values, and let their pipeline apply it.

## Verify

```bash
kubectl rollout status daemonset/mw-agent -n mw-agent-ns --timeout=5m
kubectl get daemonset/mw-agent deployment/mw-obi-k8s-cache -n mw-agent-ns
kubectl get daemonset mw-agent -n mw-agent-ns -o jsonpath='{.spec.template.spec.containers[*].image}{"\n"}'   # 2.0.1 or later
kubectl logs daemonset/mw-agent -n mw-agent-ns --tail=100 | grep -iE 'obi|ebpf|btf|error'
```

`kubectl logs daemonset/…` reads one pod only. If a node has no data, check the pod on that node.

| Symptom | Likely cause |
|---|---|
| DaemonSet pods aren't created, events mention privileged or Pod Security | Admission policy blocks privileged pods |
| `execution error … not supported on GKE Autopilot` | Autopilot. No workaround |
| Agent pods crash on some nodes only | Those nodes fail the prerequisites. Turn CNM off to restore their data |
| Pods healthy, no network data | Image below 2.0.1, or config not fetched yet. Restart `deployment/mw-kube-agent-config-updater` |

## Turn it off

Run the same upgrade with `--set cloudNetworkMonitoring.enabled=false`, or `helm rollback mw-agent <revision> -n mw-agent-ns`.
