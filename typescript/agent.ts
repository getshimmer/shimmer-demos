import type {
  Response,
  ResponseCreateParamsNonStreaming,
  ResponseInput,
  FunctionTool,
} from "openai/resources/responses/responses";
import { z } from "zod";

export type Tool = {
  spec: FunctionTool;
  execute(args: string): Promise<string>;
};

export function tool<S extends z.ZodObject>(
  name: string,
  description: string,
  schema: S,
  handler: (input: z.output<S>) => unknown,
): Tool {
  const { $schema, ...parameters } = z.toJSONSchema(schema);
  return {
    spec: { type: "function", name, description, parameters, strict: true },
    async execute(args) {
      const result = await handler(schema.parse(JSON.parse(args)));
      return typeof result === "string" ? result : JSON.stringify(result);
    },
  };
}

export interface Agent {
  name: string;
  instructions: string;
  tools: Tool[];
  maxSteps: number;
}

export async function runAgent(
  agent: Agent,
  client: {
    responses: {
      create(input: ResponseCreateParamsNonStreaming): Promise<Response>;
    };
  },
  messages: string[],
  model = "gpt-6-luna",
  posthogTraceId?: string,
) {
  if (!messages.length) throw new Error("Supply at least one message");
  const history: ResponseInput = [];
  let answer = "";
  for (const message of messages) {
    history.push({ role: "user", content: message });
    for (let step = 0; ; step++) {
      if (step >= agent.maxSteps)
        throw new Error("Agent exceeded its step limit");
      const response = await client.responses.create({
        ...(posthogTraceId ? { posthogTraceId } : {}),
        model,
        instructions: agent.instructions,
        input: [...history],
        tools: agent.tools.map((t) => t.spec),
        parallel_tool_calls: false,
        store: false,
        include: ["reasoning.encrypted_content"],
      });
      if (response.status !== "completed")
        throw new Error("Incomplete response: " + response.status);
      for (const item of response.output) {
        if (
          item.type !== "reasoning" &&
          item.type !== "message" &&
          item.type !== "function_call"
        ) {
          throw new Error("Unexpected response item: " + item.type);
        }
        history.push(item);
      }
      const calls = response.output.filter(
        (item) => item.type === "function_call",
      );
      if (!calls.length) {
        answer = response.output_text;
        if (!answer) throw new Error("The agent returned no answer");
        break;
      }
      for (const call of calls) {
        const tool = agent.tools.find((t) => t.spec.name === call.name);
        if (!tool) throw new Error("Unknown tool: " + call.name);
        history.push({
          type: "function_call_output",
          call_id: call.call_id,
          output: await tool.execute(call.arguments),
        });
      }
    }
  }
  return answer;
}
