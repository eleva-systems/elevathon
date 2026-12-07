"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Droplets, Lock, ShieldCheck, Wrench, AlertCircle, Loader2 } from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { useAuth } from "@/components/auth/AuthContext";

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const performLogin = async (loginEmail: string, loginPassword: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Credenciais inválidas.");
        return;
      }
      await refreshUser();
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Erro de conexão ao autenticar.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLogin(email, password);
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-[#0B4F6C] text-white flex items-center justify-center mx-auto shadow-sm">
          <Droplets className="w-6 h-6 text-[#01BAEF]" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Área Técnica — {APP_CONFIG.name}
        </h1>
        <p className="text-sm text-slate-600">
          Acesso restrito ao Comitê da Bacia do Rio Ceará-Mirim (CBH-CM) para gestão de
          análises, planilhas e moderação de denúncias.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="civic-card p-6 space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label htmlFor="email" className="civic-label">
            E-mail Institucional
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nome@aguaclara.rn.gov.br"
            className="civic-input"
          />
        </div>

        <div>
          <label htmlFor="password" className="civic-label">
            Senha
          </label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="civic-input"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B4F6C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094159] disabled:opacity-60 transition"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Lock className="w-4 h-4 text-[#01BAEF]" />
          )}
          Entrar no Painel Técnico
        </button>
      </form>

      {/* Discrete MVP Demo Quick Access */}
      <div className="civic-card p-4 bg-slate-50/80 space-y-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 text-center">
          Acesso Rápido para Demonstração (MVP)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setEmail("admin@aguaclara.rn.gov.br");
              setPassword("Admin@2026");
              performLogin("admin@aguaclara.rn.gov.br", "Admin@2026");
            }}
            className="rounded-lg border border-slate-200 bg-white p-3 text-left hover:border-[#0B4F6C] hover:bg-[#EEF7FA]/50 transition space-y-1"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B4F6C]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Equipe de TI (TI_ADMIN)
            </div>
            <p className="text-[11px] text-slate-500 font-mono truncate">
              admin@aguaclara.rn.gov.br
            </p>
            <p className="text-[10px] text-slate-400">Permissões macro + usuários + catálogo</p>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setEmail("operador@aguaclara.rn.gov.br");
              setPassword("Operador@2026");
              performLogin("operador@aguaclara.rn.gov.br", "Operador@2026");
            }}
            className="rounded-lg border border-slate-200 bg-white p-3 text-left hover:border-[#0B4F6C] hover:bg-[#EEF7FA]/50 transition space-y-1"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Wrench className="w-3.5 h-3.5 text-[#01BAEF]" />
              Operador (OPERADOR_CRUD)
            </div>
            <p className="text-[11px] text-slate-500 font-mono truncate">
              operador@aguaclara.rn.gov.br
            </p>
            <p className="text-[10px] text-slate-400">CRUD análises, planilhas e moderação</p>
          </button>
        </div>
      </div>
    </div>
  );
}
