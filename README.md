# Shimmer demos

Three runnable examples of turning a PostHog or LangSmith agent trace into a regression test with Shimmer. In each replay, the model runs again, Shimmer simulates tool results, and assertions check the agent’s behavior.

## Pick a demo

| Demo | What it shows | Explore |
| --- | --- | --- |
| **GTM outreach** | The agent calls CRM tools directly to look up an account and save an outreach draft. Replay mocks the CRM reads and draft save so you can test how the agent handles a save receipt with an unexpected subject. | [Python](python/gtm/README.md) · [TypeScript](typescript/README.md#gtm-outreach) · [Agent](python/gtm/main.py) · [Test](python/gtm/test_main.py) · [Suite](https://app.getshimmer.dev/test-suites/94201cd0-39b6-4e1d-acde-96a3a0d1f654) |
| **Recruiting with programmatic tool calling** | The agent writes JavaScript to search the recruiting system in parallel and filter candidates, then calls a tool directly to save drafts. The JavaScript still runs during replay, with Shimmer supplying the recruiting tool results. | [Python](python/recruiting_programmatic_tool_calling/README.md) · [Agent](python/recruiting_programmatic_tool_calling/main.py) · [Test](python/recruiting_programmatic_tool_calling/test_main.py) · [Suite](https://app.getshimmer.dev/test-suites/b0ecd258-cea6-4ae5-b79b-e8d55c88f093) |
| **Recruiting with code mode** | Both languages trace with PostHog. The agent works with candidate data by writing Python for a Docker sandbox. Shimmer simulates the Python tool’s entire response during replay, so you can test a shortlist and outreach drafts without starting Docker. | [Python](python/recruiting_code_mode/README.md) · [TypeScript](typescript/recruiting_code_mode/README.md) · [Agent](python/recruiting_code_mode/main.py) · [Test](python/recruiting_code_mode/test_main.py) · [Suite](https://app.getshimmer.dev/test-suites/b1a40a06-7ffb-4e4c-81ee-5203d184e7e2) |

The shared suites require access to the Shimmer org.

## Run Python evals on a pull request

After reviewing the current commit, `shimmer-eng` can apply one of these labels
to an open PR from this repository. The [Python workflow](.github/workflows/evals.yml)
checks out the labeled commit, installs the locked dependencies, and authenticates
to Shimmer with GitHub OIDC. It uses real model calls and mocked tool results.

| Label | Shimmer suite |
| --- | --- |
| `run-gtm-evals` | `gtm` |
| `run-recruiting-evals` | `recruiting-programmatic-tool-calling` |
| `run-code-mode-evals` | `recruiting-code-mode` |

Code mode collects PostHog events locally for Shimmer without sending them to PostHog.

After pushing changes, review the new commit and reapply the label.
For TypeScript, use the [TypeScript eval labels](typescript/README.md#run-a-suite-on-a-pull-request).

## Watch the GTM walkthrough

https://github.com/user-attachments/assets/636896da-af3a-4e89-be72-13dccd7345b2
