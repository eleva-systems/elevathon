"use client";

import React, { useMemo } from "react";
import { Microscope, Crosshair, AlertTriangle, ArrowUpRight } from "lucide-react";
import type {
  MonitoringPointDTO,
  MunicipalityDTO,
} from "@/services/dataRepository/types";
import { computePriorityRanking } from "@/lib/waterDetective";
import { WaterStatusBadge } from "@/components/ui/Badges";
import { formatNumberBR } from "@/lib/utils";

interface WaterDetectivePanelProps {
  points: MonitoringPointDTO[];
  municipalities: MunicipalityDTO[];
  onInvestigatePoint: (point: MonitoringPointDTO) => void;
}

export function WaterDetectivePanel({
  points,
  municipalities,
  onInvestigatePoint,
}: WaterDetectivePanelProps) {
  const ranking = useMemo(
    () => computePriorityRanking(points, municipalities).slice(0, 6),
    [points, municipalities]
  );

  return (
    <section id="detetive-hidrico" className="civic-card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF7FA] border border-[#AAD6E5] px-2.5 py-0.5 text-[11px] font-bold text-[#0B4F6C]">
            <Microscope className="w-3.5 h-3.5" />
            Detetive Hídrico • Índice de Prioridade de Ação (IPA)
          </div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Onde o CBH-CM deve agir primeiro?
          </h2>
          <p className="text-xs text-slate-600 max-w-3xl">
            Cruzamento automático entre a <strong>assinatura química dos 26 parâmetros CONAMA 357/2005</strong>{" "}
            (50%), o <strong>déficit de saneamento municipal</strong> (35% — Censo 2022 &amp;
            SINISA 2024) e a <strong>criticidade do trecho</strong> (15%).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {ranking.map((item, idx) => {
          const isHigh = item.ipaScore >= 70;
          const isMedium = item.ipaScore >= 50 && item.ipaScore < 70;
          const barColor = isHigh
            ? "bg-red-500"
            : isMedium
              ? "bg-amber-500"
              : "bg-emerald-500";

          return (
            <div
              key={item.point.id}
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 flex flex-col justify-between gap-3 hover:border-[#0B4F6C] transition"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-6 h-6 rounded-lg bg-[#0B4F6C] text-white text-xs font-extrabold flex items-center justify-center">
                      #{idx + 1}
                    </span>
                    <span className="text-xs font-mono font-bold text-[#0B4F6C]">
                      {item.point.code}
                    </span>
                    {item.point.code.startsWith("CEA") && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#01BAEF]/20 text-[#0B4F6C]">
                        Tab. 3-5
                      </span>
                    )}
                  </div>
                  <WaterStatusBadge status={item.point.latestStatus} size="xs" />
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900 leading-snug">
                    {item.point.name}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {item.municipality.name} • Esgoto tratado:{" "}
                    <strong>
                      {formatNumberBR(item.municipality.sinisa2024EsgotoTratadoPct)}%
                    </strong>
                  </p>
                </div>

                {/* IPA Progress Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-600">
                      Índice de Prioridade (IPA)
                    </span>
                    <span className="font-extrabold text-slate-900 tabular-nums">
                      {item.ipaScore}/100
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      style={{ width: `${item.ipaScore}%` }}
                      className={`h-full rounded-full ${barColor}`}
                    />
                  </div>
                </div>

                {/* Primary Chemical Signature */}
                <div className="rounded-lg bg-white border border-slate-200 p-2.5 text-[11px] text-slate-700 flex items-start gap-1.5">
                  <AlertTriangle
                    className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                      isHigh ? "text-red-500" : "text-amber-500"
                    }`}
                  />
                  <span className="leading-snug">{item.primarySignature}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onInvestigatePoint(item.point)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-white border border-[#0B4F6C] px-3 py-2 text-xs font-bold text-[#0B4F6C] hover:bg-[#0B4F6C] hover:text-white transition"
              >
                <Crosshair className="w-3.5 h-3.5" />
                Dar Zoom &amp; Abrir Diagnóstico
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
