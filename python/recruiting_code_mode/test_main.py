"""Replay recruiting with real model calls and mocked Python execution."""

import os
from uuid import uuid4

from posthog.ai.openai import OpenAI
from shimmer import RunInput, ShimmerTest
from shimmer.openai import shim_openai
from shimmer.posthog import shimmer_posthog

from recruiting_code_mode import main
from recruiting_code_mode.tools import build_tools


def execute_python(code: str) -> str:
    return "SHIMMER_REPLACE"


class RecruitingTest(ShimmerTest):
    suite = "recruiting-code-mode"

    def run(self, run_input: RunInput) -> str:
        key = (
            "phc_local"
            if os.getenv("POSTHOG_TRACING") == "managed-local"
            else os.environ["POSTHOG_PROJECT_TOKEN"]
        )
        posthog = shimmer_posthog(key, host=os.getenv("POSTHOG_HOST"))
        client = shim_openai(OpenAI(posthog_client=posthog, timeout=120, max_retries=1))
        return main.run_agent(
            [message.text for message in run_input.messages],
            client=client,
            tools=build_tools(execute_python),
            trace_id=str(uuid4()),
        )
