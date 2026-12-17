# From findings to a plan

Which skill owns each part, what has to come first, and how to settle overlaps. Facts about each setup live in the owning skill. If this file disagrees with it, the owning skill wins.

## Which skill

| Customer has | Skill | Needs |
|---|---|---|
| Nothing set up yet, or no verified credentials | `mw-setup` | Middleware account |
| Kubernetes cluster | `mw-instrument-k8s` | Ingestion key, target, cluster admin or the GitOps repo |
| Linux server or VM, Docker host, Windows, macOS, ECS | `mw-instrument-host` | Ingestion key, target, admin rights on the host or the IaC repo |
| Backend service (Node.js, Python, Java, Go, .NET, PHP, Ruby, Next.js server) | `mw-instrument-apm` | Ingestion key, a deploy. Target too if there's no agent |
| AWS Lambda | `mw-instrument-lambda` | Ingestion key, target, AWS access or the IaC repo |
| Existing OpenTelemetry SDK or Collector, Fluent Bit, or a language without a Middleware SDK | `mw-instrument-otel` | Ingestion key and target, or a local agent |
| Web or mobile app | `mw-instrument-rum` | RUM token, target, a release |
| LLM calls, agents, RAG | `mw-instrument-llmo` | Ingestion key, target |
| PostgreSQL, MySQL/MariaDB, MongoDB, Redis/Valkey on a Linux host | `mw-integrate-db` (experimental) | Public API key, host agent, database admin |
| Many services, hosts or pods talking to each other, or network and DNS problems | `mw-instrument-network` | Agent 2.0.1+ or chart 1.8.8+, a supported Linux kernel, approval for a privileged agent |
| Something set up that isn't reporting | `mw-troubleshoot` | Read access to where it runs |

**No skill yet:** AWS, Azure and GCP cloud integrations, managed databases (RDS, Cloud SQL, Atlas), databases on Kubernetes or Windows, dashboards, alerts and synthetics. Say so, and find the docs page in https://docs.middleware.io/llms.txt.

## Order

Default order. Drop what doesn't apply, and move the customer's priority up as long as its prerequisites are met.

1. **`mw-setup`:** credentials, connectivity from where telemetry will be sent, and the MCP server for verification.
2. **Infrastructure agent:** `mw-instrument-k8s` or `mw-instrument-host`. It gives quick first data without code changes, and apps can then export to it.
3. **Backends:** `mw-instrument-apm`, `mw-instrument-otel` or `mw-instrument-lambda`. One service first, then the rest.
4. **Clients:** `mw-instrument-rum`. After the backends, so browser traces can link to backend traces.
5. **LLM Observability:** `mw-instrument-llmo`. After APM on the same service, so it joins the existing traces.
6. **Network monitoring:** `mw-instrument-network`, if they have several services or suspect the network. It's a setting on the agent. On a new install, decide before step 2 so the agent is only rolled out once.
7. **Databases and custom logs:** `mw-integrate-db` and the log settings in `mw-instrument-host`.

| Step | Hard prerequisite |
|---|---|
| APM or OTel through an agent | Agent running and reachable from the app |
| Kubernetes auto-instrumentation | Kubernetes agent installed |
| eBPF or systemd instrumentation on a host | Linux host agent installed |
| Network monitoring | Agent on Linux or Kubernetes, and every host or node passes the kernel checks |
| Database integration | Linux host agent installed, public API key |
| RUM-to-backend trace links | Backend instrumented, accepting RUM's trace headers (CORS and propagators) |

Agentless APM, Lambda, RUM and LLM Observability don't need an agent. If the customer can't install one, start there.

## Settling overlaps

| Situation | Choose |
|---|---|
| Kubernetes nodes are also Linux hosts | Kubernetes agent only. Never both on one node |
| App already has working OpenTelemetry | `mw-instrument-otel`: change where it exports. Don't add a second SDK |
| Service on Kubernetes: auto-instrumentation or SDK | Auto-instrumentation if the language is supported and they want no code changes. SDK if they need custom spans or finer control. Never both on one container |
| App on a host: SDK or eBPF | SDK for full detail. eBPF for unsupported runtimes or when the code can't change |
| Agent or agentless | Agent where they can run one, for infrastructure data and correlation. Agentless on Vercel and other platforms where they can't |
| Next.js | Two steps: `mw-instrument-apm` for the server, `mw-instrument-rum` for the browser |
| Service with LLM calls | APM first, then `mw-instrument-llmo` without a second tracer provider |
| Another vendor's agent or SDK is present | Ask: replace it or run side by side? Two tracers in one process can conflict, so try one non-production service first. Don't remove anything unasked |
| "What calls what?": APM or network monitoring | APM for requests between instrumented services. Network monitoring for everything else, including databases, third parties and uninstrumented services |
| Many similar services or hosts | Do one end to end, then roll out through their IaC or config management |
| Linux host reached over SSH | `mw-instrument-host` for that host. Run its commands over SSH only if `sudo` works without a password and the user approves. Otherwise give the user the commands to run there |

## Common shapes

| Customer | Plan |
|---|---|
| Web app on Kubernetes | setup → k8s → one service (auto-instrumentation or SDK) → remaining services → RUM |
| Web app on VMs | setup → host → APM → RUM → database |
| Next.js on Vercel | setup → APM (agentless) → RUM |
| Serverless API on AWS | setup → Lambda → RUM if there's a frontend |
| Already on OpenTelemetry | setup → OTel exporter → infrastructure agent → RUM |
| LLM app in Python | setup → APM → LLM Observability → infrastructure agent if they run the hosts |
| Mobile app and API | setup → backend APM → mobile RUM |
