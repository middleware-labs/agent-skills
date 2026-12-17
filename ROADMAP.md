# Roadmap & handoff notes

This document captures the current state of the Middleware agent skills, the design decisions made so far, and the work still to do, so anyone on the team can pick it up.

## Current state (v0.1 preview)

| Skill | Status |
|---|---|
| `mw-onboarding` | 📝 Draft: detection, planning and routing across all skills; not yet tested with real agents |
| `mw-setup` | ✅ Done |
| `mw-instrument-host` | ✅ Done (Linux, Docker, Windows, macOS, ECS) |
| `mw-instrument-k8s` | ✅ Done (Helm v3 chart, auto-instrumentation, GitOps) |
| `mw-instrument-network` | 📝 Draft: Linux config edits and chart rendering checked; not yet run on a live host or cluster |
| `mw-instrument-apm` | ✅ Done (Node, NestJS, Next.js, Python, Java, Go, .NET, PHP, Ruby) |
| `mw-instrument-lambda` | ✅ Done: Node.js and Python verified end-to-end on real AWS + Middleware (CLI path, with and without Collector). Java, Go, .NET and IaC paths written but untested; see section 1b |
| `mw-instrument-otel` | ✅ Done |
| `mw-instrument-rum` | ✅ Done (Browser, Android, iOS, React Native, Flutter, source maps) |
| `mw-instrument-llmo` | ✅ Done |
| `mw-integrate-db` | 🧪 Experimental: PostgreSQL verified via API; MySQL, MongoDB, Redis unverified |
| `mw-troubleshoot` | 📝 Draft: workflow and routing; not yet tested with real agents |

- CI (`.github/workflows/validate.yml`): lints frontmatter + reference links (`scripts/validate-skills.mjs`) and smoke-tests `npx skills add` installation.
- Live-reference checks (separate non-required job, also weekly): cited docs pages are in `llms.txt` (`scripts/check-docs-links.mjs`), and cited API endpoints are in the public spec (`scripts/check-api-endpoints.mjs`).
- Skills were written from docs.middleware.io, middleware-labs GitHub repos, install scripts and package registries as of **2026-10-21**. They have **not yet been tested end-to-end with real agents** on real hosts/clusters/apps.

## Design decisions

