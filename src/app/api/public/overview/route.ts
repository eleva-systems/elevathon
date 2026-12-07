import { NextResponse } from "next/server";
import { dataRepository } from "@/services/dataRepository";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [summary, municipalities, points, parameters, communityImpact] = await Promise.all([
      dataRepository.getDashboardSummary(),
      dataRepository.getMunicipalities(),
      dataRepository.getMonitoringPoints(false),
      dataRepository.getParameters(true),
      dataRepository.getCommunityImpactSummary(),
    ]);

    return NextResponse.json({
      summary,
      municipalities,
      points,
      parameters,
      communityImpact,
    });
  } catch (error) {
    console.error("Error loading public overview:", error);
    return NextResponse.json(
      { error: "Erro ao carregar dados públicos da bacia." },
      { status: 500 }
    );
  }
}
