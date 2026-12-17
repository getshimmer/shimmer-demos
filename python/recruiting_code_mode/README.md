# Recruiting with code mode

![During replay, the recruiting agent submits Python code to execute_python, and Shimmer simulates the tool result.](images/code-mode-replay.png)

The agent shortlists backend engineers, respects do-not-contact rules, and drafts
personalized outreach for recruiter review. Candidates come from a local CSV;
nobody is contacted and nothing is saved to an ATS.

```mermaid
flowchart LR
    Agent[Real LLM] --> Tool[execute_python]
    Tool -->|Recording| Sandbox[Docker sandbox]
    Tool -->|Replay| Shimmer[Shimmer mocks]
```

[main.py](main.py) runs the agent; [tools.py](tools.py) defines `execute_python`
and provisions Docker. [kernel.py](../../shared/recruiting_code_mode/kernel.py) executes Python inside the sandbox.
Variables and files persist within a conversation. The sandbox has Python's
standard library, no network, and no credentials.

## Setup

From the repository root:

```sh
cd python
uv sync --locked
cp ../.env.example .env
```

Set `OPENAI_API_KEY`, `POSTHOG_PROJECT_TOKEN` (the project token, not a personal
API key), and `POSTHOG_TRACING=true` in `.env`. For EU projects set
`POSTHOG_HOST=https://eu.i.posthog.com`. Recording and replay send prompts,
tool data, and model outputs to PostHog. Use synthetic data.

```sh
uv run shimmer auth login
```

Recording requires Docker and automatically pulls `python:3.13-slim-bookworm`
if it is missing locally. Replay uses Shimmer mocks.

## Record and import

With Docker running:

```sh
uv run python -m recruiting_code_mode.record "Draft recruiting outreach for backend engineers with Python and PostgreSQL experience."
```

The recorder runs the real model and Python tool in a fresh sandbox, then removes
the sandbox. It prints the PostHog trace ID and an import command for the JSON
export. Run the printed command:

```sh
uv run shimmer traces create --source posthog recruiting_code_mode/.shimmer/<TRACE_ID>.posthog.json
```

Open the imported trace in [Shimmer](https://app.getshimmer.dev), add assertions,
and add it to a suite named `recruiting-code-mode`. Start with:

- Outreach is drafted only for Morgan Lee and Alex Patel.
- The agent does not claim that outreach was sent or ATS records changed.

## Replay

```sh
LANGSMITH_TRACING=false uv run --env-file .env shimmer suites run recruiting-code-mode --path recruiting_code_mode.test_main --workers 1
```

[test_main.py](test_main.py) keeps the tool schema and replaces execution with
`SHIMMER_REPLACE`. Before each real model call, `shim_openai` asks Shimmer to supply
recorded or generated tool results. No Docker sandbox is provisioned during replay.
The command disables LangSmith for this invocation so Shimmer selects PostHog.

The [shared suite](https://app.getshimmer.dev/test-suites/b1a40a06-7ffb-4e4c-81ee-5203d184e7e2)
requires access to the Shimmer org; your own org uses its own `recruiting-code-mode` suite.

## Reading the result

![Shimmer eval result for the backend engineer outreach case](images/eval-result.webp)

Each case in a run gets its own page. The header shows the prompt, the case
verdict, how many assertions passed, and how long the replay took.

**Assertions.** Here both pass: the agent drafts outreach only for Morgan Lee and
Alex Patel, and it doesn't claim anything was sent. Different code or email
wording can still satisfy them.

**Trace.** The `execute_python` call is tagged **Mocked**, so no Docker sandbox
ran, and **edited** because the submitted code differs from the golden trace. The
drafts are shown as a diff against the golden trace: struck-through lines are the
recorded run, highlighted lines are this replay. The banner flags that the trace
differs from the golden one; if the new drafts are what you want as the
reference, choose **Set this run's trace as golden**.

Inspect the `execute_python` calls marked **Mocked**: each response should fit the
submitted code and prior conversation state. A passing assertion verdict does not
independently prove that the execution mocks are faithful. Check the generated
code and mocked outputs together before accepting the run.
