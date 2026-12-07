"use client";

import React, { useState } from "react";
import { Plus, SlidersHorizontal, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import type { ParameterTypeDTO } from "@/services/dataRepository/types";
import type { CriticalRule } from "@/config/app";
import { formatLimitText } from "@/lib/utils";

interface ParametersTabProps {
  parameters: ParameterTypeDTO[];
  onRefresh: () => Promise<void>;
}

export function ParametersTab({ parameters, onRefresh }: ParametersTabProps) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [category, setCategory] = useState("Físico-Químico");
  const [criticalRule, setCriticalRule] = useState<CriticalRule>("MAX_LIMIT");
  const [minAcceptable, setMinAcceptable] = useState("");
  const [maxAcceptable, setMaxAcceptable] = useState("");
  const [warningMin, setWarningMin] = useState("");
  const [warningMax, setWarningMax] = useState("");
  const [referenceNorm, setReferenceNorm] = useState("CONAMA 357/2005 — Classe 2");
  const [description, setDescription] = useState("");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/parameters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          name,
          unit,
          category,
          criticalRule,
          minAcceptable: minAcceptable ? Number(minAcceptable) : null,
          maxAcceptable: maxAcceptable ? Number(maxAcceptable) : null,
          warningMin: warningMin ? Number(warningMin) : null,
          warningMax: warningMax ? Number(warningMax) : null,
          referenceNorm,
          description,
          isActive: true,
          displayOrder: parameters.length + 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", msg: data.error || "Erro ao cadastrar parâmetro." });
        return;
      }
      setCode("");
      setName("");
      setUnit("");
      setMinAcceptable("");
      setMaxAcceptable("");
      setWarningMin("");
      setWarningMax("");
      setDescription("");
      setFeedback({
        type: "ok",
        msg: `Parâmetro "${data.parameter.name}" adicionado ao catálogo dinâmico e já disponível nos formulários de análise!`,
      });
      await onRefresh();
    } catch {
      setFeedback({ type: "err", msg: "Erro ao comunicar com o servidor." });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (param: ParameterTypeDTO) => {
    const res = await fetch(`/api/admin/parameters/${param.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !param.isActive }),
    });
    if (res.ok) {
      await onRefresh();
    }
  };

  return (
    <div className="space-y-5">
      <div className="civic-card p-4 bg-[#EEF7FA]/70 border-[#AAD6E5] text-xs text-slate-700">
        <strong>Catálogo Dinâmico de Parâmetros (Exclusivo TI_ADMIN):</strong> Cadastre novos
        parâmetros físico-químicos ou microbiológicos (ex.: Fósforo Total, Condutividade
        Elétrica, DBO) sem alterar código. Todos os formulários de análise, gráficos e modelos
        de planilha passam a suportá-los automaticamente.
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create New Parameter Form */}
        <form onSubmit={handleCreate} className="civic-card p-5 space-y-3.5 h-fit">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-[#0B4F6C]" />
            Novo Parâmetro Laboratorial
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="civic-label">Código Único *</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Ex.: DBO_5"
                className="civic-input text-xs font-mono"
              />
            </div>
            <div>
              <label className="civic-label">Unidade *</label>
              <input
                type="text"
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Ex.: mg/L"
                className="civic-input text-xs"
              />
            </div>
          </div>

          <div>
            <label className="civic-label">Nome do Parâmetro *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Demanda Bioquímica de Oxigênio"
              className="civic-input text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="civic-label">Categoria</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="civic-input text-xs"
              >
                <option value="Físico-Químico">Físico-Químico</option>
                <option value="Microbiológico">Microbiológico</option>
                <option value="Nutrientes">Nutrientes</option>
                <option value="Metais / Toxidez">Metais / Toxidez</option>
                <option value="Índice Composto">Índice Composto</option>
              </select>
            </div>
            <div>
              <label className="civic-label">Regra de Criticidade</label>
              <select
                value={criticalRule}
                onChange={(e) => setCriticalRule(e.target.value as CriticalRule)}
                className="civic-input text-xs"
              >
                <option value="MAX_LIMIT">Limite Máximo (acima é crítico)</option>
                <option value="MIN_LIMIT">Limite Mínimo (abaixo é crítico)</option>
                <option value="RANGE">Faixa (fora do intervalo é crítico)</option>
                <option value="INFO">Informativo (sem limite crítico)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {(criticalRule === "MIN_LIMIT" || criticalRule === "RANGE") && (
              <>
                <div>
                  <label className="civic-label">Mín. Aceitável (Crítico)</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={minAcceptable}
                    onChange={(e) => setMinAcceptable(e.target.value)}
                    className="civic-input text-xs"
                  />
                </div>
                <div>
                  <label className="civic-label">Mín. Atenção</label>
                  <input
                    type="number"
                    step="any"
                    value={warningMin}
                    onChange={(e) => setWarningMin(e.target.value)}
                    className="civic-input text-xs"
                  />
                </div>
              </>
            )}

            {(criticalRule === "MAX_LIMIT" || criticalRule === "RANGE") && (
              <>
                <div>
                  <label className="civic-label">Máx. Aceitável (Crítico)</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={maxAcceptable}
                    onChange={(e) => setMaxAcceptable(e.target.value)}
                    className="civic-input text-xs"
                  />
                </div>
                <div>
                  <label className="civic-label">Máx. Atenção</label>
                  <input
                    type="number"
                    step="any"
                    value={warningMax}
                    onChange={(e) => setWarningMax(e.target.value)}
                    className="civic-input text-xs"
                  />
                </div>
              </>
            )}
          </div>

          <div>
            <label className="civic-label">Norma de Referência</label>
            <input
              type="text"
              value={referenceNorm}
              onChange={(e) => setReferenceNorm(e.target.value)}
              className="civic-input text-xs"
            />
          </div>

          <div>
            <label className="civic-label">Descrição</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="civic-input text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B4F6C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#094159] disabled:opacity-60 transition"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <SlidersHorizontal className="w-4 h-4 text-[#01BAEF]" />
            )}
            Adicionar ao Catálogo
          </button>
        </form>

        {/* Catalog List */}
        <div className="civic-card overflow-hidden lg:col-span-2">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-700">
            Parâmetros Configurados ({parameters.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="text-left px-4 py-2.5">Código / Nome</th>
                  <th className="text-left px-3 py-2.5">Categoria</th>
                  <th className="text-left px-3 py-2.5">Limite Aceitável</th>
                  <th className="text-left px-3 py-2.5">Status</th>
                  <th className="text-right px-4 py-2.5">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parameters.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{p.name}</p>
                      <p className="text-[11px] font-mono text-[#0B4F6C]">
                        {p.code} • {p.unit}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-slate-600">{p.category}</td>
                    <td className="px-3 py-3 font-medium text-slate-800">
                      {formatLimitText(p)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          p.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {p.isActive ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(p)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {p.isActive ? "Desativar" : "Ativar"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
