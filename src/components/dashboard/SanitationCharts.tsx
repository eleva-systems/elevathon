"use client";

import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import type {
  DashboardSummaryDTO,
  MunicipalityDTO,
} from "@/services/dataRepository/types";
import { ProvisionalBadge, WaterStatusBadge } from "@/components/ui/Badges";
import { formatNumberBR } from "@/lib/utils";
import { Search } from "lucide-react";

interface SanitationChartsProps {
  summary: DashboardSummaryDTO;
  municipalities: MunicipalityDTO[];
  onSelectMunicipality: (m: MunicipalityDTO) => void;
}

export function SanitationCharts({
  summary,
  municipalities,
  onSelectMunicipality,
}: SanitationChartsProps) {
  const [search, setSearch] = useState("");
  const [chartView, setChartView] = useState<"sinisa" | "censo">("sinisa");

  const sortedMunicipalities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return municipalities
      .filter((m) => !q || m.name.toLowerCase().includes(q))
      .sort((a, b) => b.sinisa2024AtendimentoRedePct - a.sinisa2024AtendimentoRedePct);
  }, [municipalities, search]);

  const barData = useMemo(() => {
    return [...municipalities]
      .sort((a, b) => b.sinisa2024AtendimentoRedePct - a.sinisa2024AtendimentoRedePct)
      .map((m) => ({
        name: m.name.length > 14 ? `${m.name.slice(0, 12)}…` : m.name,
        fullName: m.name,
        redeColetora: m.sinisa2024AtendimentoRedePct,
        esgotoTratado: m.sinisa2024EsgotoTratadoPct,
        censoRede: m.censo2022RedeGeralPct,
        censoFossa: m.censo2022FossaSepticaPct,
        censoPrecaria: m.censo2022PrecariaPct,
      }));
  }, [municipalities]);

  const pieData = [
    { name: "Conforme", value: summary.conformePoints, color: "#10B981" },
    { name: "Atenção", value: summary.atencaoPoints, color: "#F59E0B" },
    { name: "Crítico", value: summary.criticoPoints, color: "#EF4444" },
  ];

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Comparative Sanitation Bar Chart */}
        <div className="civic-card p-5 lg:col-span-2 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Comparativo de Saneamento nos 16 Municípios da Bacia
              </h2>
              <p className="text-xs text-slate-500">
                Base consolidada CBH-CM (Censo IBGE 2022 &amp; SINISA 2024)
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setChartView("sinisa")}
                className={`px-3 py-1.5 rounded-md font-semibold transition ${
                  chartView === "sinisa"
                    ? "bg-white text-[#0B4F6C] shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                SINISA 2024
              </button>
              <button
                type="button"
                onClick={() => setChartView("censo")}
                className={`px-3 py-1.5 rounded-md font-semibold transition ${
                  chartView === "censo"
                    ? "bg-white text-[#0B4F6C] shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Censo 2022
              </button>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={barData}
                margin={{ top: 8, right: 12, left: -12, bottom: 48 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="name"
                  angle={-35}
                  textAnchor="end"
                  interval={0}
                  tick={{ fontSize: 10, fill: "#475569" }}
                />
                <YAxis
                  unit="%"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                />
                <Tooltip
                  labelFormatter={(_label, payload) =>
                    payload?.[0]?.payload?.fullName || ""
                  }
                  formatter={(value: number) => [`${value.toFixed(1)}%`]}
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #E2E8F0",
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
                {chartView === "sinisa" ? (
                  <>
                    <Bar
                      dataKey="redeColetora"
                      name="Pop. Atendida por Rede (%)"
                      fill="#0B4F6C"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="esgotoTratado"
                      name="Esgoto Gerado Tratado (%)"
                      fill="#01BAEF"
                      radius={[4, 4, 0, 0]}
                    />
                  </>
                ) : (
                  <>
                    <Bar
                      dataKey="censoRede"
                      name="Rede Geral/Ligada (%)"
                      stackId="censo"
                      fill="#0B4F6C"
                    />
                    <Bar
                      dataKey="censoFossa"
                      name="Fossa Séptica (%)"
                      stackId="censo"
                      fill="#01BAEF"
                    />
                    <Bar
                      dataKey="censoPrecaria"
                      name="Soluções Precárias (%)"
                      stackId="censo"
                      fill="#F59E0B"
                      radius={[4, 4, 0, 0]}
                    />
                  </>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Water Quality Status Distribution */}
        <div className="civic-card p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Situação dos Pontos de Coleta
            </h2>
            <p className="text-xs text-slate-500">
              Classificação automática pela última análise laboratorial
            </p>
          </div>

          <div className="h-52 w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: number) => [`${v} ponto(s)`]}
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #E2E8F0",
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-slate-100">
            {pieData.map((item) => (
              <div key={item.name} className="rounded-lg bg-slate-50 py-2 px-1">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full mb-1"
                  style={{ backgroundColor: item.color }}
                />
                <p className="text-lg font-bold text-slate-900 tabular-nums">
                  {item.value}
                </p>
                <p className="text-[11px] text-slate-500">{item.name}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 16 Municipalities Civic Table */}
      <div className="civic-card overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Indicadores Municipais da Bacia ({municipalities.length} municípios)
            </h2>
            <p className="text-xs text-slate-500">
              Clique em qualquer município para abrir detalhes no painel lateral
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar município..."
              className="civic-input pl-9 py-1.5 text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Município</th>
                <th className="text-right px-3 py-3 font-semibold">
                  Rede Geral (Censo 22)
                </th>
                <th className="text-right px-3 py-3 font-semibold">
                  Fossa Séptica (Censo 22)
                </th>
                <th className="text-right px-3 py-3 font-semibold">
                  Precárias (Censo 22)
                </th>
                <th className="text-right px-3 py-3 font-semibold">
                  Rede Coletora (SINISA 24)
                </th>
                <th className="text-right px-3 py-3 font-semibold">
                  Esgoto Tratado (SINISA 24)
                </th>
                <th className="text-right px-4 py-3 font-semibold">Água</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedMunicipalities.map((m) => (
                <tr
                  key={m.id}
                  onClick={() => onSelectMunicipality(m)}
                  className="hover:bg-[#EEF7FA]/60 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{m.name}</span>
                      {m.isProvisional && (
                        <ProvisionalBadge note={m.provisionalNote} />
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                    {formatNumberBR(m.censo2022RedeGeralPct)}%
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                    {formatNumberBR(m.censo2022FossaSepticaPct)}%
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums font-medium text-amber-700">
                    {formatNumberBR(m.censo2022PrecariaPct)}%
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums font-semibold text-[#0B4F6C]">
                    {formatNumberBR(m.sinisa2024AtendimentoRedePct)}%
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums font-semibold text-emerald-700">
                    {formatNumberBR(m.sinisa2024EsgotoTratadoPct)}%
                  </td>
                  <td className="px-4 py-3 text-right">
                    {m.latestWaterStatus ? (
                      <WaterStatusBadge status={m.latestWaterStatus} size="xs" />
                    ) : (
                      <span className="text-xs text-slate-400">Sem ponto</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
