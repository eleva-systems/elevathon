import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser, isAdmin } from "@/lib/auth";
import { dataRepository } from "@/services/dataRepository";
import { AdminWorkspaceClient } from "@/components/admin/AdminWorkspaceClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const admin = isAdmin(user);

  const [municipalities, points, analyses, parameters, complaints, users, auditLogs] =
    await Promise.all([
      dataRepository.getMunicipalities(),
      dataRepository.getMonitoringPoints(true),
      dataRepository.getAnalyses(),
      dataRepository.getParameters(!admin),
      dataRepository.getRestrictedComplaints(),
      admin ? dataRepository.getUsers() : Promise.resolve([]),
      admin ? dataRepository.getAuditLogs(100) : Promise.resolve([]),
    ]);

  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
          Carregando painel técnico...
        </div>
      }
    >
      <AdminWorkspaceClient
        user={user}
        initialMunicipalities={municipalities}
        initialPoints={points}
        initialAnalyses={analyses}
        initialParameters={parameters}
        initialComplaints={complaints}
        initialUsers={users}
        initialAuditLogs={auditLogs}
      />
    </Suspense>
  );
}
