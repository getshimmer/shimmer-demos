import { test } from "node:test";
import assert from "node:assert/strict";
import { runTraced } from "./recruiting_code_mode/tracing.ts";
import { discoverTests, PostHogTraceCollector } from "shimmer-sdk";
import { recruiting } from "./recruiting_code_mode/main.ts";
import { withSandbox } from "./recruiting_code_mode/sandbox.ts";

test("code-mode replay mocks the entire Python result without Docker", async () => {
  const tests = await discoverTests("recruiting_code_mode/harness.ts");
  assert.deepEqual(
    tests.map((t) => t.suite),
    ["recruiting-code-mode"],
  );
  const [tool] = recruiting().tools;
  assert.equal(tool.spec.name, "execute_python");
  assert.equal(
    await tool.execute(JSON.stringify({ code: "raise AssertionError()" })),
    "SHIMMER_REPLACE",
  );
  await assert.rejects(tool.execute('{"code":null}'));
});

test(
  "recording preserves the sandbox across calls and recovers after an error",
  { skip: process.env.TEST_DOCKER !== "1" },
  async () => {
    await withSandbox(async (execute) => {
      const [tool] = recruiting(execute).tools;
      const run = async (code: string) =>
        JSON.parse(await tool.execute(JSON.stringify({ code })));
      const first = await run(
        "import csv, os\nrows = list(csv.DictReader(open('/workspace/candidates.csv')))\nprint(os.getuid(), 'OPENAI_API_KEY' in os.environ, len(rows)>0)",
      );
      assert.equal(first.stdout, "65534 False True\n");
      assert.equal((await run("1/0")).success, false);
      assert.equal(
        (await run("print(rows[0]['candidate_id'])")).stdout,
        "cand_morgan\n",
      );
      assert.equal((await run("print('a'*13000)")).truncated, true);
    });
  },
);

test("PostHog groups code-mode turns into one export without network access", async (t) => {
  const env = {
    ...process.env,
    OPENAI_API_KEY: "test",
    POSTHOG_TRACING: "managed-local",
  };
  const original = process.env;
  process.env = env;
  t.after(() => {
    process.env = original;
  });
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      assert.equal(body.posthogTraceId, undefined);
      return Response.json({
        id: "resp_1",
        object: "response",
        model: "test",
        status: "completed",
        output: [
          {
            type: "message",
            role: "assistant",
            id: "msg_1",
            status: "completed",
            content: [{ type: "output_text", text: "Done", annotations: [] }],
          },
        ],
        usage: { input_tokens: 1, output_tokens: 2, total_tokens: 3 },
      });
    },
  );
  const trace = await PostHogTraceCollector.fromEnv().collect(async () => {
    const answer = await runTraced(
      recruiting(),
      ["First", "Next"],
      "test",
      "demo",
      "record",
    );
    assert.equal(answer, "Done");
  });
  assert.equal(trace.source, "posthog");
  const nodes = trace.payload.nodes as {
    kind: string;
    event: { properties: { $ai_trace_id: string } };
  }[];
  assert.deepEqual(
    nodes.map((n) => n.kind),
    ["trace", "generation", "generation"],
  );
  assert.ok(nodes.every((n) => n.event.properties.$ai_trace_id === "demo"));
});
