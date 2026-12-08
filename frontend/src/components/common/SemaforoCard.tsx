import { AlertTriangle, Clock, Fish, Info, Sprout, Tractor, Waves } from "lucide-react";
import { SemaforoStatusBadge } from "@/components/common/Badges";
import { formatarDataBR } from "@/lib/constants";
import type { CodigoUsoAgua, SemaforoConsolidadoResponse } from "@/types/api";

const USO_ICON: Record<CodigoUsoAgua, typeof Waves> = {
  hortalica_crua: Sprout,
  banho: Waves,
  pesca: Fish,
  dessedentacao: Tractor,
};

interface SemaforoCardProps {
  dados: SemaforoConsolidadoResponse | null;
  carregando?: boolean;
  compacto?: boolean;
}

export function SemaforoCard({
  dados,
  carregando = false,
  compacto = false,
}: SemaforoCardProps) {
  if (carregando) {
    return (
      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="h-4 w-48 animate-pulse rounded bg-slate-200" />
        <div className="grid gap-2 sm:grid-cols-2">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-16 animate-pulse rounded-lg bg-slate-200/70" />
          ))}
        </div>
      </div>
    );
  }

  if (!dados) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
        Sem avaliação de semáforo disponível para este ponto.
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">
            Posso usar essa água? — {dados.zona}
          </h4>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            {dados.coleta_protocolo ? (
              <>
                <span>Baseado na coleta {dados.coleta_protocolo}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="size-3" />
                  {formatarDataBR(dados.coleta_data_hora)}
                  {dados.idade_coleta_dias !== null
                    ? ` (${dados.idade_coleta_dias} ${dados.idade_coleta_dias === 1 ? "dia" : "dias"})`
                    : ""}
                </span>
              </>
            ) : (
              <span>Nenhuma coleta ativa registrada nesta zona.</span>
            )}
          </p>
        </div>

        {dados.coleta_desatualizada && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
            <AlertTriangle className="size-3.5" />
            Coleta com mais de {dados.dias_max_coleta_recente} dias
          </span>
        )}
      </div>

      <div className={`grid gap-2.5 ${compacto ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"}`}>
        {dados.usos.map((item) => {
          const Icone = USO_ICON[item.uso] ?? Waves;
          return (
            <div
              key={item.uso}
              className="rounded-lg border border-slate-200 bg-white p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-dark">
                    <Icone className="size-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{item.uso_nome}</p>
                    <p className="text-[11px] text-slate-400">
                      CONAMA Classe {item.classe_minima}
                    </p>
                  </div>
                </div>
                <SemaforoStatusBadge status={item.status} />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.motivo}</p>
            </div>
          );
        })}
      </div>

      <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
        <Info className="mt-0.5 size-3.5 shrink-0 text-slate-400" />
        <span>{dados.aviso}</span>
      </p>
    </div>
  );
}
