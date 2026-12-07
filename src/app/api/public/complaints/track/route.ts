import { NextResponse } from "next/server";
import { z } from "zod";
import { dataRepository } from "@/services/dataRepository";

const trackSchema = z.object({
  protocol: z.string().min(5, "Informe o número do protocolo"),
  accessPin: z.string().length(4, "Informe o PIN secreto de 4 dígitos"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = trackSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Informe protocolo e PIN de 4 dígitos." },
        { status: 400 }
      );
    }

    const tracking = await dataRepository.trackComplaintPublic(
      parsed.data.protocol,
      parsed.data.accessPin
    );

    if (!tracking) {
      return NextResponse.json(
        {
          error:
            "Protocolo não encontrado ou PIN secreto incorreto. Verifique o protocolo (ex.: CM-2026-00001) e os 4 dígitos do PIN.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ tracking });
  } catch (error) {
    console.error("Error tracking anonymous report:", error);
    return NextResponse.json({ error: "Erro ao consultar protocolo." }, { status: 500 });
  }
}
