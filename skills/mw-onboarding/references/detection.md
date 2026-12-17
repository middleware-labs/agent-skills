# Detecting the customer's setup

Read-only checks. Use them to decide *which* skill applies. Each skill does its own detailed analysis afterwards, so stop once you know the route.

Run only what fits. A missing tool isn't an error: it just means no signal.

## Keep secrets out of the output

- List matching file names (`grep -l`), not matching lines, when searching config or `.env` files.
- Use `ps -eo comm`, not full command lines, which can contain passwords.
- Don't run `helm get values`, `kubectl get secret`, `docker inspect`, `env` or an unfiltered `aws lambda list-functions` here. They can print keys.

## 1. Repository (no permission needed)

Run from the repo root. `git ls-files` skips dependencies and ignored files. If the project isn't a git repo, use `find` and `grep -rl` with the same patterns, and exclude `node_modules`, `.venv`, `vendor`, `dist` and `build`.

```bash
# Languages, package managers, mobile and web apps
git ls-files | grep -E '(^|/)(package\.json|pyproject\.toml|requirements[^/]*\.txt|Pipfile|pom\.xml|build\.gradle(\.kts)?|go\.mod|composer\.json|Gemfile|pubspec\.yaml|Podfile|Package\.swift|AndroidManifest\.xml|[^/]+\.csproj)$'

# How it's deployed
git ls-files | grep -E '(^|/)(Dockerfile[^/]*|(docker-)?compose[^/]*\.ya?ml|Chart\.yaml|kustomization\.ya?ml|serverless\.ya?ml|template\.ya?ml|cdk\.json|vercel\.json|Procfile|[^/]+\.tf)$'

# Existing Middleware, OpenTelemetry or other vendors (file names only)
git grep -lIiE 'middleware\.io|middleware-labs|middleware-run|MW_API_KEY|MW_TARGET' | head -50
git grep -lIE 'opentelemetry|OTEL_EXPORTER|otelcol' | head -50
git grep -lIiE 'ddtrace|dd-trace|datadog|newrelic|new_relic|sentry|dynatrace|elastic-apm' | head -50

# LLM libraries
git grep -lIE 'openai|anthropic|langchain|llama[-_]index|google-genai|@ai-sdk/|openlit|traceloop' -- '*package.json' '*.toml' '*requirements*.txt' '*Pipfile' '*go.mod' '*Gemfile' | head -50

# Database clients (hints only)
git grep -lIiE 'postgres|psycopg|mysql|mariadb|mongo|redis|valkey' -- '*package.json' '*.toml' '*requirements*.txt' '*go.mod' '*Gemfile' '*pom.xml' '*compose*.y*ml' | head -50
```

Then read the manifests and deploy files that matter. In a monorepo, list each deployable service and client separately.

| Signal | Suggests | Don't assume |
|---|---|---|
| Backend framework in a manifest | APM | That it's deployed. Check for a Dockerfile, manifest or CI deploy job |
| `next` | Both APM (server) and RUM (browser) | That it's on Vercel. Check `vercel.json` or ask |
| `react`, `vue`, `svelte`, `@angular/core`, `nuxt` | Browser RUM | That a shared UI library is an app |
| `AndroidManifest.xml`, `Podfile`, `react-native`, `pubspec.yaml` | Mobile RUM | That a Flutter or React Native app needs separate native setups |
| `Chart.yaml`, `kustomization.yaml`, `Deployment` manifests | Kubernetes | Which cluster, or that the local context is the right one |
| `AWS::Serverless::Function`, `serverless.yml`, `aws_lambda_function` | Lambda | That every `template.yaml` or `.tf` file is for Lambda. Read it |
| ECS task definitions, `aws_ecs_*` | ECS | EC2 or Fargate. Check the launch type |
| `compose.yml` with a database | Local development | That production uses the same database. Ask where it runs |
| OpenTelemetry in code or a Collector config | Reuse it | That it's enabled, or where it exports |
| Another vendor's SDK | Migration or side-by-side | That it should be removed. Ask, and leave it unless told |

