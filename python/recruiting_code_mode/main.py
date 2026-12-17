"""Recruiting briefs with a client-owned Python execution tool."""

import argparse

from dotenv import load_dotenv
from openai import OpenAI

from recruiting_code_mode.tools import ROOT, SHARED, Tool, build_tools, python_sandbox

load_dotenv(ROOT.parent / ".env")

PROMPT = (SHARED / "prompt.txt").read_text()


def run_agent(
    messages: list[str],
    *,
    client: OpenAI,
    tools: dict[str, Tool],
    trace_id: str | None = None,
) -> str:
    tool_specs = [
        {
            "type": "function",
            "name": name,
            "description": description,
            "parameters": model.model_json_schema(),
            "strict": True,
        }
        for name, (model, _, description) in tools.items()
    ]
    history = []
    for message in messages:
        history.append({"role": "user", "content": message})
        for _ in range(12):
            response = client.responses.create(
                **({"posthog_trace_id": trace_id} if trace_id else {}),
                model="gpt-6-luna",
                instructions=PROMPT,
                input=history,
                tools=tool_specs,
                parallel_tool_calls=False,
                store=False,
                include=["reasoning.encrypted_content"],
            )
            if response.status != "completed":
                raise RuntimeError(f"Incomplete model response: {response.status}")
            history.extend(item.model_dump(exclude_none=True) for item in response.output)
            calls = [item for item in response.output if item.type == "function_call"]
            if not calls:
                if not response.output_text:
                    raise RuntimeError("The agent returned no answer")
                break
            for call in calls:
                model, function, _ = tools[call.name]
                arguments = model.model_validate_json(call.arguments).model_dump()
                result = function(**arguments)
                output = result if isinstance(result, str) else result.model_dump_json()
                history.append(
                    {
                        "type": "function_call_output",
                        "call_id": call.call_id,
                        "output": output,
                    }
                )
        else:
            raise RuntimeError("Agent exceeded twelve model steps")
    return response.output_text


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("prompt")
    args = parser.parse_args()
    client = OpenAI(timeout=120, max_retries=1)
    with python_sandbox() as execute_python:
        print(run_agent([args.prompt], client=client, tools=build_tools(execute_python)))
