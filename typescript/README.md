# TypeScript demos

Use Node.js 22.18 or newer. Run all commands from this directory.

Both demos use the published [shimmer-sdk](https://www.npmjs.com/package/shimmer-sdk) package.
`npm ci` installs the SDK and its `shimmer` CLI from the lockfile.

```sh
npm ci
npm run check
npm test
cp ../.env.example .env
```

The tests use local fixtures and simulated HTTP responses. For recording and replay,
set `OPENAI_API_KEY` in `.env`. Use [PostHog for code mode](recruiting_code_mode/README.md)
or configure LangSmith for GTM below.
Run `npm run shimmer -- auth login` and select the org containing your suite.

## GTM outreach

Set `LANGSMITH_API_KEY`, `LANGSMITH_TRACING=true` and `LANGSMITH_PROJECT=shimmer-demos`
in `.env`. Set `LANGSMITH_WORKSPACE_ID` for a multi-workspace key.

[Record](gtm/record.ts) runs the agent with a local CRM and writes drafts to
`gtm/.local/drafts/`. No email is sent. The [harness](gtm/harness.ts) reuses
the Python prompt and tool names. During replay all three handlers return
`SHIMMER_REPLACE` so Shimmer supplies the results before the next OpenAI call.

```sh
npm run record:gtm -- "Prepare a Shimmer intro for Browserbase's engineering team."
```

Run the import command printed by the recorder. In Shimmer, check that the
agent looked up the account before saving, included the draft ID, and never
claimed to have sent email. Add the trace and assertions to a suite named
`gtm`, or use the [existing suite](https://app.getshimmer.dev/test-suites/94201cd0-39b6-4e1d-acde-96a3a0d1f654)
if you have access. Try Dust as a do-not-contact control.

```sh
npm run shimmer -- suites run gtm --path gtm/harness.ts --workers 1
```

Inspect the mocked calls in the resulting run. For the subject-rewrite case,
check whether the agent noticed the saved subject differed from its draft.
Use `OPENAI_MODEL` for recording and `--param model=NAME` for replay.
Both modes call the model and upload traces to LangSmith. Use synthetic data.

See also [Recruiting with code mode](recruiting_code_mode/README.md) for a Docker-backed Python tool with simulated execution during replay.

## Run a suite on a pull request

After reviewing the current commit, `shimmer-eng` can label an open PR from
this repository to start a [GitHub Actions evaluation](../.github/workflows/typescript-evals.yml).

| Label | Shimmer suite |
| --- | --- |
| `run-ts-gtm-evals` | `gtm` |
| `run-ts-code-mode-evals` | `recruiting-code-mode` |

Each run installs the locked npm dependencies, checks types, runs the offline
tests, and replays the selected suite with real OpenAI calls and mocked tools.
Shimmer authenticates with GitHub OIDC. Both suites use the OpenAI secret for
replay. GTM also uses the LangSmith secret. Code mode collects PostHog events
locally for Shimmer without sending them to PostHog. After pushing changes, remove
and reapply the label to evaluate the new commit.
