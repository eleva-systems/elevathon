import React from "react";
import { dataRepository } from "@/services/dataRepository";
import { PublicDashboardClient } from "@/components/dashboard/PublicDashboardClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [summary, municipalities, points] = await Promise.all([
    dataRepository.getDashboardSummary(),
    dataRepository.getMunicipalities(),
    dataRepository.getMonitoringPoints(false),
  ]);

  return (
    <PublicDashboardClient
      initialSummary={summary}
      initialMunicipalities={municipalities}
      initialPoints={points}
    />
  );
}
