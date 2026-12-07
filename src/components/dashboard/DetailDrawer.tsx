"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  X,
  MapPin,
  Calendar,
  Building2,
  Droplets,
  Activity,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  FileCheck2,
  Microscope,
  Loader2,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import type {
  LabAnalysisDTO,
  MonitoringPointDTO,
  MunicipalityDTO,
  RestrictedComplaintDTO,
} from "@/services/dataRepository/types";
import {
  ComplaintStatusBadge,
  ProvisionalBadge,
  WaterStatusBadge,
} from "@/components/ui/Badges";
import {
  formatDateBR,
  formatDateTimeBR,
  formatLimitText,
  formatMeasuredValue,
  formatNumberBR,
} from "@/lib/utils";
import { analyzeWaterSignature } from "@/lib/waterDetective";

export type DrawerSelection =
  | { type: "point"; point: MonitoringPointDTO }
  | { type: "municipality"; municipality: MunicipalityDTO }
  | { type: "complaint"; complaint: RestrictedComplaintDTO }
  | null;

interface DetailDrawerProps {
  selection: DrawerSelection;
  allPoints: MonitoringPointDTO[];
  onClose: () => void;
  onSelectPoint: (point: MonitoringPointDTO) => void;
}

export function DetailDrawer({
  selection,
  allPoints,
  onClose,
  onSelectPoint,
}: DetailDrawerProps) {
  const [loadingPoint, setLoadingPoint] = useState(false);
  const [pointDetail, setPointDetail] = useState<{
    point: MonitoringPointDTO;
    municipality: MunicipalityDTO;
    analyses: LabAnalysisDTO[];
  } | null>(null);
  const [selectedParamCode, setSelectedParamCode] = useState<string>("");
  const [selectedAnalysisId, setSelectedAnalysisId] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  useEffect(() => {
    if (selection?.type !== "point") {
      setPointDetail(null);
      return;
    }

    let cancelled = false;
    setLoadingPoint(true);

    fetch(`/api/public/points/${selection.point.id}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setPointDetail(data);
        setSelectedAnalysisId(data.analyses?.[0]?.id || "");
        setSelectedCategory("ALL");
        const preferred =
          data.analyses?.[0]?.values?.find((v: { parameterCode: string }) => v.parameterCode === "IQA")
            ?.parameterCode ||
          data.analyses?.[0]?.values?.[0]?.parameterCode ||
          "";
        setSelectedParamCode(preferred);
      })
      .catch(() => {
        if (!cancelled) setPointDetail(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingPoint(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selection]);

  const activeAnalysis = useMemo(() => {
    if (!pointDetail?.analyses?.length) return null;
    return (
      pointDetail.analyses.find((a) => a.id === selectedAnalysisId) ||
      pointDetail.analyses[0]
    );
  }, [pointDetail, selectedAnalysisId]);

  const categoriesInAnalysis = useMemo(() => {
    if (!activeAnalysis) return [];
    return Array.from(new Set(activeAnalysis.values.map((v) => v.category)));
  }, [activeAnalysis]);

  const filteredValues = useMemo(() => {
    if (!activeAnalysis) return [];
    if (selectedCategory === "ALL") return activeAnalysis.values;
    return activeAnalysis.values.filter((v) => v.category === selectedCategory);
  }, [activeAnalysis, selectedCategory]);

  const detectiveHypotheses = useMemo(() => {
    if (!activeAnalysis || !pointDetail) return [];
    return analyzeWaterSignature(activeAnalysis, pointDetail.municipality);
  }, [activeAnalysis, pointDetail]);

  const availableParams = useMemo(() => {
    if (!pointDetail) return [];
    const seen = new Map<
      string,
      { code: string; name: string; unit: string; min: number | null; max: number | null }
    >();
    for (const a of pointDetail.analyses) {
      for (const v of a.values) {
        if (!seen.has(v.parameterCode)) {
          seen.set(v.parameterCode, {
            code: v.parameterCode,
            name: v.parameterName,
            unit: v.unit,
            min: v.minAcceptable,
            max: v.maxAcceptable,
          });
        }
      }
    }
    return Array.from(seen.values());
  }, [pointDetail]);

  const activeParamMeta = availableParams.find((p) => p.code === selectedParamCode);

  const chartData = useMemo(() => {
    if (!pointDetail || !selectedParamCode) return [];
    return [...pointDetail.analyses]
      .reverse()
      .map((a) => {
        const match = a.values.find((v) => v.parameterCode === selectedParamCode);
        return {
          date: formatDateBR(a.collectedAt),
          value: match ? match.value : null,
        };
      })
      .filter((d) => d.value !== null);
  }, [pointDetail, selectedParamCode]);

  if (!selection) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
      <div
        className="absolute inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-xl bg-white h-full overflow-y-auto shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Top Bar */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-slate-200 px-5 py-4 flex items-start justify-between gap-3">
          {selection.type === "point" && (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#0B4F6C]/10 text-[#0B4F6C]">
                  {selection.point.code}
                </span>
                <WaterStatusBadge status={selection.point.latestStatus} />
                <span className="text-xs font-medium text-slate-500">
                  Fonte: {selection.point.source}
                </span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 leading-snug">
                {selection.point.name}
              </h2>
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#01BAEF]" />
                {selection.point.municipalityName} • {selection.point.riverStretch}
              </p>
              {selection.point.municipalityIsProvisional && (
                <div className="pt-1">
                  <ProvisionalBadge note={selection.point.municipalityProvisionalNote} />
                </div>
              )}
            </div>
          )}

          {selection.type === "municipality" && (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#0B4F6C]/10 text-[#0B4F6C]">
                  IBGE {selection.municipality.ibgeCode}
                </span>
                {selection.municipality.latestWaterStatus && (
                  <WaterStatusBadge status={selection.municipality.latestWaterStatus} />
                )}
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                {selection.municipality.name} — RN
              </h2>
              <p className="text-xs text-slate-500">
                População estimada:{" "}
                <strong>{selection.municipality.population.toLocaleString("pt-BR")}</strong> hab.
              </p>
              {selection.municipality.isProvisional && (
                <div className="pt-1">
                  <ProvisionalBadge note={selection.municipality.provisionalNote} />
                </div>
              )}
            </div>
          )}

          {selection.type === "complaint" && (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-purple-100 text-purple-800">
                  {selection.complaint.protocol}
                </span>
                <ComplaintStatusBadge status={selection.complaint.status} />
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                {selection.complaint.category}
              </h2>
              <p className="text-xs text-slate-500">
                {selection.complaint.municipalityName} • Registrada em{" "}
                {formatDateTimeBR(selection.complaint.createdAt)}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Fechar painel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-6 flex-1">
          {/* POINT DETAILS */}
          {selection.type === "point" && (
            <>
              {loadingPoint ? (
                <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-[#0B4F6C]" />
                  <span className="text-sm">Carregando laudos históricos...</span>
                </div>
              ) : pointDetail ? (
                <>
                  {pointDetail.point.description && (
                    <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                      {pointDetail.point.description}
                    </p>
                  )}

                  {/* Detetive Hídrico: Assinatura Química & Hipóteses Investigativas */}
                  {detectiveHypotheses.length > 0 && (
                    <section className="rounded-xl border border-[#AAD6E5] bg-[#EEF7FA]/70 p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#0B4F6C] flex items-center gap-1.5">
                          <Microscope className="w-4 h-4" />
                          Detetive Hídrico — Hipóteses para o CBH-CM
                        </h3>
                        <span className="text-[10px] font-semibold text-slate-500">
                          Apoio à investigação
                        </span>
                      </div>
                      <div className="space-y-2">
                        {detectiveHypotheses.map((h) => {
                          const border =
                            h.severity === "critico"
                              ? "border-red-200 bg-red-50/90"
                              : h.severity === "atencao"
                                ? "border-amber-200 bg-amber-50/90"
                                : h.severity === "positivo"
                                  ? "border-emerald-200 bg-emerald-50/90"
                                  : "border-sky-200 bg-white";
                          return (
                            <div
                              key={h.id}
                              className={`rounded-lg border p-3 text-xs space-y-1 ${border}`}
                            >
                              <p className="font-bold text-slate-900">{h.title}</p>
                              <p className="text-slate-700 leading-snug">
                                <strong>Evidência:</strong> {h.evidence}
                              </p>
                              <p className="text-slate-600 leading-snug">
                                <strong>Ação sugerida:</strong> {h.recommendation}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Measured Parameters Table with Campaign & Category Filter */}
                  <section className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <Droplets className="w-4 h-4 text-[#0B4F6C]" />
                        Laudo Laboratorial (CONAMA 357/2005)
                      </h3>
                      {pointDetail.analyses.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <select
                            aria-label="Selecionar data da coleta"
                            value={activeAnalysis?.id || ""}
                            onChange={(e) => setSelectedAnalysisId(e.target.value)}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                          >
                            {pointDetail.analyses.map((a, idx) => (
                              <option key={a.id} value={a.id}>
                                {formatDateBR(a.collectedAt)}
                                {idx === 0 ? " (Mais recente)" : ""}
                                {a.collectedAt.startsWith("2016-09") ? " — Tabela 3-5" : ""}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    {categoriesInAnalysis.length > 1 && (
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedCategory("ALL")}
                          className={`px-2 py-1 rounded-md text-[11px] font-semibold transition ${
                            selectedCategory === "ALL"
                              ? "bg-[#0B4F6C] text-white"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          Todos ({activeAnalysis?.values.length || 0})
                        </button>
                        {categoriesInAnalysis.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-2 py-1 rounded-md text-[11px] font-semibold transition ${
                              selectedCategory === cat
                                ? "bg-[#0B4F6C] text-white"
                                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    )}

                    {activeAnalysis ? (
                      <div className="border border-slate-200 rounded-xl overflow-hidden">
                        <div className="max-h-96 overflow-y-auto">
                          <table className="w-full text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 uppercase sticky top-0">
                              <tr>
                                <th className="text-left px-3 py-2 font-semibold">Parâmetro</th>
                                <th className="text-right px-2.5 py-2 font-semibold">Medido</th>
                                <th className="text-right px-2.5 py-2 font-semibold">VLP*</th>
                                <th className="text-right px-3 py-2 font-semibold">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {filteredValues.map((v) => (
                                <tr key={v.id} className="hover:bg-slate-50/70">
                                  <td className="px-3 py-2 font-medium text-slate-800">
                                    <div>{v.parameterName}</div>
                                    <div className="text-[10px] text-slate-400">{v.unit}</div>
                                  </td>
                                  <td className="px-2.5 py-2 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                    {formatMeasuredValue(v)}
                                  </td>
                                  <td className="px-2.5 py-2 text-right text-[11px] text-slate-500 max-w-[140px]">
                                    {formatLimitText(v)}
                                  </td>
                                  <td className="px-3 py-2 text-right">
                                    {v.criticalRule === "INFO" ? (
                                      <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                        Info
                                      </span>
                                    ) : (
                                      <WaterStatusBadge status={v.status} size="xs" />
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="bg-slate-50 px-3 py-2 text-[10px] text-slate-500 border-t border-slate-200 space-y-1">
                          <p>
                            *VLP: Resolução CONAMA Nº 357/2005 (¹Águas doces; ²Salobras; ³Salinas;
                            ⁺Lênticos; ⁺⁺Intermediários; ⁺⁺⁺Lóticos). &lt; LD = abaixo do limite de detecção.
                          </p>
                          {activeAnalysis.notes && (
                            <p className="text-slate-700">
                              <strong>Nota técnica:</strong> {activeAnalysis.notes}
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">
                        Nenhuma análise registrada para este ponto ainda.
                      </p>
                    )}
                  </section>

                  {/* Historical Evolution Chart */}
                  {availableParams.length > 0 && (
                    <section className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                          <Activity className="w-4 h-4 text-[#01BAEF]" />
                          Evolução Histórica ({pointDetail.analyses.length} coletas)
                        </h3>
                        <select
                          value={selectedParamCode}
                          onChange={(e) => setSelectedParamCode(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-[#0B4F6C] focus:outline-none"
                        >
                          {availableParams.map((p) => (
                            <option key={p.code} value={p.code}>
                              {p.name} ({p.unit})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="h-52 w-full rounded-xl border border-slate-200 bg-slate-50/40 p-3">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={chartData}>
                            <defs>
                              <linearGradient id="waterFill" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#01BAEF" stopOpacity={0.35} />
                                <stop offset="95%" stopColor="#01BAEF" stopOpacity={0.02} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                            <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} />
                            <YAxis tick={{ fontSize: 11, fill: "#64748B" }} width={46} />
                            <Tooltip
                              contentStyle={{
                                borderRadius: 10,
                                border: "1px solid #E2E8F0",
                                fontSize: 12,
                              }}
                            />
                            {activeParamMeta?.max != null && (
                              <ReferenceLine
                                y={activeParamMeta.max}
                                stroke="#EF4444"
                                strokeDasharray="4 4"
                                label={{
                                  value: `Máx ${activeParamMeta.max}`,
                                  position: "insideTopRight",
                                  fill: "#EF4444",
                                  fontSize: 10,
                                }}
                              />
                            )}
                            {activeParamMeta?.min != null && (
                              <ReferenceLine
                                y={activeParamMeta.min}
                                stroke="#F59E0B"
                                strokeDasharray="4 4"
                                label={{
                                  value: `Mín ${activeParamMeta.min}`,
                                  position: "insideBottomRight",
                                  fill: "#D97706",
                                  fontSize: 10,
                                }}
                              />
                            )}
                            <Area
                              type="monotone"
                              dataKey="value"
                              name={activeParamMeta?.name || "Valor"}
                              stroke="#0B4F6C"
                              strokeWidth={2.5}
                              fill="url(#waterFill)"
                              dot={{ r: 4, fill: "#0B4F6C" }}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </section>
                  )}

                  {/* Quick Municipal Sanitation Correlation */}
                  <section className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-[#0B4F6C]" />
                        Correlação com Saneamento — {pointDetail.municipality.name}
                      </h3>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="bg-white rounded-lg border border-slate-200 p-3">
                        <span className="text-slate-500 block">
                          Rede Coletora (SINISA 2024)
                        </span>
                        <span className="text-xl font-bold text-[#0B4F6C] tabular-nums">
                          {formatNumberBR(
                            pointDetail.municipality.sinisa2024AtendimentoRedePct
                          )}
                          %
                        </span>
                      </div>
                      <div className="bg-white rounded-lg border border-slate-200 p-3">
                        <span className="text-slate-500 block">
                          Esgoto Tratado (SINISA 2024)
                        </span>
                        <span className="text-xl font-bold text-emerald-700 tabular-nums">
                          {formatNumberBR(pointDetail.municipality.sinisa2024EsgotoTratadoPct)}%
                        </span>
                      </div>
                      <div className="bg-white rounded-lg border border-slate-200 p-3">
                        <span className="text-slate-500 block">
                          Rede Geral/Fossa Ligada (Censo 22)
                        </span>
                        <span className="text-lg font-bold text-slate-800 tabular-nums">
                          {formatNumberBR(pointDetail.municipality.censo2022RedeGeralPct)}%
                        </span>
                      </div>
                      <div className="bg-white rounded-lg border border-slate-200 p-3">
                        <span className="text-slate-500 block">
                          Soluções Precárias (Censo 22)
                        </span>
                        <span className="text-lg font-bold text-red-600 tabular-nums">
                          {formatNumberBR(pointDetail.municipality.censo2022PrecariaPct)}%
                        </span>
                      </div>
                    </div>
                  </section>
                </>
              ) : (
                <p className="text-sm text-red-600">
                  Não foi possível carregar os detalhes deste ponto.
                </p>
              )}
            </>
          )}

          {/* MUNICIPALITY DETAILS */}
          {selection.type === "municipality" && (
            <>
              {/* Censo 2022 */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Esgotamento Sanitário — Censo IBGE 2022
                </h3>
                <div className="w-full h-4 rounded-full overflow-hidden flex bg-slate-100 border border-slate-200">
                  <div
                    style={{ width: `${selection.municipality.censo2022RedeGeralPct}%` }}
                    className="bg-[#0B4F6C]"
                    title="Rede geral / fossa ligada"
                  />
                  <div
                    style={{ width: `${selection.municipality.censo2022FossaSepticaPct}%` }}
                    className="bg-[#01BAEF]"
                    title="Fossa séptica não ligada"
                  />
                  <div
                    style={{ width: `${selection.municipality.censo2022PrecariaPct}%` }}
                    className="bg-amber-500"
                    title="Soluções precárias / sem banheiro"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-lg border border-slate-200 p-3 bg-white">
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <span className="w-2 h-2 rounded-full bg-[#0B4F6C]" />
                      Rede Geral / Ligada
                    </span>
                    <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                      {formatNumberBR(selection.municipality.censo2022RedeGeralPct)}%
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 bg-white">
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <span className="w-2 h-2 rounded-full bg-[#01BAEF]" />
                      Fossa Séptica
                    </span>
                    <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                      {formatNumberBR(selection.municipality.censo2022FossaSepticaPct)}%
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 bg-white">
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      Precárias / S/ Banh.
                    </span>
                    <p className="mt-1 text-lg font-bold text-red-600 tabular-nums">
                      {formatNumberBR(selection.municipality.censo2022PrecariaPct)}%
                    </p>
                  </div>
                </div>
              </section>

              {/* SINISA 2024 */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Indicadores Operacionais — SINISA 2024
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 p-4 bg-[#F8FAFC]">
                    <p className="text-xs text-slate-500">
                      População atendida por rede coletora
                    </p>
                    <p className="mt-1 text-2xl font-bold text-[#0B4F6C] tabular-nums">
                      {formatNumberBR(selection.municipality.sinisa2024AtendimentoRedePct)}%
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4 bg-[#F8FAFC]">
                    <p className="text-xs text-slate-500">Esgoto gerado tratado</p>
                    <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
                      {formatNumberBR(selection.municipality.sinisa2024EsgotoTratadoPct)}%
                    </p>
                  </div>
                </div>
              </section>

              {/* Points in this Municipality */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900">
                  Pontos de Monitoramento neste Município
                </h3>
                {allPoints.filter((p) => p.municipalityId === selection.municipality.id)
                  .length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    Nenhum ponto de coleta cadastrado diretamente neste município ainda.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {allPoints
                      .filter((p) => p.municipalityId === selection.municipality.id)
                      .map((pt) => (
                        <button
                          key={pt.id}
                          type="button"
                          onClick={() => onSelectPoint(pt)}
                          className="w-full text-left rounded-xl border border-slate-200 p-3 hover:border-[#0B4F6C] hover:bg-slate-50 transition flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {pt.code} — {pt.name}
                            </p>
                            <p className="text-xs text-slate-500">{pt.riverStretch}</p>
                          </div>
                          <WaterStatusBadge status={pt.latestStatus} size="xs" />
                        </button>
                      ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* RESTRICTED ANONYMOUS REPORT DETAILS (AUTH ONLY — ZERO PII) */}
          {selection.type === "complaint" && (
            <>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs text-emerald-950 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                <span>
                  <strong>Relato 100% Anônimo (Visualização Técnica Restrita):</strong>{" "}
                  nenhum dado pessoal do cidadão foi coletado. A camada de relatos no mapa
                  aparece somente para usuários autenticados do CBH-CM.
                </span>
              </div>

              {selection.complaint.photoUrl && (
                <div className="rounded-xl overflow-hidden border border-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selection.complaint.photoUrl}
                    alt="Registro fotográfico da ocorrência"
                    className="w-full max-h-60 object-cover"
                  />
                </div>
              )}

              <section className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Relato da Ocorrência
                </h3>
                <p className="text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-3.5 leading-relaxed">
                  {selection.complaint.description}
                </p>
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0B4F6C]" />
                  Lat {selection.complaint.lat.toFixed(5)}, Lng{" "}
                  {selection.complaint.lng.toFixed(5)}
                  {selection.complaint.locationNote
                    ? ` • ${selection.complaint.locationNote}`
                    : ""}
                </p>
              </section>

              {selection.complaint.technicalOpinion && (
                <section className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Parecer Técnico
                  </h3>
                  <p className="text-sm text-slate-700">
                    {selection.complaint.technicalOpinion}
                  </p>
                </section>
              )}

              {selection.complaint.actionTaken && (
                <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3">
                  <FileCheck2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-emerald-900 space-y-1">
                    <p className="font-bold text-sm">
                      Providência Encaminhada (+{selection.complaint.communityPoints} pts
                      comunitários)
                    </p>
                    <p>{selection.complaint.actionTaken}</p>
                  </div>
                </section>
              )}

              <Link
                href={`/admin?tab=denuncias&protocol=${selection.complaint.protocol}`}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B4F6C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094159] transition-colors"
              >
                <ShieldAlert className="w-4 h-4 text-[#01BAEF]" />
                Moderar na Fila Técnica
                <ExternalLink className="w-4 h-4" />
              </Link>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
