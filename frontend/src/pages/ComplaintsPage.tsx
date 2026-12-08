import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  HeartHandshake,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Sprout,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ComplaintStatusBadge, QualityBadge } from "@/components/common/Badges";
import { RiverArtwork } from "@/components/common/RiverArtwork";
import { ComplaintDetailDialog } from "@/components/denuncias/ComplaintDetailDialog";
import { NewComplaintDialog } from "@/components/denuncias/NewComplaintDialog";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/contexts/AuthContext";
import { apiDenuncias, apiTerritorio, formatarErroApi } from "@/lib/api";
import {
  CATEGORIAS_DENUNCIA_LABELS,
  CATEGORIAS_DENUNCIA_LISTA,
  formatarDataBR,
  formatarNumeroBR,
  PARAMETROS_POR_CHAVE,
  STATUS_DENUNCIA_LABELS,
  STATUS_PUBLICOS_DENUNCIA,
} from "@/lib/constants";
import type {
  ConsultaProtocoloResponse,
  DenunciaPublicaItem,
  DenunciaTecnicaListItem,
  EstatisticasDenunciasResponse,
  StatusDenuncia,
  ZonaColeta,
} from "@/types/api";

const TODOS_STATUS_TECNICO: StatusDenuncia[] = [
  "RECEBIDA",
  "EM_ANALISE",
  "ENCAMINHADA",
  "RESOLVIDA",
  "ARQUIVADA",
  "SEM_MELHORA",
];

