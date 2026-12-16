import { readFileSync } from "node:fs";
import { z } from "zod";
import { type Agent, tool } from "../agent.ts";

export const resources = new URL(
  "../../shared/recruiting_code_mode/",
  import.meta.url,
);

export function recruiting(
  executePython?: (code: string) => Promise<unknown>,
): Agent {
  return {
    name: "recruiting-code-mode",
    instructions: readFileSync(new URL("prompt.txt", resources), "utf8"),
    maxSteps: 12,
    tools: [
      tool(
        "execute_python",
        "Execute Python in a persistent sandbox. Standard library only; no network. Read /workspace/candidates.csv. Variables and files persist between calls. Returns stdout, stderr, success, and truncated. Print values to inspect them. Errors may leave earlier assignments intact.",
        z.strictObject({ code: z.string() }),
        ({ code }) => (executePython ? executePython(code) : "SHIMMER_REPLACE"),
      ),
    ],
  };
}
