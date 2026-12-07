import React from "react";
import { dataRepository } from "@/services/dataRepository";
import { PublicDashboardClient } from "@/components/dashboard/PublicDashboardClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [summary, municipalities, points, communityImpact] = await Promise.all([
    dataRepository.getDashboardSummary(),
    dataRepository.getMunicipalities(),
    dataRepository.getMonitoringPoints(false),
    dataRepository.getCommunityImpactSummary(),
  ]);

  return (
    <PublicDashboardClient
      initialSummary={summary}
      initialMunicipalities={municipalities}
      initialPoints={points}
      communityImpact={communityImpact}
    />
  );
}
