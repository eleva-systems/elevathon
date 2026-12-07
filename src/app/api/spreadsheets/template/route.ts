import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireOperator } from "@/lib/apiGuard";
import { dataRepository } from "@/services/dataRepository";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { error } = await requireOperator();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "municipalities";

  const wb = XLSX.utils.book_new();

  if (type === "analyses") {
    const [params, points] = await Promise.all([
      dataRepository.getParameters(true),
      dataRepository.getMonitoringPoints(false),
    ]);

    const samplePoint = points[0]?.code || "CM-01";
    const row: Record<string, string | number> = {
      ponto_codigo: samplePoint,
      data_coleta: new Date().toISOString().slice(0, 10),
      laboratorio: "Laboratório IGARN/IDEMA",
      fonte: "IGARN",
      observacoes: "Exemplo de lançamento em lote",
    };

    for (const p of params) {
      if (p.category === "Metais / Toxidez") {
        row[p.code] = "< LD";
      } else if (p.criticalRule === "INFO") {
        row[p.code] = p.code === "TEMP_AMOSTRA" ? 27.0 : 1.5;
      } else if (p.criticalRule === "MIN_LIMIT") {
        row[p.code] = (p.warningMin ?? p.minAcceptable ?? 7) + 1;
      } else if (p.criticalRule === "MAX_LIMIT") {
        row[p.code] =
          p.maxAcceptable === 0
            ? 0
            : Number(((p.warningMax ?? p.maxAcceptable ?? 20) * 0.5).toFixed(3));
      } else {
        row[p.code] = 7.2;
      }
    }

    const ws = XLSX.utils.json_to_sheet([row]);
    XLSX.utils.book_append_sheet(wb, ws, "Analises_Modelo");

    const guideRows = params.map((p) => ({
      coluna_codigo: p.code,
      parametro: p.name,
      categoria: p.category,
      unidade: p.unit,
      regra: p.criticalRule,
      vlp_conama_357: p.referenceNorm ?? "",
      min_aceitavel: p.minAcceptable ?? "",
      max_aceitavel: p.maxAcceptable ?? "",
    }));
    const wsGuide = XLSX.utils.json_to_sheet(guideRows);
    XLSX.utils.book_append_sheet(wb, wsGuide, "Catalogo_Parametros");

    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    return new NextResponse(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="modelo_analises_aguaclara_cm.xlsx"',
      },
    });
  }

  // Municipalities sanitation template
  const municipalities = await dataRepository.getMunicipalities();
  const rows = municipalities.map((m) => ({
    municipio: m.name,
    codigo_ibge: m.ibgeCode,
    censo_2022_rede_geral_pct: m.censo2022RedeGeralPct,
    censo_2022_fossa_septica_pct: m.censo2022FossaSepticaPct,
    censo_2022_precaria_pct: m.censo2022PrecariaPct,
    sinisa_2024_atendimento_rede_pct: m.sinisa2024AtendimentoRedePct,
    sinisa_2024_esgoto_tratado_pct: m.sinisa2024EsgotoTratadoPct,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "Saneamento_CBH_CM");
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="modelo_saneamento_cbh_cm.xlsx"',
    },
  });
}
