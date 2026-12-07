import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOperator } from "@/lib/apiGuard";
import { dataRepository } from "@/services/dataRepository";

const createAnalysisSchema = z.object({
  monitoringPointId: z.string().min(1, "Selecione o ponto de monitoramento"),
  collectedAt: z.string().min(8, "Informe a data da coleta"),
  laboratory: z.string().min(2).default("Laboratório IGARN/IDEMA"),
  source: z.enum(["IGARN", "IDEMA", "CBH-CM"]).default("IGARN"),
  notes: z.string().max(500).optional(),
  measurements: z
    .array(
      z.object({
        parameterTypeId: z.string().min(1),
        value: z.number(),
        displayValue: z.string().max(40).nullable().optional(),
      })
    )
    .min(1, "Preencha pelo menos um parâmetro laboratorial"),
});

export async function GET(request: Request) {
  const { error } = await requireOperator();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const analyses = await dataRepository.getAnalyses({
    monitoringPointId: searchParams.get("monitoringPointId") || undefined,
    municipalityId: searchParams.get("municipalityId") || undefined,
    status: searchParams.get("status") || undefined,
  });

  return NextResponse.json({ analyses });
}

export async function POST(request: Request) {
  const { user, error } = await requireOperator();
  if (error) return error;

  try {
    const body = await request.json();
    const parsed = createAnalysisSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados de análise inválidos." },
        { status: 400 }
      );
    }

    const collectedDate = new Date(parsed.data.collectedAt);
    if (Number.isNaN(collectedDate.getTime())) {
      return NextResponse.json({ error: "Data da coleta inválida." }, { status: 400 });
    }

    const created = await dataRepository.createAnalysis(
      {
        monitoringPointId: parsed.data.monitoringPointId,
        collectedAt: collectedDate,
        laboratory: parsed.data.laboratory,
        source: parsed.data.source,
        notes: parsed.data.notes,
        measurements: parsed.data.measurements,
      },
      user
    );

    return NextResponse.json({ analysis: created }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao registrar análise." },
      { status: 400 }
    );
  }
}
