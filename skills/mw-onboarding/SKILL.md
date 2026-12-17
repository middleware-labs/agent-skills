---
name: mw-onboarding
description: Guide a customer through Middleware onboarding, from a new account to verified data, including people new to observability who only know their problem, such as a slow website, failing requests or a crashing server. Suggests where to start in plain language. Detects what they run and can reach (repos, apps running on this machine, Kubernetes contexts, SSH hosts, containers, Lambda, databases, LLM libraries, existing OpenTelemetry) and what already reports to Middleware, recommends what to onboard where, agrees an ordered plan, then runs the right mw-* skill for each step, checks that data arrived before moving on, and ends with a coverage report. Use when someone is new to Middleware, asks how to get started, where to begin, what they should set up, or to onboard or monitor their whole stack, describes a problem and doesn't know which Middleware product helps, or wants to resume onboarding or find coverage gaps. For a single known task, such as adding APM to one service, use that mw-* skill directly.
metadata:
  version: "0.2.1"
  author: middleware-labs
  repository: https://github.com/middleware-labs/agent-skills
  tags: middleware,onboarding,getting-started,planning,coverage,observability
  alwaysApply: "false"
---

# Middleware onboarding

This skill owns the journey: what to set up, in what order, and whether it worked. The other `mw-*` skills own the setup itself. Goal: the customer sees their own data in Middleware early, then widens coverage step by step.

Customers arrive in one of two ways. Follow the one that fits, and switch if you misjudged it:

- **With a problem** ("my website feels slow"), often new to observability. Start from the problem: suggest one first step, get it working, and look at the result together.
- **With a stack** ("onboard our EKS cluster and six services"). Start from what they run and plan the coverage.

## Ground rules

- **Route, don't reimplement.** Load the skill that owns a step and follow it. Never write install commands, package names or config from memory, or from this skill.
- **If a skill isn't installed**, say so and give the command: `npx skills add middleware-labs/agent-skills --skill <name>`. Don't improvise the step.
- **Discovery is read-only.** Reading the repo and listing local config (Kubernetes context names, SSH host aliases, AWS profile names) is fine. Before connecting to a cluster, cloud account or SSH host, name the targets and get the user's OK once.
- **Approving the plan doesn't approve the changes in it.** Every confirmation the owning skill asks for (`sudo`, `helm`, deploys, database users, API writes) still applies.
- **Never print or save keys, and never ask for one in chat.** `mw-setup` handles credentials. When a step needs one that's missing, ask the user to add it to `~/.config/middleware/credentials.env` themselves (`chmod 600`), then re-run its loader.
- **Never mark a step done unless you saw its data** in Middleware, or the user confirms they see it in the UI. "Installed" and "reporting" are different statuses.
- **One step at a time.** Finish, verify or park a step before starting the next.
- **Match their language.** If they describe symptoms rather than tools, or ask what a term means, use plain words and explain a term only when they need it. Never make someone choose between products they don't know: recommend one and say why. With experts, skip the explanations.
- **Respect a "no".** If the user skips something, record it and don't raise it again until the final report.

## Phase 1: Understand the setup

1. **Resuming?** Ask for, or look for, a saved progress file (Phase 4). If there is one, re-check its statuses against live data, then continue from the first unfinished step.
2. **Start from the problem, if they have one.** Use `references/use-cases.md` to pick a starting point and the few questions worth asking. Suggest it before any detailed detection, and say what it will and won't tell them. Then detect only what that step needs.
3. **Detect** with the checks in `references/detection.md`:
   1. The repo, and what runs on this machine.
   2. What the user can reach, from local config: Kubernetes contexts, SSH hosts, AWS profiles. This makes no connections.
   3. Ask once which of those to check. Then check only those, read-only: workloads and install rights on each cluster, and the OS, agent, apps and `sudo` on each host.
4. **Check what already reports.** If the Middleware MCP server is connected (`mw-setup/references/mcp.md`), use `get_resources` and `list_rum_applications`. Anything already reporting is done, so don't set it up again.
5. **Ask only what you couldn't find**, in one short message. Choose from these, reworded for the person:
   - Where does production run? The machine you're on is often a laptop, not the target.
   - Are there other repos, services or clients that matter?
   - What do they want to see first: an outage or slow service, infrastructure health, user experience, LLM cost?
   - Who can deploy or has admin access, if not this user?
   - Do any apps handle personal data? This affects session replay and LLM prompt capture.
