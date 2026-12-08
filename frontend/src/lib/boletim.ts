import { formatarDataBR, formatarNumeroBR, NOME_PLATAFORMA } from "@/lib/constants";
import type { MapaZonaItem, StatusSemaforo } from "@/types/api";

/** OD mínimo da CONAMA 357/2005 Classe 3 (pesca amadora). */
export const OD_MINIMO_PESCA = 4.0;

export const CONDICAO_PESCA: Record<StatusSemaforo, string> = {
  VERDE: "Favorável",
  AMARELO: "Atenção",
  VERMELHO: "Desfavorável",
  SEM_DADOS: "Sem dado suficiente",
};

/**
 * OD da coleta avaliada pelo semáforo. A zona deve vir de `/painel/mapa/?uso=pesca&parametro=od`
 * **sem filtro de período**, para que OD e semáforo sejam da mesma coleta (a mais recente).
 * Com SEM_DADOS (coleta antiga, parâmetro faltando) o OD não é exibido.
 */
export function odDaZona(zona: MapaZonaItem): number | null {
  if (!zona.uso_agua || zona.uso_agua.status === "SEM_DADOS") return null;
  const selecionado = zona.coletas?.parametro_selecionado;
  if (!selecionado || selecionado.parametro !== "od" || selecionado.abaixo_lq) return null;
  return typeof selecionado.valor === "number" ? selecionado.valor : null;
}

/** Texto curto para pescadores e vendedores compartilharem no WhatsApp. */
export function montarBoletimPesca(zona: MapaZonaItem): string {
  const uso = zona.uso_agua;
  const status: StatusSemaforo = uso?.status ?? "SEM_DADOS";
  const od = odDaZona(zona);
  const linhas = [
    "🐟 Boletim de pesca — Rio Ceará-Mirim",
    `Trecho: ${zona.nome}`,
    `Condição: ${CONDICAO_PESCA[status]}`,
    `Oxigênio dissolvido: ${od !== null ? `${formatarNumeroBR(od, 1)} mg/L` : "sem medição recente"} (mínimo ${formatarNumeroBR(OD_MINIMO_PESCA, 1)} para pesca)`,
  ];
  // Coleta antiga ou ausente nunca vira "Favorável": o backend devolve SEM_DADOS e a data sai.
  if (status !== "SEM_DADOS" && uso?.coleta_data_hora) {
    linhas.push(`Coleta de ${formatarDataBR(uso.coleta_data_hora)}`);
  }
  if (uso?.motivo) linhas.push(uso.motivo);
  if (uso?.aviso) linhas.push(`⚠️ ${uso.aviso}`);
  linhas.push(`Fonte: ${NOME_PLATAFORMA} — CBH Ceará-Mirim`);
  return linhas.join("\n");
}
