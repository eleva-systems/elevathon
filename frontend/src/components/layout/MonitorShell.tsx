import {
  Droplets,
  LayoutGrid,
  LogIn,
  LogOut,
  Map as MapIcon,
  MapPin,
  Menu,
  MessageSquare,
  ShieldCheck,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { iniciaisNome, NOME_PLATAFORMA, SUBTITULO_PLATAFORMA } from "@/lib/constants";

const TITULOS_ROTA: Record<string, { grupo: string; titulo: string }> = {
  "/": { grupo: "Monitoramento", titulo: "Dashboard" },
  "/mapa": { grupo: "Monitoramento", titulo: "Mapa de monitoramento" },
  "/denuncias": { grupo: "Monitoramento", titulo: "Denúncias" },
  "/administracao": { grupo: "Gestão", titulo: "Área administrativa" },
  "/login": { grupo: "Gestão", titulo: "Acesso da equipe" },
};

export function MonitorShell({ children }: { children: ReactNode }) {
  const { operador, isAutenticado, sair } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuAberto, setMenuAberto] = useState(false);

  const rotaAtual = TITULOS_ROTA[location.pathname] ?? {
    grupo: "Monitoramento",
    titulo: NOME_PLATAFORMA,
  };

  const handleLogout = async () => {
    await sair();
    toast.success("Sessão encerrada.");
    navigate("/");
  };

  const navItemClass = ({ isActive }: { isActive: boolean }) =>
    `group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
      isActive
        ? "bg-emerald-50 text-[#047857]"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  const conteudoSidebar = (
    <div className="flex h-full flex-col justify-between bg-white px-4 py-5">
      <div>
        <Link
          to="/"
          onClick={() => setMenuAberto(false)}
          className="flex items-center gap-3 px-1.5"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-[#047857] ring-1 ring-emerald-200/70">
            <Droplets className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-base font-bold tracking-tight text-slate-900">
              {NOME_PLATAFORMA}
            </p>
            <p className="truncate text-xs text-slate-500">{SUBTITULO_PLATAFORMA}</p>
          </div>
        </Link>

        <nav className="mt-7 space-y-6" aria-label="Navegação principal">
          <div>
            <p className="px-3 text-xs font-medium text-slate-400">Monitoramento</p>
            <div className="mt-2 space-y-1">
              <NavLink to="/" end className={navItemClass} onClick={() => setMenuAberto(false)}>
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-2.5">
                      <LayoutGrid className="size-4" />
                      Dashboard
                    </span>
                    {isActive && <span className="size-1.5 rounded-full bg-[#047857]" />}
                  </>
                )}
              </NavLink>
              <NavLink to="/mapa" className={navItemClass} onClick={() => setMenuAberto(false)}>
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-2.5">
                      <MapIcon className="size-4" />
                      Mapa
                    </span>
                    {isActive && <span className="size-1.5 rounded-full bg-[#047857]" />}
                  </>
                )}
              </NavLink>
              <NavLink
                to="/denuncias"
                className={navItemClass}
                onClick={() => setMenuAberto(false)}
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-2.5">
                      <MessageSquare className="size-4" />
                      Denúncias
                    </span>
                    {isActive && <span className="size-1.5 rounded-full bg-[#047857]" />}
                  </>
                )}
              </NavLink>
            </div>
          </div>

          <div>
            <p className="px-3 text-xs font-medium text-slate-400">Gestão</p>
            <div className="mt-2 space-y-1">
              <NavLink
                to={isAutenticado ? "/administracao" : "/login"}
                className={navItemClass}
                onClick={() => setMenuAberto(false)}
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-2.5">
                      <ShieldCheck className="size-4" />
                      Área administrativa
                    </span>
                    {isActive && <span className="size-1.5 rounded-full bg-[#047857]" />}
                  </>
                )}
              </NavLink>
            </div>
          </div>
        </nav>
      </div>

      <div className="space-y-3">
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3.5">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-[#047857]" />
            <div>
              <p className="text-xs font-semibold text-slate-900">Uma bacia. Nosso cuidado.</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Monitoramento do Rio Ceará-Mirim no RN em apoio ao CBH-CM.
              </p>
              <Link
                to="/mapa"
                onClick={() => setMenuAberto(false)}
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#047857] hover:underline"
              >
                Explorar a região →
              </Link>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
          {isAutenticado && operador ? (
            <>
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-semibold text-[#047857]">
                  {iniciaisNome(operador.nome)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900">{operador.nome}</p>
                  <p className="truncate text-[11px] text-slate-500">{operador.perfil}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                title="Sair da conta"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
              >
                <LogOut className="size-4" />
              </button>
            </>
          ) : (
            <>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900">Acesso público</p>
                <p className="text-[11px] text-slate-500">Consulta aberta à população</p>
              </div>
              <Link
                to="/login"
                onClick={() => setMenuAberto(false)}
                title="Entrar como equipe técnica"
                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-[#047857]"
              >
                <LogIn className="size-4" />
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f8fafc] text-slate-900">
      {/* Sidebar desktop */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:fixed lg:inset-y-0 lg:block">
        {conteudoSidebar}
      </aside>

      {/* Drawer mobile */}
      {menuAberto && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMenuAberto(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMenuAberto(false)}
              aria-label="Fechar menu"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="size-4" />
            </button>
            {conteudoSidebar}
          </div>
        </div>
      )}

      {/* Área principal */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuAberto(true)}
              aria-label="Abrir navegação"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="size-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <span className="text-slate-400">{rotaAtual.grupo}</span>
              <span className="text-slate-300">/</span>
              <span className="font-medium text-slate-900">{rotaAtual.titulo}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="hidden items-center gap-1.5 sm:inline-flex">
              <MapPin className="size-3.5 text-[#0f766e]" />
              Bacia do Rio Ceará-Mirim, RN
            </span>
            {isAutenticado && operador ? (
              <Link
                to="/administracao"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-[#047857]"
              >
                <span className="size-1.5 rounded-full bg-emerald-600" />
                {operador.perfil}
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-emerald-200 hover:text-[#047857]"
              >
                Acesso equipe
              </Link>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>

        <footer className="border-t border-slate-200/80 bg-white px-4 py-3.5 text-xs text-slate-500 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-1 sm:flex-row sm:items-center">
            <span>
              {NOME_PLATAFORMA} · Monitoramento participativo da Bacia do Rio Ceará-Mirim (RN)
            </span>
            <span>
              Avaliação indicativa baseada na CONAMA 357/2005 · Não substitui laudo oficial
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
