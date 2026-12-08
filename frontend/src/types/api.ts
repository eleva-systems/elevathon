export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface ApiErrorPayload {
  erro?: string;
  detalhes?: Record<string, string[] | string> | string[];
  detail?: string;
}

export type PerfilOperador = "Técnico" | "Administrador";

export interface Operador {
  id: number;
  nome: string;
  email: string;
  cpf: string;
  perfil: PerfilOperador | string;
  grupos: string[];
  is_active: boolean;
  is_root: boolean;
  criado_em: string;
}

export interface Municipio {
  id: number;
  nome: string;
  uf: string;
  codigo_ibge: string | null;
  is_demonstrativo: boolean;
}

export interface ZonaColeta {
  id: number;
  nome: string;
  ordem: number;
  descricao: string;
  municipio_id: number;
  municipio_nome: string;
  uf: string;
  latitude: number | null;
  longitude: number | null;
  is_demonstrativo: boolean;
}

export type StatusQualidade = "BOM" | "ATENCAO" | "CRITICO" | "SEM_DADOS";

export type ParametroNumericoKey =
  | "temperatura_amostra"
  | "ph"
  | "od"
  | "dbo"
  | "salinidade"
  | "turbidez"
  | "solidos_totais"
  | "clorofila"
  | "cot"
  | "nitrogenio_total"
  | "fosforo_total"
  | "nitrogenio_amoniacal"
  | "coliformes_termotolerantes"
  | "cianobacterias"
  | "cobre_dissolvido"
  | "chumbo_total"
  | "zinco_total"
  | "niquel_total"
  | "mercurio_total"
  | "cadmio_total"
  | "cromo_total";

export type ParametroColetaKey = ParametroNumericoKey | "teor_oleos_graxas";

export interface ColetaListItem {
  protocolo: string;
  zona_coleta_id: number;
  zona_coleta_nome: string;
  municipio_id: number;
  municipio_nome: string;
  uf: string;
  data_hora: string;
  latitude: number | null;
  longitude: number | null;
  status_qualidade: StatusQualidade;
  responsavel_nome: string;
  ph: number | null;
  od: number | null;
  turbidez: number | null;
  fosforo_total: number | null;
  coliformes_termotolerantes: number | null;
  is_demonstrativo: boolean;
  criado_em: string;
  atualizado_em: string;
}

export interface DetalheParametroQualidade {
  status: StatusQualidade | "NAO_CONCLUSIVO";
  valor: number | boolean | null;
  limite?: {
    valor_minimo: number | null;
    valor_maximo: number | null;
    maximo_exclusivo?: boolean;
    valor_booleano_permitido?: boolean | null;
    unidade?: string;
    margem_atencao_percentual?: number | null;
  } | null;
  razao?: number | null;
  motivo: string;
}

export interface AvaliacaoQualidade {
  status: StatusQualidade;
  classe_conama?: number;
  parametros_avaliados: string[];
  parametros_nao_conclusivos: string[];
  parametros_fora_do_limite: string[];
  parametros_em_atencao: string[];
  salinidade_fora_escopo: boolean;
  motivo: string;
  detalhes: Record<string, DetalheParametroQualidade>;
}

export interface ColetaDetail extends ColetaListItem {
  editada_por_nome: string | null;
  temperatura_amostra: number | null;
  dbo: number | null;
  salinidade: number | null;
  solidos_totais: number | null;
  clorofila: number | null;
  cot: number | null;
  teor_oleos_graxas: boolean | null;
  nitrogenio_total: number | null;
  nitrogenio_amoniacal: number | null;
  cianobacterias: number | null;
  cobre_dissolvido: number | null;
  chumbo_total: number | null;
  zinco_total: number | null;
  niquel_total: number | null;
  mercurio_total: number | null;
  cadmio_total: number | null;
  cromo_total: number | null;
  parametros_abaixo_lq: Record<string, string>;
  avaliacao_qualidade: AvaliacaoQualidade;
}

