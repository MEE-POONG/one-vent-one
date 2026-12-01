import { prisma } from "@/server/db";
import { meCoinClient, meCoinMode } from "@/server/me-coin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const mode = meCoinMode();
  try {
    await prisma.$runCommandRaw({ ping: 1 });
    if (mode) {
      if (!process.env.JOB_SECRET) throw new Error("Job secret is required");
      await meCoinClient().check();
    }
    return Response.json({
      ok: true,
      service: "one-vent-one",
      payment: mode ?? "demo",
    });
  } catch {
    return Response.json(
      { ok: false, service: "one-vent-one" },
      { status: 503 },
    );
  }
}
