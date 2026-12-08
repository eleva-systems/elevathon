import type {
  ApiErrorPayload,
  ColetaDetail,
  ColetaListItem,
  ColetaWritePayload,
  ConsultaProtocoloResponse,
  DashboardResponse,
  DenunciaPublicaItem,
  DenunciaTecnicaDetail,
  DenunciaTecnicaListItem,
  EstatisticasDenunciasResponse,
  MapaResponse,
  ModoMapa,
  Municipio,
  Operador,
  PaginatedResponse,
  PerfilOperador,
  PlanilhaConfirmarResponse,
  PlanilhaPreviaResponse,
  SemaforoConsolidadoResponse,
  StatusDenuncia,
  StatusQualidade,
  ZonaColeta,
} from "@/types/api";

const API_BASE = "/api/v1";

export class ApiError extends Error {
  status: number;
  detalhes: Record<string, string[] | string> | string[] | undefined;

  constructor(
    message: string,
    status: number,
    detalhes?: Record<string, string[] | string> | string[],
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detalhes = detalhes;
  }
}

function lerCookie(nome: string): string | null {
  const pares = document.cookie ? document.cookie.split("; ") : [];
  for (const par of pares) {
    const idx = par.indexOf("=");
    if (idx === -1) continue;
    const chave = decodeURIComponent(par.slice(0, idx));
    if (chave === nome) {
      return decodeURIComponent(par.slice(idx + 1));
    }
  }
  return null;
}

export async function ensureCsrfToken(): Promise<string> {
  const existente = lerCookie("csrftoken");
  if (existente) return existente;
  await fetch(`${API_BASE}/auth/csrf/`, {
    method: "GET",
    credentials: "include",
  });
  return lerCookie("csrftoken") ?? "";
}

function construirQuery(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [chave, valor] of Object.entries(params)) {
    if (valor !== undefined && valor !== null && String(valor).trim() !== "") {
      search.set(chave, String(valor));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export function formatarErroApi(erro: unknown, fallback = "Não foi possível concluir a operação."): string {
  if (erro instanceof ApiError) {
    if (erro.detalhes && !Array.isArray(erro.detalhes)) {
      const primeiraChave = Object.keys(erro.detalhes)[0];
      if (primeiraChave) {
        const val = erro.detalhes[primeiraChave];
        const msg = Array.isArray(val) ? val[0] : val;
        if (msg) {
          return primeiraChave === "non_field_errors" || primeiraChave === "detail"
            ? msg
            : `${erro.message} (${primeiraChave}: ${msg})`;
        }
      }
    }
    return erro.message || fallback;
  }
  if (erro instanceof Error) return erro.message;
  return fallback;
}

async function request<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    formData?: FormData;
  } = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (method !== "GET") {
    const token = await ensureCsrfToken();
    if (token) {
      headers["X-CSRFToken"] = token;
    }
  }

  let bodyInit: BodyInit | undefined;
  if (options.formData) {
    bodyInit = options.formData;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    bodyInit = JSON.stringify(options.body);
  }

  const resposta = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: "include",
    headers,
    body: bodyInit,
  });

  if (resposta.status === 204) {
    return undefined as T;
  }

  let payload: unknown = null;
  const contentType = resposta.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    payload = await resposta.json().catch(() => null);
  }

  if (!resposta.ok) {
    const errObj = (payload ?? {}) as ApiErrorPayload;
    const mensagem =
      errObj.erro ??
      errObj.detail ??
      (resposta.status === 429
        ? "Muitas tentativas em sequência. Aguarde um momento e tente novamente."
        : `Erro na requisição (${resposta.status}).`);
    throw new ApiError(mensagem, resposta.status, errObj.detalhes);
  }

  return payload as T;
}

