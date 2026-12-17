import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { PostHogTraceCollector } from "shimmer-sdk";
import { recruiting } from "./main.ts";
import { withSandbox } from "./sandbox.ts";
import { runTraced } from "./tracing.ts";

if (import.meta.main) {
  const messages = process.argv.slice(2);
  if (!messages[0]) throw new Error("Provide a quoted prompt after --");
  const traceId = randomUUID();
  const { payload } = await PostHogTraceCollector.fromEnv().collect(
    async () => {
      const answer = await withSandbox((execute) =>
        runTraced(
          recruiting(execute),
          messages,
          process.env.OPENAI_MODEL,
          traceId,
          "record",
        ),
      );
      console.log(answer);
    },
  );
  const folder = "recruiting_code_mode/.shimmer";
  await mkdir(folder, { recursive: true });
  const path = `${folder}/${traceId}.posthog.json`;
  await writeFile(path, JSON.stringify(payload, null, 2));
  console.log("PostHog trace:", traceId);
  console.log("npm run shimmer -- traces create --source posthog " + path);
}
