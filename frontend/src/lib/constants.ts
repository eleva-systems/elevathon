import type {
  CategoriaDenuncia,
  ParametroColetaKey,
  ParametroNumericoKey,
  StatusDenuncia,
  StatusQualidade,
  StatusSemaforo,
} from "@/types/api";

export const NOME_PLATAFORMA = "ÁguaClara CM";
export const SUBTITULO_PLATAFORMA = "Bacia do Rio Ceará-Mirim";

// Bbox oficial da Bacia do Rio Ceará-Mirim (Decreto Estadual RN nº 21.779/2010)
export const BBOX_BACIA = {
  latMin: -6.05,
  latMax: -5.2,
  lngMin: -36.6,
  lngMax: -35.15,
} as const;

export const CENTRO_INICIAL_MAPA: [number, number] = [-5.6345, -35.4255];

export const TAMANHO_MAX_FOTO_BYTES = 5 * 1024 * 1024;
export const TIPOS_FOTO_ACEITOS = ["image/jpeg", "image/png", "image/webp"] as const;

export type PeriodPreset = "7d" | "30d" | "90d" | "365d" | "all";

export const PERIOD_OPTIONS: Array<{ value: PeriodPreset; label: string }> = [
  { value: "7d", label: "7 dias" },
  { value: "30d", label: "30 dias" },
  { value: "90d", label: "Último trimestre (90 dias)" },
  { value: "365d", label: "1 ano" },
  { value: "all", label: "Todo o período" },
];

export interface ParametroMeta {
  key: ParametroColetaKey;
  label: string;
  shortLabel: string;
  unit: string;
  group: "fisico_quimico" | "nutrientes_micro" | "metais";
  kind: "float" | "int" | "boolean";
  step?: string;
  higherIsBetter?: boolean;
  decimals?: number;
}

