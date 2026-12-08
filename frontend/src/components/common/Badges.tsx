import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import {
  LABELS_STATUS_QUALIDADE,
  LABELS_STATUS_SEMAFORO,
  STATUS_DENUNCIA_LABELS,
} from "@/lib/constants";
import type { StatusDenuncia, StatusQualidade, StatusSemaforo } from "@/types/api";

const QUALITY_STYLES: Record<StatusQualidade, { badge: string; dot: string }> = {
  BOM: {
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-600",
  },
  ATENCAO: {
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  CRITICO: {
    badge: "bg-red-50 text-red-800 border-red-200",
    dot: "bg-red-600",
  },
  SEM_DADOS: {
    badge: "bg-slate-100 text-slate-600 border-slate-200",
    dot: "bg-slate-400",
  },
};

export function QualityBadge({ status }: { status: StatusQualidade }) {
  const style = QUALITY_STYLES[status] ?? QUALITY_STYLES.SEM_DADOS;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${style.badge}`}
    >
      <span className={`size-1.5 rounded-full ${style.dot}`} />
      {LABELS_STATUS_QUALIDADE[status] ?? status}
    </span>
  );
}

const SEMAFORO_STYLES: Record<StatusSemaforo, { badge: string; dot: string }> = {
  VERDE: {
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-600",
  },
  AMARELO: {
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  VERMELHO: {
    badge: "bg-red-50 text-red-800 border-red-200",
    dot: "bg-red-600",
  },
  SEM_DADOS: {
    badge: "bg-slate-100 text-slate-600 border-slate-200",
    dot: "bg-slate-400",
  },
};

export function SemaforoStatusBadge({ status }: { status: StatusSemaforo }) {
  const style = SEMAFORO_STYLES[status] ?? SEMAFORO_STYLES.SEM_DADOS;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${style.badge}`}
    >
      <span className={`size-2 rounded-full ${style.dot}`} />
      {LABELS_STATUS_SEMAFORO[status] ?? status}
    </span>
  );
}

const COMPLAINT_STATUS_STYLES: Record<StatusDenuncia, { badge: string; dot: string }> = {
  RECEBIDA: {
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-500",
  },
  EM_ANALISE: {
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  ENCAMINHADA: {
    badge: "bg-sky-50 text-sky-800 border-sky-200",
    dot: "bg-sky-600",
  },
  RESOLVIDA: {
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-600",
  },
  ARQUIVADA: {
    badge: "bg-slate-100 text-slate-600 border-slate-200",
    dot: "bg-slate-400",
  },
  SEM_MELHORA: {
    badge: "bg-rose-50 text-rose-800 border-rose-200",
    dot: "bg-rose-600",
  },
};

export function ComplaintStatusBadge({ status }: { status: StatusDenuncia }) {
  const style = COMPLAINT_STATUS_STYLES[status] ?? COMPLAINT_STATUS_STYLES.RECEBIDA;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${style.badge}`}
    >
      <span className={`size-1.5 rounded-full ${style.dot}`} />
      {STATUS_DENUNCIA_LABELS[status] ?? status}
    </span>
  );
}

export function TrendDelta({
  atual,
  anterior,
  higherIsBetter = true,
  isPercentagePoints = false,
  suffix = "vs. período anterior",
}: {
  atual: number | null | undefined;
  anterior: number | null | undefined;
  higherIsBetter?: boolean;
  isPercentagePoints?: boolean;
  suffix?: string;
}) {
  if (
    atual === null ||
    atual === undefined ||
    anterior === null ||
    anterior === undefined
  ) {
    return <span className="text-xs text-slate-400">Sem comparação anterior</span>;
  }

  let delta: number;
  let textoValor: string;

  if (isPercentagePoints) {
    delta = atual - anterior;
    textoValor = `${Math.abs(delta).toFixed(1).replace(".", ",")} p.p.`;
  } else {
    if (anterior === 0) {
      return <span className="text-xs text-slate-400">Sem base anterior</span>;
    }
    delta = ((atual - anterior) / Math.abs(anterior)) * 100;
    textoValor = `${Math.abs(delta).toFixed(1).replace(".", ",")}%`;
  }

  if (Math.abs(delta) < 0.05) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-slate-500 tabular-nums">
        <Minus className="size-3" /> Estável {suffix}
      </span>
    );
  }

  const subiu = delta > 0;
  const positivo = higherIsBetter ? subiu : !subiu;
  const cor = positivo ? "text-emerald-700" : "text-amber-700";

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium tabular-nums ${cor}`}>
      {subiu ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
      {textoValor} <span className="font-normal text-slate-500">{suffix}</span>
    </span>
  );
}
