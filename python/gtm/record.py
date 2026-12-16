"""Record a real GTM run in LangSmith and export it for Shimmer."""

import argparse
import json
import os
import sys

from langsmith import Client, trace
from langsmith.utils import tracing_is_enabled
from langsmith.wrappers import wrap_openai
from openai import OpenAI

from gtm import main
from gtm.tools import TOOLS

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("prompt")
    parser.add_argument("--model", default=main.MODEL)
    args = parser.parse_args()
    if not os.environ.get("LANGSMITH_API_KEY") or tracing_is_enabled() is not True:
        parser.error("Set LANGSMITH_API_KEY and LANGSMITH_TRACING=true in .env")

    tracing_client = Client()
    client = wrap_openai(OpenAI(timeout=120, max_retries=1))
    with trace(
        "gtm-outreach", client=tracing_client, inputs={"prompt": args.prompt}
    ) as run:
        answer = main.run_agent(
            [args.prompt], client=client, tools=TOOLS, model=args.model
        )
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
    export = destination.relative_to(main.ROOT.parent)
    print(f"Export: {export}")
    print("\n\nImport it into Shimmer with:\n")
    command = f"uv run shimmer traces create --source langsmith {export}"
    print(f"\033[1m{command}\033[0m" if sys.stdout.isatty() else command)
