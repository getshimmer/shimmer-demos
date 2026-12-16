import { test } from "node:test";
import assert from "node:assert/strict";
import { discoverTests } from "shimmer-sdk";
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
