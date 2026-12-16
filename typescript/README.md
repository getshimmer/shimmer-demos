# TypeScript demos

Use Node.js 22.18 or newer. Run all commands from this directory.

The examples currently use the pre-release `shimmer-sdk@0.1.0` tarball.
Place the verified `shimmer-sdk.tgz` from the SDK build here before installing.
The archive is ignored by Git. Use the same artifact as the lockfile.
Do not install the unrelated npm package named `shimmer`.

```sh
npm ci
npm run check
npm test
cp ../.env.example .env
```

The tests use local fixtures and simulated HTTP responses. To record or replay,
set `OPENAI_API_KEY`, `LANGSMITH_API_KEY`, `LANGSMITH_TRACING=true` and
`LANGSMITH_PROJECT=shimmer-demos` in `.env`. Set `LANGSMITH_WORKSPACE_ID` for a multi-workspace key.
Run `npm run shimmer -- auth login` and select the org containing your suite.

## GTM outreach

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
