import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Filter,
  FlaskConical,
  Leaf,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  Waves,
  Wind,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { CollectionDialog } from "@/components/coletas/CollectionDialog";
import { QualityBadge, TrendDelta } from "@/components/common/Badges";
import { PeriodSelector } from "@/components/common/PeriodSelector";
import { SeloTransparencia } from "@/components/common/SeloTransparencia";
import { PescaEconomiaCard } from "@/components/painel/PescaEconomiaCard";
import { RiverArtwork } from "@/components/common/RiverArtwork";
import { SemaforoCard } from "@/components/common/SemaforoCard";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/contexts/AuthContext";
import {
  apiColetas,
  apiDenuncias,
  apiPainel,
  apiTerritorio,
  formatarErroApi,
} from "@/lib/api";
import {
  calcularIntervaloPeriodo,
  formatarDataBR,
  descricaoPeriodoSerie,
  rotuloPeriodoSerie,
  formatarNumeroBR,
  iniciaisNome,
  PARAMETROS_GRAFICO_DASHBOARD,
  PARAMETROS_POR_CHAVE,
  type PeriodPreset,
} from "@/lib/constants";
import type {
  ColetaListItem,
  DashboardResponse,
  EstatisticasDenunciasResponse,
  MapaZonaItem,
  ParametroNumericoKey,
  SemaforoConsolidadoResponse,
  ZonaColeta,
} from "@/types/api";

type KpiId =
  | "total_coletas"
  | "ph"
  | "od"
  | "turbidez"
  | "coliformes"
  | "fosforo"
  | "denuncias"
  | "conformidade";

const TODOS_KPIS: Array<{ id: KpiId; label: string }> = [
  { id: "total_coletas", label: "Total de coletas" },
  { id: "ph", label: "pH médio" },
  { id: "od", label: "Oxigênio dissolvido" },
  { id: "turbidez", label: "Turbidez média" },
  { id: "coliformes", label: "Coliformes termotolerantes" },
  { id: "fosforo", label: "Fósforo total" },
  { id: "denuncias", label: "Denúncias públicas" },
  { id: "conformidade", label: "Conformidade CONAMA" },
];

