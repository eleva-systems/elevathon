"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  SearchCheck,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Users,
  Sparkles,
  FileCheck2,
} from "lucide-react";
import { APP_CONFIG, type ComplaintStatus } from "@/config/app";
import type {
  CommunityImpactSummaryDTO,
  PublicComplaintTrackingDTO,
} from "@/services/dataRepository/types";
import { ComplaintStatusBadge } from "@/components/ui/Badges";
import { formatDateTimeBR } from "@/lib/utils";

const PIPELINE_STEPS: { key: ComplaintStatus; label: string; desc: string }[] = [
  { key: "RECEBIDA", label: "Recebida", desc: "Relato anônimo registrado" },
  { key: "EM_ANALISE", label: "Em triagem", desc: "Cruzamento técnico CBH-CM" },
  { key: "VALIDADA", label: "Validada", desc: "Confirmada pela equipe (+30 pts)" },
  {
    key: "ACAO_ENCAMINHADA",
    label: "Ação encaminhada",
    desc: "Ofício / vistoria oficial (+50 pts)",
  },
];

const DEMO_EXAMPLES = [
  { label: "Ação encaminhada", protocol: "CM-2026-00001", pin: "4829" },
  { label: "Em triagem", protocol: "CM-2026-00003", pin: "6190" },
  { label: "Arquivada", protocol: "CM-2026-00008", pin: "8177" },
];