async function downloadArquivo(path: string, fallbackFilename: string): Promise<void> {
  const resposta = await fetch(`${API_BASE}${path}`, {
    method: "GET",
    credentials: "include",
  });
  if (!resposta.ok) {
    let mensagem = `Não foi possível baixar o arquivo (${resposta.status}).`;
    try {
      const err = (await resposta.json()) as ApiErrorPayload;
      if (err.erro) mensagem = err.erro;
    } catch {
      // mantém fallback
    }
    throw new ApiError(mensagem, resposta.status);
  }
  const blob = await resposta.blob();
  const disposition = resposta.headers.get("content-disposition") ?? "";
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  const filename = match?.[1] ?? fallbackFilename;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// --- Autenticação & Operadores ---
export const apiAuth = {
  csrf: () => ensureCsrfToken(),
  me: () => request<Operador>("/auth/me/"),
  login: (email: string, senha: string) =>
    request<Operador>("/auth/login/", { method: "POST", body: { email, senha } }),
  logout: () => request<void>("/auth/logout/", { method: "POST" }),
};

export const apiOperadores = {
  listar: (page = 1, pageSize = 50) =>
    request<PaginatedResponse<Operador>>(
      `/operadores/${construirQuery({ page, page_size: pageSize })}`,
    ),
  cadastrar: (dados: {
    nome: string;
    email: string;
    cpf: string;
    senha: string;
    perfil: PerfilOperador;
  }) => request<Operador>("/operadores/", { method: "POST", body: dados }),
  excluir: (id: number) => request<void>(`/operadores/${id}/`, { method: "DELETE" }),
};

// --- Território ---
export const apiTerritorio = {
  municipios: () => request<Municipio[]>("/territorio/municipios/"),
  zonas: (municipioId?: number) =>
    request<ZonaColeta[]>(`/territorio/zonas/${construirQuery({ municipio_id: municipioId })}`),
};

// --- Painel (Dashboard & Mapa) ---
export const apiPainel = {
  dashboard: (filtros: {
    data_inicio?: string;
    data_fim?: string;
    municipio_id?: number;
    zona_id?: number;
    parametro?: string;
  }) => request<DashboardResponse>(`/painel/dashboard/${construirQuery(filtros)}`),
  mapa: (filtros: {
    municipio_id?: number;
    modo?: ModoMapa;
    data_inicio?: string;
    data_fim?: string;
    categoria_denuncia?: string;
    status_denuncia?: string;
    status_qualidade?: string;
    parametro?: string;
    uso?: string;
  }) => request<MapaResponse>(`/painel/mapa/${construirQuery(filtros)}`),
};

// --- Coletas & Semáforo ---
export const apiColetas = {
  listar: (filtros: {
    page?: number;
    page_size?: number;
    zona_id?: number;
    municipio_id?: number;
    status_qualidade?: StatusQualidade | "";
    data_inicio?: string;
    data_fim?: string;
    busca?: string;
    ordenar?: string;
  }) => request<PaginatedResponse<ColetaListItem>>(`/coletas/${construirQuery(filtros)}`),
  detalhar: (protocolo: string) =>
    request<ColetaDetail>(`/coletas/${encodeURIComponent(protocolo)}/`),
  cadastrar: (payload: ColetaWritePayload) =>
    request<ColetaDetail>("/coletas/", { method: "POST", body: payload }),
  atualizar: (protocolo: string, payload: Partial<ColetaWritePayload>) =>
    request<ColetaDetail>(`/coletas/${encodeURIComponent(protocolo)}/`, {
      method: "PATCH",
      body: payload,
    }),
  excluir: (protocolo: string) =>
    request<void>(`/coletas/${encodeURIComponent(protocolo)}/`, { method: "DELETE" }),
  semaforoColeta: (protocolo: string) =>
    request<SemaforoConsolidadoResponse>(`/coletas/${encodeURIComponent(protocolo)}/semaforo/`),
  semaforoZona: (zonaId: number) =>
    request<SemaforoConsolidadoResponse>(`/coletas/zonas/${zonaId}/semaforo/`),
};

// --- Planilhas ---
export const apiPlanilhas = {
  previa: (arquivo: File) => {
    const fd = new FormData();
    fd.append("arquivo", arquivo);
    return request<PlanilhaPreviaResponse>("/planilhas/importar/previa/", {
      method: "POST",
      formData: fd,
    });
  },
  confirmar: (arquivo: File) => {
    const fd = new FormData();
    fd.append("arquivo", arquivo);
    return request<PlanilhaConfirmarResponse>("/planilhas/importar/confirmar/", {
      method: "POST",
      formData: fd,
    });
  },
  baixarModelo: () => downloadArquivo("/planilhas/modelo/", "modelo_coletas.xlsx"),
  exportar: (filtros: {
    formato: "xlsx" | "csv";
    data_inicio?: string;
    data_fim?: string;
    zona_id?: number;
    municipio_id?: number;
    status_qualidade?: string;
  }) =>
    downloadArquivo(
      `/planilhas/exportar/${construirQuery(filtros)}`,
      filtros.formato === "csv" ? "coletas.csv" : "coletas.xlsx",
    ),
};

// --- Denúncias ---
export const apiDenuncias = {
  registrar: (formData: FormData) =>
    request<{ protocolo: string; status: StatusDenuncia; criado_em: string }>("/denuncias/", {
      method: "POST",
      formData,
    }),
  feedPublico: (filtros: {
    page?: number;
    page_size?: number;
    categoria?: string;
    status?: string;
  }) => request<PaginatedResponse<DenunciaPublicaItem>>(`/denuncias/feed/${construirQuery(filtros)}`),
  consultarProtocolo: (protocolo: string) =>
    request<ConsultaProtocoloResponse>(
      `/denuncias/protocolo/${encodeURIComponent(protocolo.trim())}/`,
    ),
  estatisticas: () => request<EstatisticasDenunciasResponse>("/denuncias/estatisticas/"),
  listarTecnico: (filtros: {
    page?: number;
    page_size?: number;
    status?: string;
    categoria?: string;
    zona_id?: number;
    data_inicio?: string;
    data_fim?: string;
    protocolo?: string;
  }) =>
    request<PaginatedResponse<DenunciaTecnicaListItem>>(
      `/denuncias/tecnico/${construirQuery(filtros)}`,
    ),
  detalharTecnico: (protocolo: string) =>
    request<DenunciaTecnicaDetail>(`/denuncias/tecnico/${encodeURIComponent(protocolo)}/`),
  alterarStatus: (
    protocolo: string,
    payload: { status: StatusDenuncia; parecer?: string; zona_coleta_id?: number | null },
  ) =>
    request<DenunciaTecnicaDetail>(
      `/denuncias/tecnico/${encodeURIComponent(protocolo)}/status/`,
      { method: "POST", body: payload },
    ),
  corrigirZona: (protocolo: string, zonaColetaId: number | null) =>
    request<DenunciaTecnicaDetail>(
      `/denuncias/tecnico/${encodeURIComponent(protocolo)}/zona/`,
      { method: "PATCH", body: { zona_coleta_id: zonaColetaId } },
    ),
  associarColetas: (
    protocolo: string,
    payload: { coleta_referencia?: string | null; coleta_verificacao?: string | null },
  ) =>
    request<DenunciaTecnicaDetail>(
      `/denuncias/tecnico/${encodeURIComponent(protocolo)}/coletas/`,
      { method: "PATCH", body: payload },
    ),
  excluirTecnico: (protocolo: string) =>
    request<void>(`/denuncias/tecnico/${encodeURIComponent(protocolo)}/`, {
      method: "DELETE",
    }),
};
