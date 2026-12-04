# Shimmer demos

GTM: [walkthrough](gtm/README.md) · [agent](gtm/main.py) · [test](gtm/test_main.py).
Recruiting with programmatic tool calling: [agent](recruiting/main.py) · [test](recruiting/test_main.py).

GTM walkthrough:

https://github.com/user-attachments/assets/19b2a48c-bb8a-44e1-9553-9a2b2d4721b5

```sh
uv sync --locked
cp .env.example .env # add OpenAI and LangSmith keys
uv run shimmer auth login --org Shimmer
uv run shimmer suites run gtm --path gtm.test_main --workers 1
uv run python -m recruiting.main "Prepare recruiting outreach briefs for backend engineers with Python and PostgreSQL experience."
uv run python -m recruiting.test_main run
```

[GTM suite](https://app.getshimmer.dev/test-suites/94201cd0-39b6-4e1d-acde-96a3a0d1f654) · [Recruiting suite](https://app.getshimmer.dev/test-suites/693c0011-a14c-4dea-96ea-ac79bf873f72)
