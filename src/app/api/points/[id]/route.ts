import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOperator } from "@/lib/apiGuard";
import { dataRepository } from "@/services/dataRepository";
import { isPointWithinBasin } from "@/data/basinGeo";

const updatePointSchema = z.object({
  name: z.string().min(3).optional(),
  riverStretch: z.string().min(2).optional(),
  municipalityId: z.string().min(1).optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  source: z.enum(["IGARN", "IDEMA", "CBH-CM"]).optional(),
  description: z.string().max(400).nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireOperator();
  if (error) return error;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updatePointSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    if (
      parsed.data.lat !== undefined &&
      parsed.data.lng !== undefined &&
      !isPointWithinBasin(parsed.data.lat, parsed.data.lng)
    ) {
      return NextResponse.json(
        { error: "Coordenadas fora dos limites da Bacia do Rio Ceará-Mirim." },
        { status: 400 }
      );
    }

    const updated = await dataRepository.updateMonitoringPoint(id, parsed.data, user);
    return NextResponse.json({ point: updated });
  } catch (err) {
    console.error("Update point error:", err);
    return NextResponse.json({ error: "Erro ao atualizar ponto." }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireOperator();
  if (error) return error;

  try {
    const { id } = await context.params;
    await dataRepository.deleteMonitoringPoint(id, user);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete point error:", err);
    return NextResponse.json({ error: "Erro ao excluir ponto." }, { status: 400 });
  }
}
