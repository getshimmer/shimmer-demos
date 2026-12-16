"""Record a real recruiting run in LangSmith and export it for Shimmer."""

import argparse
import json
import os

from langsmith import Client, trace
from langsmith.utils import tracing_is_enabled
from langsmith.wrappers import wrap_openai
from openai import OpenAI

from recruiting_programmatic_tool_calling import main
from recruiting_programmatic_tool_calling.tools import TOOLS

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("prompt")
    args = parser.parse_args()
    if not os.environ.get("LANGSMITH_API_KEY") or tracing_is_enabled() is not True:
        parser.error("Set LANGSMITH_API_KEY and LANGSMITH_TRACING=true in .env")

    tracing_client = Client()
    client = wrap_openai(OpenAI(timeout=120, max_retries=1))
    with trace(
        "recruiting-outreach", client=tracing_client, inputs={"prompt": args.prompt}
    ) as run:
        answer = main.run_agent([args.prompt], client=client, tools=TOOLS)
        run.end(outputs={"output": answer})
    tracing_client.flush()

    runs = []
    pending = [run]
    while pending:
        current = pending.pop()
        runs.append(current.model_dump(mode="json", exclude={"child_runs"}, fallback=str))
        pending.extend(current.child_runs)
    destination = main.ROOT / ".shimmer" / f"{run.id}.langsmith.json"
    destination.parent.mkdir(exist_ok=True)
    destination.write_text(json.dumps({"runs": runs}, indent=2))
    print(answer)
    print(f"LangSmith: {run.get_url()}")
    print(f"Export: {destination.relative_to(main.ROOT.parent)}")
