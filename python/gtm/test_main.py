"""Replay the GTM suite with real model calls and mocked CRM tools."""

from langsmith import traceable
from langsmith.wrappers import wrap_openai
from openai import OpenAI
from shimmer import RunInput, ShimmerTest
from shimmer.openai import shim_openai

from gtm import main
from gtm.tools import TOOLS


def execute_tool(**arguments: object) -> str:
    return "SHIMMER_REPLACE"


class GTMTest(ShimmerTest):
    suite = "gtm"

    @traceable(name="gtm-outreach")
    def run(self, run_input: RunInput) -> str:
        client = shim_openai(wrap_openai(OpenAI(timeout=120, max_retries=1)))
        return main.run_agent(
            [message.text for message in run_input.messages],
            client=client,
            tools={
                name: (schema, execute_tool, description)
                for name, (schema, _, description) in TOOLS.items()
            },
            model=run_input.params.get("model", main.MODEL),
        )
