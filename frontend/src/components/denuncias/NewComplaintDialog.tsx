import { CheckCircle2, Copy, ImagePlus, Shield, X } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { RiverMap } from "@/components/mapa/RiverMap";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { apiDenuncias, formatarErroApi } from "@/lib/api";
import {
  BBOX_BACIA,
  CATEGORIAS_DENUNCIA_LISTA,
  TAMANHO_MAX_FOTO_BYTES,
  TIPOS_FOTO_ACEITOS,
} from "@/lib/constants";
import type { CategoriaDenuncia } from "@/types/api";

interface NewComplaintDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (protocolo: string) => void;
}

export function NewComplaintDialog({
  open,
  onOpenChange,
  onCreated,
}: NewComplaintDialogProps) {
  const [categoria, setCategoria] = useState<CategoriaDenuncia>("DESCARTE_IRREGULAR_LIXO");
  const [localDescritivo, setLocalDescritivo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [endereco, setEndereco] = useState("");
  const [referencia, setReferencia] = useState("");
  const [dataOcorrencia, setDataOcorrencia] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [foto, setFoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [enviando, setEnviando] = useState(false);
  const [protocoloGerado, setProtocoloGerado] = useState<string | null>(null);

  const resetar = () => {
    setCategoria("DESCARTE_IRREGULAR_LIXO");
    setLocalDescritivo("");
    setDescricao("");
    setEndereco("");
    setReferencia("");
    setDataOcorrencia("");
    setLatitude("");
    setLongitude("");
    setFoto(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setProtocoloGerado(null);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) resetar();
    onOpenChange(next);
  };

  const handleFoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;

    if (!TIPOS_FOTO_ACEITOS.includes(file.type as (typeof TIPOS_FOTO_ACEITOS)[number])) {
      toast.error("Formato inválido. Envie imagem JPEG, PNG ou WEBP.");
      e.target.value = "";
      return;
    }
    if (file.size > TAMANHO_MAX_FOTO_BYTES) {
      toast.error("A imagem excede o limite de 5 MB.");
      e.target.value = "";
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFoto(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const removerFoto = () => {
    setFoto(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const temLat = latitude.trim() !== "";
    const temLng = longitude.trim() !== "";
    if (temLat !== temLng) {
      toast.error("Informe latitude e longitude juntas ou deixe ambas em branco.");
      return;
    }

    const fd = new FormData();
    fd.append("categoria", categoria);
    fd.append("local_descritivo", localDescritivo.trim());
    fd.append("descricao", descricao.trim());
    if (endereco.trim()) fd.append("endereco", endereco.trim());
    if (referencia.trim()) fd.append("referencia", referencia.trim());
    if (dataOcorrencia) fd.append("data_ocorrencia", new Date(dataOcorrencia).toISOString());
    if (temLat && temLng) {
      fd.append("latitude", latitude.replace(",", "."));
      fd.append("longitude", longitude.replace(",", "."));
    }
    if (foto) {
      fd.append("foto", foto);
    }

    setEnviando(true);
    try {
      const res = await apiDenuncias.registrar(fd);
      setProtocoloGerado(res.protocolo);
      toast.success(`Denúncia registrada com protocolo ${res.protocolo}.`);
      onCreated?.(res.protocolo);
    } catch (err) {
      toast.error(formatarErroApi(err, "Não foi possível registrar a denúncia."));
    } finally {
      setEnviando(false);
    }
  };

  const copiarProtocolo = async () => {
    if (!protocoloGerado) return;
    try {
      await navigator.clipboard.writeText(protocoloGerado);
      toast.success("Protocolo copiado.");
    } catch {
      toast.info(`Anote o protocolo: ${protocoloGerado}`);
    }
  };

  const latNum = latitude.trim() ? Number(latitude.replace(",", ".")) : NaN;
  const lngNum = longitude.trim() ? Number(longitude.replace(",", ".")) : NaN;
  const pontoMapa =
    !Number.isNaN(latNum) && !Number.isNaN(lngNum)
      ? { latitude: latNum, longitude: lngNum }
      : null;

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
      title={protocoloGerado ? "Denúncia registrada" : "Registrar denúncia ambiental"}
      description={
        protocoloGerado
          ? "Guarde o número de protocolo abaixo para acompanhar o andamento."
          : "Relato 100% anônimo. Sua denúncia passa por triagem técnica antes de aparecer no feed público."
      }
      maxWidthClass="max-w-2xl"
    >
      {protocoloGerado ? (
        <div className="space-y-5 py-2">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 text-center">
            <CheckCircle2 className="mx-auto size-10 text-brand-dark" />
            <p className="mt-3 text-sm font-medium text-emerald-950">
              Seu relato foi recebido pela equipe técnica
            </p>
            <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2">
              <span className="font-mono text-lg font-bold tracking-wide text-brand-dark">
                {protocoloGerado}
              </span>
              <button
                type="button"
                onClick={() => void copiarProtocolo()}
                title="Copiar protocolo"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <Copy className="size-4" />
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-emerald-900/80">
              Use este código no campo de consulta por protocolo na página de Denúncias para
              acompanhar cada etapa da análise.
            </p>
          </div>
          <div className="flex justify-end">
            <Button onClick={() => handleOpenChange(false)}>Fechar</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 text-xs text-emerald-950">
            <Shield className="mt-0.5 size-4 shrink-0 text-brand-dark" />
            <p>
              <strong>Anonimato garantido:</strong> não solicitamos nome, telefone, e-mail nem
              armazenamos seu IP. Metadados EXIF (como GPS da câmera) são removidos automaticamente
              das fotos enviadas.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Categoria *</label>
              <select
                required
                value={categoria}
                onChange={(e) => setCategoria(e.target.value as CategoriaDenuncia)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-dark/20"
              >
                {CATEGORIAS_DENUNCIA_LISTA.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Data aproximada da ocorrência (opcional)
              </label>
              <input
                type="datetime-local"
                value={dataOcorrencia}
                onChange={(e) => setDataOcorrencia(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-dark/20"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Descrição do local (exibida publicamente após triagem) *
            </label>
            <input
              type="text"
              required
              maxLength={255}
              value={localDescritivo}
              onChange={(e) => setLocalDescritivo(e.target.value)}
              placeholder="Ex.: Margem do rio, próximo à ponte do Centro"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-dark/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Descrição detalhada da ocorrência *
            </label>
            <textarea
              required
              rows={4}
              maxLength={2000}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Descreva o que foi observado (cor da água, cheiro, presença de resíduos, tubulação, etc.). Não informe dados pessoais."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-dark/20"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Endereço aproximado (opcional · uso interno da equipe)
              </label>
              <input
                type="text"
                maxLength={255}
                value={endereco}
                onChange={(e) => setEndereco(e.target.value)}
                placeholder="Nunca exibido publicamente"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Ponto de referência (opcional · uso interno)
              </label>
              <input
                type="text"
                maxLength={255}
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                placeholder="Ex.: Atrás da antiga passagem molhada"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          {/* Localização opcional no mapa */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-700">
                Localização aproximada no mapa (opcional · ajuda a vincular à zona)
              </p>
              {(latitude || longitude) && (
                <button
                  type="button"
                  onClick={() => {
                    setLatitude("");
                    setLongitude("");
                  }}
                  className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Limpar ponto
                </button>
              )}
            </div>
            <RiverMap
              mode="picker"
              heightClass="h-44"
              point={pontoMapa}
              onPickPoint={(lat, lng) => {
                setLatitude(String(lat));
                setLongitude(String(lng));
              }}
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder={`Latitude (${BBOX_BACIA.latMin} a ${BBOX_BACIA.latMax})`}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs tabular-nums text-slate-800"
              />
              <input
                type="text"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder={`Longitude (${BBOX_BACIA.lngMin} a ${BBOX_BACIA.lngMax})`}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs tabular-nums text-slate-800"
              />
            </div>
          </div>

          {/* Upload de foto */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Foto do local (opcional · JPEG, PNG ou WEBP até 5 MB)
            </label>
            {previewUrl ? (
              <div className="relative inline-block overflow-hidden rounded-xl border border-slate-200">
                <img
                  src={previewUrl}
                  alt="Pré-visualização da foto anexada"
                  className="h-36 w-56 object-cover"
                />
                <button
                  type="button"
                  onClick={removerFoto}
                  aria-label="Remover foto"
                  className="absolute right-2 top-2 rounded-full bg-slate-900/75 p-1 text-white hover:bg-slate-900 cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-xs text-slate-600 transition-colors hover:border-brand-dark hover:bg-emerald-50/30">
                <ImagePlus className="size-4 text-brand-dark" />
                <span>Clique para selecionar uma imagem</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFoto}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando}>
              {enviando ? "Enviando..." : "Enviar denúncia anônima"}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
