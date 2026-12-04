"""Record recruiting baselines and replay the production Shimmer suite."""

import argparse
import json
from unittest.mock import patch

from langsmith import configure, traceable
from langsmith.wrappers import wrap_openai
from openai import OpenAI
from pydantic import BaseModel, ConfigDict
from shimmer import ShimmerTest, UserMessage
from shimmer.langsmith.trace_collector import LangSmithTraceCollector
from shimmer.openai import shim_openai
from shimmer.test_runner import TestRunner

from recruiting import main

configure(enabled="local")


class Case(BaseModel):
    model_config = ConfigDict(extra="forbid")

    assertions: list[str]
    name: str
    prompt: str


CASES = [
    Case.model_validate(item)
    for item in json.loads((main.ROOT / "shimmer_test/cases.json").read_text())
]


class RecruitingTest(ShimmerTest):
    suite = "recruiting"

    @traceable(name="recruiting-outreach")
    def run(self, messages: list[UserMessage]) -> str:
        client = shim_openai(wrap_openai(OpenAI(timeout=120, max_retries=1)))
        with patch("recruiting.main.execute_tool", return_value="SHIMMER_REPLACE"):
            return main.run_agent([message.text for message in messages], client=client)


def record(name: str) -> None:
    matches = [item for item in CASES if item.name == name]
    if len(matches) != 1:
        raise ValueError("Choose one of the case names in shimmer_test/cases.json")
    case = matches[0]
    destination = main.ROOT / ".shimmer"
    destination.mkdir(exist_ok=True)
    with LangSmithTraceCollector().collect() as capture:
        answer = run_recording(case.prompt)
    (destination / f"{name}.langsmith.json").write_text(json.dumps(capture.get_trace()))
    (destination / f"{name}.txt").write_text(answer + "\n")
    print(answer)
    print(f"Recorded {destination.relative_to(main.ROOT.parent)}/{name}.langsmith.json")


@traceable(name="recruiting-outreach")
def run_recording(prompt: str) -> str:
    client = wrap_openai(OpenAI(timeout=120, max_retries=1))
    return main.run_agent([prompt], client=client)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["record", "run"])
    parser.add_argument("name", nargs="?", default="backend-briefs")
    args = parser.parse_args()
    if args.command == "record":
        record(args.name)
    else:
        for run in TestRunner.new().run_tests([RecruitingTest], workers=3):
            print(f"https://app.getshimmer.dev/test-suite-runs/{run.id}")
