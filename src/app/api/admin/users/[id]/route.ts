import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/apiGuard";
import { dataRepository } from "@/services/dataRepository";

const updateUserSchema = z.object({
  name: z.string().min(3).optional(),
  role: z.enum(["TI_ADMIN", "OPERADOR_CRUD"]).optional(),
  active: z.boolean().optional(),
  password: z.string().min(6).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAdminUser();
  if (error) return error;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    if (id === user.id && parsed.data.active === false) {
      return NextResponse.json(
        { error: "Você não pode desativar sua própria conta de administrador." },
        { status: 400 }
      );
    }

    const updated = await dataRepository.updateUser(id, parsed.data, user);
    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("Update user error:", err);
    return NextResponse.json({ error: "Erro ao atualizar usuário." }, { status: 400 });
  }
}
