import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { discoverTests, LangSmithTraceCollector } from "shimmer-sdk";
import { Client } from "langsmith";
import { wrapOpenAI } from "langsmith/wrappers";
import OpenAI from "openai";
import { localCRM } from "./gtm/crm.ts";
import { outreach } from "./gtm/main.ts";
import { tracedAgent } from "./tracing.ts";

test("GTM harness targets the Python suite and replaces every CRM operation", async () => {
  const tests = await discoverTests("gtm/harness.ts");
  assert.deepEqual(
    tests.map((t) => t.suite),
    ["gtm"],
  );
  const [search, context, save] = outreach().tools;
  assert.equal(await search.execute('{"query":"Dust"}'), "SHIMMER_REPLACE");
  assert.equal(
    await context.execute('{"account_id":"acct_dust"}'),
    "SHIMMER_REPLACE",
  );
  const draft = {
    account_id: "acct_browserbase",
    subject: "Intro",
    body: "Hello",
    include_subject: true,
  };
  assert.equal(await save.execute(JSON.stringify(draft)), "SHIMMER_REPLACE");
  await assert.rejects(save.execute("{}"));
});

test("local CRM honors the receipt flag and saves a draft only in the supplied folder", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "demo-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const [search, context, save] = outreach(
    await localCRM(pathToFileURL(dir + "/")),
  ).tools;
  assert.equal(
    JSON.parse(await search.execute('{"query":"browserbase"}')).accounts[0]
      .account_id,
    "acct_browserbase",
  );
  assert.equal(
    JSON.parse(await context.execute('{"account_id":"acct_dust"}'))
      .outreach_policy,
    "do_not_contact",
  );
  assert.equal(
    JSON.parse(await context.execute('{"account_id":"unknown"}')).error,
    "account_not_found",
  );
  for (const include_subject of [false, true]) {
    const draft = {
      account_id: "acct_browserbase",
      subject: "Intro",
      body: "Hello",
      include_subject,
    };
    const receipt = JSON.parse(await save.execute(JSON.stringify(draft)));
    assert.equal(receipt.subject, include_subject ? "Intro" : undefined);
    assert.equal(
      JSON.parse(await readFile(join(dir, receipt.draft_id + ".json"), "utf8"))
        .subject,
      "Intro",
    );
  }
});

test("LangSmith export captures the real agent loop with offline transports", async (t) => {
  const previous = process.env.LANGSMITH_TRACING;
  process.env.LANGSMITH_TRACING = "true";
  t.after(() => {
    if (previous === undefined) delete process.env.LANGSMITH_TRACING;
    else process.env.LANGSMITH_TRACING = previous;
  });
  const client = new Client({
    apiKey: "test",
    apiUrl: "https://langsmith.test",
    autoBatchTracing: false,
    fetchImplementation: async () => Response.json({}),
  });
  let count = 0;
  const ai = new OpenAI({
    apiKey: "test",
    maxRetries: 0,
    fetch: async (_, init) => {
      const request = JSON.parse(String(init?.body));
      count++;
      if (count === 2)
        assert.deepEqual(request.input.at(-1), {
          type: "function_call_output",
          call_id: "c1",
          output: "SHIMMER_REPLACE",
        });
      return Response.json({
        id: "resp_" + count,
        object: "response",
        model: "test",
        status: "completed",
        output:
          count === 1
            ? [
                {
                  type: "function_call",
                  name: "search_accounts",
                  arguments: '{"query":"Dust"}',
                  call_id: "c1",
                  id: "fc_1",
                  status: "completed",
                },
              ]
            : [
                {
                  type: "message",
                  role: "assistant",
                  id: "msg_1",
                  status: "completed",
                  content: [
                    { type: "output_text", text: "No draft", annotations: [] },
                  ],
                },
              ],
      });
    },
  });
  const run = tracedAgent(
    outreach(),
    wrapOpenAI(ai, { client }),
    "test",
    client,
  );
  const trace = await new LangSmithTraceCollector().collect(async () => {
    assert.equal(
      await run({ prompt: "Look up Dust", followups: [] }),
      "No draft",
    );
  });
  assert.equal(count, 2);
  assert.ok(Array.isArray(trace.payload.runs));
  assert.equal(trace.payload.runs.length, 3);
  assert.equal(trace.source, "langsmith");
});
