# Shimmer demos

GTM: [walkthrough](gtm/README.md) · [agent](gtm/main.py) · [test](gtm/test_main.py).
Recruiting programmatic tool calling: [walkthrough](recruiting_programmatic_tool_calling/README.md) · [agent](recruiting_programmatic_tool_calling/main.py) · [test](recruiting_programmatic_tool_calling/test_main.py).
Recruiting code mode: [walkthrough](recruiting_code_mode/README.md) · [agent](recruiting_code_mode/main.py) · [test](recruiting_code_mode/test_main.py).

GTM walkthrough:

https://github.com/user-attachments/assets/636896da-af3a-4e89-be72-13dccd7345b2

```sh
uv sync --locked
cp .env.example .env # add OpenAI and LangSmith keys
uv run shimmer auth login
uv run shimmer suites run gtm --path gtm.test_main --workers 1
uv run python -m recruiting_programmatic_tool_calling.main "Prepare recruiting outreach briefs for backend engineers with Python and PostgreSQL experience."
uv run shimmer suites run recruiting-programmatic-tool-calling --path recruiting_programmatic_tool_calling.test_main --workers 1
```

[GTM suite](https://app.getshimmer.dev/test-suites/94201cd0-39b6-4e1d-acde-96a3a0d1f654) · [Recruiting PTC suite](https://app.getshimmer.dev/test-suites/b0ecd258-cea6-4ae5-b79b-e8d55c88f093) · [Recruiting code-mode suite](https://app.getshimmer.dev/test-suites/b1a40a06-7ffb-4e4c-81ee-5203d184e7e2)
