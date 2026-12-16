"""A GTM outreach agent with three local CRM tools."""

from dotenv import load_dotenv
from openai import OpenAI

from gtm.tools import ROOT, SHARED, Tool

load_dotenv(ROOT.parent / ".env")

MODEL = "gpt-6-luna"

PROMPT = (SHARED / "prompt.txt").read_text()


def run_agent(
    messages: list[str],
    *,
    client: OpenAI,
    tools: dict[str, Tool],
    model: str = MODEL,
) -> str:
    tool_specs = [
        {
            "type": "function",
            "name": name,
            "description": description,
            "parameters": schema.model_json_schema(),
            "strict": True,
        }
        for name, (schema, _, description) in tools.items()
    ]
    history = []
    for message in messages:
        history.append({"role": "user", "content": message})
        for _ in range(8):
            response = client.responses.create(
                model=model,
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
                schema, function, _ = tools[call.name]
                arguments = schema.model_validate_json(call.arguments).model_dump()
                result = function(**arguments)
                output = (
                    result
                    if isinstance(result, str)
                    else result.model_dump_json(exclude_none=True)
                )
                history.append(
                    {
                        "type": "function_call_output",
                        "call_id": call.call_id,
                        "output": output,
                    }
                )
        else:
            raise RuntimeError("Agent exceeded eight model steps")
    return response.output_text

