import { getBusinessProfile, listEvents } from "@/server/services/catalog";
import { meCoinMode } from "@/server/me-coin";
import { Home } from "@/components/home";
import type { EventData } from "@/lib/client-types";
export const dynamic = "force-dynamic";
export default async function HomePage() {
  const [businessResult, eventsResult] = await Promise.allSettled([
    getBusinessProfile(),
    listEvents({ pageSize: 18 }),
  ]);
  const business =
    businessResult.status === "fulfilled" ? businessResult.value : null;
  const events: EventData[] =
    eventsResult.status === "fulfilled"
      ? JSON.parse(JSON.stringify(eventsResult.value.items))
      : [];
  const showExamples = meCoinMode() !== "live";
  return (
    <Home
      contact={(business?.contact ?? {}) as Record<string, unknown>}
      events={events}
      venueName={
        business?.displayName ?? (showExamples ? "Mongkol Bar" : "OneVentOne")
      }
      showExamples={showExamples}
    />
  );
}
