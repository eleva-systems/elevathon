"use client";

import React, { useCallback, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  FlaskConical,
  Building2,
  FileSpreadsheet,
  ShieldAlert,
  SlidersHorizontal,
  Users,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import type {
  AuditLogDTO,
  LabAnalysisDTO,
  MonitoringPointDTO,
  MunicipalityDTO,
  ParameterTypeDTO,
  RestrictedComplaintDTO,
  UserDTO,
} from "@/services/dataRepository/types";
import { PointsAnalysesTab } from "@/components/admin/PointsAnalysesTab";
import { SanitationTab } from "@/components/admin/SanitationTab";
import { SpreadsheetsTab } from "@/components/admin/SpreadsheetsTab";
import { ModerationTab } from "@/components/admin/ModerationTab";
import { ParametersTab } from "@/components/admin/ParametersTab";
import { UsersAuditTab } from "@/components/admin/UsersAuditTab";

interface AdminWorkspaceClientProps {
  user: SessionUser;
  initialMunicipalities: MunicipalityDTO[];
  initialPoints: MonitoringPointDTO[];
  initialAnalyses: LabAnalysisDTO[];
  initialParameters: ParameterTypeDTO[];
  initialComplaints: RestrictedComplaintDTO[];
  initialUsers: UserDTO[];
  initialAuditLogs: AuditLogDTO[];
}

type TabKey =
  | "analises"
  | "saneamento"
  | "planilhas"
  | "denuncias"
  | "parametros"
  | "usuarios";

export function AdminWorkspaceClient({
  user,
  initialMunicipalities,
  initialPoints,
  initialAnalyses,
  initialParameters,
  initialComplaints,
  initialUsers,
  initialAuditLogs,
}: AdminWorkspaceClientProps) {
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab") as TabKey | null;
  const initialProtocol = searchParams.get("protocol");
  const isAdmin = user.role === "TI_ADMIN";

  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    if (
      initialTabParam &&
      ["analises", "saneamento", "planilhas", "denuncias"].includes(initialTabParam)
    ) {
      return initialTabParam;
    }
    if (isAdmin && (initialTabParam === "parametros" || initialTabParam === "usuarios")) {
      return initialTabParam;
    }
    return "analises";
  });

  const [municipalities, setMunicipalities] = useState(initialMunicipalities);
  const [points, setPoints] = useState(initialPoints);
  const [analyses, setAnalyses] = useState(initialAnalyses);
  const [parameters, setParameters] = useState(initialParameters);
  const [complaints, setComplaints] = useState(initialComplaints);
  const [users, setUsers] = useState(initialUsers);
  const [auditLogs, setAuditLogs] = useState(initialAuditLogs);

  const refreshAll = useCallback(async () => {
    const reqs = [
      fetch("/api/public/overview", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/points", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/analyses", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/complaints", { cache: "no-store" }).then((r) => r.json()),
    ];

    if (isAdmin) {
      reqs.push(
        fetch("/api/admin/parameters", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/users", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/audit-logs", { cache: "no-store" }).then((r) => r.json())
      );
    }

    const results = await Promise.all(reqs);
    if (results[0]?.municipalities) setMunicipalities(results[0].municipalities);
    if (results[1]?.points) setPoints(results[1].points);
    if (results[2]?.analyses) setAnalyses(results[2].analyses);
    if (results[3]?.complaints) setComplaints(results[3].complaints);
    if (isAdmin) {
      if (results[4]?.parameters) setParameters(results[4].parameters);
      if (results[5]?.users) setUsers(results[5].users);
      if (results[6]?.logs) setAuditLogs(results[6].logs);
    } else if (results[0]?.parameters) {
      setParameters(results[0].parameters);
    }
  }, [isAdmin]);

  const pendingComplaintsCount = complaints.filter(
    (c) => c.status === "RECEBIDA" || c.status === "EM_ANALISE"
  ).length;

  const tabs: {
    key: TabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    adminOnly?: boolean;
  }[] = [
    { key: "analises", label: "Pontos & Análises", icon: FlaskConical },
    { key: "saneamento", label: "Saneamento (16)", icon: Building2 },
    { key: "planilhas", label: "Planilhas (Import/Export)", icon: FileSpreadsheet },
    {
      key: "denuncias",
      label: "Moderação de Denúncias",
      icon: ShieldAlert,
      badge: pendingComplaintsCount,
    },
    {
      key: "parametros",
      label: "Parâmetros Dinâmicos",
      icon: SlidersHorizontal,
      adminOnly: true,
    },
    {
      key: "usuarios",
      label: "Usuários & Auditoria",
      icon: Users,
      adminOnly: true,
    },
  ];

  const visibleTabs = tabs.filter((t) => !t.adminOnly || isAdmin);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF7FA] border border-[#AAD6E5] px-3 py-0.5 text-xs font-semibold text-[#0B4F6C] mb-1">
            {isAdmin ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5" />
                Perfil Equipe de TI (TI_ADMIN — Permissões Macro)
              </>
            ) : (
              <>
                <Wrench className="w-3.5 h-3.5" />
                Perfil Operador Técnico (OPERADOR_CRUD)
              </>
            )}
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Painel de Gestão, Planilhas e Moderação
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Conectado como <strong>{user.name}</strong> ({user.email})
          </p>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="no-print flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-[#0B4F6C] text-white shadow-sm"
                  : "bg-white border border-slate-200 text-slate-700 hover:border-[#0B4F6C] hover:text-[#0B4F6C]"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active ? "bg-[#01BAEF] text-[#052736]" : "bg-purple-100 text-purple-800"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {activeTab === "analises" && (
        <PointsAnalysesTab
          municipalities={municipalities}
          points={points}
          analyses={analyses}
          parameters={parameters}
          onRefresh={refreshAll}
        />
      )}

      {activeTab === "saneamento" && (
        <SanitationTab municipalities={municipalities} onRefresh={refreshAll} />
      )}

      {activeTab === "planilhas" && (
        <SpreadsheetsTab
          municipalities={municipalities}
          analyses={analyses}
          complaints={complaints}
          parameters={parameters}
          onRefresh={refreshAll}
        />
      )}

      {activeTab === "denuncias" && (
        <ModerationTab
          complaints={complaints}
          municipalities={municipalities}
          points={points}
          initialProtocol={initialProtocol}
          onRefresh={refreshAll}
        />
      )}

      {activeTab === "parametros" && isAdmin && (
        <ParametersTab parameters={parameters} onRefresh={refreshAll} />
      )}

      {activeTab === "usuarios" && isAdmin && (
        <UsersAuditTab
          users={users}
          auditLogs={auditLogs}
          currentUserId={user.id}
          onRefresh={refreshAll}
        />
      )}
    </div>
  );
}
