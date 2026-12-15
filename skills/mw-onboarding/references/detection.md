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

## 2. This machine

Ask first whether this is a machine to monitor. A developer laptop usually isn't.

```bash
uname -sm; [ -r /etc/os-release ] && grep -E '^(ID|VERSION_ID)=' /etc/os-release
command -v systemctl >/dev/null && systemctl is-active mw-agent mw-agent-opamp
command -v docker >/dev/null && docker ps --format '{{.Names}}\t{{.Image}}'
[ "$(uname -s)" = Linux ] && ps -eo comm= | sort | uniq -c | sort -rn | head -30
```

On Windows or macOS, use the checks in `mw-instrument-host`.

## 3. Cluster (after the user's OK)

```bash
kubectl config current-context        # local only. Confirm it's the right cluster before going on
kubectl get nodes -o wide
kubectl get deploy,statefulset,daemonset -A
helm list -A | grep -i mw
kubectl get crd | grep opentelemetry.io
```

## 4. AWS (after the user's OK)

Confirm the account and region with the user first.

```bash
aws sts get-caller-identity --query Account --output text
aws configure get region
aws lambda list-functions --query 'Functions[].[FunctionName,Runtime,PackageType]' --output table
aws ecs list-clusters --output table
```

Keep the `--query` on `list-functions`: the full response includes environment variables.

## 5. What Middleware already receives

With the MCP server, use `get_resources` and `list_rum_applications`. Load the tool schemas first. Without it, ask the user what they see under Infrastructure, APM → Services and RUM → Applications.

Compare the result with sections 1 to 4: found and reporting is done, found but not reporting goes in the plan, and reporting but not found means a part of their system you should ask about.
