import { ShimmerTest, type RunInput } from "shimmer-sdk";
import { replay } from "../tracing.ts";
import { outreach } from "./main.ts";

export class GTMTest extends ShimmerTest {
  static suite = "gtm";

  run(input: RunInput) {
    return replay(outreach(), input);
  }
}
