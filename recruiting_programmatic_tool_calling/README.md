# Recruiting with programmatic tool calling

The agent finds candidates with all requested skills, respects do-not-contact
rules, and saves personalized outreach drafts for recruiter review. Candidates
come from local JSON; saving writes to `.local/briefs/`. Nobody is contacted.

[tools.py](tools.py) defines the ATS tools. [main.py](main.py) runs the agent.
The model writes JavaScript that searches skills in parallel, intersects candidate
IDs, fetches profiles, and filters blocked candidates. It then saves drafts with
direct tool calls.

## Setup

From the repository root:

```sh
uv sync --locked
cp .env.example .env
```

Set `OPENAI_API_KEY` and `LANGSMITH_API_KEY` in `.env`. Keep
`LANGSMITH_TRACING=true` and `LANGSMITH_PROJECT=shimmer-demos`.

```sh
uv run shimmer auth login --org Shimmer
```

Use your own org name when creating your own suite.

## Record and import

```sh
uv run python -m recruiting_programmatic_tool_calling.record "Prepare recruiting outreach briefs for backend engineers with Python and PostgreSQL experience."
```

This runs the real ATS tools and records in LangSmith. Import the printed JSON
export into Shimmer:

```sh
uv run shimmer traces create recruiting_programmatic_tool_calling/.shimmer/<RUN_ID>.langsmith.json --source langsmith
```

Open the imported trace in [Shimmer](https://app.getshimmer.dev), add assertions,
and add it to a suite named `recruiting-programmatic-tool-calling`. Check that
Morgan and Alex get grounded drafts, Taylor is skipped because of do-not-contact,
and Riley is skipped because Python is missing. The second case requests Elixir
and PostgreSQL and should save nothing. Both prompts and assertions are in
[shimmer_test/cases.json](shimmer_test/cases.json).

## Replay

```sh
uv run shimmer suites run recruiting-programmatic-tool-calling --path recruiting_programmatic_tool_calling.test_main --workers 1
```

[test_main.py](test_main.py) keeps the real schemas and allowed callers, replacing
every ATS implementation with `SHIMMER_REPLACE`. `shim_openai` supplies contextual
mock results before the real model continues. JavaScript execution runs for real
inside OpenAI; searches, profile reads, and saves all receive Shimmer mocks.
Replay never runs a real ATS tool or writes a brief.

The [shared suite](https://app.getshimmer.dev/test-suites/b0ecd258-cea6-4ae5-b79b-e8d55c88f093)
requires access to the Shimmer org. Checked-in baselines, replays, generated
JavaScript, and a compact [results summary](shimmer_test/verification.json) let
you inspect the example without signing in.
