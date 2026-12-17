"""Record a real sandbox recruiting run in PostHog and export it for Shimmer."""

import argparse
import json
import os
import sys
from uuid import uuid4

from posthog.ai.openai import OpenAI
from shimmer.posthog import shimmer_posthog
from shimmer.posthog.trace_collector import PostHogTraceCollector

from recruiting_code_mode import main
from recruiting_code_mode.tools import build_tools, python_sandbox

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "prompt",
        nargs="+",
        metavar="PROMPT",
        help="One or more user messages, in conversation order.",
    )
    args = parser.parse_args()
    collector = PostHogTraceCollector.new()
    if not collector.is_enabled() or not os.getenv("POSTHOG_PROJECT_TOKEN"):
        parser.error("Set POSTHOG_PROJECT_TOKEN and POSTHOG_TRACING=true in .env")

    trace_id = str(uuid4())
    posthog = shimmer_posthog(
        os.environ["POSTHOG_PROJECT_TOKEN"], host=os.getenv("POSTHOG_HOST")
    )
    try:
        client = OpenAI(posthog_client=posthog, timeout=120, max_retries=1)
        with collector.collect() as context, python_sandbox() as execute_python:
            answer = main.run_agent(
                args.prompt,
                client=client,
                tools=build_tools(execute_python),
                trace_id=trace_id,
            )
            posthog.capture_ai(
                "$ai_trace",
                properties={
                    "$ai_trace_id": trace_id,
                    "$ai_span_name": "recruiting-code-mode",
                    "$ai_input_state": args.prompt[0],
                    "$ai_output_state": answer,
                },
            )
    finally:
        posthog.shutdown()

    destination = main.ROOT / ".shimmer" / f"{trace_id}.posthog.json"
    destination.parent.mkdir(exist_ok=True)
    destination.write_text(json.dumps(context.get_trace(), indent=2))
    print(answer)
    print(f"PostHog: {trace_id}")
    export = destination.relative_to(main.ROOT.parent)
    print(f"Export: {export}")
    print("\n\nImport it into Shimmer with:\n")
    command = f"uv run shimmer traces create --source posthog {export}"
    print(f"\033[1m{command}\033[0m" if sys.stdout.isatty() else command)
