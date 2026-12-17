# Helm install: mw-kube-agent-v3

Source: https://docs.middleware.io/get-started/agent/kubernetes/kubernetes-agent.md · Helm repo `https://helm.middleware.io` · charts: github.com/middleware-labs/helm-charts

Charts in the repo: `mw-kube-agent-v3` (**current**), plus legacy `mw-kube-agent`, `mw-kube-agent-v2`, `kube-agent-chart`, and `mw-autoinstrumentation` (subchart). Use v3 for new installs.

## cert-manager (only needed for auto-instrumentation)

```bash
helm repo add jetstack https://charts.jetstack.io --force-update
helm install cert-manager jetstack/cert-manager \
  --namespace cert-manager \
  --create-namespace \
  --version v1.14.5 \
  --set installCRDs=true
```
Skip cert-manager (self-signed certs; restart the operator and auto-injector when they rotate):
```
--set mw-autoinstrumentation.webhook.certManager.enabled=false \
--set mw-autoinstrumentation.opentelemetry-operator.admissionWebhooks.certManager.enabled=false
```

## Install

```bash
helm repo add middleware-labs https://helm.middleware.io
helm repo update middleware-labs
helm install mw-agent middleware-labs/mw-kube-agent-v3 \
  --set global.mw.apiKey="$MW_API_KEY" \
  --set global.mw.target=https://<MW_UID>.middleware.io:443 \
  --set global.clusterMetadata.name=<your-cluster-name> \
  --set mw-autoinstrumentation.enabled=true \
  --set opsai.enabled=true \
  -n mw-agent-ns --create-namespace
```

| Value | Required | Default | Notes |
|---|---|---|---|
| `global.mw.apiKey` | yes | — | Ingestion key. Alternative: `mw.apiKeyFromExistingSecret.enabled` (confirm sub-keys with `helm show values`) |
| `global.mw.target` | yes | — | `https://<MW_UID>.middleware.io:443` |
| `global.clusterMetadata.name` | yes | — | Display name of the cluster |
| `mw-autoinstrumentation.enabled` | no | `false` | OTel Operator + language detection + injector |
| `mw-autoinstrumentation.mode` | no | `auto` | `manual` = operator only, annotations drive injection |
| `mw-autoinstrumentation.webhook.includedNamespaces` / `userExcludedNamespaces` | no | — | Scope injection |
| `mw-autoinstrumentation.opentelemetry-operator.crds.create` | no | `true` | Set `false` if OTel Operator CRDs already exist |
| `opsai.enabled` | no | `false` | Middleware OpsAI deployment |

## Resources created (namespace `mw-agent-ns`)

Names for chart 1.7.1 and later. For older charts, see [Version history](#version-history).

| Kind | Name | Role |
|---|---|---|
| DaemonSet | `mw-agent` | Node/pod metrics, container logs (`/var/log/pods/*/*/*.log`), OTLP receiver |
| Deployment | `mw-cluster-agent` | Cluster-level metrics/events |
| Deployment | `mw-kube-agent-config-updater` | Pulls config from Middleware |
| Service | `mw-service` | OTLP gRPC **9319**, HTTP **9320** → `mw-service.mw-agent-ns.svc.cluster.local` |
| Deployment | `mw-agent-opentelemetry-operator` | (auto-instr) OTel Operator |
| Deployment | `mw-auto-injector` | (auto-instr) Mutating webhook |
| Deployment | `mw-lang-aggregator` | (auto-instr) |
| DaemonSet | `mw-lang-detector` | (auto-instr) Detects languages per workload |
| Deployment | `opsai` | (opsai.enabled) |
| Deployment, Service | `mw-obi-k8s-cache` | (cloudNetworkMonitoring.enabled, chart 1.8.8+) |

<a id="version-history"></a>
## Version history

Checked 2026-12-15 against the published charts.

| Chart | Agent image | What changed |
|---|---|---|
| 1.7.0 and earlier | 1.18.4 in 1.7.0 | DaemonSet and cluster Deployment are both named `mw-kube-agent` |
| 1.7.1 | 1.19.1 | Renamed: DaemonSet `mw-agent`, cluster Deployment `mw-cluster-agent` |
| 1.8.0 | 1.21.0 | Same names |
| 1.8.6 to 1.8.7 | 1.21.5 | Same names |
| 1.8.8 | 2.0.2 | First chart with agent 2.x. Adds `cloudNetworkMonitoring` (off by default) |

Find the installed version with `helm list -n mw-agent-ns`. After an upgrade across 1.7.1, update any script, alert or RBAC rule that uses the old names.

## Upgrade / uninstall

Helm 3.14+ (`helm version --short`): the key stays in the release, so neither you nor a file ever holds it. Add `--set` only for values that change:
```bash
helm repo update middleware-labs
helm upgrade mw-agent middleware-labs/mw-kube-agent-v3 -n mw-agent-ns --reset-then-reuse-values
kubectl rollout restart deployment mw-kube-agent-config-updater -n mw-agent-ns
```
Older Helm: strip the key before the values reach a file, and pass it back from the `mw-setup` loader. Don't read or show the values with the key in them:
```bash
mw_load   # paste the loader from mw-setup/references/discovery.md
( umask 077; helm get values mw-agent -n mw-agent-ns -o yaml | sed -E '/^[[:space:]]*apiKey:/d' > mw-values.yaml )
helm upgrade mw-agent middleware-labs/mw-kube-agent-v3 -n mw-agent-ns -f mw-values.yaml --set global.mw.apiKey="$MW_API_KEY"
rm -f mw-values.yaml
```
Don't use plain `--reuse-values`. It keeps the *old* chart's defaults, including the agent image tag, so the agent itself isn't upgraded (*verified* by rendering chart 1.8.8 with 1.8.7's values).
```bash
helm uninstall mw-agent -n mw-agent-ns
kubectl delete namespace mw-agent-ns
```

<a id="platform-notes"></a>
## Platform notes

- **GKE private clusters**: add a firewall rule allowing the control plane to reach nodes on TCP **9443** (webhook).
- **Karpenter / tainted nodes**: add tolerations so the DaemonSet lands on every node.
- **OOMKilled / CrashLoop**: raise the agent's requests/limits via values (check `helm show values` for the exact keys).
- **Windows / PowerShell & Argo CD** have dedicated pages: `/agent-installation/kubernetes/kubernetes-ms-powershell`, `/agent-installation/kubernetes/kubernetes-argocd`.
- **Script alternative** (no Helm; prefer Helm): `https://install.middleware.io/scripts/mw-kube-agent-install.sh`. No checksum is published, so never pipe it into a shell. Download it to a file, show the user its size, SHA-256 and the commands it runs, and after they approve run `bash mw-kube-agent-install.sh` with `MW_API_KEY` / `MW_TARGET` exported by the `mw-setup` loader.
