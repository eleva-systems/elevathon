import React from "react";
import {
  COMPLAINT_STATUS_LABELS,
  WATER_STATUS_LABELS,
  type ComplaintStatus,
  type WaterStatus,
} from "@/config/app";
import { cn } from "@/lib/utils";
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";

export function WaterStatusBadge({
  status,
  size = "sm",
}: {
  status: WaterStatus;
  size?: "xs" | "sm";
}) {
  const styles: Record<WaterStatus, string> = {
    CONFORME: "bg-emerald-50 text-emerald-700 border-emerald-200",
    ATENCAO: "bg-amber-50 text-amber-800 border-amber-200",
    CRITICO: "bg-red-50 text-red-700 border-red-200",
  };

  const Icon =
    status === "CONFORME"
      ? CheckCircle2
      : status === "ATENCAO"
        ? AlertTriangle
        : ShieldAlert;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border font-semibold whitespace-nowrap",
        size === "xs" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-xs",
        styles[status]
      )}
    >
      <Icon className={size === "xs" ? "w-3 h-3" : "w-3.5 h-3.5"} />
      {WATER_STATUS_LABELS[status]}
    </span>
  );
}

export function ComplaintStatusBadge({ status }: { status: ComplaintStatus }) {
  const styles: Record<ComplaintStatus, string> = {
    RECEBIDA: "bg-slate-100 text-slate-700 border-slate-300",
    EM_ANALISE: "bg-sky-50 text-sky-800 border-sky-200",
    VALIDADA: "bg-amber-50 text-amber-800 border-amber-200",
    DESCONTO_LIBERADO: "bg-emerald-50 text-emerald-700 border-emerald-200",
    INDEFERIDA: "bg-red-50 text-red-700 border-red-200",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        styles[status]
      )}
    >
      {COMPLAINT_STATUS_LABELS[status]}
    </span>
  );
}

export function ProvisionalBadge({ note }: { note?: string | null }) {
  return (
    <span
      title={note || "Inclusão provisória — validar com CBH-CM/IGARN"}
      className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800"
    >
      <Info className="w-3 h-3 shrink-0" />
      <span>{note || "Inclusão provisória — validar com CBH-CM/IGARN"}</span>
    </span>
  );
}
