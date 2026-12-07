"use client";

import React, { useState } from "react";
import { Save, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import type { MunicipalityDTO } from "@/services/dataRepository/types";
import { ProvisionalBadge } from "@/components/ui/Badges";

interface SanitationTabProps {
  municipalities: MunicipalityDTO[];
  onRefresh: () => Promise<void>;
}

type EditableFields = {
  censo2022RedeGeralPct: string;
  censo2022FossaSepticaPct: string;
  censo2022PrecariaPct: string;
  sinisa2024AtendimentoRedePct: string;
  sinisa2024EsgotoTratadoPct: string;
};

export function SanitationTab({ municipalities, onRefresh }: SanitationTabProps) {
  const [drafts, setDrafts] = useState<Record<string, EditableFields>>(() => {
    const initial: Record<string, EditableFields> = {};
    for (const m of municipalities) {
      initial[m.id] = {
        censo2022RedeGeralPct: String(m.censo2022RedeGeralPct),
        censo2022FossaSepticaPct: String(m.censo2022FossaSepticaPct),
        censo2022PrecariaPct: String(m.censo2022PrecariaPct),
        sinisa2024AtendimentoRedePct: String(m.sinisa2024AtendimentoRedePct),
        sinisa2024EsgotoTratadoPct: String(m.sinisa2024EsgotoTratadoPct),
      };
    }
    return initial;
  });

  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const handleFieldChange = (id: string, key: keyof EditableFields, val: string) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [key]: val,
      },
    }));
  };

  const handleSave = async (m: MunicipalityDTO) => {
    const d = drafts[m.id];
    if (!d) return;

    setSavingId(m.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/municipalities/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          censo2022RedeGeralPct: Number(d.censo2022RedeGeralPct),
          censo2022FossaSepticaPct: Number(d.censo2022FossaSepticaPct),
          censo2022PrecariaPct: Number(d.censo2022PrecariaPct),
          sinisa2024AtendimentoRedePct: Number(d.sinisa2024AtendimentoRedePct),
          sinisa2024EsgotoTratadoPct: Number(d.sinisa2024EsgotoTratadoPct),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", msg: data.error || "Erro ao salvar." });
        return;
      }
      setFeedback({
        type: "ok",
        msg: `Indicadores de ${m.name} atualizados com sucesso.`,
      });
      await onRefresh();
    } catch {
      setFeedback({ type: "err", msg: "Erro ao comunicar com o servidor." });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="civic-card p-4 bg-[#EEF7FA]/60 border-[#AAD6E5] text-xs text-slate-700">
        <strong>Substituição Direta da Planilha CBH-CM:</strong> Edite os indicadores do{" "}
        <strong>Censo IBGE 2022</strong> e do <strong>SINISA 2024</strong> diretamente na
        grade abaixo ou faça upload em massa pela aba <strong>Planilhas</strong>.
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
            <CheckCircle2 className="w-4 h-4" />
          ) : (
            <AlertCircle className="w-4 h-4" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="civic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 uppercase">
              <tr>
                <th className="text-left px-4 py-3">Município (16)</th>
                <th className="text-right px-2 py-3">Censo 22: Rede Geral (%)</th>
                <th className="text-right px-2 py-3">Censo 22: Fossa Séptica (%)</th>
                <th className="text-right px-2 py-3">Censo 22: Precárias (%)</th>
                <th className="text-right px-2 py-3">SINISA 24: Rede Coletora (%)</th>
                <th className="text-right px-2 py-3">SINISA 24: Esgoto Tratado (%)</th>
                <th className="text-right px-4 py-3">Salvar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {municipalities.map((m) => {
                const d = drafts[m.id] || {
                  censo2022RedeGeralPct: String(m.censo2022RedeGeralPct),
                  censo2022FossaSepticaPct: String(m.censo2022FossaSepticaPct),
                  censo2022PrecariaPct: String(m.censo2022PrecariaPct),
                  sinisa2024AtendimentoRedePct: String(m.sinisa2024AtendimentoRedePct),
                  sinisa2024EsgotoTratadoPct: String(m.sinisa2024EsgotoTratadoPct),
                };

                return (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <div className="flex flex-col gap-1">
                        <span className="font-bold text-slate-900">{m.name}</span>
                        {m.isProvisional && (
                          <ProvisionalBadge note={m.provisionalNote} />
                        )}
                      </div>
                    </td>
                    {(
                      [
                        "censo2022RedeGeralPct",
                        "censo2022FossaSepticaPct",
                        "censo2022PrecariaPct",
                        "sinisa2024AtendimentoRedePct",
                        "sinisa2024EsgotoTratadoPct",
                      ] as const
                    ).map((field) => (
                      <td key={field} className="px-2 py-2.5 text-right">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max="100"
                          value={d[field]}
                          onChange={(e) =>
                            handleFieldChange(m.id, field, e.target.value)
                          }
                          className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1 text-right text-xs font-mono focus:border-[#0B4F6C] focus:outline-none"
                        />
                      </td>
                    ))}
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={savingId === m.id}
                        onClick={() => handleSave(m)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0B4F6C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#094159] disabled:opacity-60 transition"
                      >
                        {savingId === m.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        Salvar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
