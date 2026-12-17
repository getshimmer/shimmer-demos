import { randomUUID } from "node:crypto";
import { ShimmerTest, type RunInput } from "shimmer-sdk";
import { runTraced } from "./tracing.ts";
import { recruiting } from "./main.ts";

export class RecruitingTest extends ShimmerTest {
  static suite = "recruiting-code-mode";
  run(input: RunInput) {
    return runTraced(
      recruiting(),
      input.messages.map((message) => message.text),
      input.params.model,
      randomUUID(),
      "replay",
    );
  }
}
