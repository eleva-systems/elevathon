import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOperator } from "@/lib/apiGuard";
import { dataRepository } from "@/services/dataRepository";

const updateSanitationSchema = z.object({
  censo2022RedeGeralPct: z.number().min(0).max(100),
  censo2022FossaSepticaPct: z.number().min(0).max(100),
  censo2022PrecariaPct: z.number().min(0).max(100),
  sinisa2024AtendimentoRedePct: z.number().min(0).max(100),
  sinisa2024EsgotoTratadoPct: z.number().min(0).max(100),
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
    const parsed = updateSanitationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Percentuais devem estar entre 0 e 100." },
        { status: 400 }
      );
    }

    const updated = await dataRepository.updateMunicipalitySanitation(id, parsed.data, user);
    return NextResponse.json({ municipality: updated });
  } catch (err) {
    console.error("Update sanitation error:", err);
    return NextResponse.json(
      { error: "Erro ao atualizar indicadores municipais." },
      { status: 400 }
    );
  }
}