export function TrackProtocolClient({
  communityImpact,
}: {
  communityImpact: CommunityImpactSummaryDTO;
}) {
  const searchParams = useSearchParams();
  const [protocol, setProtocol] = useState(searchParams.get("protocol") || "");
  const [accessPin, setAccessPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublicComplaintTrackingDTO | null>(null);

  const performLookup = async (proto: string, pinVal: string) => {
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch("/api/public/complaints/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ protocol: proto, accessPin: pinVal }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Protocolo não encontrado.");
        return;
      }
      setResult(data.tracking);
    } catch {
      setError("Erro ao consultar protocolo. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLookup(protocol, accessPin);
  };

  const currentStepIndex = result
    ? PIPELINE_STEPS.findIndex((s) => s.key === result.status)
    : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
          <SearchCheck className="w-3.5 h-3.5" />
          Acompanhamento 100% Anônimo por Protocolo + PIN
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Acompanhe o Impacto do seu Relato
        </h1>
        <p className="text-sm text-slate-600">
          Informe o protocolo e o PIN secreto de 4 dígitos gerados no envio para ver o
          andamento e as providências oficiais do CBH-CM — sem nenhuma identificação pessoal.
        </p>
      </div>

      {/* Lookup Form */}
      <form onSubmit={handleSubmit} className="civic-card p-5 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="protocol" className="civic-label">
              Número do Protocolo
            </label>
            <input
              id="protocol"
              type="text"
              required
              value={protocol}
              onChange={(e) => setProtocol(e.target.value.toUpperCase())}
              placeholder="Ex.: CM-2026-00001"
              className="civic-input font-mono"
            />
          </div>
          <div>
            <label htmlFor="accessPin" className="civic-label">
              PIN Secreto (4 dígitos)
            </label>
            <input
              id="accessPin"
              type="text"
              inputMode="numeric"
              maxLength={4}
              required
              value={accessPin}
              onChange={(e) => setAccessPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="Ex.: 4829"
              className="civic-input font-mono tracking-widest"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
            <span>Exemplos MVP:</span>
            {DEMO_EXAMPLES.map((ex) => (
              <button
                key={ex.protocol}
                type="button"
                onClick={() => {
                  setProtocol(ex.protocol);
                  setAccessPin(ex.pin);
                  performLookup(ex.protocol, ex.pin);
                }}
                className="rounded-md bg-slate-100 hover:bg-[#EEF7FA] hover:text-[#0B4F6C] px-2 py-0.5 font-medium transition"
              >
                {ex.protocol} ({ex.label})
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B4F6C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#094159] disabled:opacity-60 transition"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <SearchCheck className="w-4 h-4 text-[#01BAEF]" />
            )}
            Consultar Protocolo
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {/* Tracking Result */}
      {result && (
        <div className="civic-card p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Protocolo Anônimo Consultado
              </p>
              <h2 className="text-2xl font-mono font-extrabold text-[#0B4F6C]">
                {result.protocol}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {result.category} • {result.municipalityName} • Registrado em{" "}
                {formatDateTimeBR(result.createdAt)}
              </p>
            </div>
            <ComplaintStatusBadge status={result.status} />
          </div>

          {/* Visual Status Timeline */}
          {result.status === "INDEFERIDA" ? (
            <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 flex items-start gap-3">
              <XCircle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm">
                <p className="font-bold text-red-900">
                  Ocorrência Arquivada após Análise Técnica
                </p>
                <p className="text-red-800 text-xs leading-relaxed">
                  {result.technicalOpinion ||
                    "Após verificação técnica, a ocorrência não caracterizou fonte de poluição ativa."}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              {PIPELINE_STEPS.map((step, index) => {
                const completed = currentStepIndex >= index;
                const isCurrent = currentStepIndex === index;
                return (
                  <div
                    key={step.key}
                    className={`rounded-xl border p-3.5 transition ${
                      completed
                        ? "border-[#0B4F6C] bg-[#EEF7FA]/70"
                        : "border-slate-200 bg-slate-50/60 opacity-65"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      {completed ? (
                        <CheckCircle2 className="w-4 h-4 text-[#0B4F6C]" />
                      ) : (
                        <Clock className="w-4 h-4 text-slate-400" />
                      )}
                      <span
                        className={`text-xs font-bold ${
                          isCurrent ? "text-[#0B4F6C]" : "text-slate-800"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-snug">{step.desc}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Action Taken & Collective Points Card */}
          {(result.actionTaken || result.communityPoints > 0) && (
            <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-extrabold text-emerald-950">
                    Seu relato anônimo gerou ação real na bacia!
                  </p>
                  {result.actionTaken && (
                    <p className="text-xs text-emerald-900 leading-relaxed">
                      <strong>Providência oficial:</strong> {result.actionTaken}
                    </p>
                  )}
                </div>
              </div>
              {result.communityPoints > 0 && (
                <div className="bg-white border border-emerald-200 rounded-lg px-4 py-2.5 text-center shrink-0">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                    Impacto Coletivo
                  </p>
                  <p className="text-lg font-extrabold text-emerald-700">
                    +{result.communityPoints} pts
                  </p>
                  <p className="text-[10px] text-slate-500">{result.municipalityName}</p>
                </div>
              )}
            </div>
          )}

          {/* Technical Opinion */}
          {result.technicalOpinion && result.status !== "INDEFERIDA" && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Parecer da Equipe Técnica
              </p>
              <p className="text-sm text-slate-800">{result.technicalOpinion}</p>
            </div>
          )}

          {/* History Log */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Histórico de Movimentações
            </h3>
            <ol className="space-y-2.5 border-l-2 border-slate-200 pl-4 ml-1.5">
              {result.history.map((item, i) => (
                <li key={i} className="relative text-xs space-y-0.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0B4F6C] absolute -left-[21px] top-1" />
                  <div className="flex items-center gap-2">
                    <ComplaintStatusBadge status={item.status} />
                    <span className="text-slate-400">
                      {formatDateTimeBR(item.createdAt)}
                    </span>
                  </div>
                  <p className="text-slate-700 pt-0.5">{item.note}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {/* Community Impact & Schools Program Card */}
      <div className="civic-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#0B4F6C]">
            <Users className="w-5 h-5" />
            <h2 className="text-sm font-bold">
              {APP_CONFIG.anonymousProgram.communityGoalTitle}
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
            <Sparkles className="w-3.5 h-3.5" />
            {communityImpact.totalCommunityPoints} pts coletivos na bacia
          </span>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {APP_CONFIG.anonymousProgram.communityGoalDescription}
        </p>

        {communityImpact.rankingByMunicipality.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            {communityImpact.rankingByMunicipality.slice(0, 3).map((item, idx) => (
              <div
                key={item.municipalityId}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 flex items-center justify-between"
              >
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    #{idx + 1} Engajamento Cívico
                  </span>
                  <p className="text-xs font-bold text-slate-900">
                    {item.municipalityName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {item.validatedCount} validado(s) • {item.actionsTakenCount} ação(ões)
                  </p>
                </div>
                <span className="text-sm font-extrabold text-[#0B4F6C]">
                  {item.points} pts
                </span>
              </div>
            ))}
          </div>
        )}

        <p className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-1 border-t border-slate-100">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          Anonimato total: o sistema não coleta nem armazena nome, CPF, telefone ou conta de
          consumo de nenhum cidadão.
        </p>
      </div>
    </div>
  );
}
