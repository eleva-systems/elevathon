import {
  ArrowRight,
  Download,
  FileSpreadsheet,
  FlaskConical,
  LogOut,
  MessageSquare,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CollectionDialog } from "@/components/coletas/CollectionDialog";
import { ImportSpreadsheetDialog } from "@/components/planilhas/ImportSpreadsheetDialog";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useAuth } from "@/contexts/AuthContext";
import { apiOperadores, apiPlanilhas, apiTerritorio, formatarErroApi } from "@/lib/api";
import { formatarDataBR, iniciaisNome } from "@/lib/constants";
import type { Operador, PerfilOperador, ZonaColeta } from "@/types/api";

export function AdminPage() {
  const { operador, carregandoSessao, isAutenticado, isAdmin, sair } = useAuth();
  const navigate = useNavigate();

  const [zonas, setZonas] = useState<ZonaColeta[]>([]);
  const [operadores, setOperadores] = useState<Operador[]>([]);
  const [carregandoOperadores, setCarregandoOperadores] = useState(false);

  // Modais
  const [modalColetaAberto, setModalColetaAberto] = useState(false);
  const [modalImportarAberto, setModalImportarAberto] = useState(false);
  const [modalOperadorAberto, setModalOperadorAberto] = useState(false);

  // Exportação
  const [exportZonaId, setExportZonaId] = useState("");
  const [exportInicio, setExportInicio] = useState("");
  const [exportFim, setExportFim] = useState("");
  const [exportando, setExportando] = useState(false);

  // Cadastro de operador
  const [opNome, setOpNome] = useState("");
  const [opEmail, setOpEmail] = useState("");
  const [opCpf, setOpCpf] = useState("");
  const [opSenha, setOpSenha] = useState("");
  const [opPerfil, setOpPerfil] = useState<PerfilOperador>("Técnico");
  const [salvandoOp, setSalvandoOp] = useState(false);

  useEffect(() => {
    apiTerritorio.zonas().then(setZonas).catch(() => undefined);
  }, []);

  const carregarOperadores = useCallback(async () => {
    if (!isAdmin) return;
    setCarregandoOperadores(true);
    try {
      const res = await apiOperadores.listar(1, 100);
      setOperadores(res.results);
    } catch (err) {
      toast.error(formatarErroApi(err, "Erro ao listar operadores."));
    } finally {
      setCarregandoOperadores(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void carregarOperadores();
    }
  }, [isAdmin, carregarOperadores]);

  if (carregandoSessao) {
    return (
      <div className="space-y-4 py-8">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      </div>
    );
  }

  if (!isAutenticado || !operador) {
    return <Navigate to="/login" replace />;
  }

  const handleLogout = async () => {
    await sair();
    toast.success("Sessão encerrada.");
    navigate("/");
  };

  const handleExportar = async (formato: "xlsx" | "csv") => {
    setExportando(true);
    try {
      await apiPlanilhas.exportar({
        formato,
        zona_id: exportZonaId ? Number(exportZonaId) : undefined,
        data_inicio: exportInicio || undefined,
        data_fim: exportFim || undefined,
      });
      toast.success(`Arquivo ${formato.toUpperCase()} gerado com sucesso.`);
    } catch (err) {
      toast.error(formatarErroApi(err, "Não foi possível exportar as coletas."));
    } finally {
      setExportando(false);
    }
  };

  const handleCadastrarOperador = async (e: FormEvent) => {
    e.preventDefault();
    setSalvandoOp(true);
    try {
      const criado = await apiOperadores.cadastrar({
        nome: opNome.trim(),
        email: opEmail.trim(),
        cpf: opCpf.trim(),
        senha: opSenha,
        perfil: opPerfil,
      });
      toast.success(`Operador ${criado.nome} cadastrado.`);
      setOpNome("");
      setOpEmail("");
      setOpCpf("");
      setOpSenha("");
      setOpPerfil("Técnico");
      setModalOperadorAberto(false);
      void carregarOperadores();
    } catch (err) {
      toast.error(formatarErroApi(err, "Erro ao cadastrar operador."));
    } finally {
      setSalvandoOp(false);
    }
  };

  const handleExcluirOperador = async (alvo: Operador) => {
    const confirmou = window.confirm(
      `Desativar o acesso de "${alvo.nome}" (${alvo.email})? O histórico de coletas e pareceres será preservado.`,
    );
    if (!confirmou) return;

    try {
      await apiOperadores.excluir(alvo.id);
      toast.success(`Acesso de ${alvo.nome} desativado.`);
      void carregarOperadores();
    } catch (err) {
      toast.error(formatarErroApi(err, "Não foi possível desativar o operador."));
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho da área administrativa */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Área administrativa
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-brand-dark">
              <ShieldCheck className="size-3.5" />
              {operador.perfil}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Sessão ativa como <strong>{operador.nome}</strong> ({operador.email}).
          </p>
        </div>

        <Button variant="secondary" onClick={() => void handleLogout()}>
          <LogOut className="size-4" />
          Encerrar sessão
        </Button>
      </div>

      {/* Ações operacionais para Técnicos e Administradores */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-brand-dark">
              <FlaskConical className="size-5" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Registrar coleta laboratorial
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Cadastre resultados parciais ou completos com cálculo automático pela CONAMA 357/2005.
            </p>
          </div>
          <div className="mt-5">
            <Button size="sm" onClick={() => setModalColetaAberto(true)}>
              <Plus className="size-3.5" />
              Nova coleta
            </Button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-brand-dark">
              <Upload className="size-5" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Importar planilha de campo
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Envie arquivos `.xlsx` ou `.csv` com prévia de validação e importação atômica.
            </p>
          </div>
          <div className="mt-5">
            <Button variant="secondary" size="sm" onClick={() => setModalImportarAberto(true)}>
              <FileSpreadsheet className="size-3.5" />
              Abrir importador
            </Button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-brand-dark">
              <MessageSquare className="size-5" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Fila técnica de denúncias
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Triagem de novas denúncias, pareceres técnicos, correção de zona e vínculo antes/depois.
            </p>
          </div>
          <div className="mt-5">
            <Link
              to="/denuncias?aba=tecnico"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-dark hover:underline"
            >
              Ir para análise técnica <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Exportação de dados laboratoriais (.xlsx e .csv) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Exportar dados de coletas
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Gera planilhas oficiais direto do servidor preservando marcações &lt;LQ/&lt;LD.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={exportando}
              onClick={() => void handleExportar("csv")}
            >
              <Download className="size-3.5" />
              Exportar CSV
            </Button>
            <Button
              size="sm"
              disabled={exportando}
              onClick={() => void handleExportar("xlsx")}
            >
              <Download className="size-3.5" />
              Exportar XLSX
            </Button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Zona (opcional)</label>
            <select
              value={exportZonaId}
              onChange={(e) => setExportZonaId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
            >
              <option value="">Todas as zonas</option>
              {zonas.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.ordem}. {z.nome}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Data inicial</label>
            <input
              type="date"
              value={exportInicio}
              onChange={(e) => setExportInicio(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Data final</label>
            <input
              type="date"
              value={exportFim}
              onChange={(e) => setExportFim(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
            />
          </div>
        </div>
      </section>

      {/* Gestão de operadores (apenas IsAdministrador) */}
      {isAdmin && (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-brand-dark">
                <Users className="size-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-slate-900">Gestão de operadores</h2>
                <p className="text-xs text-slate-500">
                  Contas técnicas e administrativas com acesso autenticado à plataforma.
                </p>
              </div>
            </div>
            <Button size="sm" onClick={() => setModalOperadorAberto(true)}>
              <Plus className="size-3.5" />
              Novo operador
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Operador</th>
                  <th className="px-4 py-3 font-medium">E-mail</th>
                  <th className="px-4 py-3 font-medium">CPF</th>
                  <th className="px-4 py-3 font-medium">Perfil</th>
                  <th className="px-4 py-3 font-medium">Criado em</th>
                  <th className="px-5 py-3 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {carregandoOperadores ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                      Carregando operadores...
                    </td>
                  </tr>
                ) : operadores.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                      Nenhum operador ativo encontrado.
                    </td>
                  </tr>
                ) : (
                  operadores.map((op) => {
                    const bloqueado = op.id === operador.id || op.is_root;
                    return (
                      <tr key={op.id} className="hover:bg-slate-50/60">
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <span className="inline-flex items-center gap-2.5 font-medium text-slate-900">
                            <span className="flex size-7 items-center justify-center rounded-full bg-emerald-50 text-[11px] font-semibold text-brand-dark">
                              {iniciaisNome(op.nome)}
                            </span>
                            {op.nome}
                            {op.id === operador.id && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                                você
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{op.email}</td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-slate-600">
                          {op.cpf}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                            {op.perfil}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-slate-500">
                          {formatarDataBR(op.criado_em)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={bloqueado}
                            title={
                              bloqueado
                                ? "Conta atual ou administrador raiz não pode ser removida."
                                : "Desativar operador"
                            }
                            className="text-red-600 hover:bg-red-50 hover:text-red-700 disabled:text-slate-300"
                            onClick={() => void handleExcluirOperador(op)}
                          >
                            <Trash2 className="size-3.5" />
                            Remover
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modais */}
      <CollectionDialog
        open={modalColetaAberto}
        onOpenChange={setModalColetaAberto}
        mode="create"
        zonas={zonas}
      />

      <ImportSpreadsheetDialog
        open={modalImportarAberto}
        onOpenChange={setModalImportarAberto}
      />

      <Dialog
        open={modalOperadorAberto}
        onOpenChange={setModalOperadorAberto}
        title="Cadastrar operador"
        description="A senha deve atender aos requisitos mínimos de segurança definidos no servidor."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleCadastrarOperador(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Nome completo *</label>
            <input
              type="text"
              required
              value={opNome}
              onChange={(e) => setOpNome(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">E-mail *</label>
              <input
                type="email"
                required
                value={opEmail}
                onChange={(e) => setOpEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">CPF *</label>
              <input
                type="text"
                required
                value={opCpf}
                onChange={(e) => setOpCpf(e.target.value)}
                placeholder="000.000.000-00"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums text-slate-900"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Perfil *</label>
              <select
                value={opPerfil}
                onChange={(e) => setOpPerfil(e.target.value as PerfilOperador)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="Técnico">Técnico</option>
                <option value="Administrador">Administrador</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Senha inicial *</label>
              <input
                type="password"
                required
                minLength={8}
                value={opSenha}
                onChange={(e) => setOpSenha(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={() => setModalOperadorAberto(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvandoOp}>
              {salvandoOp ? "Cadastrando..." : "Criar operador"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
