"""One Python execution tool, backed by an isolated Docker session."""

import json
import select
import subprocess
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

from pydantic import BaseModel, ConfigDict

ROOT = Path(__file__).parent
SHARED = ROOT.parents[1] / "shared" / "recruiting_code_mode"


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ExecutePython(Record):
    code: str


class ExecutionResult(Record):
    stderr: str
    stdout: str
    success: bool
    truncated: bool


type Tool = tuple[type[Record], Callable[..., Record | str], str]


def build_tools(execute_python: Callable[..., Record | str]) -> dict[str, Tool]:
    return {
        "execute_python": (
            ExecutePython,
            execute_python,
            (
                "Execute Python in a persistent sandbox. Standard library only; no "
                "network. Read /workspace/candidates.csv. Variables and files persist "
                "between calls. Returns stdout, stderr, success, and truncated. "
                "Print values to inspect them. Errors may leave earlier assignments intact."
            ),
        )
    }


@contextmanager
def python_sandbox() -> Iterator[Callable[..., ExecutionResult]]:
    name = "shimmer-recruiting-" + uuid4().hex
    kernel_file = SHARED / "kernel.py"
    candidate_file = SHARED / "candidates.csv"
    process = subprocess.Popen(
        [
            "docker",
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
            f"type=bind,source={kernel_file},target=/app/kernel.py,readonly",
            "--mount",
            (
                f"type=bind,source={candidate_file},"
                "target=/workspace/candidates.csv,readonly"
            ),
            "python:3.13-slim-bookworm",
            "python",
            "-u",
            "/app/kernel.py",
        ],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )

    def execute_python(code: str) -> ExecutionResult:
        if process.stdin is None or process.stdout is None:
            raise RuntimeError("Sandbox transport is unavailable")
        process.stdin.write(json.dumps({"code": code}) + "\n")
        process.stdin.flush()
        ready, _, _ = select.select([process.stdout], [], [], 30)
        if not ready:
            raise TimeoutError("Sandbox did not respond within thirty seconds")
        output = process.stdout.readline()
        if not output:
            error = process.stderr.read() if process.stderr is not None else ""
            raise RuntimeError(f"Sandbox exited: {error}")
        return ExecutionResult.model_validate_json(output)

    try:
        yield execute_python
    finally:
        subprocess.run(
            ["docker", "rm", "--force", name],
            check=False,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=10,
        )
        process.communicate(timeout=5)
