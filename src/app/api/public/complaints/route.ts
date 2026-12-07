import { NextResponse } from "next/server";
import { z } from "zod";
import { dataRepository } from "@/services/dataRepository";
import { isPointWithinBasin } from "@/data/basinGeo";
import { APP_CONFIG } from "@/config/app";

const createComplaintSchema = z.object({
  category: z.enum(APP_CONFIG.complaintCategories),
  description: z.string().min(15, "Descreva a ocorrência com pelo menos 15 caracteres"),
  photoUrl: z
    .string()
    .max(3_000_000, "Imagem excede o limite permitido (2 MB)")
    .optional()
    .nullable(),
  municipalityId: z.string().min(1, "Selecione o município"),
  lat: z.number().refine((v) => !Number.isNaN(v), "Latitude inválida"),
  lng: z.number().refine((v) => !Number.isNaN(v), "Longitude inválida"),
  locationNote: z.string().max(240).optional(),
});

/**
 * Rota pública EXCLUSIVAMENTE para envio de relato 100% anônimo (POST).
 * Nenhum dado pessoal (nome, CPF, telefone) é aceito ou armazenado.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createComplaintSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Dados inválidos.";
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    if (!isPointWithinBasin(parsed.data.lat, parsed.data.lng)) {
      return NextResponse.json(
        {
          error:
            "A localização selecionada está fora dos limites da Bacia Hidrográfica do Rio Ceará-Mirim.",
        },
        { status: 400 }
      );
    }

    if (parsed.data.photoUrl && !parsed.data.photoUrl.startsWith("data:image/")) {
      return NextResponse.json(
        { error: "Formato de foto inválido. Envie uma imagem JPG, PNG ou WebP." },
        { status: 400 }
      );
    }

    const tracking = await dataRepository.createPublicComplaint(parsed.data);
    return NextResponse.json({ tracking }, { status: 201 });
  } catch (error) {
    console.error("Error submitting anonymous report:", error);
    return NextResponse.json(
      { error: "Não foi possível registrar o relato. Tente novamente." },
      { status: 500 }
    );
  }
}
