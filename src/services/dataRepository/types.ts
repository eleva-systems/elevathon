import type { ComplaintStatus, CriticalRule, UserRole, WaterStatus } from "@/config/app";

export interface MunicipalityDTO {
  id: string;
  name: string;
  slug: string;
  ibgeCode: string;
  lat: number;
  lng: number;
  population: number;
  isProvisional: boolean;
  provisionalNote: string | null;
  censo2022RedeGeralPct: number;
  censo2022FossaSepticaPct: number;
  censo2022PrecariaPct: number;
  sinisa2024AtendimentoRedePct: number;
  sinisa2024EsgotoTratadoPct: number;
  updatedAt: string;
  monitoringPointsCount?: number;
  latestWaterStatus?: WaterStatus | null;
}

export interface ParameterTypeDTO {
  id: string;
  code: string;
  name: string;
  unit: string;
  category: string;
  minAcceptable: number | null;
  maxAcceptable: number | null;
  warningMin: number | null;
  warningMax: number | null;
  criticalRule: CriticalRule;
  referenceNorm: string | null;
  description: string | null;
  isActive: boolean;
  displayOrder: number;
}

export interface LabAnalysisValueDTO {
  id: string;
  parameterTypeId: string;
  parameterCode: string;
  parameterName: string;
  category: string;
  unit: string;
  value: number;
  displayValue: string | null;
  status: WaterStatus;
  criticalRule: CriticalRule;
  minAcceptable: number | null;
  maxAcceptable: number | null;
  referenceNorm: string | null;
}

export interface LabAnalysisDTO {
  id: string;
  monitoringPointId: string;
  monitoringPointCode?: string;
  monitoringPointName?: string;
  municipalityName?: string;
  collectedAt: string;
  laboratory: string;
  source: string;
  notes: string | null;
  computedStatus: WaterStatus;
  values: LabAnalysisValueDTO[];
}

export interface MonitoringPointDTO {
  id: string;
  code: string;
  name: string;
  riverStretch: string;
  municipalityId: string;
  municipalityName: string;
  municipalitySlug: string;
  municipalityIsProvisional: boolean;
  municipalityProvisionalNote: string | null;
  lat: number;
  lng: number;
  source: string;
  description: string | null;
  isActive: boolean;
  latestStatus: WaterStatus;
  latestCollectedAt: string | null;
  analysesCount: number;
  latestAnalysis: LabAnalysisDTO | null;
}

export interface DashboardSummaryDTO {
  totalPoints: number;
  conformePoints: number;
  atencaoPoints: number;
  criticoPoints: number;
  conformityPct: number;
  avgSanitationNetworkPct: number;
  avgTreatedSewagePct: number;
  recentCriticalAlerts: number;
  totalAnalyses: number;
  municipalitiesCount: number;
  lastUpdatedAt: string | null;
}

/**
 * Visão pública do protocolo — NUNCA expõe PII (nome, CPF, telefone).
 */
export interface PublicComplaintTrackingDTO {
  protocol: string;
  category: string;
  municipalityName: string;
  status: ComplaintStatus;
  createdAt: string;
  updatedAt: string;
  technicalOpinion: string | null;
  discountCode: string | null;
  discountAmountBRL: number | null;
  discountReleasedAt: string | null;
  history: {
    status: ComplaintStatus;
    note: string;
    createdAt: string;
  }[];
}

/**
 * Visão completa restrita a usuários autenticados (TI_ADMIN / OPERADOR_CRUD).
 */
export interface RestrictedComplaintDTO {
  id: string;
  protocol: string;
  reporterName: string;
  reporterCpf: string;
  reporterPhone: string;
  category: string;
  description: string;
  photoUrl: string | null;
  municipalityId: string;
  municipalityName: string;
  lat: number;
  lng: number;
  locationNote: string | null;
  status: ComplaintStatus;
  technicalOpinion: string | null;
  discountCode: string | null;
  discountAmountBRL: number | null;
  discountReleasedAt: string | null;
  moderatedByName: string | null;
  createdAt: string;
  updatedAt: string;
  history: {
    id: string;
    status: ComplaintStatus;
    note: string;
    changedByName: string;
    createdAt: string;
  }[];
}

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
}

export interface AuditLogDTO {
  id: string;
  userEmail: string;
  userRole: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
}
