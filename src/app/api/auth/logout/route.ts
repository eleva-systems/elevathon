import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { dataRepository } from "@/services/dataRepository";

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    await dataRepository.logAudit(user, "USER_LOGOUT", "User", user.id);
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