export function DashboardPage() {
  const { isTecnico } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [periodo, setPeriodo] = useState<PeriodPreset>("90d");
  const [parametroGrafico, setParametroGrafico] = useState<
    ParametroNumericoKey | "taxa_conformidade"
  >("od");
  const [kpisVisiveis, setKpisVisiveis] = useState<Set<KpiId>>(
    () => new Set(TODOS_KPIS.map((k) => k.id)),
  );
  const [menuCardsAberto, setMenuCardsAberto] = useState(false);

  // Dados principais
  const [zonas, setZonas] = useState<ZonaColeta[]>([]);
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [estatisticasDen, setEstatisticasDen] =
    useState<EstatisticasDenunciasResponse | null>(null);
  const [zonasMapa, setZonasMapa] = useState<MapaZonaItem[]>([]);
  const [zonasPesca, setZonasPesca] = useState<MapaZonaItem[]>([]);
  const [carregandoPainel, setCarregandoPainel] = useState(true);

  // Semáforo da zona selecionada no painel "Nosso rio, por zona"
  const [zonaSemaforoId, setZonaSemaforoId] = useState<number | null>(null);
  const [semaforoZona, setSemaforoZona] = useState<SemaforoConsolidadoResponse | null>(null);
  const [carregandoSemaforo, setCarregandoSemaforo] = useState(false);

  // Tabela de coletas recentes
  const zonaInicialUrl = searchParams.get("zona") ?? "";
  const [filtroZonaTabela, setFiltroZonaTabela] = useState<string>(zonaInicialUrl);
  const [buscaTabela, setBuscaTabela] = useState("");
  const [dataInicioTabela, setDataInicioTabela] = useState("");
  const [dataFimTabela, setDataFimTabela] = useState("");
  const [ordenarTabela, setOrdenarTabela] = useState<string>("-data_hora");
  const [paginaTabela, setPaginaTabela] = useState(1);
  const [coletas, setColetas] = useState<ColetaListItem[]>([]);
  const [totalColetasTabela, setTotalColetasTabela] = useState(0);
  const [carregandoTabela, setCarregandoTabela] = useState(true);

  // Modal de coleta
  const [modalColetaAberto, setModalColetaAberto] = useState(false);
  const [modoModalColeta, setModoModalColeta] = useState<"view" | "create" | "edit">("view");
  const [protocoloSelecionado, setProtocoloSelecionado] = useState<string | null>(null);

  const intervaloPeriodo = useMemo(() => calcularIntervaloPeriodo(periodo), [periodo]);

  useEffect(() => {
    apiTerritorio
      .zonas()
      .then((lista) => {
        setZonas(lista);
        if (lista.length > 0) {
          setZonaSemaforoId((atual) => atual ?? lista[0].id);
        }
      })
      .catch(() => {
        // tratado no painel
      });
  }, []);

  const carregarPainel = useCallback(async () => {
    setCarregandoPainel(true);
    try {
      const [dashRes, mapRes, estRes, pescaRes] = await Promise.all([
        apiPainel.dashboard({
          ...intervaloPeriodo,
          parametro:
            parametroGrafico === "taxa_conformidade" ? undefined : parametroGrafico,
        }),
        apiPainel.mapa({
          modo: "agua",
          ...intervaloPeriodo,
        }),
        apiDenuncias.estatisticas().catch(() => null),
        // Pesca & Economia: sem período, para OD e semáforo virem da mesma coleta (a mais recente).
        apiPainel.mapa({ modo: "agua", uso: "pesca", parametro: "od" }).catch(() => null),
      ]);
      setDashboard(dashRes);
      setZonasMapa(mapRes.zonas);
      setZonasPesca(pescaRes?.zonas ?? []);
      setEstatisticasDen(estRes);
    } catch (err) {
      toast.error(formatarErroApi(err, "Erro ao carregar indicadores do dashboard."));
    } finally {
      setCarregandoPainel(false);
    }
  }, [intervaloPeriodo, parametroGrafico]);

  useEffect(() => {
    void carregarPainel();
  }, [carregarPainel]);

  // Carrega semáforo da zona ativa no painel lateral
  useEffect(() => {
    if (!zonaSemaforoId) return;
    let ativo = true;
    setCarregandoSemaforo(true);
    apiColetas
      .semaforoZona(zonaSemaforoId)
      .then((res) => {
        if (ativo) setSemaforoZona(res);
      })
      .catch(() => {
        if (ativo) setSemaforoZona(null);
      })
      .finally(() => {
        if (ativo) setCarregandoSemaforo(false);
      });
    return () => {
      ativo = false;
    };
  }, [zonaSemaforoId]);

  const carregarTabelaColetas = useCallback(async () => {
    setCarregandoTabela(true);
    try {
      const res = await apiColetas.listar({
        page: paginaTabela,
        page_size: 8,
        zona_id: filtroZonaTabela ? Number(filtroZonaTabela) : undefined,
        busca: buscaTabela.trim() || undefined,
        data_inicio: dataInicioTabela || undefined,
        data_fim: dataFimTabela || undefined,
        ordenar: ordenarTabela,
      });
      setColetas(res.results);
      setTotalColetasTabela(res.count);
    } catch (err) {
      toast.error(formatarErroApi(err, "Erro ao carregar tabela de coletas."));
    } finally {
      setCarregandoTabela(false);
    }
  }, [
    paginaTabela,
    filtroZonaTabela,
    buscaTabela,
    dataInicioTabela,
    dataFimTabela,
    ordenarTabela,
  ]);

  useEffect(() => {
    void carregarTabelaColetas();
  }, [carregarTabelaColetas]);

  const toggleKpi = (id: KpiId) => {
    setKpisVisiveis((prev) => {
      const next = new Set(prev);
      if (next.has(id) && next.size > 1) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const alternarOrdenacao = (campo: "protocolo" | "data_hora" | "status_qualidade") => {
    setPaginaTabela(1);
    setOrdenarTabela((atual) => (atual === `-${campo}` ? campo : `-${campo}`));
  };

  const abrirDetalhesColeta = (protocolo: string) => {
    setProtocoloSelecionado(protocolo);
    setModoModalColeta("view");
    setModalColetaAberto(true);
  };

  const abrirNovaColeta = () => {
    setProtocoloSelecionado(null);
    setModoModalColeta("create");
    setModalColetaAberto(true);
  };

  const recarregarTudo = () => {
    void carregarPainel();
    void carregarTabelaColetas();
    if (zonaSemaforoId) {
      apiColetas
        .semaforoZona(zonaSemaforoId)
        .then(setSemaforoZona)
        .catch(() => undefined);
    }
  };

  // Série do gráfico AreaChart
  const agrupamento = dashboard?.agrupamento_serie ?? "dia";
  const dadosGrafico = useMemo(() => {
    if (!dashboard) return [];
    const agrup = dashboard.agrupamento_serie;
    if (parametroGrafico === "taxa_conformidade") {
      return dashboard.serie_evolucao
        .filter((p) => p.taxa_conformidade !== null)
        .map((p) => ({
          data: p.data,
          labelData: rotuloPeriodoSerie(p.data, agrup),
          valor: p.taxa_conformidade,
          detalhe: `${p.total} coleta(s)`,
        }));
    }
    return (dashboard.serie_parametro ?? [])
      .filter((p) => p.media !== null)
      .map((p) => ({
        data: p.data,
        labelData: rotuloPeriodoSerie(p.data, agrup),
        valor: p.media,
        detalhe:
          p.qtd_abaixo_lq > 0
            ? `${p.qtd_exatos} exato(s) · ${p.qtd_abaixo_lq} <LQ`
            : `${p.qtd_exatos} medição(ões)`,
      }));
  }, [dashboard, parametroGrafico]);

  const metaGrafico =
    parametroGrafico === "taxa_conformidade"
      ? { label: "Taxa de conformidade CONAMA", unit: "%" }
      : {
          label: PARAMETROS_POR_CHAVE[parametroGrafico]?.label ?? parametroGrafico,
          unit: PARAMETROS_POR_CHAVE[parametroGrafico]?.unit ?? "",
        };

  const qg = dashboard?.qualidade_geral;
  const ant = dashboard?.comparacao_periodo_anterior;
  const medias = dashboard?.medias_parametros ?? {};
  const mediasAnt = ant?.medias_parametros ?? {};

  const denunciasEmAberto =
    (estatisticasDen?.totais_por_status?.EM_ANALISE ?? 0) +
    (estatisticasDen?.totais_por_status?.ENCAMINHADA ?? 0);

  const totalPaginas = Math.max(1, Math.ceil(totalColetasTabela / 8));

  return (
    <div className="space-y-6">
      {/* Título e ação principal */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Painel da Bacia — Rio Ceará-Mirim
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Acompanhe a saúde do Rio Ceará-Mirim e a conformidade frente à CONAMA 357/2005.
          </p>
          <div className="mt-2">
            <SeloTransparencia visivel={Boolean(dashboard?.possui_dados_demonstrativos)} />
          </div>
        </div>
        {isTecnico && (
          <Button onClick={abrirNovaColeta}>
            <Plus className="size-4" />
            Nova coleta
          </Button>
        )}
      </div>

      {/* Barra de período e seletor de cards */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodSelector value={periodo} onChange={setPeriodo} />

        <div className="relative">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setMenuCardsAberto((v) => !v)}
          >
            <Filter className="size-3.5" />
            Filtrar cards
          </Button>
          {menuCardsAberto && (
            <div className="absolute right-0 z-20 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
              <p className="mb-2 text-xs font-semibold text-slate-700">Cards exibidos</p>
              <div className="space-y-1.5">
                {TODOS_KPIS.map((item) => (
                  <label
                    key={item.id}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={kpisVisiveis.has(item.id)}
                      onChange={() => toggleKpi(item.id)}
                      className="rounded border-slate-300 text-brand-dark focus:ring-brand-dark"
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Grade de KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpisVisiveis.has("total_coletas") && (
          <KpiCard
            titulo="Total de coletas"
            valor={carregandoPainel ? "…" : String(qg?.total_coletas ?? 0)}
            icone={FlaskConical}
            rodape={
              <TrendDelta
                atual={qg?.total_coletas}
                anterior={ant?.disponivel ? ant.total_coletas : null}
                higherIsBetter
              />
            }
          />
        )}

        {kpisVisiveis.has("ph") && (
          <KpiCard
            titulo="pH médio"
            valor={carregandoPainel ? "…" : formatarNumeroBR(medias.ph?.media, 2)}
            icone={Droplets}
            avisoLq={medias.ph?.tem_valores_abaixo_lq}
            rodape={
              <TrendDelta
                atual={medias.ph?.media}
                anterior={mediasAnt.ph?.media}
                higherIsBetter
              />
            }
          />
        )}

        {kpisVisiveis.has("od") && (
          <KpiCard
            titulo="Oxigênio dissolvido"
            valor={carregandoPainel ? "…" : formatarNumeroBR(medias.od?.media, 2)}
            unidade="mg/L"
            icone={Wind}
            avisoLq={medias.od?.tem_valores_abaixo_lq}
            rodape={
              <TrendDelta
                atual={medias.od?.media}
                anterior={mediasAnt.od?.media}
                higherIsBetter
              />
            }
          />
        )}

        {kpisVisiveis.has("turbidez") && (
          <KpiCard
            titulo="Turbidez média"
            valor={carregandoPainel ? "…" : formatarNumeroBR(medias.turbidez?.media, 1)}
            unidade="NTU"
            icone={Waves}
            avisoLq={medias.turbidez?.tem_valores_abaixo_lq}
            rodape={
              <TrendDelta
                atual={medias.turbidez?.media}
                anterior={mediasAnt.turbidez?.media}
                higherIsBetter={false}
              />
            }
          />
        )}

        {kpisVisiveis.has("coliformes") && (
          <KpiCard
            titulo="Coliformes termotolerantes"
            valor={
              carregandoPainel
                ? "…"
                : formatarNumeroBR(medias.coliformes_termotolerantes?.media, 0)
            }
            unidade="NMP/100mL"
            icone={Activity}
            avisoLq={medias.coliformes_termotolerantes?.tem_valores_abaixo_lq}
            rodape={
              <TrendDelta
                atual={medias.coliformes_termotolerantes?.media}
                anterior={mediasAnt.coliformes_termotolerantes?.media}
                higherIsBetter={false}
              />
            }
          />
        )}

        {kpisVisiveis.has("fosforo") && (
          <KpiCard
            titulo="Fósforo total"
            valor={carregandoPainel ? "…" : formatarNumeroBR(medias.fosforo_total?.media, 3)}
            unidade="mg/L"
            icone={Leaf}
            avisoLq={medias.fosforo_total?.tem_valores_abaixo_lq}
            rodape={
              <TrendDelta
                atual={medias.fosforo_total?.media}
                anterior={mediasAnt.fosforo_total?.media}
                higherIsBetter={false}
              />
            }
          />
        )}

        {kpisVisiveis.has("denuncias") && (
          <KpiCard
            titulo="Denúncias públicas"
            valor={carregandoPainel ? "…" : String(estatisticasDen?.total_publico ?? 0)}
            icone={MessageSquare}
            rodape={
              <span className="text-xs text-slate-500">
                {denunciasEmAberto} em acompanhamento ativo
              </span>
            }
          />
        )}

        {kpisVisiveis.has("conformidade") && (
          <KpiCard
            titulo="Conformidade CONAMA"
            valor={
              carregandoPainel
                ? "…"
                : qg?.taxa_conformidade !== null && qg?.taxa_conformidade !== undefined
                  ? `${formatarNumeroBR(qg.taxa_conformidade, 1)}%`
                  : "—"
            }
            icone={ShieldCheck}
            extraDireita={
              qg && qg.total_avaliadas > 0 ? (
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {qg.total_bom}B · {qg.total_atencao}A · {qg.total_critico}C
                </span>
              ) : undefined
            }
            rodape={
              <TrendDelta
                atual={qg?.taxa_conformidade}
                anterior={ant?.disponivel ? ant.taxa_conformidade : null}
                higherIsBetter
                isPercentagePoints
              />
            }
          />
        )}
      </div>

      {/* Gráfico de evolução + Nosso rio por zona & Semáforo */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Gráfico: 2/3 da largura no desktop; min-w-0 impede o gráfico de alargar a coluna */}
        <section className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Evolução da qualidade da água
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {agrupamento === "semana" ? "Média semanal" : "Média diária"} dos valores exatos
                no período selecionado (exclui registros &lt;LQ).
              </p>
            </div>
            <select
              aria-label="Parâmetro exibido no gráfico"
              value={parametroGrafico}
              onChange={(e) =>
                setParametroGrafico(
                  e.target.value as ParametroNumericoKey | "taxa_conformidade",
                )
              }
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-dark/20"
            >
              {PARAMETROS_GRAFICO_DASHBOARD.map((key) => (
                <option key={key} value={key}>
                  {PARAMETROS_POR_CHAVE[key]?.label ?? key}
                </option>
              ))}
              <option value="taxa_conformidade">Taxa de conformidade (%)</option>
            </select>
          </div>

          <div className="mt-5 h-[300px] w-full min-w-0">
            {carregandoPainel ? (
              <div className="h-full animate-pulse rounded-xl bg-slate-100" />
            ) : dadosGrafico.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-center">
                <p className="text-sm font-medium text-slate-700">
                  Sem medições suficientes para este período
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Experimente ampliar o intervalo ou selecionar outro parâmetro.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={dadosGrafico} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="areaVerde" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00796b" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#00796b" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="labelData"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      borderColor: "#e2e8f0",
                      fontSize: "12px",
                    }}
                    formatter={(val) => [
                      `${formatarNumeroBR(Number(val), 2)}${metaGrafico.unit ? ` ${metaGrafico.unit}` : ""}`,
                      metaGrafico.label,
                    ]}
                    labelFormatter={(_, payload) => {
                      const item = payload?.[0]?.payload as
                        | { data: string; detalhe: string }
                        | undefined;
                      return item
                        ? `${descricaoPeriodoSerie(item.data, agrupamento)} · ${item.detalhe}`
                        : "";
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="valor"
                    stroke="#00695c"
                    strokeWidth={2.2}
                    fill="url(#areaVerde)"
                    activeDot={{ r: 5, fill: "#00695c", stroke: "#ffffff", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          {dashboard && dashboard.top_parametros_criticos.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span className="font-medium text-slate-700">Mais fora do limite:</span>
              {dashboard.top_parametros_criticos.slice(0, 4).map((item) => (
                <span
                  key={item.parametro}
                  className="rounded-full bg-red-50 px-2.5 py-0.5 text-red-700"
                >
                  {PARAMETROS_POR_CHAVE[item.parametro]?.shortLabel ?? item.parametro} (
                  {item.ocorrencias})
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Nosso rio, por zona + Semáforo */}
        <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white lg:col-span-1">
          <RiverArtwork variant="panel" />
          <div className="flex flex-1 flex-col p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Nosso rio, por zona</h2>
                <p className="text-xs text-slate-500">
                  Selecione uma zona para ver o semáforo de uso da água.
                </p>
              </div>
              <Link
                to="/mapa"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-dark hover:underline"
              >
                Mapa <ArrowRight className="size-3.5" />
              </Link>
            </div>

            <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100">
              {zonasMapa.length === 0 ? (
                <p className="p-4 text-xs text-slate-500">Nenhuma zona cadastrada.</p>
              ) : (
                zonasMapa.map((z) => {
                  const selecionada = z.zona_id === zonaSemaforoId;
                  return (
                    <button
                      key={z.zona_id}
                      type="button"
                      onClick={() => setZonaSemaforoId(z.zona_id)}
                      className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                        selecionada ? "bg-emerald-50/70" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex size-7 items-center justify-center rounded-lg text-xs font-semibold tabular-nums ${
                            selecionada
                              ? "bg-brand-dark text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {String(z.ordem).padStart(2, "0")}
                        </span>
                        <div>
                          <p className="text-sm font-medium text-slate-900">{z.nome}</p>
                          <p className="text-xs text-slate-500">
                            {z.coletas?.total_coletas ?? 0}{" "}
                            {(z.coletas?.total_coletas ?? 0) === 1 ? "coleta" : "coletas"} no
                            período
                            {z.coletas?.coleta_desatualizada && (
                              <span className="ml-1.5 inline-flex items-center gap-0.5 text-amber-700">
                                · <AlertTriangle className="size-3" /> &gt;90d
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <QualityBadge
                        status={z.coletas?.status_ultima_coleta ?? "SEM_DADOS"}
                      />
                    </button>
                  );
                })
              )}
            </div>

            <div className="mt-4">
              <SemaforoCard
                dados={semaforoZona}
                carregando={carregandoSemaforo}
                compacto
              />
            </div>
          </div>
        </section>
      </div>

      <PescaEconomiaCard zonas={zonasPesca} carregando={carregandoPainel} />

      {/* Tabela de Coletas recentes */}
      <section className="rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">Coletas recentes</h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium tabular-nums text-slate-600">
                  {totalColetasTabela}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Clique em uma linha para inspecionar todos os 22 parâmetros e a avaliação CONAMA.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={buscaTabela}
                onChange={(e) => {
                  setPaginaTabela(1);
                  setBuscaTabela(e.target.value);
                }}
                placeholder="Buscar protocolo ou zona..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-dark/20"
              />
            </div>

            <select
              aria-label="Filtrar por zona"
              value={filtroZonaTabela}
              onChange={(e) => {
                const valor = e.target.value;
                setPaginaTabela(1);
                setFiltroZonaTabela(valor);
                if (valor) {
                  setSearchParams({ zona: valor });
                } else {
                  setSearchParams({});
                }
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-dark/20"
            >
              <option value="">Todas as zonas</option>
              {zonas.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.ordem}. {z.nome}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <input
                type="date"
                aria-label="Data inicial"
                value={dataInicioTabela}
                onChange={(e) => {
                  setPaginaTabela(1);
                  setDataInicioTabela(e.target.value);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              />
              <span>até</span>
              <input
                type="date"
                aria-label="Data final"
                value={dataFimTabela}
                onChange={(e) => {
                  setPaginaTabela(1);
                  setDataFimTabela(e.target.value);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => alternarOrdenacao("protocolo")}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Protocolo <ArrowUpDown className="size-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => alternarOrdenacao("data_hora")}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Data da coleta <ArrowUpDown className="size-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">Zona</th>
                <th className="px-4 py-3 font-medium">pH</th>
                <th className="px-4 py-3 font-medium">OD (mg/L)</th>
                <th className="px-4 py-3 font-medium">Turbidez</th>
                <th className="px-4 py-3 font-medium">Coliformes</th>
                <th className="px-4 py-3 font-medium">Responsável</th>
                <th className="px-5 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => alternarOrdenacao("status_qualidade")}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Qualidade <ArrowUpDown className="size-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {carregandoTabela ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx}>
                    <td colSpan={9} className="px-5 py-3.5">
                      <div className="h-5 animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ))
              ) : coletas.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-sm text-slate-500">
                    Nenhuma coleta encontrada com os filtros atuais.
                  </td>
                </tr>
              ) : (
                coletas.map((coleta) => (
                  <tr
                    key={coleta.protocolo}
                    onClick={() => abrirDetalhesColeta(coleta.protocolo)}
                    className="cursor-pointer transition-colors hover:bg-emerald-50/50"
                  >
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono font-semibold text-brand-dark">
                      {coleta.protocolo}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-slate-600">
                      {formatarDataBR(coleta.data_hora)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-800">
                      {coleta.zona_coleta_nome}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-slate-700">
                      {formatarNumeroBR(coleta.ph, 2)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-slate-700">
                      {formatarNumeroBR(coleta.od, 2)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-slate-700">
                      {coleta.turbidez !== null ? `${formatarNumeroBR(coleta.turbidez, 1)} NTU` : "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-slate-700">
                      {formatarNumeroBR(coleta.coliformes_termotolerantes, 0)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="inline-flex items-center gap-2 text-slate-700">
                        <span className="flex size-6 items-center justify-center rounded-full bg-sky-50 text-[10px] font-semibold text-sky-700">
                          {iniciaisNome(coleta.responsavel_nome)}
                        </span>
                        {coleta.responsavel_nome}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <QualityBadge status={coleta.status_qualidade} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          <span>
            Mostrando {coletas.length} de {totalColetasTabela} coletas
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={paginaTabela <= 1}
              onClick={() => setPaginaTabela((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            <span className="tabular-nums">
              {paginaTabela} / {totalPaginas}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={paginaTabela >= totalPaginas}
              onClick={() => setPaginaTabela((p) => Math.min(totalPaginas, p + 1))}
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      </section>

      <CollectionDialog
        open={modalColetaAberto}
        onOpenChange={setModalColetaAberto}
        mode={modoModalColeta}
        protocolo={protocoloSelecionado}
        zonas={zonas}
        onSaved={recarregarTudo}
        onDeleted={recarregarTudo}
      />
    </div>
  );
}

function KpiCard({
  titulo,
  valor,
  unidade,
  icone: Icone,
  avisoLq,
  extraDireita,
  rodape,
}: {
  titulo: string;
  valor: string;
  unidade?: string;
  icone: typeof FlaskConical;
  avisoLq?: boolean;
  extraDireita?: ReactNode;
  rodape: ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">{titulo}</p>
        <span className="flex size-8 items-center justify-center rounded-xl bg-emerald-50 text-brand-dark">
          <Icone className="size-4" />
        </span>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl font-bold tracking-tight tabular-nums text-slate-900">
            {valor}
          </span>
          {unidade && <span className="text-xs font-medium text-slate-400">{unidade}</span>}
        </div>
        {extraDireita}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div>{rodape}</div>
        {avisoLq && (
          <span
            title="Esta média considera apenas medições exatas; há registros abaixo do limite de quantificação (<LQ)."
            className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
          >
            inclui &lt;LQ
          </span>
        )}
      </div>
    </div>
  );
}
