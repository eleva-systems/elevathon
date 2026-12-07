import { NextResponse } from "next/server";
import { z } from "zod";
import { dataRepository } from "@/services/dataRepository";

const trackSchema = z.object({
  protocol: z.string().min(5, "Informe o número do protocolo"),
  cpfVerification: z
    .string()
    .min(4, "Informe os 4 últimos dígitos do CPF ou o CPF completo"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = trackSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Informe protocolo e CPF." },
        { status: 400 }
      );
    }

    const tracking = await dataRepository.trackComplaintPublic(
      parsed.data.protocol,
      parsed.data.cpfVerification
    );

    if (!tracking) {
      return NextResponse.json(
        {
          error:
            "Protocolo não encontrado ou CPF não confere. Verifique o número do protocolo (ex.: CM-2026-00001) e os 4 últimos dígitos do CPF.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ tracking });
  } catch (error) {
    console.error("Error tracking complaint:", error);
    return NextResponse.json({ error: "Erro ao consultar protocolo." }, { status: 500 });
  }
}
