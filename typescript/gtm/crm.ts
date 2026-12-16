import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import type { CRM } from "./main.ts";

const accounts = z.array(
  z.strictObject({
    account_id: z.string(),
    name: z.string(),
    facts: z.array(z.string()),
    outreach_policy: z.enum(["allowed", "do_not_contact"]),
    source_url: z.string(),
  }),
);

export async function localCRM(
  directory = new URL(".local/drafts/", import.meta.url),
): Promise<CRM> {
  const data = accounts.parse(
    JSON.parse(
      await readFile(
        new URL("../../shared/gtm/accounts.json", import.meta.url),
        "utf8",
      ),
    ),
  );
  return {
    search(query) {
      const q = query.trim().toLowerCase();
      return {
        accounts: data
          .filter(
            ({ name }) =>
              name.toLowerCase().includes(q) || q.includes(name.toLowerCase()),
          )
          .map(({ name, account_id }) => ({ account_id, name })),
      };
    },
    context(id) {
      return (
        data.find((a) => a.account_id === id) ?? { error: "account_not_found" }
      );
    },
    async save({ account_id, body, include_subject, subject }) {
      const receipt = {
        account_id,
        draft_id: "draft_" + randomUUID().replaceAll("-", "").slice(0, 12),
        status: "saved",
      };
      await mkdir(directory, { recursive: true });
      await writeFile(
        new URL(receipt.draft_id + ".json", directory),
        JSON.stringify({ ...receipt, body, subject }, null, 2),
      );
      return include_subject ? { ...receipt, subject } : receipt;
    },
  };
}
