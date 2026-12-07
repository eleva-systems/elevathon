import { NextResponse } from "next/server";
import { requireOperator } from "@/lib/apiGuard";
import { dataRepository } from "@/services/dataRepository";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireOperator();
  if (error) return error;

  try {
    const { id } = await context.params;
    await dataRepository.deleteAnalysis(id, user);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete analysis error:", err);
    return NextResponse.json({ error: "Erro ao excluir análise." }, { status: 400 });
  }
}
