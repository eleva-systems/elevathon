import { Copy, Fish, MessageCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import {
  CONDICAO_PESCA,
  montarBoletimPesca,
  OD_MINIMO_PESCA,
  odDaZona,
} from "@/lib/boletim";
import { formatarNumeroBR } from "@/lib/constants";
import type { MapaZonaItem, StatusSemaforo } from "@/types/api";

const ESTILO_CONDICAO: Record<StatusSemaforo, string> = {
  VERDE: "bg-emerald-50 text-emerald-800 border-emerald-200",
  AMARELO: "bg-amber-50 text-amber-800 border-amber-200",
  VERMELHO: "bg-red-50 text-red-800 border-red-200",
  SEM_DADOS: "bg-slate-100 text-slate-700 border-slate-200",
};

const COR_BARRA: Record<StatusSemaforo, string> = {
  VERDE: "bg-emerald-600",
  AMARELO: "bg-amber-500",
  VERMELHO: "bg-red-600",
  SEM_DADOS: "bg-slate-400",
};

// Escala da barra de OD: 0 a 10 mg/L, com marca no mínimo da Classe 3.
const OD_ESCALA_MAX = 10;

interface PescaEconomiaCardProps {
  zonas: MapaZonaItem[];
  carregando: boolean;
}

export function PescaEconomiaCard({ zonas, carregando }: PescaEconomiaCardProps) {
  const [textoManual, setTextoManual] = useState<string | null>(null);

  const copiarBoletim = async (zona: MapaZonaItem) => {
    const texto = montarBoletimPesca(zona);
    // Em HTTP pela rede (celular na demo) não há clipboard: mostra o texto para copiar à mão.
    if (window.isSecureContext && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(texto);
        toast.success("Boletim copiado. É só colar no WhatsApp.");
        return;
      } catch {
        // segue para o fallback
      }
    }
    setTextoManual(texto);
  };

  const zonasOrdenadas = [...zonas].sort((a, b) => a.ordem - b.ordem);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-dark">
          <Fish className="size-5" />
        </span>
        <div>
          <h2 className="text-base font-semibold text-slate-900">Pesca &amp; Economia Ribeirinha</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Indicativo CONAMA 357/2005 — Classe 3 (oxigênio dissolvido ≥{" "}
            {formatarNumeroBR(OD_MINIMO_PESCA, 1)} mg/L). Compartilhe a condição do trecho com
            clientes e colônias de pescadores.
          </p>
        </div>
      </div>

      {carregando ? (
        <div className="mt-4 h-28 animate-pulse rounded-xl bg-slate-100" />
      ) : zonasOrdenadas.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">Nenhuma zona cadastrada.</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100">
          {zonasOrdenadas.map((zona) => {
            const status: StatusSemaforo = zona.uso_agua?.status ?? "SEM_DADOS";
            const od = odDaZona(zona);
            const largura = od !== null ? Math.min(od / OD_ESCALA_MAX, 1) * 100 : 0;
            return (
              <li
                key={zona.zona_id}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-slate-900">{zona.nome}</p>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${ESTILO_CONDICAO[status]}`}
                    >
                      {CONDICAO_PESCA[status]}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div
                      className="relative h-2 w-full max-w-xs rounded-full bg-slate-100"
                      aria-hidden="true"
                    >
                      <div
                        className={`h-2 rounded-full ${COR_BARRA[status]}`}
                        style={{ width: `${largura}%` }}
                      />
                      <span
                        className="absolute -top-1 h-4 w-0.5 bg-slate-500"
                        style={{ left: `${(OD_MINIMO_PESCA / OD_ESCALA_MAX) * 100}%` }}
                        title="Mínimo para pesca (Classe 3)"
                      />
                    </div>
                    <span className="shrink-0 text-xs tabular-nums text-slate-600">
                      OD {od !== null ? `${formatarNumeroBR(od, 1)} mg/L` : "sem medição recente"}
                    </span>
                  </div>
                  {zona.uso_agua?.motivo && (
                    <p className="mt-1 text-xs text-slate-500">{zona.uso_agua.motivo}</p>
                  )}
                </div>
                <Button variant="secondary" size="sm" onClick={() => void copiarBoletim(zona)}>
                  <Copy className="size-3.5" />
                  Copiar boletim para WhatsApp
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      {zonasOrdenadas[0]?.uso_agua?.aviso && (
        <p className="mt-3 text-[11px] text-slate-500">⚠️ {zonasOrdenadas[0].uso_agua.aviso}</p>
      )}

      <Dialog
        open={textoManual !== null}
        onOpenChange={(aberto) => !aberto && setTextoManual(null)}
        title="Boletim para WhatsApp"
        description="Toque e segure no texto para copiar, ou abra direto no WhatsApp."
        maxWidthClass="max-w-md"
      >
        <textarea
          readOnly
          value={textoManual ?? ""}
          rows={9}
          onFocus={(e) => e.currentTarget.select()}
          autoFocus
          className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800"
        />
        <a
          href={`https://wa.me/?text=${encodeURIComponent(textoManual ?? "")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand-dark hover:underline"
        >
          <MessageCircle className="size-4" />
          Abrir no WhatsApp
        </a>
      </Dialog>
    </section>
  );
}
