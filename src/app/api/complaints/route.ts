import { NextResponse } from "next/server";
import { requireOperator } from "@/lib/apiGuard";
import { dataRepository } from "@/services/dataRepository";

export const dynamic = "force-dynamic";

/**
 * Rota ESTRITAMENTE RESTRITA a usuários autenticados (TI_ADMIN / OPERADOR_CRUD).
 * Visitantes públicos recebem HTTP 401 e nunca visualizam denúncias no mapa ou em lista.
 */
export async function GET(request: Request) {
  const { error } = await requireOperator();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const complaints = await dataRepository.getRestrictedComplaints({
    status: searchParams.get("status") || undefined,
    category: searchParams.get("category") || undefined,
    municipalityId: searchParams.get("municipalityId") || undefined,
    fromDate: searchParams.get("fromDate") || undefined,
    toDate: searchParams.get("toDate") || undefined,
  });

  return NextResponse.json({ complaints });
}
