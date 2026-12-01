import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const port = process.env.PORT || "3000";
const web = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "0.0.0.0",
    "--port",
    port,
  ],
  { stdio: "inherit" },
);
const stop = new AbortController();

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    stop.abort();
    web.kill(signal);
  });
}
web.once("error", () => {
  stop.abort();
  process.exitCode = 1;
});
web.once("exit", (code) => {
  process.exitCode = stop.signal.aborted ? 0 : (code ?? 1);
  stop.abort();
});

if (process.env.JOB_SECRET) {
  const url = new URL(`http://127.0.0.1:${port}/api/jobs/expire`);
  while (!stop.signal.aborted) {
    await delay(10_000, undefined, { signal: stop.signal }).catch(() => {});
    if (stop.signal.aborted) break;
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { Authorization: "Bearer " + process.env.JOB_SECRET },
        signal: AbortSignal.any([stop.signal, AbortSignal.timeout(120_000)]),
      });
      if (!response.ok) throw new Error("Job request failed");
      const { data } = await response.json();
      if (data.meCoin.failed)
        console.error("Me-Coin reconciliation errors", data.meCoin.failed);
    } catch {
      if (!stop.signal.aborted)
        console.error("Booking reconciliation will retry");
    }
  }
}
