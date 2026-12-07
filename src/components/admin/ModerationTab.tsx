"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Map,
  List,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  FileCheck2,
} from "lucide-react";
import {
  APP_CONFIG,
  COMPLAINT_STATUS_LABELS,
  type ComplaintStatus,
} from "@/config/app";
import type {
  MonitoringPointDTO,
  MunicipalityDTO,
  RestrictedComplaintDTO,
} from "@/services/dataRepository/types";
import { ComplaintStatusBadge } from "@/components/ui/Badges";
import { formatDateTimeBR } from "@/lib/utils";

const BasinMap = dynamic(() => import("@/components/map/BasinMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[460px] rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center text-xs text-slate-500">
      Carregando mapa restrito de relatos...
    </div>
  ),
});

interface ModerationTabProps {
  complaints: RestrictedComplaintDTO[];
  municipalities: MunicipalityDTO[];
  points: MonitoringPointDTO[];
  initialProtocol?: string | null;
  onRefresh: () => Promise<void>;
}

export function ModerationTab({
  complaints,
  municipalities,
  points,
  initialProtocol,
  onRefresh,
}: ModerationTabProps) {
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [municipalityFilter, setMunicipalityFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(() => {
    if (initialProtocol) {
      return (
        complaints.find((c) => c.protocol === initialProtocol)?.id ??
        complaints[0]?.id ??
        null
      );
    }
    return complaints[0]?.id ?? null;
  });

  const filtered = useMemo(() => {
    return complaints.filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (categoryFilter !== "ALL" && c.category !== categoryFilter) return false;
      if (municipalityFilter !== "ALL" && c.municipalityId !== municipalityFilter)
        return false;
      if (fromDate && c.createdAt.slice(0, 10) < fromDate) return false;
      if (toDate && c.createdAt.slice(0, 10) > toDate) return false;
      return true;
    });
  }, [complaints, statusFilter, categoryFilter, municipalityFilter, fromDate, toDate]);

  const selected =
    filtered.find((c) => c.id === selectedId) ||
    complaints.find((c) => c.id === selectedId) ||
    filtered[0] ||
    null;

  const [nextStatus, setNextStatus] = useState<ComplaintStatus>(
    selected?.status || "EM_ANALISE"
  );
  const [opinion, setOpinion] = useState(selected?.technicalOpinion || "");
  const [actionTaken, setActionTaken] = useState(selected?.actionTaken || "");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null
  );

  const selectComplaint = (c: RestrictedComplaintDTO) => {
    setSelectedId(c.id);
    setNextStatus(c.status);
    setOpinion(c.technicalOpinion || "");
    setActionTaken(c.actionTaken || "");
    setFeedback(null);
  };

  const handleModerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;

    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/complaints/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          technicalOpinion: opinion,
          actionTaken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", msg: data.error || "Erro ao moderar relato." });
        return;
      }
      setFeedback({
        type: "ok",
        msg:
          data.complaint.status === "ACAO_ENCAMINHADA"
            ? `Ação registrada! +${data.complaint.communityPoints} pontos comunitários creditados para ${data.complaint.municipalityName}.`
            : `Protocolo ${data.complaint.protocol} atualizado para ${
                COMPLAINT_STATUS_LABELS[data.complaint.status as ComplaintStatus]
              }.`,
      });
      await onRefresh();
    } catch {
      setFeedback({ type: "err", msg: "Erro ao comunicar com o servidor." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Privacy Banner + Controls */}
      <div className="civic-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-purple-900">
            <ShieldAlert className="w-4 h-4 text-purple-700" />
            <span>
              <strong>Módulo Restrito (Autenticado):</strong> Fila de moderação de relatos{" "}
              <strong>100% anônimos</strong> ({filtered.length} ocorrência(s) filtrada(s)).
            </span>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition ${
                viewMode === "list"
                  ? "bg-white text-[#0B4F6C] shadow-sm"
                  : "text-slate-600"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Lista + Moderação
            </button>
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition ${
                viewMode === "map"
                  ? "bg-white text-purple-800 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              <Map className="w-3.5 h-3.5" />
              Mapa Restrito
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="civic-input py-1.5 text-xs"
          >
            <option value="ALL">Todos os status</option>
            {Object.entries(COMPLAINT_STATUS_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="civic-input py-1.5 text-xs"
          >
            <option value="ALL">Todas categorias</option>
            {APP_CONFIG.complaintCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={municipalityFilter}
            onChange={(e) => setMunicipalityFilter(e.target.value)}
            className="civic-input py-1.5 text-xs"
          >
            <option value="ALL">Todos municípios</option>
            {municipalities.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="Data inicial"
            className="civic-input py-1.5 text-xs"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="Data final"
            className="civic-input py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Optional Integrated Restricted Map View */}
      {viewMode === "map" && (
        <div className="civic-card p-4 space-y-2">
          <p className="text-xs text-slate-500">
            Clique em qualquer losango de relato anônimo no mapa para abrir o painel de
            moderação.
          </p>
          <BasinMap
            municipalities={municipalities}
            points={points}
            complaints={filtered}
            showWaterLayer={true}
            showSanitationLayer={false}
            showComplaintsLayer={true}
            sanitationMetric="sinisa2024AtendimentoRedePct"
            initialMapView="basin"
            selectedComplaintId={selected?.id}
            onSelectPoint={() => {}}
            onSelectMunicipality={() => {}}
            onSelectComplaint={(c) => {
              selectComplaint(c);
              setViewMode("list");
            }}
          />
        </div>
      )}

      {/* Split List + Moderation Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Queue List */}
        <div className="civic-card lg:col-span-5 overflow-hidden flex flex-col max-h-[680px]">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-700">
            Fila de Ocorrências Anônimas ({filtered.length})
          </div>
          <div className="divide-y divide-slate-100 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                Nenhum relato corresponde aos filtros selecionados.
              </p>
            ) : (
              filtered.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => selectComplaint(c)}
                  className={`w-full text-left p-4 transition space-y-1.5 ${
                    selected?.id === c.id
                      ? "bg-[#EEF7FA] border-l-4 border-[#0B4F6C]"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#0B4F6C]">
                      {c.protocol}
                    </span>
                    <ComplaintStatusBadge status={c.status} />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{c.category}</p>
                  <p className="text-xs text-slate-600 line-clamp-2">{c.description}</p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                    <span>{c.municipalityName}</span>
                    <span>{formatDateTimeBR(c.createdAt)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Selected Complaint Moderation Detail */}
        <div className="civic-card lg:col-span-7 p-5 space-y-5">
          {!selected ? (
            <p className="text-sm text-slate-500 py-12 text-center">
              Selecione um relato na fila para inspecionar e moderar.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-mono font-extrabold text-[#0B4F6C]">
                      {selected.protocol}
                    </h3>
                    <ComplaintStatusBadge status={selected.status} />
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">
                    {selected.category} — {selected.municipalityName}
                  </p>
                </div>
                <span className="text-xs text-slate-500">
                  Recebido em {formatDateTimeBR(selected.createdAt)}
                </span>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  <strong>Relato 100% Anônimo:</strong> nenhum dado pessoal do cidadão foi
                  coletado, garantindo proteção total contra retaliações.
                </span>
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

              {selected.photoUrl && (
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selected.photoUrl}
                    alt="Registro fotográfico da ocorrência"
                    className="w-full max-h-60 object-cover"
                  />
                </div>
              )}

              {/* Description + Coordinates */}
              <div className="space-y-2">
                <p className="text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-3.5 leading-relaxed">
                  {selected.description}
                </p>
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0B4F6C]" />
                  Coordenadas: <strong>{selected.lat.toFixed(5)}</strong>,{" "}
                  <strong>{selected.lng.toFixed(5)}</strong>
                  {selected.locationNote ? ` • ${selected.locationNote}` : ""}
                </p>
              </div>

              {/* Official Action Taken if present */}
              {selected.actionTaken && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 flex items-start gap-3 text-xs text-emerald-900">
                  <FileCheck2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">
                      Providência Encaminhada (+{selected.communityPoints} pts comunitários)
                    </p>
                    <p className="mt-0.5">{selected.actionTaken}</p>
                  </div>
                </div>
              )}

              {/* Moderation Action Form */}
              <form
                onSubmit={handleModerate}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
              >
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Decisão Técnica &amp; Devolutiva de Impacto
                </h4>

                <div>
                  <label className="civic-label">Novo Status</label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as ComplaintStatus)}
                    className="civic-input text-xs"
                  >
                    <option value="RECEBIDA">Recebida (Anônima)</option>
                    <option value="EM_ANALISE">Em triagem técnica</option>
                    <option value="VALIDADA">Validada em campo (+30 pts coletivos)</option>
                    <option value="ACAO_ENCAMINHADA">
                      Ação / Ofício encaminhado (+50 pts coletivos)
                    </option>
                    <option value="INDEFERIDA">Arquivada / Não confirmada</option>
                  </select>
                </div>

                <div>
                  <label className="civic-label">
                    Parecer Técnico{" "}
                    {nextStatus === "INDEFERIDA" ? "(Obrigatório)" : "(Visível no protocolo)"}
                  </label>
                  <textarea
                    rows={3}
                    value={opinion}
                    onChange={(e) => setOpinion(e.target.value)}
                    placeholder="Descreva o cruzamento técnico, vistoria ou conclusão..."
                    className="civic-input text-xs"
                  />
                </div>

                {(nextStatus === "ACAO_ENCAMINHADA" || nextStatus === "VALIDADA") && (
                  <div>
                    <label className="civic-label">
                      Providência Oficial Encaminhada (Ex.: Ofício IDEMA/IGARN, Coleta Extraordinária)
                    </label>
                    <textarea
                      rows={2}
                      value={actionTaken}
                      onChange={(e) => setActionTaken(e.target.value)}
                      placeholder="Ex.: Ofício encaminhado ao IDEMA + coleta extraordinária agendada no ponto próximo..."
                      className="civic-input text-xs"
                    />
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#0B4F6C] px-4 py-2 text-xs font-bold text-white hover:bg-[#094159] disabled:opacity-60 transition"
                  >
                    {saving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#01BAEF]" />
                    )}
                    Salvar Moderação e Atualizar Protocolo
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
