# Shimmer GTM demo

Shimmer mocks every tool during replay.
Agent: [`main.py`](main.py). Shimmer test: [`test_main.py`](test_main.py).

~60 second walkthrough from production UI captures (captioned, no audio):

https://github.com/user-attachments/assets/19b2a48c-bb8a-44e1-9553-9a2b2d4721b5

```sh
uv sync --locked
cp .env.example .env # add OPENAI_API_KEY
uv run shimmer auth login --org Shimmer
uv run python main.py "Prepare a Shimmer intro for Dust's engineering team."
uv run python test_main.py run
```

[Suite](https://app.getshimmer.dev/test-suites/94201cd0-39b6-4e1d-acde-96a3a0d1f654) · [Recorded test data](shimmer_test/)