export interface ColetaWritePayload {
  zona_coleta_id: number;
  data_hora: string;
  latitude: number | null;
  longitude: number | null;
  parametros_abaixo_lq?: Record<string, string>;
  temperatura_amostra?: number | null;
  ph?: number | null;
  od?: number | null;
  dbo?: number | null;
  salinidade?: number | null;
  turbidez?: number | null;
  solidos_totais?: number | null;
  clorofila?: number | null;
  cot?: number | null;
  teor_oleos_graxas?: boolean | null;
  nitrogenio_total?: number | null;
  fosforo_total?: number | null;
  nitrogenio_amoniacal?: number | null;
  coliformes_termotolerantes?: number | null;
  cianobacterias?: number | null;
  cobre_dissolvido?: number | null;
  chumbo_total?: number | null;
  zinco_total?: number | null;
  niquel_total?: number | null;
  mercurio_total?: number | null;
  cadmio_total?: number | null;
  cromo_total?: number | null;
}

export type CodigoUsoAgua = "hortalica_crua" | "banho" | "pesca" | "dessedentacao";
export type StatusSemaforo = "VERDE" | "AMARELO" | "VERMELHO" | "SEM_DADOS";

export interface SemaforoUsoItem {
  uso: CodigoUsoAgua;
  uso_nome: string;
  classe_minima: number;
  status: StatusSemaforo;
  motivo: string;
  idade_coleta_dias: number | null;
  coleta_desatualizada: boolean | null;
  parametros_obrigatorios_faltantes: string[];
  parametros_fora_do_limite: string[];
  parametros_em_atencao: string[];
  aviso: string;
}

/** Semáforo de uso no mapa, com a coleta que foi avaliada. */
export interface MapaUsoAgua extends SemaforoUsoItem {
  coleta_protocolo: string | null;
  coleta_data_hora: string | null;
}

export interface SemaforoConsolidadoResponse {
  coleta_protocolo: string | null;
  coleta_data_hora: string | null;
  zona_id: number;
  zona: string;
  idade_coleta_dias: number | null;
  coleta_desatualizada: boolean | null;
  dias_max_coleta_recente: number;
  aviso: string;
  usos: SemaforoUsoItem[];
}

export interface MediaParametro {
  media: number | null;
  minimo: number | null;
  maximo: number | null;
  qtd_exatos: number;
  qtd_abaixo_lq: number;
  tem_valores_abaixo_lq: boolean;
}

export interface SerieEvolucaoItem {
  data: string;
  total: number;
  bom: number;
  atencao: number;
  critico: number;
  sem_dados: number;
  taxa_conformidade: number | null;
}

export interface SerieParametroItem {
  data: string;
  media: number | null;
  qtd_exatos: number;
  qtd_abaixo_lq: number;
}

export interface DashboardResponse {
  referencia_em: string;
  classe_referencia: number;
  periodo: {
    inicio: string | null;
    fim: string | null;
  };
  qualidade_geral: {
    total_coletas: number;
    total_avaliadas: number;
    total_bom: number;
    total_atencao: number;
    total_critico: number;
    total_sem_dados: number;
    taxa_conformidade: number | null;
    taxa_apenas_bom: number | null;
    ultima_coleta_em: string | null;
    coletas_com_abaixo_lq: number;
    coletas_salinidade_fora_escopo: number;
  };
  comparacao_periodo_anterior: {
    disponivel: boolean;
    inicio: string | null;
    fim: string | null;
    total_coletas: number | null;
    total_avaliadas: number | null;
    taxa_conformidade: number | null;
    taxa_apenas_bom: number | null;
    variacao_taxa_conformidade: number | null;
    variacao_taxa_apenas_bom: number | null;
    medias_parametros: Record<string, MediaParametro>;
  };
  medias_parametros: Record<string, MediaParametro>;
  serie_evolucao: SerieEvolucaoItem[];
  parametro_serie: string | null;
  serie_parametro: SerieParametroItem[] | null;
  top_parametros_criticos: Array<{ parametro: string; ocorrencias: number }>;
  agrupamento_serie: AgrupamentoSerie;
  possui_dados_demonstrativos: boolean;
}

export type AgrupamentoSerie = "dia" | "semana";

export type ModoMapa = "agua" | "denuncias" | "combinado";

export interface MapaZonaItem {
  zona_id: number;
  nome: string;
  ordem: number;
  municipio_id: number;
  municipio: string;
  uf: string;
  tem_centroide: boolean;
  centroide: { latitude: number; longitude: number } | null;
  coletas: {
    total_coletas: number;
    ultima_coleta_protocolo: string | null;
    ultima_coleta_em: string | null;
    status_ultima_coleta: StatusQualidade;
    idade_ultima_coleta_dias: number | null;
    coleta_desatualizada: boolean | null;
    parametros_fora_do_limite: string[];
    parametro_selecionado: {
      parametro: string;
      valor: number | boolean | null;
      abaixo_lq: string | null;
    } | null;
  } | null;
  denuncias: {
    total_denuncias: number;
    por_status: Record<string, number>;
  } | null;
  /** Semáforo do uso pedido em `?uso=` (coleta mais recente da zona, fora do filtro de período). */
  uso_agua: MapaUsoAgua | null;
}

