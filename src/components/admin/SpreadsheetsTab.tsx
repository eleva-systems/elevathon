"use client";

import React, { useState } from "react";
import * as XLSX from "xlsx";
import Papa from "papaparse";
import {
  FileSpreadsheet,
  Upload,
  Download,
  Printer,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
} from "lucide-react";
import type {
  LabAnalysisDTO,
  MunicipalityDTO,
  ParameterTypeDTO,
  RestrictedComplaintDTO,
} from "@/services/dataRepository/types";
import { COMPLAINT_STATUS_LABELS } from "@/config/app";
import { formatDateBR, formatDateTimeBR } from "@/lib/utils";

interface SpreadsheetsTabProps {
  municipalities: MunicipalityDTO[];
  analyses: LabAnalysisDTO[];
  complaints: RestrictedComplaintDTO[];
  parameters: ParameterTypeDTO[];
  onRefresh: () => Promise<void>;
}

const REQUIRED_MUNICIPAL_COLS = [
  "municipio",
  "censo_2022_rede_geral_pct",
  "censo_2022_fossa_septica_pct",
  "censo_2022_precaria_pct",
  "sinisa_2024_atendimento_rede_pct",
  "sinisa_2024_esgoto_tratado_pct",
];

const REQUIRED_ANALYSIS_COLS = ["ponto_codigo", "data_coleta"];

