import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { apiPlanilhas, formatarErroApi } from "@/lib/api";
import type { PlanilhaConfirmarResponse, PlanilhaPreviaResponse } from "@/types/api";

interface ImportSpreadsheetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported?: () => void;
}

export function ImportSpreadsheetDialog({
  open,
  onOpenChange,
  onImported,
}: ImportSpreadsheetDialogProps) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<PlanilhaPreviaResponse | null>(null);
  const [resultado, setResultado] = useState<PlanilhaConfirmarResponse | null>(null);
  const [carregando, setCarregando] = useState(false);

  const resetar = () => {
    setArquivo(null);
    setPrevia(null);
    setResultado(null);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) resetar();
    onOpenChange(next);
  };

  const handleSelecionarArquivo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setArquivo(file);
    setPrevia(null);
    setResultado(null);
  };

  const handleValidarPrevia = async () => {
    if (!arquivo) return;
    setCarregando(true);
    try {
      const res = await apiPlanilhas.previa(arquivo);
      setPrevia(res);
    } catch (err) {
      toast.error(formatarErroApi(err, "Erro ao validar a planilha."));
    } finally {
      setCarregando(false);
    }
  };

  const handleConfirmar = async () => {
    if (!arquivo) return;
    setCarregando(true);
    try {
      const res = await apiPlanilhas.confirmar(arquivo);
      setResultado(res);
      toast.success(`${res.importadas} coleta(s) importada(s) com sucesso.`);
      onImported?.();
    } catch (err) {
      toast.error(formatarErroApi(err, "Erro ao confirmar a importação."));
    } finally {
      setCarregando(false);
    }
  };

  const handleBaixarModelo = async () => {
    try {
      await apiPlanilhas.baixarModelo();
      toast.success("Planilha modelo baixada.");
    } catch (err) {
      toast.error(formatarErroApi(err, "Não foi possível baixar o modelo."));
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Importar coletas por planilha"
      description="Validação em 2 passos: primeiro geramos a prévia sem gravar dados; depois você confirma a importação atômica das linhas válidas."
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-brand-dark">
              <FileSpreadsheet className="size-5" />
            </span>
            <div>
              <p className="text-sm font-medium text-slate-900">Planilha modelo oficial (.xlsx)</p>
              <p className="text-xs text-slate-500">
                Inclui abas Coletas, Instruções e lista de Zonas cadastradas.
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void handleBaixarModelo()}>
            <Download className="size-3.5" />
            Baixar modelo
          </Button>
        </div>

        {!resultado ? (
          <>
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                Arquivo `.xlsx` ou `.csv`
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={handleSelecionarArquivo}
                  className="block w-full max-w-md text-sm text-slate-600 file:mr-3 file:rounded-lg file:border file:border-slate-200 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-50"
                />
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!arquivo || carregando}
                  onClick={() => void handleValidarPrevia()}
                >
                  <Upload className="size-3.5" />
                  {carregando && !previa ? "Validando..." : "Gerar prévia"}
                </Button>
              </div>
            </div>

            {previa && (
              <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Linhas lidas</p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
                      {previa.totais.lidas}
                    </p>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-3">
                    <p className="text-xs text-emerald-700">Válidas</p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-emerald-800">
                      {previa.totais.validas}
                    </p>
                  </div>
                  <div className="rounded-lg bg-red-50 p-3">
                    <p className="text-xs text-red-700">Com erro</p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-red-800">
                      {previa.totais.com_erro}
                    </p>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-3">
                    <p className="text-xs text-amber-700">Com aviso</p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-amber-800">
                      {previa.totais.com_aviso}
                    </p>
                  </div>
                </div>

                {previa.colunas_ignoradas.length > 0 && (
                  <p className="text-xs text-slate-500">
                    <strong>Colunas ignoradas:</strong> {previa.colunas_ignoradas.join(", ")}
                  </p>
                )}

                {previa.erros.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-red-700">
                      <AlertCircle className="size-3.5" />
                      Erros encontrados (estas linhas serão ignoradas):
                    </p>
                    <div className="max-h-40 overflow-y-auto rounded-lg border border-red-100 bg-red-50/40 p-2.5 text-xs text-red-800">
                      <ul className="space-y-1">
                        {previa.erros.map((item, idx) => (
                          <li key={idx}>
                            <strong>Linha {item.linha}</strong> ({item.coluna}): {item.mensagem}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {previa.avisos.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-amber-700">Avisos:</p>
                    <div className="max-h-32 overflow-y-auto rounded-lg border border-amber-100 bg-amber-50/40 p-2.5 text-xs text-amber-800">
                      <ul className="space-y-1">
                        {previa.avisos.map((item, idx) => (
                          <li key={idx}>
                            <strong>Linha {item.linha}</strong> ({item.coluna}): {item.mensagem}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  <Button variant="secondary" onClick={resetar}>
                    Trocar arquivo
                  </Button>
                  <Button
                    disabled={previa.totais.validas === 0 || carregando}
                    onClick={() => void handleConfirmar()}
                  >
                    {carregando
                      ? "Importando..."
                      : `Confirmar importação (${previa.totais.validas})`}
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-5 text-emerald-700" />
              <div>
                <h4 className="text-sm font-semibold text-emerald-950">
                  Importação concluída com sucesso
                </h4>
                <p className="mt-1 text-xs text-emerald-900">
                  {resultado.importadas} coleta(s) gravada(s) e {resultado.ignoradas} linha(s)
                  ignorada(s).
                </p>
              </div>
            </div>
            {resultado.protocolos.length > 0 && (
              <div className="rounded-lg border border-emerald-200/80 bg-white p-3 text-xs text-slate-700">
                <p className="font-medium text-slate-900">Protocolos gerados:</p>
                <p className="mt-1 font-mono">{resultado.protocolos.join(", ")}</p>
              </div>
            )}
            <div className="flex justify-end">
              <Button onClick={() => handleOpenChange(false)}>Concluir</Button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
