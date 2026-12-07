import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/apiGuard";
import { dataRepository } from "@/services/dataRepository";

const createUserSchema = z.object({
  name: z.string().min(3, "Informe o nome completo"),
  email: z.string().email("E-mail inválido"),
  password: z.string().min(6, "A senha deve ter ao menos 6 caracteres"),
  role: z.enum(["TI_ADMIN", "OPERADOR_CRUD"]),
});

export async function GET() {
  const { error } = await requireAdminUser();
  if (error) return error;

  const users = await dataRepository.getUsers();
  return NextResponse.json({ users });
}

export async function POST(request: Request) {
  const { user, error } = await requireAdminUser();
  if (error) return error;

  try {
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const created = await dataRepository.createUser(parsed.data, user);
    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err: unknown) {
    const msg =
      err instanceof Error && err.message.includes("Unique constraint")
        ? "Já existe um usuário com esse e-mail."
        : "Erro ao criar usuário.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
