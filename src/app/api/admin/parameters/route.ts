import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/apiGuard";
import { dataRepository } from "@/services/dataRepository";

const createParamSchema = z.object({
  code: z.string().min(2, "Informe o código único").max(32),
  name: z.string().min(2, "Informe o nome do parâmetro"),
  unit: z.string().min(1, "Informe a unidade"),
  category: z.string().min(2).default("Físico-Químico"),
  minAcceptable: z.number().nullable().optional(),
  maxAcceptable: z.number().nullable().optional(),
  warningMin: z.number().nullable().optional(),
  warningMax: z.number().nullable().optional(),
  criticalRule: z.enum(["MAX_LIMIT", "MIN_LIMIT", "RANGE", "INFO"]),
  referenceNorm: z.string().max(120).nullable().optional(),
  description: z.string().max(400).nullable().optional(),
  isActive: z.boolean().default(true),
  displayOrder: z.number().int().default(10),
});

export async function GET() {
  const { error } = await requireAdminUser();
  if (error) return error;

  const parameters = await dataRepository.getParameters(false);
  return NextResponse.json({ parameters });
}

export async function POST(request: Request) {
  const { user, error } = await requireAdminUser();
  if (error) return error;

  try {
    const body = await request.json();
    const parsed = createParamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Parâmetro inválido." },
        { status: 400 }
      );
    }

    const created = await dataRepository.createParameter(
      {
        code: parsed.data.code,
        name: parsed.data.name,
        unit: parsed.data.unit,
        category: parsed.data.category,
        minAcceptable: parsed.data.minAcceptable ?? null,
        maxAcceptable: parsed.data.maxAcceptable ?? null,
        warningMin: parsed.data.warningMin ?? null,
        warningMax: parsed.data.warningMax ?? null,
        criticalRule: parsed.data.criticalRule,
        referenceNorm: parsed.data.referenceNorm ?? null,
        description: parsed.data.description ?? null,
        isActive: parsed.data.isActive,
        displayOrder: parsed.data.displayOrder,
      },
      user
    );
    return NextResponse.json({ parameter: created }, { status: 201 });
  } catch (err: unknown) {
    const msg =
      err instanceof Error && err.message.includes("Unique constraint")
        ? "Já existe um parâmetro com esse código."
        : "Erro ao criar parâmetro.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
