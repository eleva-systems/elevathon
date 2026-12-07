"use client";

import React, { useMemo, useState } from "react";
import { Sliders, Sparkles, Users, Droplets, Info } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import type {
  MonitoringPointDTO,
  MunicipalityDTO,
} from "@/services/dataRepository/types";
import { formatNumberBR } from "@/lib/utils";

interface SanitationSimulatorProps {
  municipalities: MunicipalityDTO[];
  points: MonitoringPointDTO[];
}

function classifyIqaLabel(val: number): string {
  if (val >= 70) return "Bom";
  if (val >= 52) return "Médio";
  return "Ruim";
}

export function SanitationSimulator({
  municipalities,
  points,
}: SanitationSimulatorProps) {
  const defaultMun =
    municipalities.find((m) => m.slug === "ceara-mirim") || municipalities[0];

  const [selectedMunId, setSelectedMunId] = useState(defaultMun?.id || "");
  const selectedMun =
    municipalities.find((m) => m.id === selectedMunId) || defaultMun;

  const baseTreated = selectedMun?.sinisa2024EsgotoTratadoPct ?? 20;
  const [targetTreated, setTargetTreated] = useState<number>(
    Math.min(90, Math.max(65, Math.round(baseTreated + 35)))
  );
  const [includeRuralBiodigesters, setIncludeRuralBiodigesters] = useState(true);

  const handleSelectMunicipality = (id: string) => {
    setSelectedMunId(id);
    const m = municipalities.find((x) => x.id === id);
    if (m) {
      setTargetTreated(Math.min(90, Math.max(60, Math.round(m.sinisa2024EsgotoTratadoPct + 35))));
    }
  };

  // Média atual do IQA dos pontos no município (ou fallback baseado no saneamento)
  const simulation = useMemo(() => {
    if (!selectedMun) return null;

    const munPoints = points.filter((p) => p.municipalityId === selectedMun.id);
    const iqaSamples = munPoints
      .map(
        (p) =>
          p.latestAnalysis?.values.find((v) => v.parameterCode === "IQA")?.value ?? null
      )
      .filter((v): v is number => v !== null);

    const currentIqa =
      iqaSamples.length > 0
        ? Math.round(iqaSamples.reduce((a, b) => a + b, 0) / iqaSamples.length)
        : Math.round(45 + selectedMun.sinisa2024EsgotoTratadoPct * 0.7);

    const deltaTreated = Math.max(0, targetTreated - selectedMun.sinisa2024EsgotoTratadoPct);
    const ruralBonusPct = includeRuralBiodigesters
      ? selectedMun.censo2022PrecariaPct * 0.45
      : 0;

    // Modelo estimativo educacional e de apoio à decisão:
    // cada 10% de aumento de esgoto tratado + mitigação rural reduz carga orgânica DBO e coliformes
    const effectiveCoverageGain = Math.min(85, deltaTreated + ruralBonusPct * 0.5);
    const dboReductionPct = Math.min(78, Math.round(effectiveCoverageGain * 0.85));
    const coliformsReductionPct = Math.min(88, Math.round(effectiveCoverageGain * 0.98));

    const estimatedIqaGain = Math.round(effectiveCoverageGain * 0.42);
    const projectedIqa = Math.min(88, currentIqa + estimatedIqaGain);

    const residentsBenefited = Math.round(
      selectedMun.population * ((deltaTreated + ruralBonusPct * 0.35) / 100)
    );

    const chartData = [
      {
        indicador: "Esgoto Tratado (%)",
        Atual: Number(selectedMun.sinisa2024EsgotoTratadoPct.toFixed(1)),
        Simulado: Number(Math.min(95, targetTreated).toFixed(1)),
      },
      {
        indicador: "IQA Médio (0-100)",
        Atual: currentIqa,
        Simulado: projectedIqa,
      },
      {
        indicador: "Soluções Precárias (%)",
        Atual: Number(selectedMun.censo2022PrecariaPct.toFixed(1)),
        Simulado: Number(
          Math.max(
            4,
            selectedMun.censo2022PrecariaPct - deltaTreated * 0.45 - ruralBonusPct
          ).toFixed(1)
        ),
      },
    ];

    return {
      currentIqa,
      projectedIqa,
      dboReductionPct,
      coliformsReductionPct,
      residentsBenefited,
      chartData,
    };
  }, [selectedMun, points, targetTreated, includeRuralBiodigesters]);

  if (!selectedMun || !simulation) return null;

  return (
    <section id="simulador-saneamento" className="civic-card p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
            <Sliders className="w-3.5 h-3.5" />
            Simulador de Impacto &amp; Educação Ambiental
          </div>
          <h2 className="text-lg font-extrabold text-slate-900">
            E se o Saneamento Melhorasse em {selectedMun.name}?
          </h2>
          <p className="text-xs text-slate-600">
            Simule investimentos em esgotamento tratado e saneamento rural para estimar o
            ganho potencial na qualidade da água do Rio Ceará-Mirim.
          </p>
        </div>

        <div className="w-full sm:w-64">
          <label className="civic-label mb-1">Município da Bacia</label>
          <select
            value={selectedMun.id}
            onChange={(e) => handleSelectMunicipality(e.target.value)}
            className="civic-input text-xs font-semibold"
          >
            {municipalities.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} (Atual: {m.sinisa2024EsgotoTratadoPct.toFixed(1)}% tratado)
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Interactive Controls */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="sim-slider" className="text-xs font-bold text-slate-800">
                Meta de Esgoto Gerado Tratado
              </label>
              <span className="text-lg font-extrabold text-[#0B4F6C] tabular-nums">
                {targetTreated}%
              </span>
            </div>
            <input
              id="sim-slider"
              type="range"
              min={Math.round(selectedMun.sinisa2024EsgotoTratadoPct)}
              max={95}
              step={1}
              value={Math.max(Math.round(selectedMun.sinisa2024EsgotoTratadoPct), targetTreated)}
              onChange={(e) => setTargetTreated(Number(e.target.value))}
              className="w-full accent-[#0B4F6C] cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>
                Atual SINISA 2024:{" "}
                <strong>{formatNumberBR(selectedMun.sinisa2024EsgotoTratadoPct)}%</strong>
              </span>
              <span>Meta universalização: 95%</span>
            </div>

            <label className="flex items-start gap-2.5 pt-2 border-t border-slate-200 cursor-pointer text-xs text-slate-700">
              <input
                type="checkbox"
                checked={includeRuralBiodigesters}
                onChange={(e) => setIncludeRuralBiodigesters(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#0B4F6C]"
              />
              <span>
                <strong>Incluir Saneamento Rural (Fossas Biodigestoras):</strong> reduz em
                ~45% o impacto das soluções precárias ({formatNumberBR(selectedMun.censo2022PrecariaPct)}%
                no Censo 2022).
              </span>
            </label>
          </div>

          {/* KPI Impact Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <span className="text-[11px] font-semibold text-emerald-800 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                IQA Estimado
              </span>
              <p className="mt-1 text-xl font-extrabold text-emerald-900 tabular-nums">
                {simulation.currentIqa} → {simulation.projectedIqa}
              </p>
              <p className="text-[11px] text-emerald-700">
                {classifyIqaLabel(simulation.currentIqa)} →{" "}
                <strong>{classifyIqaLabel(simulation.projectedIqa)}</strong>
              </p>
            </div>

            <div className="rounded-xl border border-[#AAD6E5] bg-[#EEF7FA] p-3.5">
              <span className="text-[11px] font-semibold text-[#0B4F6C] flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5" />
                Queda de Carga Orgânica
              </span>
              <p className="mt-1 text-xl font-extrabold text-[#0B4F6C] tabular-nums">
                -{simulation.dboReductionPct}% DBO
              </p>
              <p className="text-[11px] text-slate-600">
                Coliformes: <strong>-{simulation.coliformsReductionPct}%</strong>
              </p>
            </div>

            <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#0B4F6C]" />
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    População Diretamente Beneficiada (estimativa)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Base populacional de {selectedMun.name}:{" "}
                    {selectedMun.population.toLocaleString("pt-BR")} hab.
                  </p>
                </div>
              </div>
              <span className="text-lg font-extrabold text-[#0B4F6C] tabular-nums">
                +{simulation.residentsBenefited.toLocaleString("pt-BR")}
              </span>
            </div>
          </div>
        </div>

        {/* Comparative Chart */}
        <div className="lg:col-span-7 space-y-2">
          <div className="h-64 w-full rounded-xl border border-slate-200 bg-white p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={simulation.chartData} margin={{ top: 10, right: 16, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="indicador" tick={{ fontSize: 11, fill: "#334155" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748B" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #E2E8F0",
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Atual" fill="#94A3B8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Simulado" fill="#0B4F6C" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#0B4F6C]" />
            <span>
              Modelo estimativo de apoio à decisão e educação ambiental baseado na correlação
              entre ampliação de coleta/tratamento de esgoto (SINISA/Censo) e mitigação de
              DBO e coliformes termotolerantes.
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
