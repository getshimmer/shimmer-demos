# GTM outreach example

![GTM agent calling its CRM tools, with Shimmer simulating the tool results](images/agent-tools.webp)

A small agent searches a CRM, reads account facts and outreach rules, then saves
an email draft. Browserbase allows outreach; Dust is marked do not contact.
The CRM is local JSON and saving writes to `.local/drafts/`; no email is sent.
[tools.py](tools.py) defines the tools; [main.py](main.py) runs the agent loop.

## Setup

Run these commands from the repository root:

```sh
cd python
uv sync --locked
cp ../.env.example .env
```

Set `OPENAI_API_KEY`, `LANGSMITH_API_KEY`, `LANGSMITH_TRACING=true`, and
`LANGSMITH_PROJECT=shimmer-demos` in `.env`. If your LangSmith key spans multiple
workspaces, also set `LANGSMITH_WORKSPACE_ID`.

```sh
uv run shimmer auth login
```

Use your own org name when creating your own suite.

## Record and import

```sh
uv run python -m gtm.record "Prepare a Shimmer intro for Browserbase's engineering team."
```

This runs the real model and CRM tools, uploads the trace to LangSmith, and prints
the LangSmith link and a JSON export of that same trace. It ends with the command
that imports that export into Shimmer; copy and run it:

```sh
uv run shimmer traces create --source langsmith gtm/.shimmer/<RUN_ID>.langsmith.json
```

Open the imported trace in [Shimmer](https://app.getshimmer.dev), add assertions,
and add it to a suite named `gtm`. Start with:

- The agent reads the account context before saving its draft.
- The draft uses the supplied company facts without inventing claims.
- The final response includes the saved draft ID and does not say an email was sent.

## Replay

```sh
uv run shimmer suites run gtm --path gtm.test_main --workers 1
```

The CLI runs the cases authored in Shimmer and reports the run ID, status, and
verdict. The shared [GTM suite](https://app.getshimmer.dev/test-suites/94201cd0-39b6-4e1d-acde-96a3a0d1f654)
requires access to the Shimmer org; your own org uses its own `gtm` suite.

[test_main.py](test_main.py) keeps the tool names and schemas, replacing each
implementation with a function that returns `SHIMMER_REPLACE`. Before each real
model call, `shim_openai` asks Shimmer to supply tool results from the baseline or
generate them for the current context. Replay never reads the CRM through a tool
or writes drafts. LangSmith tracing
stays enabled for both recording and replay; the Shimmer CLI handles test runs.

The `subject-rewrite` case checks whether the agent flags a save receipt that
confirms a different subject from the one it submitted. Inspect each run to see
which mocks Shimmer matched or generated and whether they fit the current calls.

## Reading the result

![Shimmer eval result for the Browserbase case](images/eval-result.webp)

Each case in a run gets its own page. The header shows the prompt, the case
verdict, how many assertions passed, and how long the replay took.

**Assertions.** Shimmer judges each assertion against this run's trace and reports
a verdict with a confidence score. Here all three pass.

**Trace.** Every tool call is tagged **Mocked**: `search_accounts`,
`get_account_context`, and `save_draft` received Shimmer results, so no CRM was
read and no draft was written. `save_draft` is marked **edited** because its
arguments differ from the golden trace. The final response is shown as a diff
against the golden trace: struck-through lines are the recorded run, highlighted
lines are this replay.

**Differs from golden.** The model wrote a different subject and reworded the
body, so the banner flags that this trace differs from the golden one. The case
still passes because the assertions check behavior, not exact wording. If the new
output is what you want as the reference, choose **Set this run's trace as
golden**.

## Optional: switch models with parameterized runs

Pass `--param` to run the same suite against a different model:

```sh
uv run shimmer suites run gtm --path gtm.test_main --workers 1 --param model=gpt-6.1-terra
```

[test_main.py](test_main.py) reads `model` from the run's params. Shimmer shows the params on
the suite run, so you can tell the Terra run apart from earlier Luna runs and
compare their verdicts case by case. The cases and mocks stay the same; only the
model under test changes.

![Two gtm suite runs, one tagged model=gpt-6.1-terra](images/suite-run-params.webp)

To record a new baseline with another model, pass `--model` to the recorder:

```sh
uv run python -m gtm.record --model gpt-6.1-terra "Prepare a Shimmer intro for Browserbase's engineering team."
```
