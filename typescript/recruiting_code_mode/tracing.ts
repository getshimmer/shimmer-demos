import { OpenAI } from "@posthog/ai/openai";
import { PostHog } from "posthog-node";
import { postHogTracingMode, shimmerPostHog, shimOpenAI } from "shimmer-sdk";
import { runAgent, type Agent } from "../agent.ts";

export async function runTraced(
  agent: Agent,
  messages: string[],
  model: string | undefined,
  traceId: string,
  mode: "record" | "replay",
) {
  const tracing = postHogTracingMode();
  const key =
    tracing === "managed-local"
      ? "phc_local"
      : process.env.POSTHOG_PROJECT_TOKEN;
  if (!key || tracing === "disabled")
    throw new Error(
      "Set POSTHOG_PROJECT_TOKEN and POSTHOG_TRACING=true in .env",
    );
  const posthog = shimmerPostHog(PostHog, key, {
    host: process.env.POSTHOG_HOST,
  });
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Set OPENAI_API_KEY in .env");
  const client = new OpenAI({
    apiKey,
    posthog,
    timeout: 120_000,
    maxRetries: 1,
  });
  const answer = await runAgent(
    agent,
    mode === "replay" ? shimOpenAI(client) : client,
    messages,
    model,
    traceId,
  );
  posthog.capture({
    distinctId: traceId,
    event: "$ai_trace",
    properties: {
      $ai_trace_id: traceId,
      $ai_span_name: agent.name,
      $ai_input_state: messages[0],
      $ai_output_state: answer,
      $process_person_profile: false,
    },
  });
  return answer;
}
