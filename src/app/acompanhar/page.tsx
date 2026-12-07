import React, { Suspense } from "react";
import { dataRepository } from "@/services/dataRepository";
import { TrackProtocolClient } from "@/components/complaints/TrackProtocolClient";

export const dynamic = "force-dynamic";

export default async function AcompanharPage() {
  const communityImpact = await dataRepository.getCommunityImpactSummary();

  return (
    <Suspense
      fallback={
        <div className="max-w-3xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
          Carregando consulta de protocolo...
        </div>
      }
    >
      <TrackProtocolClient communityImpact={communityImpact} />
    </Suspense>
  );
}
