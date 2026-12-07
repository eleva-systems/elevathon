import { NextResponse } from "next/server";
import { dataRepository } from "@/services/dataRepository";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const detail = await dataRepository.getMonitoringPointDetail(id);
    if (!detail) {
      return NextResponse.json({ error: "Ponto não encontrado." }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (error) {
    console.error("Error loading point detail:", error);
    return NextResponse.json({ error: "Erro ao carregar detalhes do ponto." }, { status: 500 });
  }
}