6. **Play it back**, one row per place, with what you'd suggest for each. Use `references/detection.md` section 5 to turn processes, ports and images into suggestions:

   | Where | Access | Found | In Middleware | Suggest |
   |---|---|---|---|---|
   | `staging` cluster | kubectl, can install | 14 deployments: Node.js and Python apps, Postgres, Redis | Not reporting | Kubernetes agent, then auto-instrumentation |
   | `web-1` (SSH) | SSH, `sudo` without a password | Ubuntu 22.04, nginx, a Java app on 8080 | Not reporting | Host agent, then APM for the Java app |
   | This Mac | Local | Next.js dev server on 3000, from the `shop-web` repo | Not reporting | RUM and APM in `shop-web` |

   Label anything you inferred, and list what you couldn't check and why, such as a host that needs a password. Let the user correct it before you plan.

If there's no code or environment to inspect, run this phase as a conversation and plan from the answers.

## Phase 2: Agree the plan

Map each finding to a skill with `references/routing.md`, which also covers order, prerequisites and overlaps. Then show the plan.

**For someone who came with a problem,** skip the table. Describe the first step in two or three sentences: what it does, what they'll learn, what it changes, and what you need from them. Add one line on what might come next. `mw-setup` is still the first thing you run, but present it as part of the step ("we'll need a key from your Middleware account").

**For a wider rollout,** use one table:

| # | Step | Skill | Why | Needs | Changes |
|---|---|---|---|---|---|
| 1 | Credentials and connectivity | `mw-setup` | Every step needs them | Ingestion key, target | None |
| 2 | … | … | … | Access or credentials | What it touches: code, cluster, host |

- **Reach first data quickly.** After credentials, start with the smallest step that shows the customer something they care about, unless a prerequisite comes first.
- **Start small.** Prefer non-production, or one service, before rolling out to the rest.
- **Keep it short.** Put must-haves in the plan. List optional extras separately in a line or two.
- **Say what isn't covered.** If no skill fits, say so and link the docs page (find it in https://docs.middleware.io/llms.txt). Don't stretch another skill to fit.
- **Don't guess at cost.** If asked about pricing or data volume, point to Middleware's pricing page or their account contact.

Wait for the user to approve, reorder or trim the plan.

## Phase 3: Run each step

For each step, in order:

1. **Introduce it** in a sentence or two: what it does, what it changes, what the user has to do.
2. **Load the owning skill** and follow its workflow. Pass on what you already know (platform, service names, agent endpoint, environment name) so it doesn't ask again.
3. **Verify** with that skill's own checks, then confirm arrival through MCP or the UI. Allow the delay the skill states. If data depends on a deploy or traffic, mark the step *waiting* and move on to a step that doesn't depend on it.
4. **If it fails**, switch to `mw-troubleshoot` with the symptom and what you've checked, then return to this step. If it's still unresolved, mark it *blocked* with the reason and ask whether to continue with independent steps.
5. **Look at the result together**, if they came with a problem. Once there's data, read it through MCP or tell them which screen to open, and say in plain words what it shows about their question. Say so if there's too little data to tell. If it points elsewhere, such as a slow server behind a slow page, suggest the matching next step from `references/use-cases.md`.
6. **Update the status** and show it in one line: what's live, and what's next.

Keep names consistent across steps: use the same environment value everywhere, and one explicit service name per service. Inconsistent names make one system look like several in Middleware.

## Phase 4: Save progress

Onboarding often spans sessions, repos and people. When the plan is agreed, offer to save a progress file. Suggest `~/.config/middleware/onboarding-<project>.md`, which works across repos and stays out of git. Write it only if the user agrees.

Record each step's skill, scope, status, date, evidence and next action. Never record keys, tokens, passwords or connection strings. Statuses:

| Status | Meaning |
|---|---|
| `planned` | Agreed, not started |
| `waiting` | Set up, needs a deploy, traffic or someone else |
| `blocked` | Failed or lacks access. Include the reason |
| `verified` | Data seen in Middleware |
| `skipped` | The user declined it |

## Phase 5: Coverage report

For someone who came with a problem, keep it to a few sentences: what's now being watched, what it shows about their problem so far, when to look again and where, and one suggested next step. Still mention changes not yet deployed and keys to rotate.

Otherwise, when the plan is finished or the user stops, report:

1. **Live:** what's verified, how you confirmed it, and where to see it in Middleware.
2. **Waiting or blocked:** what's left, who has to do it, and the exact next action.
3. **Not covered:** skipped items and known gaps, including any feature gaps the owning skill lists for that language.
4. **Changes made:** files, clusters, hosts and accounts touched, what's uncommitted or not yet deployed, and how to roll back.
5. **Keys to rotate**, if the user pasted any into chat anyway.
6. **Next:** one or two useful follow-ups, such as rolling out from staging to production.

Don't call onboarding complete while a must-have step is `waiting` or `blocked`.