export function SpreadsheetsTab({
  municipalities,
  analyses,
  complaints,
  parameters,
  onRefresh,
}: SpreadsheetsTabProps) {
  const [importType, setImportType] = useState<"municipalities" | "analyses">(
    "municipalities"
  );
  const [fileName, setFileName] = useState<string | null>(null);
  const [previewRows, setPreviewRows] = useState<Record<string, unknown>[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [missingCols, setMissingCols] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    importedCount: number;
    errors: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Export filters
  const [exportStatusFilter, setExportStatusFilter] = useState("ALL");

  const validateParsedRows = (
    rows: Record<string, unknown>[],
    type: "municipalities" | "analyses"
  ) => {
    if (rows.length === 0) {
      setError("A planilha selecionada está vazia.");
      setPreviewRows([]);
      setColumns([]);
      return;
    }

    const cols = Object.keys(rows[0]);
    const required =
      type === "municipalities" ? REQUIRED_MUNICIPAL_COLS : REQUIRED_ANALYSIS_COLS;
    const missing = required.filter((req) => !cols.includes(req));

    setColumns(cols);
    setMissingCols(missing);
    setPreviewRows(rows);
    setImportResult(null);
    setError(null);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setError(null);
    setImportResult(null);

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".csv")) {
        const text = await file.text();
        const parsed = Papa.parse<Record<string, unknown>>(text, {
          header: true,
          skipEmptyLines: true,
        });
        validateParsedRows(parsed.data, importType);
      } else if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: "array" });
        const firstSheet = wb.SheetNames[0];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
          wb.Sheets[firstSheet],
          { defval: "" }
        );
        validateParsedRows(rows, importType);
      } else {
        setError("Formato não suportado. Envie arquivos .xlsx ou .csv.");
      }
    } catch {
      setError("Não foi possível ler o arquivo. Verifique se é um .xlsx ou .csv válido.");
    }
  };

  const handleCommitImport = async () => {
    if (previewRows.length === 0 || missingCols.length > 0) return;
    setImporting(true);
    setError(null);
    try {
      const res = await fetch("/api/spreadsheets/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: importType, rows: previewRows }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro ao importar planilha.");
        return;
      }
      setImportResult(data);
      await onRefresh();
    } catch {
      setError("Erro de comunicação durante a importação.");
    } finally {
      setImporting(false);
    }
  };

  const downloadFile = (
    rows: Record<string, unknown>[],
    baseFilename: string,
    format: "xlsx" | "csv"
  ) => {
    if (format === "csv") {
      const csv = Papa.unparse(rows);
      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${baseFilename}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Dados");
    XLSX.writeFile(wb, `${baseFilename}.xlsx`);
  };

  const exportMunicipalities = (format: "xlsx" | "csv") => {
    const rows = municipalities.map((m) => ({
      Municipio: m.name,
      IBGE: m.ibgeCode,
      Inclusao_Provisoria: m.isProvisional ? "Sim (validar CBH-CM/IGARN)" : "Não",
      Populacao: m.population,
      Censo2022_RedeGeral_Pct: m.censo2022RedeGeralPct,
      Censo2022_FossaSeptica_Pct: m.censo2022FossaSepticaPct,
      Censo2022_Precaria_Pct: m.censo2022PrecariaPct,
      SINISA2024_RedeColetora_Pct: m.sinisa2024AtendimentoRedePct,
      SINISA2024_EsgotoTratado_Pct: m.sinisa2024EsgotoTratadoPct,
    }));
    downloadFile(rows, "indicadores_saneamento_bacia_ceara_mirim", format);
  };

  const exportAnalyses = (format: "xlsx" | "csv") => {
    const filtered =
      exportStatusFilter === "ALL"
        ? analyses
        : analyses.filter((a) => a.computedStatus === exportStatusFilter);

    const rows = filtered.map((a) => {
      const base: Record<string, unknown> = {
        Data_Coleta: formatDateBR(a.collectedAt),
        Ponto_Codigo: a.monitoringPointCode || "",
        Ponto_Nome: a.monitoringPointName || "",
        Municipio: a.municipalityName || "",
        Fonte: a.source,
        Laboratorio: a.laboratory,
        Status_Geral: a.computedStatus,
      };
      for (const p of parameters) {
        const match = a.values.find((v) => v.parameterCode === p.code);
        base[`${p.code} (${p.unit})`] = match
          ? match.displayValue || match.value
          : "";
      }
      return base;
    });
    downloadFile(rows, "analises_agua_bacia_ceara_mirim", format);
  };

  const exportComplaints = (format: "xlsx" | "csv") => {
    const rows = complaints.map((c) => ({
      Protocolo: c.protocol,
      Data_Registro: formatDateTimeBR(c.createdAt),
      Status: COMPLAINT_STATUS_LABELS[c.status],
      Categoria: c.category,
      Municipio: c.municipalityName,
      Latitude: c.lat,
      Longitude: c.lng,
      Descricao: c.description,
      Parecer_Tecnico: c.technicalOpinion || "",
      Providencia_Oficial: c.actionTaken || "",
      Pontos_Comunitarios: c.communityPoints,
    }));
    downloadFile(rows, "relatorio_consolidado_relatos_anonimos_cbh_cm", format);
  };

  return (
    <div className="space-y-6">
      {/* Bulk Import Section */}
      <section className="civic-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Upload className="w-4 h-4 text-[#0B4F6C]" />
              Importação em Massa (.xlsx / .csv)
            </h2>
            <p className="text-xs text-slate-500">
              Substitua planilhas dispersas com validação automática de colunas e prévia
              antes de gravar.
            </p>
          </div>
          <a
            href={`/api/spreadsheets/template?type=${importType}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B4F6C] bg-[#EEF7FA] px-3 py-2 text-xs font-semibold text-[#0B4F6C] hover:bg-[#D5EBF2] transition"
          >
            <Download className="w-3.5 h-3.5" />
            Baixar Modelo Padrão (.xlsx)
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <label className="civic-label">Tipo de Planilha a Importar</label>
            <select
              value={importType}
              onChange={(e) => {
                setImportType(e.target.value as "municipalities" | "analyses");
                setPreviewRows([]);
                setColumns([]);
                setMissingCols([]);
                setFileName(null);
                setImportResult(null);
              }}
              className="civic-input text-xs"
            >
              <option value="municipalities">
                Indicadores Municipais de Saneamento (Censo 2022 / SINISA 2024)
              </option>
              <option value="analyses">
                Análises Laboratoriais (com colunas dos parâmetros dinâmicos)
              </option>
            </select>
          </div>

          <div>
            <label className="civic-label">Arquivo (.xlsx ou .csv)</label>
            <label className="flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer transition">
              <FileSpreadsheet className="w-4 h-4 text-[#0B4F6C]" />
              <span>{fileName || "Selecionar planilha do computador..."}</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {importType === "analyses" && (
          <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            Colunas esperadas: <code>ponto_codigo</code>, <code>data_coleta</code> (AAAA-MM-DD),{" "}
            <code>laboratorio</code>, <code>fonte</code> e os códigos dos parâmetros ativos:{" "}
            {parameters
              .filter((p) => p.isActive)
              .map((p) => (
                <code key={p.id} className="mx-1 font-bold text-[#0B4F6C]">
                  {p.code}
                </code>
              ))}
          </p>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {missingCols.length > 0 && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            <strong>Colunas obrigatórias ausentes:</strong> {missingCols.join(", ")}. Baixe o
            modelo padrão acima para conferir o cabeçalho exato.
          </div>
        )}

        {previewRows.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Pré-visualização ({previewRows.length} linha(s) lida(s) — exibindo até 8)
              </span>
              <button
                type="button"
                disabled={importing || missingCols.length > 0}
                onClick={handleCommitImport}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F6C] px-4 py-2 text-xs font-bold text-white hover:bg-[#094159] disabled:opacity-50 transition"
              >
                {importing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#01BAEF]" />
                )}
                Confirmar Importação no Banco
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-[11px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    {columns.map((c) => (
                      <th key={c} className="text-left px-2.5 py-2 font-mono font-semibold">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.slice(0, 8).map((row, idx) => (
                    <tr key={idx}>
                      {columns.map((c) => (
                        <td key={c} className="px-2.5 py-1.5 text-slate-700 whitespace-nowrap">
                          {String(row[c] ?? "")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {importResult && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 space-y-1.5">
            <p className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Importação concluída: {importResult.importedCount} registro(s) salvo(s)!
            </p>
            {importResult.errors.length > 0 && (
              <ul className="list-disc pl-5 text-amber-800 space-y-0.5">
                {importResult.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Export Section */}
      <section className="civic-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Download className="w-4 h-4 text-[#0B4F6C]" />
              Exportação de Dados e Relatórios (.xlsx, .csv, PDF)
            </h2>
            <p className="text-xs text-slate-500">
              Exporte bases consolidadas para reuniões do Comitê CBH-CM, IGARN e IDEMA.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B4F6C] hover:text-[#0B4F6C] transition"
          >
            <Printer className="w-3.5 h-3.5" />
            Resumo Imprimível / PDF
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: Analyses */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-[#F8FAFC]">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Análises Laboratoriais</h3>
              <p className="text-xs text-slate-500">
                {analyses.length} laudo(s) com todos os parâmetros medidos.
              </p>
            </div>
            <select
              value={exportStatusFilter}
              onChange={(e) => setExportStatusFilter(e.target.value)}
              className="civic-input py-1.5 text-xs"
            >
              <option value="ALL">Todos os status</option>
              <option value="CONFORME">Somente Conformes</option>
              <option value="ATENCAO">Somente Atenção</option>
              <option value="CRITICO">Somente Críticos</option>
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => exportAnalyses("xlsx")}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#0B4F6C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#094159]"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                .XLSX
              </button>
              <button
                type="button"
                onClick={() => exportAnalyses("csv")}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FileText className="w-3.5 h-3.5" />
                .CSV
              </button>
            </div>
          </div>

          {/* Card 2: Municipal Sanitation */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-[#F8FAFC] flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Saneamento Municipal (16)
              </h3>
              <p className="text-xs text-slate-500">
                Planilha consolidada Censo IBGE 2022 e SINISA 2024 da bacia.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => exportMunicipalities("xlsx")}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#0B4F6C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#094159]"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                .XLSX
              </button>
              <button
                type="button"
                onClick={() => exportMunicipalities("csv")}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FileText className="w-3.5 h-3.5" />
                .CSV
              </button>
            </div>
          </div>

          {/* Card 3: Consolidated Complaints */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-[#F8FAFC] flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Relatório de Denúncias ({complaints.length})
              </h3>
              <p className="text-xs text-slate-500">
                Consolidado sem exposição de CPF/telefone para relatórios técnicos.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => exportComplaints("xlsx")}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#0B4F6C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#094159]"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                .XLSX
              </button>
              <button
                type="button"
                onClick={() => exportComplaints("csv")}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FileText className="w-3.5 h-3.5" />
                .CSV
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
