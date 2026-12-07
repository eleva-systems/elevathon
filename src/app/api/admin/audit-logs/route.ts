import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/apiGuard";
import { dataRepository } from "@/services/dataRepository";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error } = await requireAdminUser();
  if (error) return error;

  const logs = await dataRepository.getAuditLogs(150);
  return NextResponse.json({ logs });
}
