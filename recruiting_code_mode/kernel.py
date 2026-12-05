"""Persistent Python worker; executed inside the container, never on the host."""

import io
import json
import signal
import sys
import traceback
from contextlib import redirect_stderr, redirect_stdout


def execution_timeout(signum: int, frame: object) -> None:
    raise TimeoutError("Python execution exceeded twenty seconds")


if __name__ == "__main__":
    namespace = {"__name__": "__main__"}
    signal.signal(signal.SIGALRM, execution_timeout)
    for line in sys.stdin:
        request = json.loads(line)
        stdout, stderr = io.StringIO(), io.StringIO()
        success = True
        with redirect_stdout(stdout), redirect_stderr(stderr):
            signal.alarm(20)
            try:
                # The container worker intentionally executes model-written cells.
                exec(compile(request["code"], "<cell>", "exec"), namespace)  # noqa: S102
            except Exception:  # noqa: BLE001 -- keep the session alive after cell errors
                success = False
                traceback.print_exc()
            finally:
                signal.alarm(0)
        output, error = stdout.getvalue(), stderr.getvalue()
        print(
            json.dumps(
                {
                    "stderr": error[:12000],
                    "stdout": output[:12000],
                    "success": success,
                    "truncated": len(output) > 12000 or len(error) > 12000,
                }
            ),
            flush=True,
        )
