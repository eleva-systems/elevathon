import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { dataRepository } from "@/services/dataRepository";
import { createSessionToken, setSessionCookie, verifyPassword } from "@/lib/auth";
import type { UserRole } from "@/config/app";

const loginSchema = z.object({
  email: z.string().email("E-mail inválido"),
  password: z.string().min(4, "Senha obrigatória"),
});

export async function POST(request: Request) {
  try {
    await dataRepository.ensureReady();
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Credenciais em formato inválido." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || !user.active) {
      return NextResponse.json(
        { error: "E-mail ou senha incorretos, ou conta desativada." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "E-mail ou senha incorretos." },
        { status: 401 }
      );
    }

    const sessionUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as UserRole,
    };

    const token = await createSessionToken(sessionUser);
    await setSessionCookie(token);

    await dataRepository.logAudit(sessionUser, "USER_LOGIN", "User", user.id);

    return NextResponse.json({ user: sessionUser });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Erro interno ao autenticar." }, { status: 500 });
  }
}
