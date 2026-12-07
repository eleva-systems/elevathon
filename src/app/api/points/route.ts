import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOperator } from "@/lib/apiGuard";
import { dataRepository } from "@/services/dataRepository";
import { isPointWithinBasin } from "@/data/basinGeo";

const createPointSchema = z.object({
  code: z.string().min(2, "Informe o código do ponto (ex.: CM-17)").max(20),
  name: z.string().min(3, "Informe o nome do ponto"),
  riverStretch: z.string().min(2, "Informe o rio ou trecho"),
  municipalityId: z.string().min(1, "Selecione o município"),
  lat: z.number(),
  lng: z.number(),
  source: z.enum(["IGARN", "IDEMA", "CBH-CM"]),
  description: z.string().max(400).optional(),
});

export async function GET() {
  const { error } = await requireOperator();
  if (error) return error;

  const points = await dataRepository.getMonitoringPoints(true);
  return NextResponse.json({ points });
}

export async function POST(request: Request) {
  const { user, error } = await requireOperator();
  if (error) return error;

  try {
    const body = await request.json();
    const parsed = createPointSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    if (!isPointWithinBasin(parsed.data.lat, parsed.data.lng)) {
      return NextResponse.json(
        { error: "Coordenadas fora dos limites da Bacia do Rio Ceará-Mirim." },
        { status: 400 }
      );
    }

    const created = await dataRepository.createMonitoringPoint(parsed.data, user);
    return NextResponse.json({ point: created }, { status: 201 });
  } catch (err: unknown) {
    const msg =
      err instanceof Error && err.message.includes("Unique constraint")
        ? "Já existe um ponto com este código."
        : "Erro ao cadastrar ponto de monitoramento.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