export const PARAMETROS_META: ParametroMeta[] = [
  {
    key: "temperatura_amostra",
    label: "Temperatura da amostra",
    shortLabel: "Temp.",
    unit: "°C",
    group: "fisico_quimico",
    kind: "float",
    step: "0.1",
    decimals: 1,
  },
  {
    key: "ph",
    label: "pH",
    shortLabel: "pH",
    unit: "",
    group: "fisico_quimico",
    kind: "float",
    step: "0.01",
    decimals: 2,
  },
  {
    key: "od",
    label: "Oxigênio dissolvido (OD)",
    shortLabel: "OD",
    unit: "mg/L",
    group: "fisico_quimico",
    kind: "float",
    step: "0.01",
    higherIsBetter: true,
    decimals: 2,
  },
  {
    key: "dbo",
    label: "DBO (5 dias, 20 °C)",
    shortLabel: "DBO",
    unit: "mg/L",
    group: "fisico_quimico",
    kind: "float",
    step: "0.01",
    decimals: 2,
  },
  {
    key: "salinidade",
    label: "Salinidade",
    shortLabel: "Salinidade",
    unit: "‰",
    group: "fisico_quimico",
    kind: "float",
    step: "0.01",
    decimals: 2,
  },
  {
    key: "turbidez",
    label: "Turbidez",
    shortLabel: "Turbidez",
    unit: "NTU",
    group: "fisico_quimico",
    kind: "float",
    step: "0.1",
    decimals: 1,
  },
  {
    key: "solidos_totais",
    label: "Sólidos totais dissolvidos",
    shortLabel: "Sólidos",
    unit: "mg/L",
    group: "fisico_quimico",
    kind: "float",
    step: "0.1",
    decimals: 1,
  },
  {
    key: "clorofila",
    label: "Clorofila a",
    shortLabel: "Clorofila",
    unit: "µg/L",
    group: "fisico_quimico",
    kind: "float",
    step: "0.01",
    decimals: 2,
  },
  {
    key: "cot",
    label: "Carbono orgânico total (COT)",
    shortLabel: "COT",
    unit: "mg/L",
    group: "fisico_quimico",
    kind: "float",
    step: "0.01",
    decimals: 2,
  },
  {
    key: "teor_oleos_graxas",
    label: "Óleos e graxas visíveis",
    shortLabel: "Óleos/Graxas",
    unit: "",
    group: "fisico_quimico",
    kind: "boolean",
  },
  {
    key: "nitrogenio_total",
    label: "Nitrogênio total",
    shortLabel: "N total",
    unit: "mg/L",
    group: "nutrientes_micro",
    kind: "float",
    step: "0.01",
    decimals: 2,
  },
  {
    key: "fosforo_total",
    label: "Fósforo total",
    shortLabel: "Fósforo",
    unit: "mg/L",
    group: "nutrientes_micro",
    kind: "float",
    step: "0.001",
    decimals: 3,
  },
  {
    key: "nitrogenio_amoniacal",
    label: "Nitrogênio amoniacal total",
    shortLabel: "N amoniacal",
    unit: "mg/L",
    group: "nutrientes_micro",
    kind: "float",
    step: "0.01",
    decimals: 2,
  },
  {
    key: "coliformes_termotolerantes",
    label: "Coliformes termotolerantes",
    shortLabel: "Coliformes",
    unit: "NMP/100mL",
    group: "nutrientes_micro",
    kind: "int",
    step: "1",
    decimals: 0,
  },
  {
    key: "cianobacterias",
    label: "Cianobactérias",
    shortLabel: "Cianobactérias",
    unit: "cél/mL",
    group: "nutrientes_micro",
    kind: "int",
    step: "1",
    decimals: 0,
  },
  {
    key: "cobre_dissolvido",
    label: "Cobre dissolvido",
    shortLabel: "Cobre",
    unit: "mg/L",
    group: "metais",
    kind: "float",
    step: "0.0001",
    decimals: 4,
  },
  {
    key: "chumbo_total",
    label: "Chumbo total",
    shortLabel: "Chumbo",
    unit: "mg/L",
    group: "metais",
    kind: "float",
    step: "0.0001",
    decimals: 4,
  },
  {
    key: "zinco_total",
    label: "Zinco total",
    shortLabel: "Zinco",
    unit: "mg/L",
    group: "metais",
    kind: "float",
    step: "0.001",
    decimals: 3,
  },
  {
    key: "niquel_total",
    label: "Níquel total",
    shortLabel: "Níquel",
    unit: "mg/L",
    group: "metais",
    kind: "float",
    step: "0.0001",
    decimals: 4,
  },
  {
    key: "mercurio_total",
    label: "Mercúrio total",
    shortLabel: "Mercúrio",
    unit: "mg/L",
    group: "metais",
    kind: "float",
    step: "0.00001",
    decimals: 5,
  },
  {
    key: "cadmio_total",
    label: "Cádmio total",
    shortLabel: "Cádmio",
    unit: "mg/L",
    group: "metais",
    kind: "float",
    step: "0.0001",
    decimals: 4,
  },
  {
    key: "cromo_total",
    label: "Cromo total",
    shortLabel: "Cromo",
    unit: "mg/L",
    group: "metais",
    kind: "float",
    step: "0.0001",
    decimals: 4,
  },
];

export const PARAMETROS_POR_CHAVE: Record<string, ParametroMeta> = Object.fromEntries(
  PARAMETROS_META.map((item) => [item.key, item]),
);

export const PARAMETROS_GRAFICO_DASHBOARD: ParametroNumericoKey[] = [
  "od",
  "ph",
  "turbidez",
  "coliformes_termotolerantes",
  "fosforo_total",
  "dbo",
  "nitrogenio_amoniacal",
];

export const LABELS_STATUS_QUALIDADE: Record<StatusQualidade, string> = {
  BOM: "Boa",
  ATENCAO: "Atenção",
  CRITICO: "Crítica",
  SEM_DADOS: "Sem dados",
};

export const LABELS_STATUS_SEMAFORO: Record<StatusSemaforo, string> = {
  VERDE: "Apto",
  AMARELO: "Atenção",
  VERMELHO: "Não recomendado",
  SEM_DADOS: "Sem dados suficientes",
};

export const CATEGORIAS_DENUNCIA_LABELS: Record<CategoriaDenuncia, string> = {
  DESCARTE_IRREGULAR_LIXO: "Descarte irregular de lixo",
  ESGOTO_CLANDESTINO: "Esgoto clandestino",
  DEJETOS_INDUSTRIAIS_RURAIS: "Dejetos industriais ou rurais",
  MAU_CHEIRO_ESPUMA: "Mau cheiro ou espuma",
  MORTANDADE_PEIXES: "Mortandade de peixes",
  OUTRO: "Outro",
};

