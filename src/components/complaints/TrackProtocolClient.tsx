"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  SearchCheck,
  Award,
  CheckCircle2,
  Clock,
  XCircle,
  Copy,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { APP_CONFIG, type ComplaintStatus } from "@/config/app";
import type { PublicComplaintTrackingDTO } from "@/services/dataRepository/types";
import { ComplaintStatusBadge } from "@/components/ui/Badges";
import { formatCurrencyBRL, formatDateTimeBR } from "@/lib/utils";

const PIPELINE_STEPS: { key: ComplaintStatus; label: string; desc: string }[] = [
  { key: "RECEBIDA", label: "Recebida", desc: "Registro confirmado no sistema" },
  { key: "EM_ANALISE", label: "Em análise", desc: "Triagem técnica e vistoria" },
  { key: "VALIDADA", label: "Validada", desc: "Ocorrência confirmada pelo CBH-CM" },
  {
    key: "DESCONTO_LIBERADO",
    label: "Desconto liberado",
    desc: "Crédito disponível na conta de água",
  },
];

const DEMO_EXAMPLES = [
  { label: "Desconto liberado", protocol: "CM-2026-00001", cpf4: "7735" },
  { label: "Em análise", protocol: "CM-2026-00003", cpf4: "4705" },
  { label: "Indeferida", protocol: "CM-2026-00008", cpf4: "8177" },
];

export function TrackProtocolClient() {
  const searchParams = useSearchParams();
  const [protocol, setProtocol] = useState(searchParams.get("protocol") || "");
  const [cpfVerification, setCpfVerification] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublicComplaintTrackingDTO | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const performLookup = async (proto: string, cpfVal: string) => {
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch("/api/public/complaints/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ protocol: proto, cpfVerification: cpfVal }),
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
    performLookup(protocol, cpfVerification);
  };

  const currentStepIndex = result
    ? PIPELINE_STEPS.findIndex((s) => s.key === result.status)
    : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF7FA] border border-[#AAD6E5] px-3 py-1 text-xs font-semibold text-[#0B4F6C]">
          <SearchCheck className="w-3.5 h-3.5" />
          Consulta Pública de Protocolo
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Acompanhe sua Denúncia e Crédito Ambiental
        </h1>
        <p className="text-sm text-slate-600">
          Informe o número do protocolo gerado e os 4 últimos dígitos do CPF (ou CPF
          completo) para consultar o andamento com privacidade.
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
            <label htmlFor="cpfVerification" className="civic-label">
              Últimos 4 dígitos do CPF (ou CPF completo)
            </label>
            <input
              id="cpfVerification"
              type="text"
              required
              value={cpfVerification}
              onChange={(e) => setCpfVerification(e.target.value)}
              placeholder="Ex.: 7735"
              className="civic-input font-mono"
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
                  setCpfVerification(ex.cpf4);
                  performLookup(ex.protocol, ex.cpf4);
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
                Protocolo Consultado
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
                <p className="font-bold text-red-900">Ocorrência Indeferida pela Análise Técnica</p>
                <p className="text-red-800 text-xs leading-relaxed">
                  {result.technicalOpinion ||
                    "Após verificação técnica, a ocorrência não pôde ser validada para concessão de crédito."}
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

          {/* Discount Coupon Card if Released */}
          {result.status === "DESCONTO_LIBERADO" && result.discountCode && (
            <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Award className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-extrabold text-emerald-950">
                    Crédito Ambiental Liberado na Conta de Água!
                  </p>
                  <p className="text-xs text-emerald-800">
                    Valor simulado:{" "}
                    <strong>{formatCurrencyBRL(result.discountAmountBRL ?? 25)}</strong> •{" "}
                    {APP_CONFIG.incentiveProgram.partner}
                  </p>
                  {result.discountReleasedAt && (
                    <p className="text-[11px] text-emerald-700">
                      Liberado em {formatDateTimeBR(result.discountReleasedAt)}
                    </p>
                  )}
                </div>
              </div>
              <div className="bg-white border border-emerald-200 rounded-lg px-4 py-2.5 text-center">
                <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                  Código do Cupom
                </p>
                <p className="text-base font-mono font-extrabold text-emerald-700">
                  {result.discountCode}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(result.discountCode || "");
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 2000);
                  }}
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                >
                  <Copy className="w-3 h-3" />
                  {copiedCode ? "Copiado!" : "Copiar código"}
                </button>
              </div>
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

      {/* Program Explanation Card */}
      <div className="civic-card p-5 space-y-2.5">
        <div className="flex items-center gap-2 text-[#0B4F6C]">
          <Award className="w-5 h-5" />
          <h2 className="text-sm font-bold">{APP_CONFIG.incentiveProgram.title}</h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {APP_CONFIG.incentiveProgram.description} Após a validação técnica da ocorrência
          pelo CBH-CM, o sistema libera um código de crédito simulado (
          <strong>{APP_CONFIG.incentiveProgram.defaultDiscountLabel}</strong>) mediante{" "}
          <strong>{APP_CONFIG.incentiveProgram.partner}</strong>.
        </p>
        <p className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          Por privacidade, esta tela exibe somente o status e o parecer técnico, sem expor
          nome, CPF ou telefone do cidadão.
        </p>
      </div>
    </div>
  );
}
