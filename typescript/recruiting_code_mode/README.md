# Recruiting with code mode

Follow the [TypeScript setup](../README.md) first. Run commands from `typescript/`.
The TypeScript agent asks OpenAI to write Python against the shared synthetic
candidate CSV. Drafts appear only in the answer. The demo never sends email.

Set `OPENAI_API_KEY`, `POSTHOG_PROJECT_TOKEN` (the project token, not a personal
API key), and `POSTHOG_TRACING=true` in `.env`. For EU projects set
`POSTHOG_HOST=https://eu.i.posthog.com`. Recording and replay send prompts,
tool data, and model outputs to PostHog. Use synthetic data.

## Record

Start Docker and run the following command. Each recording uses a fresh
Python container with networking disabled and no API credentials. Variables
and temporary files persist across calls in the same conversation.

```sh
npm run record:code-mode -- "Draft recruiting outreach for backend engineers with Python and PostgreSQL experience."
```

The recorder prints the PostHog trace ID and an import command. Run that
command, then open the trace in Shimmer. Add it to `recruiting-code-mode`
or use the [shared suite](https://app.getshimmer.dev/test-suites/b1a40a06-7ffb-4e4c-81ee-5203d184e7e2)
if you have access. Check that the agent inspected the CSV, required both
skills, excluded do-not-contact candidates, and listed each eligible ID once.

## Replay

```sh
LANGSMITH_TRACING=false npm run shimmer -- suites run recruiting-code-mode --path recruiting_code_mode/harness.ts --workers 1
```

Disabling LangSmith for this command makes Shimmer select PostHog. The model runs again. The [harness](harness.ts) returns `SHIMMER_REPLACE`
for each `execute_python` call, so Shimmer provides the entire result.
Docker can be stopped during replay. Inspect the mocked outputs and compare
the shortlist and draft claims with the baseline.

For a local sandbox check with no model calls, run `npm run test:docker`.