1. **Layout follows [datadog-labs/agent-skills](https://github.com/datadog-labs/agent-skills):** one `SKILL.md` per skill (frontmatter: `name`, `description`, `metadata`) + a `references/` folder loaded on demand.
2. **`SKILL.md` = workflow and judgement** (detect → choose mode → instrument → verify), plus guardrails:
   - Confirm before running `sudo`, `helm` or `kubectl apply`.
   - Never commit API keys.
   - Exactly one SDK init.
   - Copy names exactly from references.
   - Never claim data arrived unless it was observed.
3. **`references/` = exact facts** (package names, commands, env vars, ports, known traps), each with a source URL. We vendor these instead of telling agents to "read the docs" because:
   - docs.middleware.io is client-rendered, so agents' fetches often return almost nothing.
   - There is no `llms.txt` on docs.middleware.io. The mirror at mw-docs.middleware.io is stale (e.g. old `middleware-apm` Python package).
   - Several doc snippets contain typos (see "Docs issues found" below).
   - Without exact facts, agents invent package names and APIs.
4. **Verification uses the Middleware MCP server** (`https://mcp.middleware.io/mcp`): `get_resources`, `query`, `list_rum_applications`, `list_rum_sessions`, etc.
5. **Credential types are kept strictly separate** (ingestion key vs target vs RUM token vs public API key). Mixing them up is the #1 setup mistake. See `skills/mw-setup/references/credentials.md`.

## Next steps (in priority order)

### 1. Write `mw-troubleshoot`

This is the second half of the original goal ("instrument … and then troubleshoot for any configurations").

**Draft (2026-11-06).** The skill owns the workflow: pin down the symptom, check what Middleware received via MCP, collect read-only evidence, match errors against the docs, and fix with confirmation. `references/routing.md` maps each area to its docs page and to the skill reference holding verified traps. Facts live in the docs' Troubleshooting sections, not in this skill. middleware-labs/mw-docs#749 expands them for the Linux agent, the Kubernetes agent and auto-instrumentation.

Next:
- [ ] Test on real failures: stopped agent, wrong key, blocked egress, wrong `MW_AGENT_SERVICE`, pod not injected, RUM blocked by CSP. Record whether the skill finds the cause and cites the right page.
- [ ] Expand thin Troubleshooting sections in the docs where tests show gaps (OTel Collector, Windows, Docker, APM), rather than adding them here.
- [ ] Ask Middleware to publish exact agent and SDK error strings with their causes, so `llms-full.txt` searches hit.
- [ ] Retire the mw-agent-troubleshooting-guide wiki in favour of the docs, once its content is in the docs.

### 1a. Test `mw-onboarding`

**Draft (2026-12-15).** The skill owns the journey: detect the customer's setup, agree a plan, run the owning skill for each step, verify, and report coverage. It holds no install commands, so setup facts stay in one place. Customers new to observability can start from a problem instead: `references/use-cases.md` maps symptoms to one first step, in plain language.

- [ ] Run it end to end on a Kubernetes app and on a VM app with a frontend. Record whether it finds every service, picks the right skills, keeps each skill's confirmations, and resumes from a saved progress file.
- [ ] Test with beginner prompts ("my website feels slow", "my server keeps crashing", "I don't know what I need"). Check that it suggests one step, avoids unexplained jargon, and is honest about what the data can't show.
- [ ] Access discovery (0.2.0): with several kube contexts and SSH hosts, check that it lists them without connecting, asks once, and recommends per target. The host check was run on macOS, minimal Debian and over SSH, and the cluster checks on one DOKS cluster; check it on a real fleet, and with hosts that need a password.
- [ ] Check triggering: "get started with Middleware" should load `mw-onboarding`, "where is my API key" `mw-setup`, and "add APM to this service" `mw-instrument-apm`.
- [ ] Update `references/routing.md` whenever a skill is added, or its scope changes.

### 1a-2. Test `mw-instrument-network`

**Draft (2026-12-15).** Checked so far: the install scripts and package post-install script (agent 2.0.3), the Linux config edits in a container, and chart 1.8.8 rendered with and without CNM.

- [ ] Run on a real Linux VM (deb and rpm; new, existing and managed installs), a Docker host and a Kubernetes cluster, and confirm `obi.stat.*` metrics arrive.
- [ ] Test the Docker container replacement and the compose example.
- [ ] Confirm what the agent does on a Kubernetes node that fails the kernel checks.
- [ ] Find out whether ECS on EC2 is supported.
- [ ] Test built-in OBI (eBPF APM) on agent 2.0.1+, and the upgrade from the standalone `obi-agent` (`mw-instrument-host/references/obi.md`). Steps were checked in source and scripts, not on a live host.
- [ ] Keep the version tables current with each agent or chart release (`mw-instrument-host/references/linux.md`, `obi.md`, `mw-instrument-k8s/references/helm.md`).

### 1b. Finish `mw-instrument-lambda`

Verified so far (2026-10-28, eu-north-1, arm64): Node.js 22 and Python 3.13, CLI path, with and without the Collector. Node.js re-verified 2026-11-05 (us-east-1, x86_64, layers 0.24.0), including trace-linked Winston logs. Traces, trace-linked Python logs and the negative wrong-key check were confirmed in Middleware via MCP.

**Test the remaining paths.** Throwaway function → apply the skill → invoke → MCP check → wrong-key negative test → delete:
- [ ] Java (`opentelemetry-javaagent` layer), with and without the Collector for logs. Check cold-start impact and whether `Timeout` needs raising.
- [ ] Go (`provided.al2023`, `otellambda` + OTLP/HTTP direct).
- [ ] .NET: `MW.APM` on a plain handler-style Lambda. The docs only show ASP.NET Core; find the right init point or document a plain OTel .NET SDK alternative.
- [ ] IaC paths: SAM, Serverless Framework, CDK (`NodejsFunction` bundling) and Terraform. So far only the snippets are written.
- [ ] Container-image functions (copy layer contents into `/opt`).
- [ ] x86_64 (`amd64` collector layer). Only arm64 was tested.
- [ ] The "no source" path (collector config from `s3://`).

**Skill gaps.**
- [ ] Go and .NET: add the Collector-recommended option (SDK → `localhost:9320` → `collector.yaml` → Middleware) to match the other runtimes. Upstream publishes no Go or .NET language layer, only the Collector.
- [ ] Ruby: upstream has an `opentelemetry-ruby` layer, but neither the skill nor the Middleware docs cover it. Add it (unverified until tested) and tell the docs team.
- [ ] Node.js trace-linked logs: document or automate an OTel logs bridge (`@opentelemetry/instrumentation-pino` / `-winston` + OTLP log exporter). `console.log` via the Telemetry API has no `traceId`.
- [ ] Python: test adding `opentelemetry-instrumentation-httpx` / `-urllib` / `-urllib3` to the package for functions that use them (not bundled in the layer).
- [ ] Node.js 24: the OTel Node wrapper triggers AWS's "callback-based handlers removed" warning. Verify an instrumented function actually works on `nodejs24.x`.
- [ ] Secrets: the key currently lives in plain Lambda env vars. Evaluate Secrets Manager / SSM for the collector (e.g. a `${secretsmanager:…}` provider, if the layer supports it) and the SDK paths.
- [ ] Python direct export: check whether app logs can be lost at freeze (batch log processor), as with spans.
- [ ] Troubleshooting table: several log-line wordings (wrapper not found, layer incompatibility, `Cannot find module`) were written from docs, not observed. Confirm or adjust.
- [ ] Batch mode (several functions at once): written as guidance only.

### 2. Slim references to "facts cards"

Now that skills fetch the live `.md` page first (rule added to every SKILL.md), references can shrink to: the `Source:` page URL, items **verified** in tests, known doc errors/traps, and agent-only workflow. Cut content that only restates the docs. Do it skill by skill, re-testing each.

Current size is ~4k words in SKILL.md files and ~7k in references. Target ~3k words of references. Keep:
- exact install commands, package names, imports, option keys, env vars, ports, paths;
- known traps and doc typos;
- a source URL at the top of each file.

Cut generic explanation that agents already know (e.g. most of `mw-instrument-k8s/references/gitops.md`: standard Argo CD / Flux / Terraform patterns). Do this **after** a round of real-agent testing, so we know which content agents actually rely on.

### 3. Test with real agents and add evals

- Build a small matrix of target projects/environments: kind cluster, Ubuntu VM, Docker host, Express app, FastAPI app, Spring Boot app, Next.js app (App + Pages Router), React (Vite) app.
- For each, run the skill via Claude Code (`/mw-instrument-…`) and record:
  - did it trigger;
  - did it pick the right mode;
  - did it build;
  - did data arrive;
  - did it hallucinate anything.
- Also test plain-language triggering ("Install the Middleware agent on this server") to tune `description` fields.
- Consider adding an eval suite (e.g. `claude plugin eval` or the skill-creator eval flow) and running it in CI.

### 4. Middleware-side docs improvements (lets references shrink over time)

- [x] Publish Markdown versions of the docs pages and a current `llms.txt` on docs.middleware.io. Live 2026-10-29: `llms.txt` (288 pages), `<page>.md`, `llms-full.txt`. Skills use them via `mw-setup/references/docs.md`; CI (`docs-links` job, weekly too) checks every cited page is still listed.
- [ ] Retire or redirect the stale mw-docs.middleware.io mirror.
- [ ] Fix the doc typos listed below.
- [ ] Add a docs-search tool to the Middleware MCP server, similar to Datadog's `dd-docs`.
- [ ] Long term: generate `references/` facts cards from the docs source in CI so they never drift.
- [ ] **Agent-settings API reference** (lets `mw-integrate-db` leave experimental): fully documented request/response schemas per integration, merge semantics, and a per-host remove operation in the public API spec (`https://app.middleware.io/swagger.json`).
- [ ] MCP tools for integrations (e.g. list detected integrations, configure a DB integration), validated server-side.

### 5. Packaging & distribution

- [ ] Add a Claude Code plugin manifest (`.claude-plugin/plugin.json` + `marketplace.json`), so users can `/plugin marketplace add middleware-labs/agent-skills`. The empty `.claude-plugin/` dir was planned for this.
- [ ] Make the repo public. Current files are ready: no secrets anywhere in history, internal references removed, `SECURITY.md` added. Older commits and PRs still contain internal notes, so publish from a fresh history rather than flipping visibility.
- [ ] Confirm the license (MIT chosen as a placeholder, matching Datadog).
- [ ] Add version tags/releases and a CHANGELOG; bump `metadata.version` per skill on change.

### 5b. Credentials: browser sign-in (later)

Today `mw-setup` uses env/file discovery plus manual entry. Target: Datadog-style browser sign-in (OAuth with PKCE and a loopback redirect) that fetches the target and ingestion key and writes a mode-600 file, so users never copy keys. This depends on Middleware platform support: scoped OAuth access to credentials and agent settings, and a first-party CLI client.

### 6. Cross-agent compatibility (TODO)

The skills follow the open [Agent Skills](https://agentskills.io) format (`SKILL.md` + `references/`), so they aren't Claude-only. Claude Code, OpenAI Codex, Cursor, GitHub Copilot and Gemini CLI read them natively, and `npx skills add` installs into each. A few parts still lean on Claude Code, and quality varies by model, so:

- [ ] **Test across agents.** Run the same prompts in Codex, Cursor and Copilot alongside Claude Code; record triggering, guardrail-following and hallucinations in the test matrix (section 3).
- [ ] **Vendor-neutral README.** Show Middleware MCP setup for several clients (Claude Code, Cursor, Codex, VS Code/Copilot), not only `claude mcp add`. Describe invocation as "name the skill or describe the task", with `/skill-name` as the Claude Code shortcut.
- [ ] **Multi-agent CI smoke test.** Extend `.github/workflows/validate.yml` to install with `--agent claude-code,codex,cursor` (or similar) and check each agent's skills directory.
- [ ] **`AGENTS.md` index (optional).** Add a root `AGENTS.md` that lists the skills and when to use each, for tools without native skill support.
- [ ] **Review frontmatter.** `metadata.alwaysApply` was copied from Datadog's format and is ignored by most tools; keep or drop it.

### 7. More skills (later)

- `mw-synthetics`: create/update HTTP and browser checks via MCP (`create_synthetic_check`, `create_browser_test`).
- `mw-dashboards` / `mw-alerts`: dashboards, widgets, alert rules via MCP or the public API.
- `mw-logs`: log pipelines, custom log paths, parsing (currently split across host/otel skills).
- `mw-setup/references/mcp.md`: check tool names against the live Middleware MCP server (connected 2026-10-28; actual tools include `query`, `get_resources`, `get_metrics`, `list_errors`, `get_error_details`, `list_rum_*`, synthetics and dashboards/widgets). Also document the workflow `get_resources` → `get_metrics(filters/metrics)` → `query`.
- `mw-integrate-db`: verify MySQL, MongoDB and Redis via the API; add SQL Server, Oracle, ClickHouse, Kafka and other integrations; Kubernetes-agent integrations (`config.k8s`).
- Cloud integrations (AWS/Azure/GCP).

## Unverified facts — confirm with product/eng

These are used or mentioned in the skills but could not be confirmed from public docs:

| Item | Where used | Note |
|---|---|---|
| K8s inject annotations other than `inject-java` (`inject-nodejs`, `inject-python`, `inject-dotnet`, `inject-go`, …) | `mw-instrument-k8s/references/auto-instrumentation.md` | Standard OTel Operator keys; Middleware documents only Java. Ruby key unknown. |
| `mw.apiKeyFromExistingSecret.*` Helm sub-keys | `mw-instrument-k8s/references/helm.md`, `gitops.md` | Need the exact keys from `helm show values`. |
| Helm values for agent resources/tolerations | `helm.md#platform-notes` | Skill tells agents to read `helm show values`. |
| Full ECS task-definition JSON and the "mw-ecs CLI" | `mw-instrument-host/references/ecs.md` | Only fragments in the docs; current JSON is a template. |
| Where the ingestion key lives in the UI | `mw-setup` | Only a community answer (Settings → API Keys → Ingestion key). |
| Regions / non-`middleware.io` domains | `mw-setup` | Not documented. |
| Custom host log paths via local YAML | `mw-instrument-host` | Docs only show UI (Log Ingestion Control). |
| Upgrade procedure for the Linux agent | `mw-instrument-host/references/linux.md` | Re-running the installer appears to work (based on reading the scripts); not documented. |
| Agentless mode for PHP / Ruby (outside Heroku) | `mw-instrument-apm` | Not documented. |
| Browser RUM `identify()` API | `mw-instrument-rum` | Docs only show `setAttributes`. |
| Browser RUM: Angular / Vue / Nuxt / SvelteKit snippets | `mw-instrument-rum/references/browser.md` | Written from generic patterns (script in HTML shell). |
| RUM trace propagation default (`b3` vs W3C, "every origin") | `mw-instrument-rum` | Docs pages conflict. |
| Next.js 15+ config keys (`serverExternalPackages`) | `mw-instrument-apm/references/nextjs.md` | Docs target Next 13/14. |
| Fluent Bit `opentelemetry` output to Middleware | `mw-instrument-otel/references/otlp.md` | Docs now have a Fluent Bit page (`get-started/agent/fluent-bit.md`); the skill points to it. Fold its exact config into the reference. |
| OpenInference content-hiding env vars | `mw-instrument-llmo` | From OpenInference, not Middleware docs. |

## Docs issues found (report to docs team)

- Network monitoring, Linux: the docs say to re-run the installer to change a feature flag on an installed agent. The package leaves an existing config alone, so the flag is ignored (verified 2026-12-15 with the 2.0.3 post-install script). Either fix the script or document editing `agent-config.yaml`.
- Linux agent: the docs say the OTel Injector is installed by default. The deb and rpm scripts skip it unless `MW_ENABLE_INJECTOR=true` (verified 2026-12-15).
- Linux agent 2.0.1+: `mw-agent instrument --type obi` is still in the CLI help but only manages the old `obi-agent`. Suggest a clear error that points to eBPF APM.
- Network monitoring, Kubernetes: the docs upgrade with `--reuse-values`, which fails from charts older than 1.8.8 (verified 2026-12-15 by rendering). Recommend `--reset-then-reuse-values`.
- Node.js docs: `track.errorRecord(e)` should be `tracker.errorRecord(e)`.
- Java docs: `-Dotel.traces.sampler=otel.traces.sampler=parentbased_traceidratio` should be `-Dotel.traces.sampler=parentbased_traceidratio`.
- Lambda Java docs: `mw.account_key==<KEY>` has a double `=`.
- Lambda Python docs (revamp): the `collector.yaml` example has no `metrics` pipeline, so the SDK logs `Failed to export metrics batch code: 404` on every invocation. The `logger.propagate = False` advice also breaks trace-linked OTel logs; recommend `telemetryapi: types: [platform]` + `OTEL_PYTHON_LOGGING_AUTO_INSTRUMENTATION_ENABLED=true` instead (verified 2026-10-28).
- Node.js docs say Node 18.17.1+, but the npm `engines` field says `^18.19.0 || >=20.6.0`.
- Python docs say 3.9+, but PyPI `requires_python` says `>=3.8`.
- RUM docs disagree on the default propagation format (b3 vs W3C).
- RUM mobile pages show old SDK versions (checked 2026-11-06 against the registries): React Native pins `2.3.1` (latest 2.3.2), Flutter shows `middleware_flutter_opentelemetry: ^1.1.1` (latest 2.2.3), and iOS SPM says `from: "2.3.0"` (latest 2.3.2). The RUM skill's version table wins until the pages are fixed.
- React Native Expo config plugin (2.3.2) breaks iOS prebuilds on Expo SDK 58 in three ways (verified 2026-11-06). (1) It doesn't add the `middleware-labs/cocoapods-specs` Podfile source, so `MiddlewareRum` 2.3.1+ can't be resolved. (2) Its Reachability step skips any Podfile that matches `/^\s*use_frameworks!/m`, and Expo's Podfile always has conditional `use_frameworks!` lines. (3) When `ios.deploymentTarget` is unset it writes `13.0`, lowering Expo's 16.4 default. The RUM skill works around all three with a local config plugin and the `iosDeploymentTarget` option until the SDK is fixed.
- mw-docs.middleware.io (and its `llms.txt`) still documents the old Python `middleware-apm` / `middleware.ini` flow.
- The browser RUM source repo is private and there's no npm package. If an npm package is planned, the RUM skill should add a bundler path.

## How to contribute

1. Edit or add `skills/<name>/SKILL.md` and `skills/<name>/references/*.md`.
2. Run `node scripts/validate-skills.mjs`.
3. Test locally with `npx skills add ./ --skill <name> --agent claude-code -y`, then try it in Claude Code with `/<name>` and with a plain-language prompt.
4. Open a PR; CI validates and smoke-tests installation.
