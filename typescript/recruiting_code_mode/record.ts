import { record } from "../tracing.ts";
import { recruiting } from "./main.ts";
import { withSandbox } from "./sandbox.ts";

if (import.meta.main) {
  await withSandbox((execute) =>
    record(recruiting(execute), "recruiting_code_mode"),
  );
}
