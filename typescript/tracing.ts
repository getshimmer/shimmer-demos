import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Client } from "langsmith";
import { traceable } from "langsmith/traceable";
import { wrapOpenAI } from "langsmith/wrappers";
import OpenAI from "openai";
import {
  LangSmithTraceCollector,
  shimOpenAI,
  type RunInput,
} from "shimmer-sdk";
import { runAgent, type Agent } from "./agent.ts";

export function tracedAgent(
  agent: Agent,
  client: OpenAI,
  model?: string,
  tracingClient?: Client,
) {
  return traceable(
    async ({ prompt, followups }: { prompt: string; followups: string[] }) =>
      runAgent(agent, client, [prompt, ...followups], model),
    { name: agent.name, client: tracingClient },
  );
}

function openAI() {
  return wrapOpenAI(new OpenAI({ timeout: 120_000, maxRetries: 1 }));
}

export function replay(agent: Agent, input: RunInput) {
  const [prompt, ...followups] = input.messages.map((message) => message.text);
  if (!prompt) throw new Error("Missing suite prompt");
  return tracedAgent(
    agent,
    shimOpenAI(openAI()),
    input.params.model,
  )({ prompt, followups });
}

export async function record(agent: Agent, directory: string) {
  const [prompt, ...followups] = process.argv.slice(2);
  if (!prompt) throw new Error("Provide a quoted prompt after --");
  if (
    !process.env.LANGSMITH_API_KEY ||
    process.env.LANGSMITH_TRACING !== "true"
  ) {
    throw new Error("Set LANGSMITH_API_KEY and LANGSMITH_TRACING=true in .env");
  }
  const run = tracedAgent(agent, openAI(), process.env.OPENAI_MODEL);
  const { payload } = await new LangSmithTraceCollector().collect(async () => {
    console.log(await run({ prompt, followups }));
  });
  const root = Array.isArray(payload.runs) && payload.runs[0];
  if (
    !root ||
    typeof root !== "object" ||
    Array.isArray(root) ||
    typeof root.id !== "string"
  ) {
    throw new Error("Missing LangSmith root run");
  }
  const folder = join(directory, ".shimmer");
  await mkdir(folder, { recursive: true });
  const path = join(folder, root.id + ".langsmith.json");
  await writeFile(path, JSON.stringify(payload, null, 2));
  console.log("LangSmith run:", root.id);
  console.log("npm run shimmer -- traces create --source langsmith " + path);
}
