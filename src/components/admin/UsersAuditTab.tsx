"use client";

import React, { useState } from "react";
import {
  UserPlus,
  ShieldCheck,
  History,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import type { AuditLogDTO, UserDTO } from "@/services/dataRepository/types";
import type { UserRole } from "@/config/app";
import { formatDateTimeBR } from "@/lib/utils";

interface UsersAuditTabProps {
  users: UserDTO[];
  auditLogs: AuditLogDTO[];
  currentUserId: string;
  onRefresh: () => Promise<void>;
}

export function UsersAuditTab({
  users,
  auditLogs,
  currentUserId,
  onRefresh,
}: UsersAuditTabProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("OPERADOR_CRUD");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", msg: data.error || "Erro ao criar usuário." });
        return;
      }
      setName("");
      setEmail("");
      setPassword("");
      setFeedback({ type: "ok", msg: `Conta criada para ${data.user.email}.` });
      await onRefresh();
    } catch {
      setFeedback({ type: "err", msg: "Erro ao comunicar com o servidor." });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleUser = async (u: UserDTO) => {
    setFeedback(null);
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !u.active }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "err", msg: data.error || "Erro ao atualizar conta." });
      return;
    }
    await onRefresh();
  };

  const handleChangeRole = async (u: UserDTO, newRole: UserRole) => {
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    if (res.ok) {
      setFeedback({ type: "ok", msg: `Papel de ${u.name} atualizado para ${newRole}.` });
      await onRefresh();
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center gap-2 ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Users Management */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleCreateUser} className="civic-card p-5 space-y-3.5 h-fit">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <UserPlus className="w-4 h-4 text-[#0B4F6C]" />
            Criar Nova Conta (RBAC)
          </h3>

          <div>
            <label className="civic-label">Nome Completo *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: João Técnico IGARN"
              className="civic-input text-xs"
            />
          </div>

          <div>
            <label className="civic-label">E-mail Institucional *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="usuario@aguaclara.rn.gov.br"
              className="civic-input text-xs"
            />
          </div>

          <div>
            <label className="civic-label">Senha Provisória (mín. 6 caracteres) *</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="civic-input text-xs"
            />
          </div>

          <div>
            <label className="civic-label">Perfil de Acesso</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="civic-input text-xs"
            >
              <option value="OPERADOR_CRUD">Operador / Técnico (OPERADOR_CRUD)</option>
              <option value="TI_ADMIN">Equipe de TI — Macro (TI_ADMIN)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B4F6C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#094159] disabled:opacity-60 transition"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Criar Usuário
          </button>
        </form>

        <div className="civic-card overflow-hidden lg:col-span-2">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#0B4F6C]" />
            Usuários e Papéis ({users.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="text-left px-4 py-2.5">Usuário</th>
                  <th className="text-left px-3 py-2.5">Perfil (RBAC)</th>
                  <th className="text-left px-3 py-2.5">Status</th>
                  <th className="text-right px-4 py-2.5">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{u.name}</p>
                      <p className="text-[11px] text-slate-500 font-mono">{u.email}</p>
                    </td>
                    <td className="px-3 py-3">
                      <select
                        disabled={u.id === currentUserId}
                        value={u.role}
                        onChange={(e) => handleChangeRole(u, e.target.value as UserRole)}
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs disabled:bg-slate-100"
                      >
                        <option value="TI_ADMIN">TI_ADMIN</option>
                        <option value="OPERADOR_CRUD">OPERADOR_CRUD</option>
                      </select>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          u.active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {u.active ? "Ativa" : "Desativada"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.id !== currentUserId && (
                        <button
                          type="button"
                          onClick={() => handleToggleUser(u)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          {u.active ? "Desativar" : "Reativar"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="civic-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5">
          <History className="w-4 h-4 text-[#0B4F6C]" />
          Logs de Auditoria Recentes ({auditLogs.length})
        </div>
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase sticky top-0">
              <tr>
                <th className="text-left px-4 py-2.5">Data / Hora</th>
                <th className="text-left px-3 py-2.5">Usuário</th>
                <th className="text-left px-3 py-2.5">Ação</th>
                <th className="text-left px-3 py-2.5">Entidade</th>
                <th className="text-left px-4 py-2.5">Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2 whitespace-nowrap text-slate-500">
                    {formatDateTimeBR(log.createdAt)}
                  </td>
                  <td className="px-3 py-2">
                    <span className="font-mono text-slate-800">{log.userEmail}</span>
                    <span className="ml-1.5 text-[10px] font-bold text-[#0B4F6C]">
                      ({log.userRole})
                    </span>
                  </td>
                  <td className="px-3 py-2 font-mono font-semibold text-slate-800">
                    {log.action}
                  </td>
                  <td className="px-3 py-2 text-slate-600">{log.entity}</td>
                  <td className="px-4 py-2 font-mono text-[11px] text-slate-500 max-w-xs truncate">
                    {log.details || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
