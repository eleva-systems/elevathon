import React, { Suspense } from "react";
import { TrackProtocolClient } from "@/components/complaints/TrackProtocolClient";

export default function AcompanharPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-3xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
          Carregando consulta de protocolo...
        </div>
      }
    >
      <TrackProtocolClient />
    </Suspense>
  );
}
