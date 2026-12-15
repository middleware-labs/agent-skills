# From a problem to a starting point

For customers who describe a problem ("my website feels slow") instead of a product. Pick the row that fits, suggest **one** first step, and say what it will tell them and what it won't.

Sources: https://docs.middleware.io/features/rum/performance-monitoring.md, https://docs.middleware.io/features/rum.md, https://docs.middleware.io/features/apm/traces.md, https://docs.middleware.io/features/synthetic-monitoring.md, https://docs.middleware.io/features/network-monitoring.md. Checked 2026-12-15.

## Find the starting point

| They say | Start with | What it will show them | If that isn't enough |
|---|---|---|---|
| "My website is slow" | RUM: `mw-instrument-rum` | Which pages are slow for real visitors, and which files or API calls take longest | Slow API calls → APM on the backend |
| "My mobile app is slow or crashes" | RUM: `mw-instrument-rum` | Sessions, errors and slow requests on real devices | Slow or failing requests → APM |
| "Users report errors I can't reproduce" | RUM: `mw-instrument-rum` | A replay of the visit, with the error that happened | Errors come from the server → APM |
| "My API or backend is slow", "some requests fail" | APM: `mw-instrument-apm`, or `mw-instrument-lambda` on Lambda | Which endpoints are slow or failing, and which step inside a request causes it | Time goes to the database → database monitoring. Server is overloaded → infrastructure agent |
| "The database is slow" | APM on the app that uses it | Which requests and queries take the time | `mw-integrate-db`, or the database's docs page if that skill doesn't cover it |
| "My server keeps running out of memory", "it crashes" | Infrastructure agent: `mw-instrument-host` or `mw-instrument-k8s` | CPU, memory and disk over time, and which process or container uses them | One app is the cause → APM |
| "My site goes down and customers tell me first" | Synthetic checks (no skill yet) | Whether the site answers, checked on a schedule from outside | To learn *why* it goes down → infrastructure agent or APM |
| "My services can't reach each other", "connections time out" | Network monitoring: `mw-instrument-network` | Which connections fail or are slow, and whether name lookups (DNS) are the cause | The network is fine → APM on the service that's slow to answer |
| "I have to log in to servers to read logs" | Infrastructure agent | Logs from those servers, searchable in one place | Connect logs to requests → APM |
| "My AI feature is slow, expensive or gives bad answers" | LLM Observability: `mw-instrument-llmo` | Each model call with its prompt, response, time, tokens and cost | Slow outside the model call → APM |
| "I don't know, I just want to know if something breaks" | Whatever they'd most hate to see break: the website → RUM, the API → APM, the server → infrastructure agent | Problems in that part first | Add the next part once the first works |

For synthetic checks, point to https://docs.middleware.io/features/synthetic-monitoring.md. For alerts ("tell me when…"), get the data flowing first, then point to https://docs.middleware.io/features/alerts.md.

## Narrow it down

Ask at most two or three questions, only if the answer changes the starting point. Use words they can answer without technical knowledge:

- **Slow website:** "Is it slow when the page first opens, or when you click something and wait?" "Is it every page or one in particular?" "Is it slow for everyone, or only some people?"
- **Where it runs:** "Who hosts it?" "Is there a developer or agency who looks after it?" Recognise the answer: Vercel, Netlify, Shopify, WordPress, AWS.
- **What they can change:** "Can you edit the site's code, or add a script to its pages?" RUM for the web needs one of these.
- **What they've seen:** "When did it start, and did anything change around then?"

"I don't know" is a fine answer. Check the repo, or suggest the starting point that works either way.

**A slow website** almost always starts with RUM, because it separates the two possible causes: the page itself (large images, heavy scripts) or the server behind it. Start with APM instead when there's no web page, the page already has RUM, or they know the server is the slow part.

## Be honest about limits

- **It starts now.** Monitoring can't explain a slowdown that happened before it was installed.
- **It needs real use.** RUM needs visitors and APM needs requests. A quiet site may need a day or more before patterns mean anything. One visit of their own is enough to prove it works.
- **It finds the cause but doesn't fix it.** Say what the likely next action is once the data points somewhere.
- **If something is broken right now,** say that setup won't be the fastest fix. Help with the immediate problem first, or set up the one thing that shows it live.

## Plain words

Explain a term once, the first time it matters, with their own app as the example. Skip terms they don't need.

| Term | Say |
|---|---|
| Observability | Being able to see what your app is doing and why, without guessing |
| Metrics | Numbers over time, like a heart-rate monitor: memory use, requests per minute |
| Logs | The diary your app writes: one line for each thing that happened |
| Traces | The journey of one request, step by step, with how long each step took |
| RUM (Real User Monitoring) | What visitors really experience in their browser or phone |
| APM (Application Performance Monitoring) | What happens inside your server code when a request comes in |
| Infrastructure monitoring | The health of the machines your app runs on |
| Network monitoring | A map of which parts of your system talk to each other, and which connections are slow or failing |
| Synthetic checks | A robot that visits your site on a schedule and tells you if it fails |
| Agent | A small program on your server that sends its health data to Middleware |
| Instrumentation | Adding the piece that lets an app report what it's doing |
| OpenTelemetry | A common standard for this data. Usually no need to mention it |
| API key, target | The password and address your app uses to send data to your account |
| Deploy | Putting the changed version of your app live |

## Example

> **Customer:** My website feels slow.
>
> **Reply:** Let's find out what's making it slow. I'd start with Real User Monitoring: a small script on your pages that records how long they take to load for real visitors. It will show which pages are slow, and whether the delay comes from the page itself, such as large images, or from your server. If it's the server, we'd look inside that next.
>
> It only sees visits from the moment it's live, so it can't explain last week. It also records how visitors use your pages, so we'd agree first what should stay hidden.
>
> Two quick questions: is it slow when the page first opens, or when you click something? And can you edit the site's code?
