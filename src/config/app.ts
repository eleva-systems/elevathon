export const APP_CONFIG = {
  /** Nome provisório configurável via variável de ambiente NEXT_PUBLIC_APP_NAME */
  name: process.env.NEXT_PUBLIC_APP_NAME || "ÁguaClara CM",
  tagline: "Monitoramento Integrado da Bacia Hidrográfica do Rio Ceará-Mirim",
  shortSubtitle: "Inteligência Hídrica, Saneamento & Relato Anônimo — RN",
  committeeName: "Comitê da Bacia Hidrográfica do Rio Ceará-Mirim (CBH-CM)",
  committeeShort: "CBH-CM",
  state: "Rio Grande do Norte (RN)",
  basinAreaKm2: 2635.7,
  municipalitiesCount: 16,
  dataModeBadge:
    "Base CONAMA 357/2005 (Tabela 3-5 CEA01–CEA04 + Rede Complementar MVP) — pronta para integração IGARN/IDEMA",
  map: {
    rnCenter: [-5.78, -36.55] as [number, number],
    rnZoom: 8,
    rnBounds: [
      [-6.99, -38.62],
      [-4.78, -34.85],
    ] as [[number, number], [number, number]],
    center: [-5.66, -35.92] as [number, number],
    defaultZoom: 10,
    minZoom: 7,
    maxZoom: 16,
    /** Limites da Bacia do Rio Ceará-Mirim (RN) */
    maxBounds: [
      [-6.05, -36.85],
      [-5.28, -35.12],
    ] as [[number, number], [number, number]],
  },
  anonymousProgram: {
    title: "Canal Relato Protegido — 100% Anônimo",
    subtitle: "Segurança total ao cidadão e metas coletivas para escolas e comunidades",
    description:
      "Para proteger moradores de qualquer risco de exposição ou retaliação, o ÁguaClara CM não solicita nome, CPF, telefone nem vínculo com contas de água ou luz. Metadados da foto são removidos automaticamente e você acompanha o desfecho apenas com seu Protocolo + PIN secreto.",
    communityGoalTitle: "Programa Escolas e Comunidades Guardiãs",
    communityGoalDescription:
      "Cada relato anônimo validado pela equipe técnica soma pontos coletivos para o município e escolas públicas da bacia, convertendo participação cidadã em ações oficiais (coletas extraordinárias, ofícios ao IDEMA/IGARN e mutirões) sem jamais identificar um indivíduo.",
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
  | "ACAO_ENCAMINHADA"
  | "INDEFERIDA";
export type CriticalRule = "MAX_LIMIT" | "MIN_LIMIT" | "RANGE" | "INFO";

export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  RECEBIDA: "Recebida (Anônima)",
  EM_ANALISE: "Em triagem técnica",
  VALIDADA: "Validada em campo",
  ACAO_ENCAMINHADA: "Ação encaminhada",
  INDEFERIDA: "Arquivada / Não confirmada",
};

export const WATER_STATUS_LABELS: Record<WaterStatus, string> = {
  CONFORME: "Conforme",
  ATENCAO: "Atenção",
  CRITICO: "Crítico",
};
