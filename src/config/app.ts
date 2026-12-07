export const APP_CONFIG = {
  /** Nome provisório configurável via variável de ambiente NEXT_PUBLIC_APP_NAME */
  name: process.env.NEXT_PUBLIC_APP_NAME || "ÁguaClara CM",
  tagline: "Monitoramento Integrado da Bacia Hidrográfica do Rio Ceará-Mirim",
  shortSubtitle: "Painel Cívico de Qualidade da Água & Saneamento — RN",
  committeeName: "Comitê da Bacia Hidrográfica do Rio Ceará-Mirim (CBH-CM)",
  committeeShort: "CBH-CM",
  state: "Rio Grande do Norte (RN)",
  basinAreaKm2: 2635.7,
  municipalitiesCount: 16,
  /**
   * Camada de dados mock/seed desacoplada para futura troca pelas bases oficiais
   * (planilhas CBH-CM, APIs do IGARN/IDEMA ou banco PostgreSQL/Supabase).
   */
  dataModeBadge: "Base MVP Simulada (Seed Georreferenciado — pronta para integração IGARN/IDEMA)",
  map: {
    center: [-5.66, -35.92] as [number, number],
    defaultZoom: 9,
    minZoom: 9,
    maxZoom: 16,
    /** Limites estritos cobrindo a Bacia do Rio Ceará-Mirim (RN) */
    maxBounds: [
      [-6.05, -36.85],
      [-5.28, -35.12],
    ] as [[number, number], [number, number]],
  },
  incentiveProgram: {
    title: "Programa Conta Clara — Incentivo Ambiental",
    partner: "Parceria Simulada CAERN / SAAE Municipal",
    defaultDiscountBRL: 25.0,
    defaultDiscountLabel: "Crédito simulado de R$ 25,00 (ou até 15%) na próxima fatura de água",
    description:
      "Denúncias ambientais georreferenciadas e validadas pela equipe técnica do CBH-CM geram um crédito simbólico de incentivo na conta de água, estimulando a vigilância cidadã sobre o Rio Ceará-Mirim.",
  },
  complaintCategories: [
    "Descarte irregular de lixo",
    "Esgoto clandestino",
    "Dejetos industriais/rurais",
    "Mau cheiro/espuma",
    "Mortandade de peixes",
    "Outro",
  ] as const,
  monitoringSources: ["IGARN", "IDEMA", "CBH-CM"] as const,
} as const;

export type UserRole = "TI_ADMIN" | "OPERADOR_CRUD";
export type WaterStatus = "CONFORME" | "ATENCAO" | "CRITICO";
export type ComplaintStatus =
  | "RECEBIDA"
  | "EM_ANALISE"
  | "VALIDADA"
  | "DESCONTO_LIBERADO"
  | "INDEFERIDA";
export type CriticalRule = "MAX_LIMIT" | "MIN_LIMIT" | "RANGE" | "INFO";

export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  RECEBIDA: "Recebida",
  EM_ANALISE: "Em análise",
  VALIDADA: "Validada",
  DESCONTO_LIBERADO: "Desconto liberado",
  INDEFERIDA: "Indeferida",
};

export const WATER_STATUS_LABELS: Record<WaterStatus, string> = {
  CONFORME: "Conforme",
  ATENCAO: "Atenção",
  CRITICO: "Crítico",
};
