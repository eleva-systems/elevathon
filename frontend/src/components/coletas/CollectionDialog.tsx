import {
  AlertTriangle,
  Calendar,
  Edit3,
  FlaskConical,
  MapPin,
  Trash2,
  User,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { QualityBadge } from "@/components/common/Badges";
import { SemaforoCard } from "@/components/common/SemaforoCard";
import { RiverMap } from "@/components/mapa/RiverMap";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useAuth } from "@/contexts/AuthContext";
import { apiColetas, formatarErroApi } from "@/lib/api";
import {
  BBOX_BACIA,
  formatarDataBR,
  formatarNumeroBR,
  PARAMETROS_META,
} from "@/lib/constants";
import type {
  ColetaDetail,
  ColetaWritePayload,
  ParametroColetaKey,
  SemaforoConsolidadoResponse,
  ZonaColeta,
} from "@/types/api";

interface CollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "view" | "create" | "edit";
  protocolo?: string | null;
  zonas: ZonaColeta[];
  onSaved?: () => void;
  onDeleted?: () => void;
}

type FormParamValues = Partial<Record<ParametroColetaKey, string>>;

function toDatetimeLocal(iso: string | null | undefined): string {
  const data = iso ? new Date(iso) : new Date();
  if (Number.isNaN(data.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${data.getFullYear()}-${pad(data.getMonth() + 1)}-${pad(data.getDate())}T${pad(data.getHours())}:${pad(data.getMinutes())}`;
}

function extrairFormDeColeta(detalhe: ColetaDetail): FormParamValues {
  const valores: FormParamValues = {};
  const abaixoLq = detalhe.parametros_abaixo_lq ?? {};
  for (const meta of PARAMETROS_META) {
    if (meta.key in abaixoLq) {
      valores[meta.key] = abaixoLq[meta.key];
    } else if (meta.kind === "boolean") {
      const val = detalhe.teor_oleos_graxas;
      valores[meta.key] = val === null ? "" : val ? "true" : "false";
    } else {
      const val = detalhe[meta.key];
      valores[meta.key] = val !== null && val !== undefined ? String(val) : "";
    }
  }
  return valores;
}

const GRUPO_LABELS: Record<"fisico_quimico" | "nutrientes_micro" | "metais", string> = {
  fisico_quimico: "Parâmetros físico-químicos",
  nutrientes_micro: "Nutrientes e microbiológicos",
  metais: "Metais pesados",
};

export function CollectionDialog({
  open,
  onOpenChange,
  mode: initialMode,
  protocolo,
  zonas,
  onSaved,
  onDeleted,
}: CollectionDialogProps) {
  const { isTecnico } = useAuth();
  const [modo, setModo] = useState<"view" | "create" | "edit">(initialMode);
  const [detalhe, setDetalhe] = useState<ColetaDetail | null>(null);
  const [semaforo, setSemaforo] = useState<SemaforoConsolidadoResponse | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);

  // Estado do formulário (create / edit)
  const [zonaId, setZonaId] = useState<string>("");
  const [dataHora, setDataHora] = useState<string>("");
  const [latitude, setLatitude] = useState<string>("");
  const [longitude, setLongitude] = useState<string>("");
  const [paramsForm, setParamsForm] = useState<FormParamValues>({});

  useEffect(() => {
    if (!open) return;
    setModo(initialMode);
    setConfirmandoExclusao(false);

    if (initialMode === "create") {
      setDetalhe(null);
      setSemaforo(null);
      const primeiraZona = zonas[0];
      setZonaId(primeiraZona ? String(primeiraZona.id) : "");
      setDataHora(toDatetimeLocal(null));
      setLatitude(
        primeiraZona?.latitude !== null && primeiraZona?.latitude !== undefined
          ? String(primeiraZona.latitude)
          : "",
      );
      setLongitude(
        primeiraZona?.longitude !== null && primeiraZona?.longitude !== undefined
          ? String(primeiraZona.longitude)
          : "",
      );
      setParamsForm({});
      return;
    }

    if (!protocolo) return;
    let ativo = true;
    setCarregando(true);
    Promise.all([
      apiColetas.detalhar(protocolo),
      apiColetas.semaforoColeta(protocolo).catch(() => null),
    ])
      .then(([coletaRes, semaforoRes]) => {
        if (!ativo) return;
        setDetalhe(coletaRes);
        setSemaforo(semaforoRes);
        setZonaId(String(coletaRes.zona_coleta_id));
        setDataHora(toDatetimeLocal(coletaRes.data_hora));
        setLatitude(coletaRes.latitude !== null ? String(coletaRes.latitude) : "");
        setLongitude(coletaRes.longitude !== null ? String(coletaRes.longitude) : "");
        setParamsForm(extrairFormDeColeta(coletaRes));
      })
      .catch((err) => {
        if (!ativo) return;
        toast.error(formatarErroApi(err, "Não foi possível carregar os dados da coleta."));
        onOpenChange(false);
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [open, initialMode, protocolo, zonas, onOpenChange]);

  const handleTrocarZona = (novoId: string) => {
    setZonaId(novoId);
    if (modo === "create") {
      const z = zonas.find((item) => String(item.id) === novoId);
      if (z?.latitude !== null && z?.latitude !== undefined && z?.longitude !== null && z?.longitude !== undefined) {
        setLatitude(String(z.latitude));
        setLongitude(String(z.longitude));
      }
    }
  };

  const montarPayload = (): ColetaWritePayload | null => {
    const idZonaNum = Number(zonaId);
    if (!idZonaNum) {
      toast.error("Selecione uma zona de coleta.");
      return null;
    }
    if (!dataHora) {
      toast.error("Informe a data e hora da coleta.");
      return null;
    }
    const latNum = latitude.trim() ? Number(latitude.replace(",", ".")) : null;
    const lngNum = longitude.trim() ? Number(longitude.replace(",", ".")) : null;

    if (latNum === null || lngNum === null || Number.isNaN(latNum) || Number.isNaN(lngNum)) {
      toast.error("Informe latitude e longitude válidas dentro da bacia.");
      return null;
    }

    const parametros_abaixo_lq: Record<string, string> = {};
    const payload: ColetaWritePayload = {
      zona_coleta_id: idZonaNum,
      data_hora: new Date(dataHora).toISOString(),
      latitude: latNum,
      longitude: lngNum,
      parametros_abaixo_lq,
    };

    for (const meta of PARAMETROS_META) {
      const raw = (paramsForm[meta.key] ?? "").trim();
      if (!raw) {
        (payload as unknown as Record<string, unknown>)[meta.key] = null;
        continue;
      }

      if (meta.kind === "boolean") {
        payload.teor_oleos_graxas = raw === "true";
        continue;
      }

      if (raw.startsWith("<")) {
        parametros_abaixo_lq[meta.key] = raw;
        (payload as unknown as Record<string, unknown>)[meta.key] = null;
        continue;
      }

      const numero = Number(raw.replace(",", "."));
      if (Number.isNaN(numero)) {
        toast.error(`Valor inválido em "${meta.label}". Informe um número ou marcador como <0,01 ou <LD.`);
        return null;
      }
      (payload as unknown as Record<string, unknown>)[meta.key] =
        meta.kind === "int" ? Math.round(numero) : numero;
    }

    return payload;
  };

  const handleSalvar = async (e: FormEvent) => {
    e.preventDefault();
    const payload = montarPayload();
    if (!payload) return;

    setSalvando(true);
    try {
      let resultado: ColetaDetail;
      if (modo === "create") {
        resultado = await apiColetas.cadastrar(payload);
        toast.success(`Coleta ${resultado.protocolo} cadastrada com sucesso.`);
      } else if (detalhe) {
        resultado = await apiColetas.atualizar(detalhe.protocolo, payload);
        toast.success(`Coleta ${resultado.protocolo} atualizada.`);
      } else {
        return;
      }
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(formatarErroApi(err, "Erro ao salvar a coleta."));
    } finally {
      setSalvando(false);
    }
  };

  const handleExcluir = async () => {
    if (!detalhe) return;
    setSalvando(true);
    try {
      await apiColetas.excluir(detalhe.protocolo);
      toast.success(`Coleta ${detalhe.protocolo} excluída.`);
      onDeleted?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(formatarErroApi(err, "Não foi possível excluir a coleta."));
    } finally {
      setSalvando(false);
    }
  };

  const latParsed = latitude.trim() ? Number(latitude.replace(",", ".")) : NaN;
  const lngParsed = longitude.trim() ? Number(longitude.replace(",", ".")) : NaN;
  const pontoMapa =
    !Number.isNaN(latParsed) && !Number.isNaN(lngParsed)
      ? { latitude: latParsed, longitude: lngParsed }
      : null;

  const titulo =
    modo === "create"
      ? "Nova coleta laboratorial"
      : modo === "edit"
        ? `Editar coleta ${detalhe?.protocolo ?? ""}`
        : `Coleta ${detalhe?.protocolo ?? ""}`;

  const descricao =
    modo === "view"
      ? "Resultados analíticos, conformidade CONAMA 357/2005 e semáforo de uso da água."
      : "Todos os 22 parâmetros são opcionais. Valores abaixo do limite de quantificação podem ser informados como <0,01 ou <LD.";

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={titulo}
      description={descricao}
      maxWidthClass="max-w-4xl"
    >
      {carregando ? (
        <div className="space-y-3 py-8">
          <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
          <div className="h-28 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-44 animate-pulse rounded-xl bg-slate-100" />
        </div>
      ) : modo === "view" && detalhe ? (
        <div className="space-y-6">
          {/* Cabeçalho resumo */}
          <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-base font-bold text-brand-dark">
                  {detalhe.protocolo}
                </span>
                <QualityBadge status={detalhe.status_qualidade} />
                {detalhe.is_demonstrativo && (
                  <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    Dado demonstrativo
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5 text-slate-400" />
                  {detalhe.zona_coleta_nome} · {detalhe.municipio_nome}/{detalhe.uf}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="size-3.5 text-slate-400" />
                  {formatarDataBR(detalhe.data_hora, true)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <User className="size-3.5 text-slate-400" />
                  Responsável: {detalhe.responsavel_nome}
                  {detalhe.editada_por_nome ? ` (editada por ${detalhe.editada_por_nome})` : ""}
                </span>
              </div>
            </div>

            {isTecnico && (
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setModo("edit")}>
                  <Edit3 className="size-3.5" />
                  Editar
                </Button>
                {!confirmandoExclusao ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    onClick={() => setConfirmandoExclusao(true)}
                  >
                    <Trash2 className="size-3.5" />
                    Excluir
                  </Button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={salvando}
                      onClick={() => void handleExcluir()}
                    >
                      Confirmar exclusão
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmandoExclusao(false)}
                    >
                      Cancelar
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Motivo da avaliação CONAMA */}
          {detalhe.avaliacao_qualidade && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <FlaskConical className="size-4 text-brand-dark" />
                Avaliação CONAMA 357/2005 (Classe {detalhe.avaliacao_qualidade.classe_conama ?? 2})
              </div>
              <p className="text-xs leading-relaxed text-slate-600">
                {detalhe.avaliacao_qualidade.motivo}
              </p>
              {detalhe.avaliacao_qualidade.salinidade_fora_escopo && (
                <p className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  Salinidade acima de 0,5‰: classificação de água doce (CONAMA Classe 2) fora de
                  escopo.
                </p>
              )}
              {detalhe.avaliacao_qualidade.parametros_fora_do_limite.length > 0 && (
                <p className="text-xs text-red-700">
                  <strong>Fora do limite:</strong>{" "}
                  {detalhe.avaliacao_qualidade.parametros_fora_do_limite.join(", ")}
                </p>
              )}
              {detalhe.avaliacao_qualidade.parametros_em_atencao.length > 0 && (
                <p className="text-xs text-amber-700">
                  <strong>Em atenção:</strong>{" "}
                  {detalhe.avaliacao_qualidade.parametros_em_atencao.join(", ")}
                </p>
              )}
            </div>
          )}

          {/* Semáforo da coleta ("Posso usar essa água?") */}
          <SemaforoCard dados={semaforo} />

          {/* Todos os 22 parâmetros */}
          {(["fisico_quimico", "nutrientes_micro", "metais"] as const).map((grupo) => {
            const itens = PARAMETROS_META.filter((m) => m.group === grupo);
            return (
              <div key={grupo} className="space-y-2.5">
                <h4 className="text-xs font-semibold text-slate-500">{GRUPO_LABELS[grupo]}</h4>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {itens.map((meta) => {
                    const marcadorLq = detalhe.parametros_abaixo_lq?.[meta.key];
                    const valorBruto = detalhe[meta.key];
                    const avaliacaoItem = detalhe.avaliacao_qualidade?.detalhes?.[meta.key];

                    let valorTexto = "Não medido";
                    if (marcadorLq) {
                      valorTexto = marcadorLq;
                    } else if (meta.kind === "boolean" && valorBruto !== null) {
                      valorTexto = valorBruto ? "Presente" : "Ausente";
                    } else if (typeof valorBruto === "number") {
                      valorTexto = `${formatarNumeroBR(valorBruto, meta.decimals ?? 2)}${meta.unit ? ` ${meta.unit}` : ""}`;
                    }

                    const statusBorder =
                      avaliacaoItem?.status === "CRITICO"
                        ? "border-red-200 bg-red-50/40"
                        : avaliacaoItem?.status === "ATENCAO"
                          ? "border-amber-200 bg-amber-50/40"
                          : "border-slate-200 bg-white";

                    return (
                      <div key={meta.key} className={`rounded-lg border px-3 py-2.5 ${statusBorder}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-500">{meta.label}</span>
                          {marcadorLq && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              &lt;LQ
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                          {valorTexto}
                        </p>
                        {avaliacaoItem?.motivo && avaliacaoItem.status !== "BOM" && (
                          <p className="mt-0.5 text-[11px] text-slate-500">{avaliacaoItem.motivo}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Coordenadas no mini-mapa */}
          {detalhe.latitude !== null && detalhe.longitude !== null && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold">Localização da coleta</span>
                <span className="font-mono tabular-nums">
                  {detalhe.latitude.toFixed(5)}, {detalhe.longitude.toFixed(5)}
                </span>
              </div>
              <RiverMap
                mode="point"
                heightClass="h-48"
                point={{ latitude: detalhe.latitude, longitude: detalhe.longitude }}
              />
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={(e) => void handleSalvar(e)} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Zona de coleta *
              </label>
              <select
                required
                value={zonaId}
                onChange={(e) => handleTrocarZona(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-dark/20"
              >
                <option value="">Selecione uma zona</option>
                {zonas.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.ordem}. {z.nome} ({z.municipio_nome})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Data e hora da coleta *
              </label>
              <input
                type="datetime-local"
                required
                value={dataHora}
                onChange={(e) => setDataHora(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-dark/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Latitude * ({BBOX_BACIA.latMin} a {BBOX_BACIA.latMax})
              </label>
              <input
                type="text"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="-5.6345"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-dark/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Longitude * ({BBOX_BACIA.lngMin} a {BBOX_BACIA.lngMax})
              </label>
              <input
                type="text"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="-35.4255"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-dark/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs text-slate-500">
              Clique no mapa para ajustar as coordenadas da coleta dentro da bacia:
            </p>
            <RiverMap
              mode="picker"
              heightClass="h-44"
              point={pontoMapa}
              onPickPoint={(lat, lng) => {
                setLatitude(String(lat));
                setLongitude(String(lng));
              }}
            />
          </div>

          {(["fisico_quimico", "nutrientes_micro", "metais"] as const).map((grupo) => {
            const itens = PARAMETROS_META.filter((m) => m.group === grupo);
            return (
              <div key={grupo} className="space-y-3">
                <h4 className="border-b border-slate-100 pb-1.5 text-xs font-semibold text-slate-600">
                  {GRUPO_LABELS[grupo]}
                </h4>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {itens.map((meta) => (
                    <div key={meta.key}>
                      <label className="mb-1 block text-xs text-slate-600">
                        {meta.label}
                        {meta.unit ? ` (${meta.unit})` : ""}
                      </label>
                      {meta.kind === "boolean" ? (
                        <select
                          value={paramsForm[meta.key] ?? ""}
                          onChange={(e) =>
                            setParamsForm((prev) => ({ ...prev, [meta.key]: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-dark/20"
                        >
                          <option value="">Não informado</option>
                          <option value="false">Ausente</option>
                          <option value="true">Presente</option>
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={paramsForm[meta.key] ?? ""}
                          onChange={(e) =>
                            setParamsForm((prev) => ({ ...prev, [meta.key]: e.target.value }))
                          }
                          placeholder="Opcional (ou <LD)"
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-dark/20"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              variant="secondary"
              onClick={() => (modo === "edit" && detalhe ? setModo("view") : onOpenChange(false))}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando}>
              {salvando
                ? "Salvando..."
                : modo === "create"
                  ? "Cadastrar coleta"
                  : "Salvar alterações"}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
