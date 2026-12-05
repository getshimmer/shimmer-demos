"""Replay recruiting with real model calls and mocked Python execution."""

from langsmith import traceable
from langsmith.wrappers import wrap_openai
from openai import OpenAI
from shimmer import ShimmerTest, UserMessage
from shimmer.openai import shim_openai

from recruiting_code_mode import main
from recruiting_code_mode.tools import build_tools


def execute_python(code: str) -> str:
    return "SHIMMER_REPLACE"


class RecruitingTest(ShimmerTest):
    suite = "recruiting-code-mode"

    @traceable(name="recruiting-code-mode")
    def run(self, messages: list[UserMessage]) -> str:
        client = shim_openai(wrap_openai(OpenAI(timeout=120, max_retries=1)))
        return main.run_agent(
            [message.text for message in messages],
            client=client,
            tools=build_tools(execute_python),
        )
