import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/apiGuard";
import { dataRepository } from "@/services/dataRepository";

const updateParamSchema = z.object({
  name: z.string().min(2).optional(),
  unit: z.string().min(1).optional(),
  category: z.string().min(2).optional(),
  minAcceptable: z.number().nullable().optional(),
  maxAcceptable: z.number().nullable().optional(),
  warningMin: z.number().nullable().optional(),
  warningMax: z.number().nullable().optional(),
  criticalRule: z.enum(["MAX_LIMIT", "MIN_LIMIT", "RANGE", "INFO"]).optional(),
  referenceNorm: z.string().max(120).nullable().optional(),
  description: z.string().max(400).nullable().optional(),
  isActive: z.boolean().optional(),
  displayOrder: z.number().int().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAdminUser();
  if (error) return error;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateParamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const updated = await dataRepository.updateParameter(id, parsed.data, user);
    return NextResponse.json({ parameter: updated });
  } catch (err) {
    console.error("Update parameter error:", err);
    return NextResponse.json({ error: "Erro ao atualizar parâmetro." }, { status: 400 });
  }
}