## 2. What the user can reach (local files, no connections)

List the targets before checking any of them. These commands read local config only and print names, not credentials.

```bash
echo "kubernetes contexts (* = current):"
command -v kubectl >/dev/null && kubectl config get-contexts --no-headers 2>/dev/null | awk '{print ($1=="*" ? "* "$2 : "  "$1)}'
echo "ssh hosts:"
find ~/.ssh -maxdepth 2 -type f \( -name config -o -path '*/config.d/*' \) -exec cat {} + 2>/dev/null | awk 'tolower($1)=="host"{for(i=2;i<=NF;i++) if($i !~ /[*?!]/) print "  "$i}' | sort -u
echo "aws profiles:"
command -v aws >/dev/null && aws configure list-profiles 2>/dev/null | sed 's/^/  /'
```

Show the lists and ask **once** which to check, naming each one. Names like `prod` deserve a second look: read-only checks are safe, but confirm the user means it. Skip anything they don't pick.

## 3. Host check: this machine or an SSH host

The same read-only check works on macOS and Linux, here or over SSH. It reports the OS and kernel, whether the Middleware agent already runs, containers, servers listening on TCP ports, runtimes and databases, and whether `sudo` works without a password.

```sh
procs() { if command -v ps >/dev/null; then ps -eo comm=; else cat /proc/[0-9]*/comm 2>/dev/null; fi | awk -F/ '{print $NF}'; }
uname -srm; [ -r /etc/os-release ] && grep -E '^PRETTY_NAME=' /etc/os-release
procs | grep -qx mw-agent && echo "mw-agent: running" || echo "mw-agent: not running"
command -v docker >/dev/null && docker ps --format '{{.Names}}\t{{.Image}}' 2>/dev/null
echo "listening (name pid port):"
if command -v ss >/dev/null; then
  ss -ltnpH 2>/dev/null | awk '{n=split($4,a,":"); m="?"; d="?"; if (match($0,/\(\("[^"]+"/)) m=substr($0,RSTART+3,RLENGTH-4); if (match($0,/pid=[0-9]+/)) d=substr($0,RSTART+4,RLENGTH-4); print m, d, a[n]}' | sort -u
elif command -v lsof >/dev/null; then
  lsof -nP -iTCP -sTCP:LISTEN 2>/dev/null | awk 'NR>1{n=split($9,a,":"); print $1, $2, a[n]}' | sort -u
else
  echo "(no ss or lsof here)"
fi
echo "runtimes and databases:"
procs | grep -Ex 'node|bun|deno|python[0-9.]*|java|ruby|php(-fpm)?[0-9.]*|dotnet|beam\.smp|postgres|mysqld|mariadbd|mongod|redis-server|valkey-server|nginx|httpd|apache2|caddy|otelcol[a-z-]*|datadog-agent|newrelic-infra' | sort | uniq -c
sudo -n true 2>/dev/null && echo "sudo: works without a password" || echo "sudo: needs a password or isn't allowed"
```

- **This machine:** run it as is. Ask whether it's a machine to monitor: a laptop usually isn't, but the apps running on it show which projects to instrument. To find the project a server runs from, use its PID: `lsof -a -p <PID> -d cwd -Fn | sed -n 's/^n//p'` on macOS, `readlink /proc/<PID>/cwd` on Linux.
- **An SSH host:** pipe the same block to `ssh -o BatchMode=yes -o ConnectTimeout=5 <host> sh -s`. `BatchMode` never prompts for a password and refuses unknown host keys. If it fails, report the host as "can't connect without a prompt", and don't retry with weaker options.
- Without root, ports and names of other users' processes may be missing. Say so, rather than running discovery with `sudo`.
- On Windows, use the checks in `mw-instrument-host`.