export function ComplaintsPage() {
  const { isTecnico } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const abaInicial =
    searchParams.get("aba") === "tecnico" && isTecnico ? "tecnico" : "publico";
  const [aba, setAba] = useState<"publico" | "tecnico">(abaInicial);

  const [zonas, setZonas] = useState<ZonaColeta[]>([]);
  const [estatisticas, setEstatisticas] = useState<EstatisticasDenunciasResponse | null>(null);

  // Feed público
  const [feed, setFeed] = useState<DenunciaPublicaItem[]>([]);
  const [totalFeed, setTotalFeed] = useState(0);
  const [paginaFeed, setPaginaFeed] = useState(1);
  const [filtroCatPub, setFiltroCatPub] = useState("");
  const [filtroStatusPub, setFiltroStatusPub] = useState("");
  const [carregandoFeed, setCarregandoFeed] = useState(true);

  // Fila técnica
  const [filaTecnica, setFilaTecnica] = useState<DenunciaTecnicaListItem[]>([]);
  const [totalTecnico, setTotalTecnico] = useState(0);
  const [paginaTecnico, setPaginaTecnico] = useState(1);
  const [filtroCatTec, setFiltroCatTec] = useState("");
  const [filtroStatusTec, setFiltroStatusTec] = useState("");
  const [filtroProtocoloTec, setFiltroProtocoloTec] = useState("");
  const [carregandoTecnico, setCarregandoTecnico] = useState(false);

  // Consulta por protocolo
  const [protocoloBusca, setProtocoloBusca] = useState("");
  const [consultandoProt, setConsultandoProt] = useState(false);
  const [resultadoProt, setResultadoProt] = useState<ConsultaProtocoloResponse | null>(null);

  // Modais
  const [novaAberta, setNovaAberta] = useState(false);
  const [detalheAberto, setDetalheAberto] = useState(false);
  const [itemPublicoSel, setItemPublicoSel] = useState<DenunciaPublicaItem | null>(null);
  const [protocoloTecSel, setProtocoloTecSel] = useState<string | null>(null);

  useEffect(() => {
    if (!isTecnico && aba === "tecnico") {
      setAba("publico");
    }
  }, [isTecnico, aba]);

  useEffect(() => {
    apiTerritorio.zonas().then(setZonas).catch(() => undefined);
  }, []);

  const carregarEstatisticas = useCallback(async () => {
    try {
      const est = await apiDenuncias.estatisticas();
      setEstatisticas(est);
    } catch {
      // silencioso
    }
  }, []);

  const carregarFeed = useCallback(async () => {
    setCarregandoFeed(true);
    try {
      const res = await apiDenuncias.feedPublico({
        page: paginaFeed,
        page_size: 9,
        categoria: filtroCatPub || undefined,
        status: filtroStatusPub || undefined,
      });
      setFeed(res.results);
      setTotalFeed(res.count);
    } catch (err) {
      toast.error(formatarErroApi(err, "Erro ao carregar feed de denúncias."));
    } finally {
      setCarregandoFeed(false);
    }
  }, [paginaFeed, filtroCatPub, filtroStatusPub]);

  const carregarFilaTecnica = useCallback(async () => {
    if (!isTecnico) return;
    setCarregandoTecnico(true);
    try {
      const res = await apiDenuncias.listarTecnico({
        page: paginaTecnico,
        page_size: 12,
        categoria: filtroCatTec || undefined,
        status: filtroStatusTec || undefined,
        protocolo: filtroProtocoloTec.trim() || undefined,
      });
      setFilaTecnica(res.results);
      setTotalTecnico(res.count);
    } catch (err) {
      toast.error(formatarErroApi(err, "Erro ao carregar fila técnica."));
    } finally {
      setCarregandoTecnico(false);
    }
  }, [isTecnico, paginaTecnico, filtroCatTec, filtroStatusTec, filtroProtocoloTec]);

  useEffect(() => {
    void carregarEstatisticas();
  }, [carregarEstatisticas]);

  useEffect(() => {
    void carregarFeed();
  }, [carregarFeed]);

  useEffect(() => {
    if (aba === "tecnico" && isTecnico) {
      void carregarFilaTecnica();
    }
  }, [aba, isTecnico, carregarFilaTecnica]);

  const handleConsultarProtocolo = async (e: FormEvent) => {
    e.preventDefault();
    const codigo = protocoloBusca.trim().toUpperCase();
    if (!codigo) return;
    setConsultandoProt(true);
    setResultadoProt(null);
    try {
      const res = await apiDenuncias.consultarProtocolo(codigo);
      setResultadoProt(res);
    } catch (err) {
      toast.error(formatarErroApi(err, "Protocolo não encontrado."));
    } finally {
      setConsultandoProt(false);
    }
  };

  const recarregarAposAlteracao = () => {
    void carregarEstatisticas();
    void carregarFeed();
    if (isTecnico) void carregarFilaTecnica();
  };

  const trocarAba = (novaAba: "publico" | "tecnico") => {
    setAba(novaAba);
    if (novaAba === "tecnico") {
      setSearchParams({ aba: "tecnico" });
    } else {
      setSearchParams({});
    }
  };

  const totalPaginasFeed = Math.max(1, Math.ceil(totalFeed / 9));
  const totalPaginasTec = Math.max(1, Math.ceil(totalTecnico / 12));

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Denúncias</h1>
          <p className="mt-1 text-sm text-slate-500">
            Sua voz ajuda a proteger a bacia do Rio Ceará-Mirim com anonimato garantido.
          </p>
        </div>
        <Button onClick={() => setNovaAberta(true)}>
          <Plus className="size-4" />
          Nova denúncia
        </Button>
      </div>

      {/* Hero banner */}
      <div className="relative overflow-hidden rounded-2xl border border-sky-900/15">
        <div className="absolute inset-0">
          <RiverArtwork variant="banner" />
        </div>
        <div className="relative z-10 bg-gradient-to-r from-slate-950/65 via-slate-950/40 to-transparent px-6 py-7 text-white sm:px-8">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            Um rio saudável começa com você.
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-sky-50/90">
            Ao compartilhar ocorrências nas margens ou no leito do rio, você orienta ações de
            fiscalização, coletas de verificação e cuidados com toda a comunidade.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-sky-100">
            <span className="inline-flex items-center gap-1.5">
              <HeartHandshake className="size-3.5" /> Saúde pública
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sprout className="size-3.5" /> Fauna e flora
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-3.5" /> Comunidade fortalecida
            </span>
          </div>
        </div>
      </div>

      {/* Consulta por protocolo + Resumo de estatísticas públicas */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h3 className="text-sm font-semibold text-slate-900">Acompanhar por protocolo</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Digite o código recebido no envio (ex.: DEN-2026-0001) para consultar o andamento.
          </p>
          <form onSubmit={(e) => void handleConsultarProtocolo(e)} className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={protocoloBusca}
                onChange={(e) => setProtocoloBusca(e.target.value)}
                placeholder="DEN-2026-0001"
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 font-mono text-xs uppercase text-slate-900 focus:border-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-dark/20"
              />
            </div>
            <Button type="submit" variant="secondary" size="md" disabled={consultandoProt}>
              {consultandoProt ? "Buscando..." : "Consultar"}
            </Button>
          </form>

          {resultadoProt && (
            <div className="mt-4 space-y-2.5 rounded-xl border border-sky-200 bg-brand-ice p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-bold text-brand-dark">
                  {resultadoProt.protocolo}
                </span>
                <ComplaintStatusBadge status={resultadoProt.status} />
              </div>
              <p className="font-medium text-slate-800">
                {CATEGORIAS_DENUNCIA_LABELS[resultadoProt.categoria] ?? resultadoProt.categoria}
              </p>
              {resultadoProt.local_descritivo && (
                <p className="text-slate-600">{resultadoProt.local_descritivo}</p>
              )}
              <div className="space-y-1 border-t border-sky-200/70 pt-2">
                <p className="font-medium text-slate-700">Linha do tempo:</p>
                {resultadoProt.datas_transicoes.map((t, idx) => (
                  <p key={idx} className="flex items-center justify-between text-slate-600">
                    <span>{STATUS_DENUNCIA_LABELS[t.status] ?? t.status}</span>
                    <span className="tabular-nums text-slate-500">
                      {formatarDataBR(t.data, true)}
                    </span>
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Transparência do atendimento</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Indicadores públicos considerando apenas denúncias triadas pela equipe técnica.
            </p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Em análise</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-amber-700">
                {estatisticas?.totais_por_status?.EM_ANALISE ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Encaminhadas</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-sky-700">
                {estatisticas?.totais_por_status?.ENCAMINHADA ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Resolvidas</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700">
                {estatisticas?.totais_por_status?.RESOLVIDA ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">1º retorno médio</p>
              <p className="mt-1 flex items-center gap-1 text-lg font-bold tabular-nums text-slate-900">
                <Clock className="size-3.5 text-slate-400" />
                {estatisticas?.tempo_medio_primeiro_retorno_horas !== null &&
                estatisticas?.tempo_medio_primeiro_retorno_horas !== undefined
                  ? `${formatarNumeroBR(estatisticas.tempo_medio_primeiro_retorno_horas, 1)}h`
                  : "—"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Comparativo Antes / Depois dos casos resolvidos (quando houver) */}
      {estatisticas && estatisticas.casos_resolvidos_antes_depois.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Casos resolvidos com verificação laboratorial (Antes e Depois)
          </h3>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {estatisticas.casos_resolvidos_antes_depois.map((caso) => {
              const chavesComp = Object.keys(caso.comparacao_parametros).slice(0, 4);
              return (
                <div
                  key={caso.protocolo}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-brand-dark">
                      {caso.protocolo}
                    </span>
                    <span className="text-slate-500">{caso.zona ?? "Bacia"}</span>
                  </div>
                  <p className="mt-1 font-medium text-slate-900">
                    {CATEGORIAS_DENUNCIA_LABELS[caso.categoria] ?? caso.categoria}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span className="text-slate-500">Antes ({caso.coleta_referencia.protocolo}):</span>
                    <QualityBadge status={caso.coleta_referencia.status_qualidade} />
                    <span className="text-slate-400">→</span>
                    <span className="text-slate-500">Depois ({caso.coleta_verificacao.protocolo}):</span>
                    <QualityBadge status={caso.coleta_verificacao.status_qualidade} />
                  </div>
                  {chavesComp.length > 0 && (
                    <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-slate-200/70 pt-2">
                      {chavesComp.map((chave) => {
                        const c = caso.comparacao_parametros[chave];
                        const meta = PARAMETROS_POR_CHAVE[chave];
                        return (
                          <div key={chave} className="text-[11px] text-slate-600">
                            <span className="font-medium">{meta?.shortLabel ?? chave}:</span>{" "}
                            <span className="tabular-nums">
                              {c.antes_abaixo_lq ?? String(c.antes ?? "—")} →{" "}
                              {c.depois_abaixo_lq ?? String(c.depois ?? "—")}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Abas Comunidade / Análise técnica */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1">
          <button
            type="button"
            onClick={() => trocarAba("publico")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              aba === "publico" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
            }`}
          >
            Denúncias da comunidade
          </button>
          {isTecnico && (
            <button
              type="button"
              onClick={() => trocarAba("tecnico")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                aba === "tecnico" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              <ShieldCheck className="size-3.5 text-brand-dark" />
              Análise técnica
            </button>
          )}
        </div>

        <span className="text-xs text-slate-500 tabular-nums">
          {aba === "publico" ? `${totalFeed} registro(s) público(s)` : `${totalTecnico} na fila técnica`}
        </span>
      </div>

      {aba === "publico" ? (
        <>
          {/* Filtros do feed público */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filtrar categoria"
              value={filtroCatPub}
              onChange={(e) => {
                setPaginaFeed(1);
                setFiltroCatPub(e.target.value);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="">Todas as categorias</option>
              {CATEGORIAS_DENUNCIA_LISTA.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar status público"
              value={filtroStatusPub}
              onChange={(e) => {
                setPaginaFeed(1);
                setFiltroStatusPub(e.target.value);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="">Todos os status públicos</option>
              {STATUS_PUBLICOS_DENUNCIA.map((st) => (
                <option key={st} value={st}>
                  {STATUS_DENUNCIA_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          {/* Grid 3 colunas */}
          {carregandoFeed ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-200/70" />
              ))}
            </div>
          ) : feed.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                Nenhuma denúncia pública encontrada com estes filtros.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Novos relatos aparecem aqui após a triagem da equipe técnica.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {feed.map((item) => (
                <article
                  key={item.protocolo}
                  className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-shadow hover:shadow-md"
                >
                  {item.foto ? (
                    <img
                      src={item.foto}
                      alt={`Registro fotográfico da denúncia ${item.protocolo}`}
                      className="h-44 w-full object-cover"
                    />
                  ) : (
                    <div className="relative h-24 overflow-hidden">
                      <RiverArtwork variant="panel" className="h-full" />
                    </div>
                  )}

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center justify-between gap-2">
                      <ComplaintStatusBadge status={item.status} />
                      <span className="text-xs tabular-nums text-slate-400">
                        {formatarDataBR(item.criado_em)}
                      </span>
                    </div>

                    <h3 className="mt-3 text-sm font-semibold text-slate-900">
                      {CATEGORIAS_DENUNCIA_LABELS[item.categoria] ?? item.categoria}
                    </h3>
                    <p className="mt-1.5 line-clamp-3 flex-1 text-xs leading-relaxed text-slate-600">
                      {item.descricao}
                    </p>

                    <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                      <MapPin className="size-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">
                        {item.local_descritivo}
                        {item.zona ? ` · ${item.zona}` : ""}
                      </span>
                    </p>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="font-mono text-xs text-slate-500">{item.protocolo}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setItemPublicoSel(item);
                          setProtocoloTecSel(null);
                          setDetalheAberto(true);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-brand-dark hover:underline cursor-pointer"
                      >
                        Ver detalhes <ArrowRight className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {totalPaginasFeed > 1 && (
            <div className="flex items-center justify-end gap-2 text-xs text-slate-500">
              <Button
                variant="secondary"
                size="sm"
                disabled={paginaFeed <= 1}
                onClick={() => setPaginaFeed((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-3.5" />
              </Button>
              <span className="tabular-nums">
                {paginaFeed} / {totalPaginasFeed}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={paginaFeed >= totalPaginasFeed}
                onClick={() => setPaginaFeed((p) => Math.min(totalPaginasFeed, p + 1))}
              >
                <ChevronRight className="size-3.5" />
              </Button>
            </div>
          )}
        </>
      ) : (
        /* Aba técnica (IsTecnico) */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="search"
              value={filtroProtocoloTec}
              onChange={(e) => {
                setPaginaTecnico(1);
                setFiltroProtocoloTec(e.target.value);
              }}
              placeholder="Filtrar protocolo..."
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
            />
            <select
              value={filtroStatusTec}
              onChange={(e) => {
                setPaginaTecnico(1);
                setFiltroStatusTec(e.target.value);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="">Todos os status (inclui Recebida/Arquivada)</option>
              {TODOS_STATUS_TECNICO.map((st) => (
                <option key={st} value={st}>
                  {STATUS_DENUNCIA_LABELS[st]}
                </option>
              ))}
            </select>
            <select
              value={filtroCatTec}
              onChange={(e) => {
                setPaginaTecnico(1);
                setFiltroCatTec(e.target.value);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="">Todas as categorias</option>
              {CATEGORIAS_DENUNCIA_LISTA.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Protocolo</th>
                    <th className="px-4 py-3 font-medium">Categoria</th>
                    <th className="px-4 py-3 font-medium">Local / Zona</th>
                    <th className="px-4 py-3 font-medium">Canal</th>
                    <th className="px-4 py-3 font-medium">Data</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {carregandoTecnico ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                        Carregando fila técnica...
                      </td>
                    </tr>
                  ) : filaTecnica.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        Nenhuma denúncia na fila com os filtros selecionados.
                      </td>
                    </tr>
                  ) : (
                    filaTecnica.map((item) => (
                      <tr key={item.protocolo} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-brand-dark">
                          {item.protocolo}
                        </td>
                        <td className="px-4 py-3 text-slate-800">
                          {CATEGORIAS_DENUNCIA_LABELS[item.categoria] ?? item.categoria}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <span className="block max-w-xs truncate">{item.local_descritivo}</span>
                          <span className="text-[11px] text-slate-400">
                            {item.zona_coleta_nome ?? "Sem zona"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-500">{item.canal}</td>
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-500">
                          {formatarDataBR(item.criado_em)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <ComplaintStatusBadge status={item.status} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setProtocoloTecSel(item.protocolo);
                              setItemPublicoSel(null);
                              setDetalheAberto(true);
                            }}
                          >
                            Analisar
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {totalPaginasTec > 1 && (
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={paginaTecnico <= 1}
                  onClick={() => setPaginaTecnico((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="size-3.5" />
                </Button>
                <span className="tabular-nums">
                  {paginaTecnico} / {totalPaginasTec}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={paginaTecnico >= totalPaginasTec}
                  onClick={() => setPaginaTecnico((p) => Math.min(totalPaginasTec, p + 1))}
                >
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      <NewComplaintDialog
        open={novaAberta}
        onOpenChange={setNovaAberta}
        onCreated={recarregarAposAlteracao}
      />

      <ComplaintDetailDialog
        open={detalheAberto}
        onOpenChange={setDetalheAberto}
        modoTecnico={protocoloTecSel !== null}
        denunciaPublica={itemPublicoSel}
        protocoloTecnico={protocoloTecSel}
        zonas={zonas}
        onUpdated={recarregarAposAlteracao}
      />
    </div>
  );
}
