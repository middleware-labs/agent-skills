# Next.js / Vercel

Sources: https://docs.middleware.io/get-started/apm/nextjs.md · https://docs.middleware.io/integrations/vercel-integration.md

Requires Next.js 13.4+. Server-side only — for browser telemetry use `mw-instrument-rum`.

The docs page still shows the Next 13/14 config. On Next 15+, follow this file where they differ.

## Pick the package version

Check first: `npx next --version`, and whether `build` in package.json uses Turbopack (default in Next 16; `--turbopack` flag in 15).

| Project | Install | Why |
|---|---|---|
| Next 15+ building with Turbopack | `@middleware.io/agent-apm-nextjs@1.4.1` | 1.4.2 and the 1.4.3 betas pull in `@pyroscope/nodejs` → `pprof`, a native module Turbopack can't trace: `next build` panics on `node_modules/pprof/...` ("missing field napi_versions"). 1.4.1 has no profiling and builds cleanly. |
| Next 15+ building with webpack (`next build --webpack`), or Next 13/14 | `@middleware.io/agent-apm-nextjs` (latest) | Builds fine and keeps profiling. |

Adding pyroscope to `serverExternalPackages` or `outputFileTracingExcludes` doesn't fix the Turbopack panic. Don't switch a project's bundler just to get profiling; ask first.

```bash
npm install @middleware.io/agent-apm-nextjs@1.4.1   # or without @1.4.1, per the table
npm install @opentelemetry/api@">=1.3.0 <1.5.0"      # required peer range
```

## next.config

Next 15+ (`next.config.ts` / `.mjs` / `.js`): `instrumentation.ts` is on by default; add the package to the top-level externals:
```ts
const nextConfig = {
  serverExternalPackages: ['@middleware.io/agent-apm-nextjs'],
};
```

Next 13.4–14 only:
```js
const nextConfig = {
  experimental: {
    instrumentationHook: true,
    serverComponentsExternalPackages: ['@middleware.io/agent-apm-nextjs'],
  },
};
```
Merge into the existing config — don't replace other keys or change its file format.

## instrumentation.ts

Project root, or `src/` if the project uses a `src` dir. The key and target come from the environment, never from source:
```ts
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  // @ts-expect-error - package ships without type declarations
  const tracker = (await import('@middleware.io/agent-apm-nextjs')).default;

  tracker.track({
    serviceName: '{APM-SERVICE-NAME}',
    accessToken: process.env.MW_API_KEY ?? '',
    target: process.env.MW_TARGET ?? '', // '' = host agent at localhost:9319; 'https://<MW_UID>.middleware.io:443' = agentless; 'vercel' = Vercel
  });
}
```
If an `instrumentation.ts` already exists, add the tracker call inside its existing `register()` behind the same `nodejs` guard.

The package does **not** read `MW_API_KEY`, `MW_TARGET` or `MW_SERVICE_NAME` on its own; pass them as above. Env vars it does read: `MW_ACCESS_TOKEN` (overrides `accessToken`), `MW_AGENT_SERVICE` (host agent address in Docker/K8s, port 9319), `MW_APP_VERSION`, `MW_CUSTOM_RESOURCE_ATTRIBUTES` (`k=v,k2=v2`). Whatever process runs `next dev` / `next start` must have `MW_API_KEY` and `MW_TARGET` exported.

Custom logs: `tracker.info/warn/debug/error(...)`.

## Verify

1. Run `next build` (or the project's build script) and confirm it succeeds. Don't report APM as done on `next dev` alone — dev doesn't bundle the way build does.
2. Start the app with the env vars set, hit a few routes, then check the service under APM → Services (or via MCP).

## Vercel

- Use `target: "vercel"`.
- Install the Middleware app from the Vercel Marketplace (Pro or Enterprise plan). For the projects you select, it configures a Vercel Log Drain and Trace Drain, with no code changes.
- Edge functions are not supported.
- Apps with no API routes / serverless functions are static: `register()` never runs → no APM data (use RUM instead).
- Missing data after setup → redeploy.
