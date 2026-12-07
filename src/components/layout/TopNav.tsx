"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Droplets,
  Map,
  Megaphone,
  SearchCheck,
  ShieldCheck,
  LogIn,
  LogOut,
  Menu,
  X,
  FileSpreadsheet,
} from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { useAuth } from "@/components/auth/AuthContext";
import { cn } from "@/lib/utils";

export function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    router.push("/");
    router.refresh();
  };

  const navLinkClass = (active: boolean) =>
    cn(
      "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
      active
        ? "bg-[#0B4F6C]/10 text-[#0B4F6C]"
        : "text-slate-600 hover:text-[#0B4F6C] hover:bg-slate-100"
    );

  return (
    <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-9 h-9 rounded-xl bg-[#0B4F6C] text-white flex items-center justify-center shadow-sm group-hover:bg-[#094159] transition-colors">
              <Droplets className="w-5 h-5 text-[#01BAEF]" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-900 tracking-tight text-base">
                  {APP_CONFIG.name}
                </span>
                <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#01BAEF]/15 text-[#0B4F6C]">
                  CBH-CM
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Bacia do Rio Ceará-Mirim • RN
              </p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            <Link href="/" className={navLinkClass(pathname === "/")}>
              <Map className="w-4 h-4" />
              Mapa &amp; Indicadores
            </Link>
            <Link
              href="/acompanhar"
              className={navLinkClass(pathname.startsWith("/acompanhar"))}
            >
              <SearchCheck className="w-4 h-4" />
              Acompanhar Protocolo
            </Link>
            {user && (
              <Link
                href="/admin"
                className={navLinkClass(pathname.startsWith("/admin"))}
              >
                <FileSpreadsheet className="w-4 h-4" />
                Gestão &amp; Moderação
              </Link>
            )}
          </nav>

          {/* Right Actions */}
          <div className="hidden md:flex items-center gap-2.5">
            <Link
              href="/denunciar"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F6C] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#094159] shadow-sm transition-colors"
            >
              <Megaphone className="w-4 h-4 text-[#01BAEF]" />
              Denunciar Poluição / Lixo
            </Link>

            {user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                <div className="text-right leading-tight">
                  <div className="flex items-center justify-end gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0B4F6C]" />
                    <span className="text-xs font-semibold text-slate-800 max-w-[140px] truncate">
                      {user.name}
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[#0B4F6C]">
                    {user.role === "TI_ADMIN" ? "Equipe de TI" : "Operador Técnico"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sair"
                  className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-[#0B4F6C] hover:text-[#0B4F6C] transition-colors"
              >
                <LogIn className="w-4 h-4" />
                Área Técnica
              </Link>
            )}
          </div>

          {/* Mobile Hamburger */}
          <div className="flex md:hidden items-center gap-2">
            <Link
              href="/denunciar"
              className="inline-flex items-center gap-1 rounded-lg bg-[#0B4F6C] px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Megaphone className="w-3.5 h-3.5 text-[#01BAEF]" />
              Denunciar
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Abrir menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1.5">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            <Map className="w-4 h-4 text-[#0B4F6C]" />
            Mapa &amp; Indicadores
          </Link>
          <Link
            href="/denunciar"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            <Megaphone className="w-4 h-4 text-[#0B4F6C]" />
            Denunciar Poluição / Lixo
          </Link>
          <Link
            href="/acompanhar"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            <SearchCheck className="w-4 h-4 text-[#0B4F6C]" />
            Acompanhar Protocolo
          </Link>
          {user ? (
            <>
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-[#0B4F6C] bg-[#0B4F6C]/5"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Gestão &amp; Moderação ({user.role === "TI_ADMIN" ? "TI" : "Operador"})
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50"
              >
                <LogOut className="w-4 h-4" />
                Sair ({user.email})
              </button>
            </>
          ) : (
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              <LogIn className="w-4 h-4 text-[#0B4F6C]" />
              Entrar na Área Técnica
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
