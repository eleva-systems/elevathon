import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOperator } from "@/lib/apiGuard";
import { dataRepository } from "@/services/dataRepository";

const moderateSchema = z.object({
  status: z.enum([
    "RECEBIDA",
    "EM_ANALISE",
    "VALIDADA",
    "DESCONTO_LIBERADO",
    "INDEFERIDA",
  ]),
  technicalOpinion: z.string().max(1000).optional(),
  discountAmountBRL: z.number().min(0).max(500).optional(),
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
    const parsed = moderateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados de moderação inválidos." },
        { status: 400 }
      );
    }

    if (
      parsed.data.status === "INDEFERIDA" &&
      (!parsed.data.technicalOpinion || parsed.data.technicalOpinion.trim().length < 10)
    ) {
      return NextResponse.json(
        { error: "Informe uma justificativa técnica (mín. 10 caracteres) para indeferir." },
        { status: 400 }
      );
    }

    const updated = await dataRepository.moderateComplaint(id, parsed.data, user);
    return NextResponse.json({ complaint: updated });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao moderar denúncia." },
      { status: 400 }
    );
  }
}
