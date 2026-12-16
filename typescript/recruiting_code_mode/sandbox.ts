import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { resources } from "./main.ts";

const result = z.strictObject({
  stderr: z.string(),
  stdout: z.string(),
  success: z.boolean(),
  truncated: z.boolean(),
});
type Execute = (code: string) => Promise<z.infer<typeof result>>;

function mount(file: string, target: string) {
  return (
    "type=bind,source=" +
    fileURLToPath(new URL(file, resources)) +
    ",target=" +
    target +
    ",readonly"
  );
}

// One container per recording. Only the worker and synthetic candidates are mounted.
export async function withSandbox<T>(
  run: (execute: Execute) => Promise<T>,
): Promise<T> {
  const name = "shimmer-recruiting-" + randomUUID();
  const child = spawn(
    "docker",
    [
      "run",
      "--interactive",
      "--rm",
      "--pull=missing",
      "--name",
      name,
      "--network=none",
      "--read-only",
      "--user=65534:65534",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges",
      "--pids-limit=64",
      "--memory=256m",
      "--cpus=1",
      "--tmpfs=/tmp:rw,noexec,nosuid,size=16m",
      "--tmpfs=/workspace:rw,nosuid,size=16m,mode=1777",
      "--workdir=/workspace",
      "--mount",
      mount("kernel.py", "/app/kernel.py"),
      "--mount",
      mount("candidates.csv", "/workspace/candidates.csv"),
      "python:3.13-slim-bookworm",
      "python",
      "-u",
      "/app/kernel.py",
    ],
    { stdio: ["pipe", "pipe", "inherit"] },
  );
  const reader = createInterface({ input: child.stdout });
  const lines = reader[Symbol.asyncIterator]();
  let failure: Error | undefined;
  child.on("error", (error) => {
    failure = error;
    reader.close();
  });
  child.stdin.on("error", (error) => {
    failure = error;
    reader.close();
  });
  // The Responses loop executes calls serially, so each line answers one request.
  const execute: Execute = async (code) => {
    if (failure) throw failure;
    child.stdin.write(JSON.stringify({ code }) + "\n");
    const timeout = setTimeout(() => {
      failure = new Error("Python sandbox did not respond within 30 seconds");
      reader.close();
    }, 30000);
    try {
      const line = await lines.next();
      if (failure) throw failure;
      if (line.done)
        throw new Error(
          "Python sandbox exited. Check Docker and the shared files.",
        );
      return result.parse(JSON.parse(line.value));
    } finally {
      clearTimeout(timeout);
    }
  };
  try {
    return await run(execute);
  } finally {
    reader.close();
    child.stdin.end();
    spawnSync("docker", ["rm", "--force", name], {
      stdio: "ignore",
      timeout: 10000,
    });
    child.kill();
  }
}
