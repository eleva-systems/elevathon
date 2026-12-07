"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Map,
  List,
  Award,
  User,
  Phone,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldAlert,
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
import { formatCpf, formatCurrencyBRL, formatDateTimeBR } from "@/lib/utils";

const BasinMap = dynamic(() => import("@/components/map/BasinMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[460px] rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center text-xs text-slate-500">
      Carregando mapa restrito de denúncias...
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
  const [discountAmount, setDiscountAmount] = useState(
    String(selected?.discountAmountBRL ?? APP_CONFIG.incentiveProgram.defaultDiscountBRL)
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null
  );

  const selectComplaint = (c: RestrictedComplaintDTO) => {
    setSelectedId(c.id);
    setNextStatus(c.status);
    setOpinion(c.technicalOpinion || "");
    setDiscountAmount(
      String(c.discountAmountBRL ?? APP_CONFIG.incentiveProgram.defaultDiscountBRL)
    );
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
          discountAmountBRL: Number(discountAmount) || 25,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", msg: data.error || "Erro ao moderar denúncia." });
        return;
      }
      setFeedback({
        type: "ok",
        msg:
          data.complaint.status === "DESCONTO_LIBERADO"
            ? `Desconto liberado! Cupom gerado: ${data.complaint.discountCode}.`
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
              <strong>Módulo Restrito (Autenticado):</strong> Fila de moderação integrada à
              camada sigilosa do mapa ({filtered.length} ocorrência(s) filtrada(s)).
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
            Clique em qualquer losango de denúncia no mapa para abrir o painel de moderação
            abaixo.
          </p>
          <BasinMap
            municipalities={municipalities}
            points={points}
            complaints={filtered}
            showWaterLayer={true}
            showSanitationLayer={false}
            showComplaintsLayer={true}
            sanitationMetric="sinisa2024AtendimentoRedePct"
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
            Fila de Ocorrências ({filtered.length})
          </div>
          <div className="divide-y divide-slate-100 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                Nenhuma denúncia corresponde aos filtros selecionados.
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
              Selecione uma denúncia na fila para inspecionar e moderar.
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
                  Recebida em {formatDateTimeBR(selected.createdAt)}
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
                    alt="Foto enviada pelo denunciante"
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

              {/* Protected PII */}
              <div className="rounded-xl border border-slate-200 p-3.5 bg-white grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <User className="w-4 h-4 text-[#0B4F6C]" />
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 block">
                      Denunciante
                    </span>
                    <strong className="text-slate-800">{selected.reporterName}</strong>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">CPF</span>
                  <strong className="font-mono text-slate-800">
                    {formatCpf(selected.reporterCpf)}
                  </strong>
                </div>
                <div className="flex items-center gap-1.5">
                  <Phone className="w-4 h-4 text-[#0B4F6C]" />
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 block">
                      WhatsApp / Fone
                    </span>
                    <strong className="text-slate-800">{selected.reporterPhone}</strong>
                  </div>
                </div>
              </div>

              {/* Discount Info if Released */}
              {selected.discountCode && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 flex items-center gap-3 text-xs text-emerald-900">
                  <Award className="w-6 h-6 text-emerald-600 shrink-0" />
                  <div>
                    <p className="font-bold">Crédito Ambiental Liberado</p>
                    <p>
                      Cupom: <strong className="font-mono">{selected.discountCode}</strong> •
                      Valor:{" "}
                      <strong>
                        {formatCurrencyBRL(selected.discountAmountBRL ?? 25)}
                      </strong>
                    </p>
                  </div>
                </div>
              )}

              {/* Moderation Action Form */}
              <form
                onSubmit={handleModerate}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
              >
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Decisão &amp; Parecer Técnico
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="civic-label">Novo Status</label>
                    <select
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value as ComplaintStatus)}
                      className="civic-input text-xs"
                    >
                      <option value="RECEBIDA">Recebida</option>
                      <option value="EM_ANALISE">Em análise</option>
                      <option value="VALIDADA">Validada</option>
                      <option value="DESCONTO_LIBERADO">
                        Desconto liberado (gera cupom CAERN/SAAE)
                      </option>
                      <option value="INDEFERIDA">Indeferida (exige justificativa)</option>
                    </select>
                  </div>

                  {nextStatus === "DESCONTO_LIBERADO" && (
                    <div>
                      <label className="civic-label">Valor do Crédito Simulado (R$)</label>
                      <input
                        type="number"
                        step="0.5"
                        min="5"
                        max="200"
                        value={discountAmount}
                        onChange={(e) => setDiscountAmount(e.target.value)}
                        className="civic-input text-xs"
                      />
                    </div>
                  )}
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
                    placeholder="Descreva o resultado da vistoria, providências ou motivo da decisão..."
                    className="civic-input text-xs"
                  />
                </div>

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
                    {nextStatus === "DESCONTO_LIBERADO"
                      ? "Salvar e Liberar Crédito na Conta de Água"
                      : "Atualizar Status da Denúncia"}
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