export interface MapaResponse {
  referencia_em: string;
  modo: ModoMapa;
  uso: string | null;
  possui_dados_demonstrativos: boolean;
  dias_max_coleta_recente: number;
  total_coletas: number;
  total_denuncias_publicas: number;
  denuncias_sem_zona: number;
  zonas_sem_centroide: number;
  zonas: MapaZonaItem[];
}

export type CategoriaDenuncia =
  | "DESCARTE_IRREGULAR_LIXO"
  | "ESGOTO_CLANDESTINO"
  | "DEJETOS_INDUSTRIAIS_RURAIS"
  | "MAU_CHEIRO_ESPUMA"
  | "MORTANDADE_PEIXES"
  | "OUTRO";

export type StatusDenuncia =
  | "RECEBIDA"
  | "EM_ANALISE"
  | "ENCAMINHADA"
  | "RESOLVIDA"
  | "ARQUIVADA"
  | "SEM_MELHORA";

export interface DenunciaPublicaItem {
  protocolo: string;
  categoria: CategoriaDenuncia;
  descricao: string;
  foto: string | null;
  local_descritivo: string;
  status: StatusDenuncia;
  data_ocorrencia: string | null;
  criado_em: string;
  atualizado_em: string;
  zona: string | null;
}

export interface ConsultaProtocoloResponse {
  protocolo: string;
  categoria: CategoriaDenuncia;
  status: StatusDenuncia;
  criado_em: string;
  atualizado_em: string;
  datas_transicoes: Array<{ status: StatusDenuncia; data: string }>;
  descricao?: string;
  foto?: string | null;
  local_descritivo?: string;
  data_ocorrencia?: string | null;
  zona?: string | null;
}

export interface EstatisticasDenunciasResponse {
  totais_por_status: Record<string, number>;
  total_publico: number;
  tempo_medio_primeiro_retorno_horas: number | null;
  casos_resolvidos_antes_depois: Array<{
    protocolo: string;
    categoria: CategoriaDenuncia;
    local_descritivo: string;
    zona: string | null;
    coleta_referencia: {
      protocolo: string;
      data_hora: string;
      status_qualidade: StatusQualidade;
    };
    coleta_verificacao: {
      protocolo: string;
      data_hora: string;
      status_qualidade: StatusQualidade;
    };
    comparacao_parametros: Record<
      string,
      {
        antes: number | boolean | null;
        depois: number | boolean | null;
        antes_abaixo_lq: string | null;
        depois_abaixo_lq: string | null;
      }
    >;
  }>;
  referencia_em: string;
}

export interface HistoricoStatusItem {
  id: number;
  status_anterior: StatusDenuncia | "" | null;
  status_novo: StatusDenuncia;
  parecer: string;
  autor_nome: string | null;
  criado_em: string;
}

export interface DenunciaTecnicaListItem {
  protocolo: string;
  categoria: CategoriaDenuncia;
  status: StatusDenuncia;
  canal: string;
  local_descritivo: string;
  zona_coleta_id: number | null;
  zona_coleta_nome: string | null;
  foto: string | null;
  data_ocorrencia: string | null;
  criado_em: string;
  atualizado_em: string;
  is_demonstrativo: boolean;
}

export interface DenunciaTecnicaDetail extends DenunciaTecnicaListItem {
  descricao: string;
  endereco: string;
  referencia: string;
  latitude: number | null;
  longitude: number | null;
  coleta_referencia_protocolo: string | null;
  coleta_verificacao_protocolo: string | null;
  historico_status: HistoricoStatusItem[];
}

export interface PlanilhaErroItem {
  linha: number;
  coluna: string;
  mensagem: string;
}

export interface PlanilhaPreviaResponse {
  totais: {
    lidas: number;
    validas: number;
    com_erro: number;
    com_aviso: number;
  };
  colunas_ignoradas: string[];
  erros: PlanilhaErroItem[];
  avisos: PlanilhaErroItem[];
}

export interface PlanilhaConfirmarResponse extends PlanilhaPreviaResponse {
  importadas: number;
  ignoradas: number;
  protocolos: string[];
}
