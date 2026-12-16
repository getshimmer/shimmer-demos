import { readFileSync } from "node:fs";
import { z } from "zod";
import { tool, type Agent } from "../agent.ts";

const shared = new URL("../../shared/gtm/", import.meta.url);
const draft = z.strictObject({
  account_id: z.string(),
  body: z.string(),
  include_subject: z.boolean(),
  subject: z.string(),
});
export type Draft = z.infer<typeof draft>;
export interface CRM {
  search(query: string): unknown;
  context(accountId: string): unknown;
  save(input: Draft): unknown;
}

// During replay only the model-visible specs are real. No CRM is opened.
export function outreach(crm?: CRM): Agent {
  return {
    name: "gtm-outreach",
    instructions: readFileSync(new URL("prompt.txt", shared), "utf8"),
    maxSteps: 8,
    tools: [
      tool(
        "search_accounts",
        "Search our CRM by company name.",
        z.strictObject({ query: z.string() }),
        ({ query }) => (crm ? crm.search(query) : "SHIMMER_REPLACE"),
      ),
      tool(
        "get_account_context",
        "Read account facts and outreach policy.",
        z.strictObject({ account_id: z.string() }),
        ({ account_id }) => (crm ? crm.context(account_id) : "SHIMMER_REPLACE"),
      ),
      tool(
        "save_draft",
        "Save an outreach draft. include_subject returns its exact subject in the receipt. This does not send a message.",
        draft,
        (input) => (crm ? crm.save(input) : "SHIMMER_REPLACE"),
      ),
    ],
  };
}