## 4. Kubernetes (contexts the user picked)

Repeat for each picked context, with `--context`:

```bash
C=<context>
kubectl --context "$C" get nodes -o wide            # count, OS and kernel; network monitoring needs Linux kernels it supports
kubectl --context "$C" auth can-i create clusterrolebindings 2>/dev/null
kubectl --context "$C" auth can-i create customresourcedefinitions 2>/dev/null
helm --kube-context "$C" list -A 2>/dev/null | grep -iE 'mw|middleware|opentelemetry|datadog|newrelic|dynatrace'
kubectl --context "$C" get crd -o name | grep -E 'opentelemetry\.io'
kubectl --context "$C" get deploy,statefulset,daemonset -A --no-headers \
  -o custom-columns='NS:.metadata.namespace,KIND:.kind,NAME:.metadata.name,IMAGES:.spec.template.spec.containers[*].image'
```

Both `can-i` checks must say `yes` to install the agent: the chart creates cluster-wide resources. If either says `no`, the plan step is "ask a cluster admin", or the GitOps repo if they deploy that way. Skip `kube-system` and other system namespaces when you read workloads.

## 5. From what's running to a suggestion

Use this for process names, ports and container images from sections 3 and 4. It's a hint: confirm with the user before you plan around it.

| Seen | Suggests | Check |
|---|---|---|
| `mw-agent` process, `mw-agent` Helm release | Already installed | Whether it reports (section 7). If not, `mw-troubleshoot` |
| A Linux host or Docker host the user runs | Infrastructure agent: `mw-instrument-host` | Whether it's a Kubernetes node. Then use the Kubernetes agent instead |
| A cluster the user can install to | Kubernetes agent: `mw-instrument-k8s` | Existing Middleware or another vendor's agent |
| `node`, `python`, `java`, `ruby`, `php-fpm`, `dotnet`, `beam.smp` serving a port, or an app image | APM for that service | Its project, language and framework, from the repo |
| `next`, or a dev server on 3000, 4200, 5173 or 8080 that serves pages | RUM for the browser, APM for a server side | Whether the user can change the pages |
| `postgres`, `mysqld`, `mariadbd`, `mongod`, `redis-server`, `valkey-server` on a Linux host | `mw-integrate-db` (experimental) | It runs on the host, not in a container they don't control |
| A database image in a cluster, or a database on macOS or Windows | No skill yet. Link the database's docs page | |
| `nginx`, `httpd`, `apache2`, `caddy`, Kafka, RabbitMQ, Elasticsearch | Integration. No skill yet: link its docs page | |
| `otelcol` process, or a Collector the customer runs | Reuse it: `mw-instrument-otel` | Where it exports today |
| OpenTelemetry Operator CRDs | In `mw-agent-ns`: part of Middleware auto-instrumentation. Elsewhere: someone else's operator | `mw-instrument-k8s` handles an existing operator |
| `datadog-agent`, `newrelic-infra`, another vendor's Helm release | Side by side or migration | Don't remove anything unasked |
| Several services, nodes or hosts talking to each other | Network monitoring: `mw-instrument-network` | Linux kernel version and agent or chart version |

## 6. AWS (profiles the user picked)

Confirm the account and region with the user first. Add `--profile <name>` for a profile other than the default.

```bash
aws sts get-caller-identity --query Account --output text
aws configure get region
aws lambda list-functions --query 'Functions[].[FunctionName,Runtime,PackageType]' --output table
aws ecs list-clusters --output table
```

Keep the `--query` on `list-functions`: the full response includes environment variables.

## 7. What Middleware already receives

With the MCP server, use `get_resources` and `list_rum_applications`. Load the tool schemas first. Without it, ask the user what they see under Infrastructure, APM → Services and RUM → Applications.

Compare the result with sections 1 to 6: found and reporting is done, found but not reporting goes in the plan, and reporting but not found means a part of their system you should ask about.
