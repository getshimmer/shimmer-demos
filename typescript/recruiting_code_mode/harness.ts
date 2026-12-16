import { ShimmerTest, type RunInput } from "shimmer-sdk";
import { replay } from "../tracing.ts";
import { recruiting } from "./main.ts";

export class RecruitingTest extends ShimmerTest {
  static suite = "recruiting-code-mode";
  run(input: RunInput) {
    return replay(recruiting(), input);
  }
}
