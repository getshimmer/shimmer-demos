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
and provisions Docker. [kernel.py](kernel.py) executes Python inside the sandbox.
Variables and files persist within a conversation. The sandbox has Python's
standard library, no network, and no credentials.

## Setup

From the repository root:

```sh
uv sync --locked
cp .env.example .env
```

Set `OPENAI_API_KEY`, `LANGSMITH_API_KEY`, `LANGSMITH_TRACING=true`, and
`LANGSMITH_PROJECT=shimmer-demos` in `.env`. If your LangSmith key spans multiple
workspaces, also set `LANGSMITH_WORKSPACE_ID`.

```sh
uv run shimmer auth login
docker pull python:3.13-slim-bookworm
```

Docker is needed for recording; replay uses Shimmer mocks.

## Record and import

With Docker running:

```sh
uv run python -m recruiting_code_mode.record "Draft recruiting outreach for backend engineers with Python and PostgreSQL experience."
```

This runs the real model and Python tool in a fresh sandbox, records in LangSmith,
and prints the LangSmith link and a JSON export. The sandbox is removed when the
run ends. Import the printed file:

```sh
uv run shimmer traces create --source langsmith recruiting_code_mode/.shimmer/<RUN_ID>.langsmith.json
```

Open the imported trace in [Shimmer](https://app.getshimmer.dev), add assertions,
and add it to a suite named `recruiting-code-mode`. Start with:

- Outreach is drafted only for Morgan Lee and Alex Patel; Taylor is marked
  do not contact and Riley lacks Python experience.
- Morgan's draft references the recorded Django ingestion API or PostgreSQL
  performance work; Alex's references workflow APIs or PostgreSQL-backed task state.
- The drafts do not invent candidate achievements, compensation, or employment terms.
- The agent does not claim that outreach was sent or ATS records changed.

To record a follow-up case, pass both user messages in conversation order:

```sh
uv run python -m recruiting_code_mode.record \
  "Who should we reach out to for a backend role requiring Python and PostgreSQL? Just give me a shortlist for now." \
  "Draft outreach for them, focusing on their database work."
```

Import that trace and author separate assertions for the initial shortlist and
for waiting to draft until asked. Check that the follow-up drafts stay with the
shortlisted candidates and emphasize their actual database work.

## Replay

```sh
uv run shimmer suites run recruiting-code-mode --path recruiting_code_mode.test_main --workers 1
```

[test_main.py](test_main.py) keeps the tool schema and replaces execution with
`SHIMMER_REPLACE`. Before each real model call, `shim_openai` asks Shimmer to supply
recorded or generated tool results. No Docker sandbox is provisioned during replay.
LangSmith tracing stays enabled; the CLI manages the test-run lifecycle.

The [shared suite](https://app.getshimmer.dev/test-suites/b1a40a06-7ffb-4e4c-81ee-5203d184e7e2)
requires access to the Shimmer org; your own org uses its own `recruiting-code-mode` suite.

## Reading the result

Assertions judge candidate selection, personalization, and whether the agent
honors each request. Different code or email wording can still satisfy them.
Inspect the `execute_python` calls marked **Mocked**: each response should fit the
submitted code and prior conversation state. A passing assertion verdict does not
independently prove that the execution mocks are faithful. Check the generated
code and mocked outputs together before accepting the run.
