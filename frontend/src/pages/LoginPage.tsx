import { ArrowRight, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { RiverArtwork } from "@/components/common/RiverArtwork";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/contexts/AuthContext";
import { ApiError, formatarErroApi } from "@/lib/api";
import { NOME_PLATAFORMA, SUBTITULO_PLATAFORMA } from "@/lib/constants";

export function LoginPage() {
  const { isAutenticado, carregandoSessao, entrar } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  if (!carregandoSessao && isAutenticado) {
    return <Navigate to="/administracao" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErroForm(null);
    setEnviando(true);
    try {
      const operador = await entrar(email.trim(), senha);
      toast.success(`Bem-vindo(a), ${operador.nome}.`);
      navigate("/administracao", { replace: true });
    } catch (err) {
      let msg = formatarErroApi(err, "Não foi possível entrar. Verifique suas credenciais.");
      if (err instanceof ApiError) {
        if (err.status === 401) {
          msg = "E-mail ou senha inválidos.";
        } else if (err.status === 403) {
          msg = "Esta conta está inativa ou sem permissão de acesso.";
        } else if (err.status === 429) {
          msg = "Muitas tentativas de login. Aguarde um minuto e tente novamente.";
        }
      }
      setErroForm(msg);
      toast.error(msg);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl py-4">
      <div className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm md:grid-cols-12">
        <div className="hidden md:col-span-5 md:block">
          <RiverArtwork variant="login" className="h-full min-h-[480px] rounded-none border-0" />
        </div>

        <div className="flex flex-col justify-center p-7 sm:p-10 md:col-span-7">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-emerald-50 text-[#047857]">
            <ShieldCheck className="size-6" />
          </div>

          <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
            Acesso da equipe
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {NOME_PLATAFORMA} · {SUBTITULO_PLATAFORMA}
          </p>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            {erroForm && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                {erroForm}
              </div>
            )}

            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-slate-700">
                E-mail institucional
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operador@cbhcm.rn.gov.br"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#047857] focus:outline-none focus:ring-2 focus:ring-[#047857]/20"
              />
            </div>

            <div>
              <label htmlFor="login-senha" className="mb-1.5 block text-xs font-medium text-slate-700">
                Senha
              </label>
              <input
                id="login-senha"
                type="password"
                required
                autoComplete="current-password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="Digite sua senha"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#047857] focus:outline-none focus:ring-2 focus:ring-[#047857]/20"
              />
            </div>

            <Button type="submit" size="lg" disabled={enviando} className="mt-2 w-full">
              {enviando ? "Autenticando..." : "Entrar na área técnica"}
              {!enviando && <ArrowRight className="size-4" />}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <Link to="/" className="text-xs font-medium text-[#047857] hover:underline">
              Voltar ao acesso público
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
