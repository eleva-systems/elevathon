import { AlertTriangle, Layers, MapPin, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { QualityBadge } from "@/components/common/Badges";
import { RiverMap } from "@/components/mapa/RiverMap";
import { Button } from "@/components/ui/Button";
import { apiPainel, apiTerritorio, formatarErroApi } from "@/lib/api";
import {
  calcularIntervaloPeriodo,
  CATEGORIAS_DENUNCIA_LISTA,
  PARAMETROS_GRAFICO_DASHBOARD,
  PARAMETROS_POR_CHAVE,
  PERIOD_OPTIONS,
  STATUS_DENUNCIA_LABELS,
  STATUS_PUBLICOS_DENUNCIA,
  type PeriodPreset,
} from "@/lib/constants";
import type { MapaResponse, ModoMapa, Municipio, ZonaColeta } from "@/types/api";

export function MapPage() {
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [zonasCatalogo, setZonasCatalogo] = useState<ZonaColeta[]>([]);

  // Filtros do formulário
  const [modo, setModo] = useState<ModoMapa>("combinado");
  const [municipioId, setMunicipioId] = useState<string>("");
  const [parametro, setParametro] = useState<string>("");
  const [periodo, setPeriodo] = useState<PeriodPreset>("30d");
  const [categoriaDenuncia, setCategoriaDenuncia] = useState<string>("");
  const [statusDenuncia, setStatusDenuncia] = useState<string>("");
  const [zonaSelecionadaId, setZonaSelecionadaId] = useState<number | null>(null);

  // Camadas visuais
  const [mostrarColetas, setMostrarColetas] = useState(true);
  const [mostrarDenuncias, setMostrarDenuncias] = useState(true);
  const [satelite, setSatelite] = useState(false);

  const [dadosMapa, setDadosMapa] = useState<MapaResponse | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    Promise.all([apiTerritorio.municipios(), apiTerritorio.zonas()])
      .then(([muns, zns]) => {
        setMunicipios(muns);
        setZonasCatalogo(zns);
      })
      .catch(() => undefined);
  }, []);

  const buscarMapa = useCallback(
    async (overrides?: {
      modo?: ModoMapa;
      municipioId?: string;
      parametro?: string;
      periodo?: PeriodPreset;
      categoriaDenuncia?: string;
      statusDenuncia?: string;
    }) => {
      const m = overrides?.modo ?? modo;
      const mun = overrides?.municipioId ?? municipioId;
      const param = overrides?.parametro ?? parametro;
      const per = overrides?.periodo ?? periodo;
      const cat = overrides?.categoriaDenuncia ?? categoriaDenuncia;
      const st = overrides?.statusDenuncia ?? statusDenuncia;

      setCarregando(true);
      try {
        const intervalo = calcularIntervaloPeriodo(per);
        const res = await apiPainel.mapa({
          modo: m,
          municipio_id: mun ? Number(mun) : undefined,
          parametro: param || undefined,
          categoria_denuncia: cat || undefined,
          status_denuncia: st || undefined,
          ...intervalo,
        });
        setDadosMapa(res);
      } catch (err) {
        toast.error(formatarErroApi(err, "Erro ao carregar os dados do mapa."));
      } finally {
        setCarregando(false);
      }
    },
    [modo, municipioId, parametro, periodo, categoriaDenuncia, statusDenuncia],
  );

  useEffect(() => {
    void buscarMapa();
  }, []);

  const handleLimpar = () => {
    setModo("combinado");
    setMunicipioId("");
    setParametro("");
    setPeriodo("30d");
    setCategoriaDenuncia("");
    setStatusDenuncia("");
    setZonaSelecionadaId(null);
    setMostrarColetas(true);
    setMostrarDenuncias(true);
    setSatelite(false);
    void buscarMapa({
      modo: "combinado",
      municipioId: "",
      parametro: "",
      periodo: "30d",
      categoriaDenuncia: "",
      statusDenuncia: "",
    });
  };

  const zonaAtiva = dadosMapa?.zonas.find((z) => z.zona_id === zonaSelecionadaId) ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Mapa de monitoramento
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Visão geográfica por zona de coleta utilizando apenas centroides para preservar o
            anonimato das denúncias.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600">
          <MapPin className="size-3.5 text-[#047857]" />
          Bacia do Rio Ceará-Mirim, RN
        </span>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Mapa Leaflet */}
        <div className="space-y-3 lg:col-span-8 xl:col-span-9">
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-2">
            <RiverMap
              mode="zones"
              heightClass="h-[520px]"
              zonas={dadosMapa?.zonas ?? []}
              modoCamada={dadosMapa?.modo ?? modo}
              mostrarColetas={mostrarColetas}
              mostrarDenuncias={mostrarDenuncias}
              satelite={satelite}
              zonaDestacadaId={zonaSelecionadaId}
              onSelectZona={setZonaSelecionadaId}
            />

            {/* Legenda sobreposta */}
            <div className="pointer-events-auto absolute bottom-5 left-5 z-[400] rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-2.5 text-xs shadow-md backdrop-blur-xs">
              <p className="font-semibold text-slate-800">
                Qualidade da água · {dadosMapa?.total_coletas ?? 0} coletas
                {dadosMapa && dadosMapa.modo !== "agua"
                  ? ` · ${dadosMapa.total_denuncias_publicas} denúncias públicas`
                  : ""}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-[#047857]" /> Boa
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-[#d97706]" /> Atenção
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-[#dc2626]" /> Crítica
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-slate-400" /> Sem dados
                </span>
              </div>
            </div>
          </div>

          {/* Alertas de cobertura territorial */}
          {dadosMapa && (dadosMapa.zonas_sem_centroide > 0 || dadosMapa.denuncias_sem_zona > 0) && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900">
              <AlertTriangle className="size-4 shrink-0 text-amber-600" />
              {dadosMapa.zonas_sem_centroide > 0 && (
                <span>
                  {dadosMapa.zonas_sem_centroide} zona(s) ainda não possuem centroide geográfico.
                </span>
              )}
              {dadosMapa.denuncias_sem_zona > 0 && (
                <span>
                  {dadosMapa.denuncias_sem_zona} denúncia(s) pública(s) ainda não associada(s) a uma
                  zona.
                </span>
              )}
            </div>
          )}

          {/* Resumo da zona clicada */}
          {zonaAtiva && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {zonaAtiva.ordem}. {zonaAtiva.nome} — {zonaAtiva.municipio}/{zonaAtiva.uf}
                  </h2>
                  {zonaAtiva.coletas && (
                    <QualityBadge status={zonaAtiva.coletas.status_ultima_coleta} />
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {zonaAtiva.coletas
                    ? `${zonaAtiva.coletas.total_coletas} coleta(s) no período`
                    : "Camada de água oculta"}
                  {zonaAtiva.denuncias
                    ? ` · ${zonaAtiva.denuncias.total_denuncias} denúncia(s) pública(s) agregada(s)`
                    : ""}
                </p>
              </div>
              <Link
                to={`/?zona=${zonaAtiva.zona_id}`}
                className="text-xs font-medium text-[#047857] hover:underline"
              >
                Ver coletas desta zona no Dashboard →
              </Link>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>Coordenadas individuais de denúncias nunca são exibidas no mapa público.</span>
            <Link to="/denuncias" className="font-medium text-[#047857] hover:underline">
              Registrar uma denúncia anônima →
            </Link>
          </div>
        </div>

        {/* Painel de Filtros do mapa */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4 xl:col-span-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <SlidersHorizontal className="size-4 text-[#047857]" />
            Filtros do mapa
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Fonte da camada
              </label>
              <select
                value={modo}
                onChange={(e) => setModo(e.target.value as ModoMapa)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
              >
                <option value="combinado">Água e denúncias</option>
                <option value="agua">Apenas dados da água</option>
                <option value="denuncias">Apenas denúncias públicas</option>
              </select>
            </div>

            {municipios.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Município</label>
                <select
                  value={municipioId}
                  onChange={(e) => setMunicipioId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                >
                  <option value="">Todos os municípios</option>
                  {municipios.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nome} ({m.uf})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Parâmetro</label>
              <select
                value={parametro}
                onChange={(e) => setParametro(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
              >
                <option value="">Qualidade geral (CONAMA)</option>
                {PARAMETROS_GRAFICO_DASHBOARD.map((key) => (
                  <option key={key} value={key}>
                    {PARAMETROS_POR_CHAVE[key]?.label ?? key}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Período</label>
              <select
                value={periodo}
                onChange={(e) => setPeriodo(e.target.value as PeriodPreset)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
              >
                {PERIOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Focar zona de coleta
              </label>
              <select
                value={zonaSelecionadaId ?? ""}
                onChange={(e) =>
                  setZonaSelecionadaId(e.target.value ? Number(e.target.value) : null)
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
              >
                <option value="">Todas as zonas</option>
                {zonasCatalogo.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.ordem}. {z.nome}
                  </option>
                ))}
              </select>
            </div>

            {modo !== "agua" && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Categoria da denúncia
                  </label>
                  <select
                    value={categoriaDenuncia}
                    onChange={(e) => setCategoriaDenuncia(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="">Todas as categorias</option>
                    {CATEGORIAS_DENUNCIA_LISTA.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Status público da denúncia
                  </label>
                  <select
                    value={statusDenuncia}
                    onChange={(e) => setStatusDenuncia(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="">Todos os status públicos</option>
                    {STATUS_PUBLICOS_DENUNCIA.map((st) => (
                      <option key={st} value={st}>
                        {STATUS_DENUNCIA_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div className="space-y-2 border-t border-slate-100 pt-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Layers className="size-3.5 text-slate-400" />
                Camadas visuais
              </p>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={mostrarColetas}
                  onChange={(e) => setMostrarColetas(e.target.checked)}
                  className="rounded border-slate-300 text-[#047857]"
                />
                Pontos de coleta (centroides)
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={mostrarDenuncias}
                  onChange={(e) => setMostrarDenuncias(e.target.checked)}
                  className="rounded border-slate-300 text-[#047857]"
                />
                Denúncias agregadas por zona
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={satelite}
                  onChange={(e) => setSatelite(e.target.checked)}
                  className="rounded border-slate-300 text-[#047857]"
                />
                Imagem de satélite
              </label>
            </div>

            <div className="space-y-2 pt-2">
              <Button
                className="w-full"
                disabled={carregando}
                onClick={() => void buscarMapa()}
              >
                {carregando ? "Atualizando..." : "Aplicar filtros"}
              </Button>
              <Button
                variant="secondary"
                className="w-full"
                onClick={handleLimpar}
              >
                <RotateCcw className="size-3.5" />
                Limpar filtros
              </Button>
            </div>

            <p className="text-[11px] leading-relaxed text-slate-400">
              Coletas com mais de {dadosMapa?.dias_max_coleta_recente ?? 90} dias são sinalizadas
              como desatualizadas no popup de cada zona.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
