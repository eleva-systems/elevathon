import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOperator } from "@/lib/apiGuard";
import { prisma } from "@/lib/prisma";
import { dataRepository } from "@/services/dataRepository";

const importSchema = z.object({
  type: z.enum(["municipalities", "analyses"]),
  rows: z.array(z.record(z.unknown())).min(1, "A planilha não possui linhas válidas."),
});

function parseNumber(val: unknown): number | null {
  if (typeof val === "number" && !Number.isNaN(val)) return val;
  if (typeof val === "string") {
    const cleaned = val.trim().replace("%", "").replace(",", ".");
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isNaN(n) ? null : n;
  }
  return null;
}

export async function POST(request: Request) {
  const { user, error } = await requireOperator();
  if (error) return error;

  try {
    await dataRepository.ensureReady();
    const body = await request.json();
    const parsed = importSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Payload de importação inválido." },
        { status: 400 }
      );
    }

    const { type, rows } = parsed.data;
    let importedCount = 0;
    const errors: string[] = [];

    if (type === "municipalities") {
      const allMunicipalities = await prisma.municipality.findMany();
      const byName = new Map(
        allMunicipalities.map((m) => [m.name.toLowerCase().trim(), m])
      );
      const byIbge = new Map(allMunicipalities.map((m) => [m.ibgeCode.trim(), m]));

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const rawName = String(r.municipio ?? r.Municipio ?? r.nome ?? "").trim();
        const rawIbge = String(r.codigo_ibge ?? r.ibge ?? "").trim();
        const found =
          (rawIbge && byIbge.get(rawIbge)) ||
          (rawName && byName.get(rawName.toLowerCase()));

        if (!found) {
          errors.push(`Linha ${i + 2}: município "${rawName || rawIbge}" não pertence aos 16 municípios da bacia.`);
          continue;
        }

        const rede = parseNumber(r.censo_2022_rede_geral_pct);
        const fossa = parseNumber(r.censo_2022_fossa_septica_pct);
        const precaria = parseNumber(r.censo_2022_precaria_pct);
        const sinisaRede = parseNumber(r.sinisa_2024_atendimento_rede_pct);
        const sinisaTratado = parseNumber(r.sinisa_2024_esgoto_tratado_pct);

        if (
          rede === null ||
          fossa === null ||
          precaria === null ||
          sinisaRede === null ||
          sinisaTratado === null
        ) {
          errors.push(`Linha ${i + 2} (${found.name}): valores numéricos incompletos.`);
          continue;
        }

        await prisma.municipality.update({
          where: { id: found.id },
          data: {
            censo2022RedeGeralPct: Math.max(0, Math.min(100, rede)),
            censo2022FossaSepticaPct: Math.max(0, Math.min(100, fossa)),
            censo2022PrecariaPct: Math.max(0, Math.min(100, precaria)),
            sinisa2024AtendimentoRedePct: Math.max(0, Math.min(100, sinisaRede)),
            sinisa2024EsgotoTratadoPct: Math.max(0, Math.min(100, sinisaTratado)),
          },
        });
        importedCount++;
      }

      await dataRepository.logAudit(user, "IMPORT_SPREADSHEET_SANITATION", "Municipality", null, {
        importedCount,
        errorsCount: errors.length,
      });

      return NextResponse.json({ importedCount, errors });
    }

    // type === "analyses"
    const [points, params] = await Promise.all([
      prisma.monitoringPoint.findMany(),
      prisma.parameterType.findMany({ where: { isActive: true } }),
    ]);
    const pointByCode = new Map(points.map((p) => [p.code.toUpperCase().trim(), p]));

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const code = String(r.ponto_codigo ?? r.codigo ?? "").trim().toUpperCase();
      const point = pointByCode.get(code);
      if (!point) {
        errors.push(`Linha ${i + 2}: ponto "${code}" não encontrado.`);
        continue;
      }

      const rawDate = String(r.data_coleta ?? r.data ?? "").trim();
      const collectedAt = new Date(rawDate);
      if (!rawDate || Number.isNaN(collectedAt.getTime())) {
        errors.push(`Linha ${i + 2} (${code}): data_coleta inválida ("${rawDate}"). Use AAAA-MM-DD.`);
        continue;
      }

      const measurements: {
        parameterTypeId: string;
        value: number;
        displayValue?: string | null;
      }[] = [];
      for (const param of params) {
        const rawCell = r[param.code] ?? r[param.code.toLowerCase()];
        if (typeof rawCell === "string" && rawCell.trim().toUpperCase() === "< LD") {
          measurements.push({
            parameterTypeId: param.id,
            value: 0,
            displayValue: "< LD",
          });
          continue;
        }
        if (typeof rawCell === "string" && rawCell.trim().startsWith(">")) {
          const parsedGreater = parseNumber(rawCell.replace(">", "").replace(".", ""));
          if (parsedGreater !== null) {
            measurements.push({
              parameterTypeId: param.id,
              value: parsedGreater,
              displayValue: rawCell.trim(),
            });
            continue;
          }
        }
        const val = parseNumber(rawCell);
        if (val !== null) {
          measurements.push({ parameterTypeId: param.id, value: val });
        }
      }

      if (measurements.length === 0) {
        errors.push(
          `Linha ${i + 2} (${code}): nenhum parâmetro ativo reconhecido (use códigos como ${params
            .map((p) => p.code)
            .join(", ")}).`
        );
        continue;
      }

      await dataRepository.createAnalysis(
        {
          monitoringPointId: point.id,
          collectedAt,
          laboratory: String(r.laboratorio ?? "Planilha Importada"),
          source: String(r.fonte ?? point.source),
          notes: r.observacoes ? String(r.observacoes) : undefined,
          measurements,
        },
        user
      );
      importedCount++;
    }

    await dataRepository.logAudit(user, "IMPORT_SPREADSHEET_ANALYSES", "LabAnalysis", null, {
      importedCount,
      errorsCount: errors.length,
    });

    return NextResponse.json({ importedCount, errors });
  } catch (err) {
    console.error("Spreadsheet import error:", err);
    return NextResponse.json(
      { error: "Erro ao processar importação da planilha." },
      { status: 500 }
    );
  }
}
