"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import {
  Plus,
  Trash2,
  Edit3,
  FlaskConical,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
} from "lucide-react";
import type {
  LabAnalysisDTO,
  MonitoringPointDTO,
  MunicipalityDTO,
  ParameterTypeDTO,
} from "@/services/dataRepository/types";
import { APP_CONFIG } from "@/config/app";
import { WaterStatusBadge } from "@/components/ui/Badges";
import { formatDateBR, formatLimitText, formatMeasuredValue } from "@/lib/utils";

const MiniPickerMap = dynamic(() => import("@/components/map/MiniPickerMap"), {
  ssr: false,
  loading: () => (
    <div className="h-52 rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center text-xs text-slate-500">
      Carregando mapa...
    </div>
  ),
});

interface PointsAnalysesTabProps {
  municipalities: MunicipalityDTO[];
  points: MonitoringPointDTO[];
  analyses: LabAnalysisDTO[];
  parameters: ParameterTypeDTO[];
  onRefresh: () => Promise<void>;
}

export function PointsAnalysesTab({
  municipalities,
  points,
  analyses,
  parameters,
  onRefresh,
}: PointsAnalysesTabProps) {
  const [subView, setSubView] = useState<"analyses" | "points">("analyses");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // New Analysis Form state
  const activeParams = parameters.filter((p) => p.isActive);
  const [analysisPointId, setAnalysisPointId] = useState(points[0]?.id || "");
  const [collectedAt, setCollectedAt] = useState(new Date().toISOString().slice(0, 10));
  const [laboratory, setLaboratory] = useState("Laboratório IGARN/IDEMA");
  const [analysisSource, setAnalysisSource] = useState<string>("IGARN");
  const [analysisNotes, setAnalysisNotes] = useState("");
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [savingAnalysis, setSavingAnalysis] = useState(false);

  // Filter analyses
  const [filterPointId, setFilterPointId] = useState("ALL");

  // Point Modal / Form state
  const [showPointModal, setShowPointModal] = useState(false);
  const [editingPoint, setEditingPoint] = useState<MonitoringPointDTO | null>(null);
  const [ptCode, setPtCode] = useState("");
  const [ptName, setPtName] = useState("");
  const [ptRiver, setPtRiver] = useState("Rio Ceará-Mirim");
  const [ptMunicipalityId, setPtMunicipalityId] = useState(municipalities[0]?.id || "");
  const [ptSource, setPtSource] = useState<string>("IGARN");
  const [ptLat, setPtLat] = useState<number>(-5.634);
  const [ptLng, setPtLng] = useState<number>(-35.425);
  const [ptDescription, setPtDescription] = useState("");
  const [savingPoint, setSavingPoint] = useState(false);

  const openNewPointModal = () => {
    setEditingPoint(null);
    const nextNum = points.length + 1;
    setPtCode(`CM-${String(nextNum).padStart(2, "0")}`);
    setPtName("");
    setPtRiver("Rio Ceará-Mirim");
    const defaultM = municipalities.find((m) => m.slug === "ceara-mirim") || municipalities[0];
    setPtMunicipalityId(defaultM?.id || "");
    setPtLat(defaultM?.lat ?? -5.634);
    setPtLng(defaultM?.lng ?? -35.425);
    setPtSource("IGARN");
    setPtDescription("");
    setShowPointModal(true);
  };

  const openEditPointModal = (pt: MonitoringPointDTO) => {
    setEditingPoint(pt);
    setPtCode(pt.code);
    setPtName(pt.name);
    setPtRiver(pt.riverStretch);
    setPtMunicipalityId(pt.municipalityId);
    setPtLat(pt.lat);
    setPtLng(pt.lng);
    setPtSource(pt.source);
    setPtDescription(pt.description || "");
    setShowPointModal(true);
  };

  const handleSavePoint = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPoint(true);
    setFeedback(null);
    try {
      const url = editingPoint ? `/api/points/${editingPoint.id}` : "/api/points";
      const method = editingPoint ? "PATCH" : "POST";
      const payload = editingPoint
        ? {
            name: ptName,
            riverStretch: ptRiver,
            municipalityId: ptMunicipalityId,
            lat: Number(ptLat),
            lng: Number(ptLng),
            source: ptSource,
            description: ptDescription,
          }
        : {
            code: ptCode,
            name: ptName,
            riverStretch: ptRiver,
            municipalityId: ptMunicipalityId,
            lat: Number(ptLat),
            lng: Number(ptLng),
            source: ptSource,
            description: ptDescription,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", msg: data.error || "Erro ao salvar ponto." });
        return;
      }
      setShowPointModal(false);
      setFeedback({
        type: "ok",
        msg: editingPoint
          ? "Ponto de monitoramento atualizado com sucesso."
          : "Novo ponto de monitoramento cadastrado.",
      });
      await onRefresh();
    } catch {
      setFeedback({ type: "err", msg: "Erro de comunicação ao salvar ponto." });
    } finally {
      setSavingPoint(false);
    }
  };

  const handleDeletePoint = async (pt: MonitoringPointDTO) => {
    if (!confirm(`Deseja excluir o ponto ${pt.code} (${pt.name}) e suas análises?`)) return;
    const res = await fetch(`/api/points/${pt.id}`, { method: "DELETE" });
    if (res.ok) {
      setFeedback({ type: "ok", msg: `Ponto ${pt.code} removido.` });
      await onRefresh();
    } else {
      const data = await res.json();
      setFeedback({ type: "err", msg: data.error || "Erro ao excluir ponto." });
    }
  };

  const handleSaveAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const measurements = activeParams
      .map((p) => {
        const raw = (paramValues[p.id] || "").trim();
        if (!raw) return null;
        if (raw.toUpperCase() === "< LD" || raw.toUpperCase() === "<LD") {
          return { parameterTypeId: p.id, value: 0, displayValue: "< LD" };
        }
        if (raw.startsWith(">")) {
          const num = Number(raw.replace(">", "").replace(/\./g, "").replace(",", ".").trim());
          return Number.isNaN(num)
            ? null
            : { parameterTypeId: p.id, value: num, displayValue: raw };
        }
        const num = Number(raw.replace(",", "."));
        return Number.isNaN(num) ? null : { parameterTypeId: p.id, value: num };
      })
      .filter(
        (x): x is { parameterTypeId: string; value: number; displayValue?: string } =>
          x !== null
      );

    if (measurements.length === 0) {
      setFeedback({
        type: "err",
        msg: "Preencha pelo menos um parâmetro laboratorial numérico.",
      });
      return;
    }

    setSavingAnalysis(true);
    try {
      const res = await fetch("/api/analyses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monitoringPointId: analysisPointId || points[0]?.id,
          collectedAt,
          laboratory,
          source: analysisSource,
          notes: analysisNotes,
          measurements,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", msg: data.error || "Erro ao lançar análise." });
        return;
      }
      setParamValues({});
      setAnalysisNotes("");
      setFeedback({
        type: "ok",
        msg: `Análise registrada com status automático: ${data.analysis.computedStatus}.`,
      });
      await onRefresh();
    } catch {
      setFeedback({ type: "err", msg: "Erro ao registrar análise laboratorial." });
    } finally {
      setSavingAnalysis(false);
    }
  };

  const handleDeleteAnalysis = async (id: string) => {
    if (!confirm("Remover esta análise laboratorial?")) return;
    const res = await fetch(`/api/analyses/${id}`, { method: "DELETE" });
    if (res.ok) {
      setFeedback({ type: "ok", msg: "Análise removida." });
      await onRefresh();
    }
  };

  const visibleAnalyses =
    filterPointId === "ALL"
      ? analyses
      : analyses.filter((a) => a.monitoringPointId === filterPointId);

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-xs">
          <button
            type="button"
            onClick={() => setSubView("analyses")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition ${
              subView === "analyses"
                ? "bg-[#0B4F6C] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Análises Laboratoriais ({analyses.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView("points")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition ${
              subView === "points"
                ? "bg-[#0B4F6C] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            Pontos de Monitoramento ({points.length})
          </button>
        </div>

        <button
          type="button"
          onClick={openNewPointModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F6C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#094159] transition"
        >
          <Plus className="w-4 h-4" />
          Novo Ponto de Coleta
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center gap-2 ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {subView === "analyses" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Dynamic Analysis Form */}
          <form onSubmit={handleSaveAnalysis} className="civic-card p-5 space-y-4 lg:col-span-1 h-fit">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Lançar Nova Análise Laboratorial
              </h3>
              <p className="text-xs text-slate-500">
                Campos gerados dinamicamente pelo catálogo de parâmetros ativos.
              </p>
            </div>

            <div>
              <label className="civic-label">Ponto de Monitoramento</label>
              <select
                value={analysisPointId || points[0]?.id || ""}
                onChange={(e) => setAnalysisPointId(e.target.value)}
                className="civic-input text-xs"
              >
                {points.map((pt) => (
                  <option key={pt.id} value={pt.id}>
                    {pt.code} — {pt.name} ({pt.municipalityName})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="civic-label">Data da Coleta</label>
                <input
                  type="date"
                  required
                  value={collectedAt}
                  onChange={(e) => setCollectedAt(e.target.value)}
                  className="civic-input text-xs"
                />
              </div>
              <div>
                <label className="civic-label">Fonte</label>
                <select
                  value={analysisSource}
                  onChange={(e) => setAnalysisSource(e.target.value)}
                  className="civic-input text-xs"
                >
                  {APP_CONFIG.monitoringSources.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="civic-label">Laboratório Responsável</label>
              <input
                type="text"
                value={laboratory}
                onChange={(e) => setLaboratory(e.target.value)}
                className="civic-input text-xs"
              />
            </div>

            {/* Dynamic Parameters Inputs grouped by category */}
            <div className="space-y-3 pt-2 border-t border-slate-100 max-h-[380px] overflow-y-auto pr-1">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#0B4F6C]">
                  Parâmetros Ativos ({activeParams.length})
                </p>
                <span className="text-[10px] text-slate-400">Aceita número ou &lt; LD</span>
              </div>
              {Array.from(new Set(activeParams.map((p) => p.category))).map((cat) => (
                <div key={cat} className="space-y-2 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {cat}
                  </p>
                  {activeParams
                    .filter((p) => p.category === cat)
                    .map((param) => (
                      <div key={param.id} className="space-y-0.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <label className="font-semibold text-slate-700 truncate">
                            {param.name} ({param.unit})
                          </label>
                          <span className="text-[10px] text-slate-400 truncate max-w-[130px]" title={formatLimitText(param)}>
                            {formatLimitText(param)}
                          </span>
                        </div>
                        <input
                          type="text"
                          value={paramValues[param.id] || ""}
                          onChange={(e) =>
                            setParamValues((prev) => ({
                              ...prev,
                              [param.id]: e.target.value,
                            }))
                          }
                          placeholder={
                            param.category === "Metais / Toxidez"
                              ? "Ex.: < LD ou valor"
                              : `Valor em ${param.unit}`
                          }
                          className="civic-input py-1 text-xs"
                        />
                      </div>
                    ))}
                </div>
              ))}
            </div>

            <div>
              <label className="civic-label">Observações Técnicas</label>
              <textarea
                rows={2}
                value={analysisNotes}
                onChange={(e) => setAnalysisNotes(e.target.value)}
                placeholder="Condições climáticas, vazão ou observações do laudo..."
                className="civic-input text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={savingAnalysis}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B4F6C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#094159] disabled:opacity-60 transition"
            >
              {savingAnalysis ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FlaskConical className="w-4 h-4 text-[#01BAEF]" />
              )}
              Registrar Análise e Calcular Status
            </button>
          </form>

          {/* Analyses History Table */}
          <div className="civic-card overflow-hidden lg:col-span-2">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Histórico de Análises Registradas
              </h3>
              <select
                value={filterPointId}
                onChange={(e) => setFilterPointId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="ALL">Todos os pontos</option>
                {points.map((pt) => (
                  <option key={pt.id} value={pt.id}>
                    {pt.code} — {pt.municipalityName}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto max-h-[640px]">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase sticky top-0">
                  <tr>
                    <th className="text-left px-3 py-2.5">Data</th>
                    <th className="text-left px-3 py-2.5">Ponto / Município</th>
                    <th className="text-left px-3 py-2.5">Medições</th>
                    <th className="text-left px-3 py-2.5">Status</th>
                    <th className="text-right px-3 py-2.5">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleAnalyses.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 whitespace-nowrap font-medium text-slate-800">
                        {formatDateBR(a.collectedAt)}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900">
                          {a.monitoringPointCode} — {a.monitoringPointName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {a.municipalityName} • {a.source}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {a.values.slice(0, 6).map((v) => (
                            <span
                              key={v.id}
                              className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700"
                            >
                              <strong>{v.parameterCode}:</strong> {formatMeasuredValue(v)}
                            </span>
                          ))}
                          {a.values.length > 6 && (
                            <span className="inline-flex items-center rounded bg-[#EEF7FA] px-1.5 py-0.5 text-[10px] font-semibold text-[#0B4F6C]">
                              +{a.values.length - 6} parâmetros
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <WaterStatusBadge status={a.computedStatus} size="xs" />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteAnalysis(a.id)}
                          title="Excluir análise"
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Monitoring Points Table */
        <div className="civic-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="text-left px-4 py-3">Código / Nome</th>
                  <th className="text-left px-3 py-3">Município</th>
                  <th className="text-left px-3 py-3">Rio / Trecho</th>
                  <th className="text-left px-3 py-3">Coordenadas</th>
                  <th className="text-left px-3 py-3">Fonte</th>
                  <th className="text-left px-3 py-3">Último Status</th>
                  <th className="text-right px-4 py-3">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {points.map((pt) => (
                  <tr key={pt.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">
                        {pt.code} — {pt.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {pt.analysesCount} laudo(s)
                      </p>
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-700">
                      {pt.municipalityName}
                    </td>
                    <td className="px-3 py-3 text-slate-600">{pt.riverStretch}</td>
                    <td className="px-3 py-3 font-mono text-[11px] text-slate-500">
                      {pt.lat.toFixed(4)}, {pt.lng.toFixed(4)}
                    </td>
                    <td className="px-3 py-3 font-semibold text-[#0B4F6C]">{pt.source}</td>
                    <td className="px-3 py-3">
                      <WaterStatusBadge status={pt.latestStatus} size="xs" />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => openEditPointModal(pt)}
                        className="p-1.5 rounded text-slate-500 hover:text-[#0B4F6C] hover:bg-slate-100"
                        title="Editar ponto"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePoint(pt)}
                        className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-red-50"
                        title="Excluir ponto"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Create / Edit Monitoring Point */}
      {showPointModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <form
            onSubmit={handleSavePoint}
            className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingPoint
                  ? `Editar Ponto ${editingPoint.code}`
                  : "Cadastrar Ponto de Monitoramento"}
              </h3>
              <button
                type="button"
                onClick={() => setShowPointModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="civic-label">Código *</label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingPoint)}
                  value={ptCode}
                  onChange={(e) => setPtCode(e.target.value.toUpperCase())}
                  placeholder="CM-17"
                  className="civic-input text-xs font-mono disabled:bg-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="civic-label">Nome do Ponto *</label>
                <input
                  type="text"
                  required
                  value={ptName}
                  onChange={(e) => setPtName(e.target.value)}
                  placeholder="Ex.: Ponte sobre o Rio Ceará-Mirim"
                  className="civic-input text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="civic-label">Município *</label>
                <select
                  value={ptMunicipalityId}
                  onChange={(e) => {
                    setPtMunicipalityId(e.target.value);
                    const found = municipalities.find((m) => m.id === e.target.value);
                    if (found && !editingPoint) {
                      setPtLat(found.lat);
                      setPtLng(found.lng);
                    }
                  }}
                  className="civic-input text-xs"
                >
                  {municipalities.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="civic-label">Rio / Trecho *</label>
                <input
                  type="text"
                  required
                  value={ptRiver}
                  onChange={(e) => setPtRiver(e.target.value)}
                  className="civic-input text-xs"
                />
              </div>
              <div>
                <label className="civic-label">Fonte *</label>
                <select
                  value={ptSource}
                  onChange={(e) => setPtSource(e.target.value)}
                  className="civic-input text-xs"
                >
                  {APP_CONFIG.monitoringSources.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="civic-label">
                Clique no mapa para definir Latitude / Longitude (dentro da bacia)
              </label>
              <MiniPickerMap
                lat={ptLat}
                lng={ptLng}
                heightClass="h-52"
                onSelect={(la, ln) => {
                  setPtLat(la);
                  setPtLng(ln);
                }}
              />
              <div className="grid grid-cols-2 gap-3 mt-2">
                <input
                  type="number"
                  step="any"
                  required
                  value={ptLat}
                  onChange={(e) => setPtLat(Number(e.target.value))}
                  className="civic-input text-xs font-mono"
                  aria-label="Latitude"
                />
                <input
                  type="number"
                  step="any"
                  required
                  value={ptLng}
                  onChange={(e) => setPtLng(Number(e.target.value))}
                  className="civic-input text-xs font-mono"
                  aria-label="Longitude"
                />
              </div>
            </div>

            <div>
              <label className="civic-label">Descrição (Opcional)</label>
              <textarea
                rows={2}
                value={ptDescription}
                onChange={(e) => setPtDescription(e.target.value)}
                className="civic-input text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowPointModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingPoint}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F6C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094159] disabled:opacity-60"
              >
                {savingPoint && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Salvar Ponto
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
