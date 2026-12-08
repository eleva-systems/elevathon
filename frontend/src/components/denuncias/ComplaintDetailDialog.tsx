import { Calendar, Clock, Link2, MapPin, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ComplaintStatusBadge } from "@/components/common/Badges";
import { RiverMap } from "@/components/mapa/RiverMap";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { apiDenuncias, formatarErroApi } from "@/lib/api";
import {
  CATEGORIAS_DENUNCIA_LABELS,
  formatarDataBR,
  STATUS_DENUNCIA_LABELS,
  STATUS_EXIGEM_PARECER,
  TRANSICOES_DENUNCIA,
} from "@/lib/constants";
import type {
  DenunciaPublicaItem,
  DenunciaTecnicaDetail,
  StatusDenuncia,
  ZonaColeta,
} from "@/types/api";

interface ComplaintDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modoTecnico: boolean;
  denunciaPublica?: DenunciaPublicaItem | null;
  protocoloTecnico?: string | null;
  zonas: ZonaColeta[];
  onUpdated?: () => void;
}

export function ComplaintDetailDialog({
  open,
  onOpenChange,
  modoTecnico,
  denunciaPublica,
  protocoloTecnico,
  zonas,
  onUpdated,
}: ComplaintDetailDialogProps) {
  const [detalheTec, setDetalheTec] = useState<DenunciaTecnicaDetail | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);

  // Formulários técnicos
  const [novoStatus, setNovoStatus] = useState<StatusDenuncia | "">("");
  const [parecer, setParecer] = useState("");
  const [zonaEdit, setZonaEdit] = useState<string>("");
  const [coletaRef, setColetaRef] = useState("");
  const [coletaVer, setColetaVer] = useState("");
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirmandoExclusao(false);
    setParecer("");

    if (!modoTecnico || !protocoloTecnico) {
      setDetalheTec(null);
      return;
    }

    let ativo = true;
    setCarregando(true);
    apiDenuncias
      .detalharTecnico(protocoloTecnico)
      .then((res) => {
        if (!ativo) return;
        setDetalheTec(res);
        const proximos = TRANSICOES_DENUNCIA[res.status] ?? [];
        setNovoStatus(proximos[0] ?? "");
        setZonaEdit(res.zona_coleta_id ? String(res.zona_coleta_id) : "");
        setColetaRef(res.coleta_referencia_protocolo ?? "");
        setColetaVer(res.coleta_verificacao_protocolo ?? "");
      })
      .catch((err) => {
        if (!ativo) return;
        toast.error(formatarErroApi(err, "Erro ao carregar detalhe técnico da denúncia."));
        onOpenChange(false);
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [open, modoTecnico, protocoloTecnico, onOpenChange]);

  const handleAlterarStatus = async (e: FormEvent) => {
    e.preventDefault();
    if (!detalheTec || !novoStatus) return;

    if (STATUS_EXIGEM_PARECER.has(novoStatus) && !parecer.trim()) {
      toast.error("Informe o parecer técnico para encerrar a denúncia neste status.");
      return;
    }

    setSalvando(true);
    try {
      const atualizado = await apiDenuncias.alterarStatus(detalheTec.protocolo, {
        status: novoStatus,
        parecer: parecer.trim(),
      });
      setDetalheTec(atualizado);
      setParecer("");
      const proximos = TRANSICOES_DENUNCIA[atualizado.status] ?? [];
      setNovoStatus(proximos[0] ?? "");
      toast.success(`Status alterado para ${STATUS_DENUNCIA_LABELS[atualizado.status]}.`);
      onUpdated?.();
    } catch (err) {
      toast.error(formatarErroApi(err, "Não foi possível alterar o status."));
    } finally {
      setSalvando(false);
    }
  };

  const handleCorrigirZona = async () => {
    if (!detalheTec) return;
    setSalvando(true);
    try {
      const atualizado = await apiDenuncias.corrigirZona(
        detalheTec.protocolo,
        zonaEdit ? Number(zonaEdit) : null,
      );
      setDetalheTec(atualizado);
      toast.success("Zona de coleta atualizada.");
      onUpdated?.();
    } catch (err) {
      toast.error(formatarErroApi(err, "Erro ao atualizar zona."));
    } finally {
      setSalvando(false);
    }
  };

  const handleAssociarColetas = async (e: FormEvent) => {
    e.preventDefault();
    if (!detalheTec) return;
    setSalvando(true);
    try {
      const atualizado = await apiDenuncias.associarColetas(detalheTec.protocolo, {
        coleta_referencia: coletaRef.trim() || null,
        coleta_verificacao: coletaVer.trim() || null,
      });
      setDetalheTec(atualizado);
      toast.success("Coletas antes/depois atualizadas.");
      onUpdated?.();
    } catch (err) {
      toast.error(formatarErroApi(err, "Erro ao associar coletas."));
    } finally {
      setSalvando(false);
    }
  };

  const handleExcluir = async () => {
    if (!detalheTec) return;
    setSalvando(true);
    try {
      await apiDenuncias.excluirTecnico(detalheTec.protocolo);
      toast.success(`Denúncia ${detalheTec.protocolo} removida.`);
      onUpdated?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(formatarErroApi(err, "Não foi possível remover a denúncia."));
    } finally {
      setSalvando(false);
    }
  };

  const protocoloTitulo = modoTecnico
    ? detalheTec?.protocolo ?? protocoloTecnico ?? ""
    : denunciaPublica?.protocolo ?? "";

  const transicoesDisponiveis = detalheTec ? TRANSICOES_DENUNCIA[detalheTec.status] ?? [] : [];
  const exigeParecer = novoStatus !== "" && STATUS_EXIGEM_PARECER.has(novoStatus);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Denúncia ${protocoloTitulo}`}
      description={
        modoTecnico
          ? "Análise técnica, máquina de estados, correção de zona e vínculo de coletas antes/depois."
          : "Registro público acompanhado pela equipe da bacia."
      }
      maxWidthClass="max-w-3xl"
    >
      {carregando ? (
        <div className="space-y-3 py-6">
          <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
          <div className="h-44 animate-pulse rounded-xl bg-slate-100" />
        </div>
      ) : !modoTecnico && denunciaPublica ? (
        <div className="space-y-5">
          {denunciaPublica.foto && (
            <img
              src={denunciaPublica.foto}
              alt="Foto da ocorrência ambiental"
              className="max-h-72 w-full rounded-xl border border-slate-200 object-cover"
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <ComplaintStatusBadge status={denunciaPublica.status} />
              <span className="font-mono text-xs font-semibold text-slate-500">
                {denunciaPublica.protocolo}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <Calendar className="size-3.5" />
              Registrada em {formatarDataBR(denunciaPublica.criado_em)}
            </span>
          </div>

          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {CATEGORIAS_DENUNCIA_LABELS[denunciaPublica.categoria] ?? denunciaPublica.categoria}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {denunciaPublica.descricao}
            </p>
          </div>

          <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600 sm:grid-cols-2">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-brand-dark" />
              <div>
                <p className="font-medium text-slate-900">Local descrito</p>
                <p className="mt-0.5">{denunciaPublica.local_descritivo}</p>
              </div>
            </div>
            <div>
              <p className="font-medium text-slate-900">Zona da bacia</p>
              <p className="mt-0.5">{denunciaPublica.zona ?? "Em classificação"}</p>
              {denunciaPublica.data_ocorrencia && (
                <p className="mt-1 text-slate-500">
                  Ocorrência: {formatarDataBR(denunciaPublica.data_ocorrencia, true)}
                </p>
              )}
            </div>
          </div>
        </div>
      ) : modoTecnico && detalheTec ? (
        <div className="space-y-6">
          {/* Resumo técnico */}
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-bold text-brand-dark">
                  {detalheTec.protocolo}
                </span>
                <ComplaintStatusBadge status={detalheTec.status} />
                <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[11px] text-slate-600">
                  Canal: {detalheTec.canal}
                </span>
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {CATEGORIAS_DENUNCIA_LABELS[detalheTec.categoria] ?? detalheTec.categoria}
              </p>
              <p className="text-xs text-slate-500">
                Criada em {formatarDataBR(detalheTec.criado_em, true)}
                {detalheTec.data_ocorrencia
                  ? ` · Ocorrência: ${formatarDataBR(detalheTec.data_ocorrencia, true)}`
                  : ""}
              </p>
            </div>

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
                  Confirmar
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

          {detalheTec.foto && (
            <img
              src={detalheTec.foto}
              alt="Foto enviada na denúncia"
              className="max-h-64 w-full rounded-xl border border-slate-200 object-cover"
            />
          )}

          <div className="space-y-3 text-sm text-slate-700">
            <p className="leading-relaxed">{detalheTec.descricao}</p>
            <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs sm:grid-cols-2">
              <div>
                <span className="font-medium text-slate-500">Local descritivo (público):</span>
                <p className="mt-0.5 text-slate-900">{detalheTec.local_descritivo}</p>
              </div>
              <div>
                <span className="font-medium text-slate-500">Endereço (interno):</span>
                <p className="mt-0.5 text-slate-900">{detalheTec.endereco || "Não informado"}</p>
              </div>
              <div>
                <span className="font-medium text-slate-500">Referência (interno):</span>
                <p className="mt-0.5 text-slate-900">{detalheTec.referencia || "Não informada"}</p>
              </div>
              <div>
                <span className="font-medium text-slate-500">Coordenadas (uso interno):</span>
                <p className="mt-0.5 font-mono text-slate-900">
                  {detalheTec.latitude !== null && detalheTec.longitude !== null
                    ? `${detalheTec.latitude.toFixed(5)}, ${detalheTec.longitude.toFixed(5)}`
                    : "Não informadas"}
                </p>
              </div>
            </div>
          </div>

          {detalheTec.latitude !== null && detalheTec.longitude !== null && (
            <RiverMap
              mode="point"
              heightClass="h-44"
              point={{ latitude: detalheTec.latitude, longitude: detalheTec.longitude }}
            />
          )}

          {/* Ação 1: Máquina de estados */}
          <form
            onSubmit={(e) => void handleAlterarStatus(e)}
            className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldCheck className="size-4 text-brand-dark" />
              Alterar status da denúncia
            </div>

            {transicoesDisponiveis.length === 0 ? (
              <p className="text-xs text-slate-600">
                Esta denúncia encontra-se em status terminal (
                <strong>{STATUS_DENUNCIA_LABELS[detalheTec.status]}</strong>) e não permite novas
                transições.
              </p>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Próximo status permitido
                    </label>
                    <select
                      value={novoStatus}
                      onChange={(e) => setNovoStatus(e.target.value as StatusDenuncia)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                    >
                      {transicoesDisponiveis.map((st) => (
                        <option key={st} value={st}>
                          {STATUS_DENUNCIA_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Parecer técnico {exigeParecer ? "* (obrigatório para desfecho final)" : "(opcional)"}
                  </label>
                  <textarea
                    rows={3}
                    required={exigeParecer}
                    value={parecer}
                    onChange={(e) => setParecer(e.target.value)}
                    placeholder="Descreva a avaliação técnica ou encaminhamento realizado..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={salvando}>
                    {salvando ? "Salvando..." : "Registrar transição"}
                  </Button>
                </div>
              </>
            )}
          </form>

          {/* Ação 2: Corrigir zona & Ação 3: Coletas antes/depois */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold text-slate-900">Zona de coleta associada</p>
              <select
                value={zonaEdit}
                onChange={(e) => setZonaEdit(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="">Sem zona definida</option>
                {zonas.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.ordem}. {z.nome} ({z.municipio_nome})
                  </option>
                ))}
              </select>
              <Button
                variant="secondary"
                size="sm"
                disabled={salvando}
                onClick={() => void handleCorrigirZona()}
              >
                Atualizar zona
              </Button>
            </div>

            <form
              onSubmit={(e) => void handleAssociarColetas(e)}
              className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4"
            >
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Link2 className="size-3.5 text-brand-dark" />
                Coletas Antes / Depois
              </p>
              <input
                type="text"
                value={coletaRef}
                onChange={(e) => setColetaRef(e.target.value)}
                placeholder="Referência (ex.: COL-0001)"
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-xs text-slate-900"
              />
              <input
                type="text"
                value={coletaVer}
                onChange={(e) => setColetaVer(e.target.value)}
                placeholder="Verificação posterior (ex.: COL-0010)"
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-xs text-slate-900"
              />
              <Button type="submit" variant="secondary" size="sm" disabled={salvando}>
                Salvar vínculo
              </Button>
            </form>
          </div>

          {/* Histórico de status */}
          <div className="space-y-2.5">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Clock className="size-3.5 text-slate-400" />
              Histórico de movimentações
            </h4>
            <div className="space-y-2">
              {detalheTec.historico_status.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ComplaintStatusBadge status={item.status_novo} />
                      <span className="text-slate-500">
                        {item.autor_nome ? `por ${item.autor_nome}` : "Registro automático"}
                      </span>
                    </div>
                    <span className="tabular-nums text-slate-400">
                      {formatarDataBR(item.criado_em, true)}
                    </span>
                  </div>
                  {item.parecer && (
                    <p className="mt-2 leading-relaxed text-slate-700">{item.parecer}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}