export const CATEGORIAS_DENUNCIA_LISTA: Array<{ value: CategoriaDenuncia; label: string }> = (
  Object.entries(CATEGORIAS_DENUNCIA_LABELS) as Array<[CategoriaDenuncia, string]>
).map(([value, label]) => ({ value, label }));

export const STATUS_DENUNCIA_LABELS: Record<StatusDenuncia, string> = {
  RECEBIDA: "Recebida",
  EM_ANALISE: "Em análise",
  ENCAMINHADA: "Encaminhada",
  RESOLVIDA: "Resolvida",
  ARQUIVADA: "Arquivada",
  SEM_MELHORA: "Sem melhora",
};

export const STATUS_PUBLICOS_DENUNCIA: StatusDenuncia[] = [
  "EM_ANALISE",
  "ENCAMINHADA",
  "RESOLVIDA",
  "SEM_MELHORA",
];

export const TRANSICOES_DENUNCIA: Record<StatusDenuncia, StatusDenuncia[]> = {
  RECEBIDA: ["EM_ANALISE", "ARQUIVADA"],
  EM_ANALISE: ["ENCAMINHADA", "RESOLVIDA", "ARQUIVADA", "SEM_MELHORA"],
  ENCAMINHADA: ["RESOLVIDA", "ARQUIVADA", "SEM_MELHORA"],
  RESOLVIDA: [],
  ARQUIVADA: [],
  SEM_MELHORA: [],
};

export const STATUS_EXIGEM_PARECER: ReadonlySet<StatusDenuncia> = new Set([
  "RESOLVIDA",
  "ARQUIVADA",
  "SEM_MELHORA",
]);

export function calcularIntervaloPeriodo(preset: PeriodPreset): {
  data_inicio?: string;
  data_fim?: string;
} {
  if (preset === "all") {
    return {};
  }
  const hoje = new Date();
  const dias = preset === "7d" ? 7 : preset === "30d" ? 30 : preset === "90d" ? 90 : 365;
  const inicio = new Date(hoje);
  inicio.setDate(hoje.getDate() - dias);
  const fmt = (d: Date) => {
    const ano = d.getFullYear();
    const mes = String(d.getMonth() + 1).padStart(2, "0");
    const dia = String(d.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
  };
  return {
    data_inicio: fmt(inicio),
    data_fim: fmt(hoje),
  };
}

export function formatarDataBR(iso: string | null | undefined, comHora = false): string {
  if (!iso) return "—";
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(comHora ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(data);
}

/** Rótulo curto do eixo X: "31/08" por dia ou "Sem. 31/08" por semana. */
export function rotuloPeriodoSerie(isoDate: string, agrupamento: "dia" | "semana"): string {
  return agrupamento === "semana" ? `Sem. ${formatarDiaMes(isoDate)}` : formatarDiaMes(isoDate);
}

/** Descrição completa para o tooltip: data do dia ou "Semana de 31/08 a 06/09". */
export function descricaoPeriodoSerie(isoDate: string, agrupamento: "dia" | "semana"): string {
  const [ano, mes, dia] = isoDate.split("-").map(Number);
  // Monta pelas partes: `new Date("AAAA-MM-DD")` é UTC e mostraria o dia anterior no Brasil.
  if (agrupamento === "dia") return `${formatarDiaMes(isoDate)}/${ano}`;
  const fim = new Date(ano, mes - 1, dia + 6);
  const fimIso = `${fim.getFullYear()}-${String(fim.getMonth() + 1).padStart(2, "0")}-${String(fim.getDate()).padStart(2, "0")}`;
  return `Semana de ${formatarDiaMes(isoDate)} a ${formatarDiaMes(fimIso)}`;
}

export function formatarDiaMes(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export function formatarNumeroBR(
  valor: number | null | undefined,
  decimals = 2,
): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return "—";
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: decimals === 0 ? 0 : Math.min(1, decimals),
    maximumFractionDigits: decimals,
  }).format(valor);
}

export function iniciaisNome(nome: string | null | undefined): string {
  if (!nome) return "?";
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}
