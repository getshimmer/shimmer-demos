"""Replay recruiting with real programmatic calls and mocked ATS tools."""

from langsmith import traceable
from langsmith.wrappers import wrap_openai
from openai import OpenAI
from shimmer import ShimmerTest, UserMessage
from shimmer.openai import shim_openai

from recruiting_programmatic_tool_calling import main
from recruiting_programmatic_tool_calling.tools import TOOLS


def execute_tool(**arguments: object) -> str:
    return "SHIMMER_REPLACE"


class RecruitingTest(ShimmerTest):
    suite = "recruiting-programmatic-tool-calling"

    @traceable(name="recruiting-outreach")
    def run(self, messages: list[UserMessage]) -> str:
        client = shim_openai(wrap_openai(OpenAI(timeout=120, max_retries=1)))
        return main.run_agent(
            [message.text for message in messages],
            client=client,
            tools={
                name: (parameters, result, execute_tool, description, callers)
                for name, (parameters, result, _, description, callers) in TOOLS.items()
            },
        )
