import { record } from "../tracing.ts";
import { localCRM } from "./crm.ts";
import { outreach } from "./main.ts";

if (import.meta.main) await record(outreach(await localCRM()), "gtm");
