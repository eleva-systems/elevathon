import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "./ensureSeeded";
import {
  cleanDigits,
  computeOverallWaterStatus,
  evaluateParameterStatus,
} from "@/lib/utils";
import type {
  AuditLogDTO,
  DashboardSummaryDTO,
  LabAnalysisDTO,
  MonitoringPointDTO,
  MunicipalityDTO,
  ParameterTypeDTO,
  PublicComplaintTrackingDTO,
  RestrictedComplaintDTO,
  UserDTO,
} from "./types";
import type { ComplaintStatus, CriticalRule, UserRole, WaterStatus } from "@/config/app";
import { APP_CONFIG } from "@/config/app";
import type { SessionUser } from "@/lib/auth";
import { hashPassword } from "@/lib/auth";

/**
 * Camada de repositório desacoplada (services/dataRepository).
 *
 * Toda leitura e escrita da plataforma passa por este repositório.
 * Para migrar no futuro da base simulada SQLite/Prisma para:
 * - planilhas oficiais do CBH-CM,
 * - APIs externas do IGARN/IDEMA, ou
 * - PostgreSQL/Supabase em produção,
 * basta alterar apenas os métodos desta camada mantendo os contratos DTO intactos.
 */
export const dataRepository = {
  async ensureReady() {
    await ensureSeeded();
  },

  async logAudit(
    actor: SessionUser | null,
    action: string,
    entity: string,
    entityId?: string | null,
    details?: Record<string, unknown>
  ) {
    await prisma.auditLog.create({
      data: {
        userId: actor?.id ?? null,
        userEmail: actor?.email ?? "sistema@aguaclara.rn.gov.br",
        userRole: actor?.role ?? "SYSTEM",
        action,
        entity,
        entityId: entityId ?? null,
        details: details ? JSON.stringify(details) : null,
      },
    });
  },

  // ==========================
  // DASHBOARD & PUBLIC DATA
  // ==========================

  async getDashboardSummary(): Promise<DashboardSummaryDTO> {
    await ensureSeeded();

    const [points, municipalities, totalAnalyses] = await Promise.all([
      prisma.monitoringPoint.findMany({
        where: { isActive: true },
        include: {
          analyses: {
            orderBy: { collectedAt: "desc" },
            take: 1,
          },
        },
      }),
      prisma.municipality.findMany(),
      prisma.labAnalysis.count(),
    ]);

    let conformePoints = 0;
    let atencaoPoints = 0;
    let criticoPoints = 0;
    let lastUpdated: Date | null = null;

    for (const pt of points) {
      const latest = pt.analyses[0];
      const status = (latest?.computedStatus as WaterStatus) || "CONFORME";
      if (status === "CRITICO") criticoPoints++;
      else if (status === "ATENCAO") atencaoPoints++;
      else conformePoints++;

      if (latest && (!lastUpdated || latest.collectedAt > lastUpdated)) {
        lastUpdated = latest.collectedAt;
      }
    }

    const totalPoints = points.length;
    const conformityPct =
      totalPoints > 0 ? Number(((conformePoints / totalPoints) * 100).toFixed(1)) : 0;

    const avgSanitationNetworkPct =
      municipalities.length > 0
        ? Number(
            (
              municipalities.reduce((acc, m) => acc + m.sinisa2024AtendimentoRedePct, 0) /
              municipalities.length
            ).toFixed(1)
          )
        : 0;

    const avgTreatedSewagePct =
      municipalities.length > 0
        ? Number(
            (
              municipalities.reduce((acc, m) => acc + m.sinisa2024EsgotoTratadoPct, 0) /
              municipalities.length
            ).toFixed(1)
          )
        : 0;

    return {
      totalPoints,
      conformePoints,
      atencaoPoints,
      criticoPoints,
      conformityPct,
      avgSanitationNetworkPct,
      avgTreatedSewagePct,
      recentCriticalAlerts: criticoPoints,
      totalAnalyses,
      municipalitiesCount: municipalities.length,
      lastUpdatedAt: lastUpdated ? lastUpdated.toISOString() : null,
    };
  },

  async getMunicipalities(): Promise<MunicipalityDTO[]> {
    await ensureSeeded();

    const rows = await prisma.municipality.findMany({
      orderBy: { name: "asc" },
      include: {
        monitoringPoints: {
          where: { isActive: true },
          include: {
            analyses: {
              orderBy: { collectedAt: "desc" },
              take: 1,
            },
          },
        },
      },
    });

    return rows.map((m) => {
      const statuses = m.monitoringPoints
        .map((p) => p.analyses[0]?.computedStatus as WaterStatus | undefined)
        .filter((s): s is WaterStatus => Boolean(s));

      const latestWaterStatus: WaterStatus | null =
        statuses.length > 0 ? computeOverallWaterStatus(statuses) : null;

      return {
        id: m.id,
        name: m.name,
        slug: m.slug,
        ibgeCode: m.ibgeCode,
        lat: m.lat,
        lng: m.lng,
        population: m.population,
        isProvisional: m.isProvisional,
        provisionalNote: m.provisionalNote,
        censo2022RedeGeralPct: m.censo2022RedeGeralPct,
        censo2022FossaSepticaPct: m.censo2022FossaSepticaPct,
        censo2022PrecariaPct: m.censo2022PrecariaPct,
        sinisa2024AtendimentoRedePct: m.sinisa2024AtendimentoRedePct,
        sinisa2024EsgotoTratadoPct: m.sinisa2024EsgotoTratadoPct,
        updatedAt: m.updatedAt.toISOString(),
        monitoringPointsCount: m.monitoringPoints.length,
        latestWaterStatus,
      };
    });
  },

  async updateMunicipalitySanitation(
    id: string,
    data: {
      censo2022RedeGeralPct: number;
      censo2022FossaSepticaPct: number;
      censo2022PrecariaPct: number;
      sinisa2024AtendimentoRedePct: number;
      sinisa2024EsgotoTratadoPct: number;
    },
    actor: SessionUser
  ): Promise<MunicipalityDTO> {
    await ensureSeeded();
    const updated = await prisma.municipality.update({
      where: { id },
      data,
    });

    await this.logAudit(actor, "UPDATE_MUNICIPALITY_SANITATION", "Municipality", updated.id, {
      municipality: updated.name,
      ...data,
    });

    return {
      id: updated.id,
      name: updated.name,
      slug: updated.slug,
      ibgeCode: updated.ibgeCode,
      lat: updated.lat,
      lng: updated.lng,
      population: updated.population,
      isProvisional: updated.isProvisional,
      provisionalNote: updated.provisionalNote,
      censo2022RedeGeralPct: updated.censo2022RedeGeralPct,
      censo2022FossaSepticaPct: updated.censo2022FossaSepticaPct,
      censo2022PrecariaPct: updated.censo2022PrecariaPct,
      sinisa2024AtendimentoRedePct: updated.sinisa2024AtendimentoRedePct,
      sinisa2024EsgotoTratadoPct: updated.sinisa2024EsgotoTratadoPct,
      updatedAt: updated.updatedAt.toISOString(),
    };
  },

  // ==========================
  // DYNAMIC PARAMETER CATALOG
  // ==========================

  async getParameters(onlyActive = false): Promise<ParameterTypeDTO[]> {
    await ensureSeeded();
    const rows = await prisma.parameterType.findMany({
      where: onlyActive ? { isActive: true } : undefined,
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    });

    return rows.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      unit: p.unit,
      category: p.category,
      minAcceptable: p.minAcceptable,
      maxAcceptable: p.maxAcceptable,
      warningMin: p.warningMin,
      warningMax: p.warningMax,
      criticalRule: p.criticalRule as CriticalRule,
      referenceNorm: p.referenceNorm,
      description: p.description,
      isActive: p.isActive,
      displayOrder: p.displayOrder,
    }));
  },

  async createParameter(
    input: Omit<ParameterTypeDTO, "id">,
    actor: SessionUser
  ): Promise<ParameterTypeDTO> {
    await ensureSeeded();
    const created = await prisma.parameterType.create({
      data: {
        code: input.code.trim().toUpperCase().replace(/\s+/g, "_"),
        name: input.name.trim(),
        unit: input.unit.trim(),
        category: input.category.trim(),
        minAcceptable: input.minAcceptable,
        maxAcceptable: input.maxAcceptable,
        warningMin: input.warningMin,
        warningMax: input.warningMax,
        criticalRule: input.criticalRule,
        referenceNorm: input.referenceNorm,
        description: input.description,
        isActive: input.isActive,
        displayOrder: input.displayOrder,
      },
    });

    await this.logAudit(actor, "CREATE_PARAMETER", "ParameterType", created.id, {
      code: created.code,
      name: created.name,
    });

    return {
      ...created,
      criticalRule: created.criticalRule as CriticalRule,
    };
  },

  async updateParameter(
    id: string,
    input: Partial<Omit<ParameterTypeDTO, "id" | "code">>,
    actor: SessionUser
  ): Promise<ParameterTypeDTO> {
    await ensureSeeded();
    const updated = await prisma.parameterType.update({
      where: { id },
      data: input,
    });

    await this.logAudit(actor, "UPDATE_PARAMETER", "ParameterType", updated.id, {
      code: updated.code,
      changes: input,
    });

    return {
      ...updated,
      criticalRule: updated.criticalRule as CriticalRule,
    };
  },

  // ==========================
  // MONITORING POINTS & LAB ANALYSES
  // ==========================

  async getMonitoringPoints(includeInactive = false): Promise<MonitoringPointDTO[]> {
    await ensureSeeded();
    const points = await prisma.monitoringPoint.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: { code: "asc" },
      include: {
        municipality: true,
        _count: { select: { analyses: true } },
        analyses: {
          orderBy: { collectedAt: "desc" },
          take: 1,
          include: {
            values: {
              include: { parameterType: true },
              orderBy: { parameterType: { displayOrder: "asc" } },
            },
          },
        },
      },
    });

    return points.map((pt) => {
      const latest = pt.analyses[0] ?? null;
      return {
        id: pt.id,
        code: pt.code,
        name: pt.name,
        riverStretch: pt.riverStretch,
        municipalityId: pt.municipalityId,
        municipalityName: pt.municipality.name,
        municipalitySlug: pt.municipality.slug,
        municipalityIsProvisional: pt.municipality.isProvisional,
        municipalityProvisionalNote: pt.municipality.provisionalNote,
        lat: pt.lat,
        lng: pt.lng,
        source: pt.source,
        description: pt.description,
        isActive: pt.isActive,
        latestStatus: (latest?.computedStatus as WaterStatus) || "CONFORME",
        latestCollectedAt: latest ? latest.collectedAt.toISOString() : null,
        analysesCount: pt._count.analyses,
        latestAnalysis: latest ? mapAnalysis(latest) : null,
      };
    });
  },

  async getMonitoringPointDetail(id: string): Promise<{
    point: MonitoringPointDTO;
    municipality: MunicipalityDTO;
    analyses: LabAnalysisDTO[];
  } | null> {
    await ensureSeeded();
    const pt = await prisma.monitoringPoint.findUnique({
      where: { id },
      include: {
        municipality: true,
        analyses: {
          orderBy: { collectedAt: "desc" },
          include: {
            values: {
              include: { parameterType: true },
              orderBy: { parameterType: { displayOrder: "asc" } },
            },
          },
        },
      },
    });

    if (!pt) return null;

    const mappedAnalyses = pt.analyses.map(mapAnalysis);
    const latest = mappedAnalyses[0] ?? null;

    return {
      point: {
        id: pt.id,
        code: pt.code,
        name: pt.name,
        riverStretch: pt.riverStretch,
        municipalityId: pt.municipalityId,
        municipalityName: pt.municipality.name,
        municipalitySlug: pt.municipality.slug,
        municipalityIsProvisional: pt.municipality.isProvisional,
        municipalityProvisionalNote: pt.municipality.provisionalNote,
        lat: pt.lat,
        lng: pt.lng,
        source: pt.source,
        description: pt.description,
        isActive: pt.isActive,
        latestStatus: latest?.computedStatus || "CONFORME",
        latestCollectedAt: latest?.collectedAt || null,
        analysesCount: mappedAnalyses.length,
        latestAnalysis: latest,
      },
      municipality: {
        id: pt.municipality.id,
        name: pt.municipality.name,
        slug: pt.municipality.slug,
        ibgeCode: pt.municipality.ibgeCode,
        lat: pt.municipality.lat,
        lng: pt.municipality.lng,
        population: pt.municipality.population,
        isProvisional: pt.municipality.isProvisional,
        provisionalNote: pt.municipality.provisionalNote,
        censo2022RedeGeralPct: pt.municipality.censo2022RedeGeralPct,
        censo2022FossaSepticaPct: pt.municipality.censo2022FossaSepticaPct,
        censo2022PrecariaPct: pt.municipality.censo2022PrecariaPct,
        sinisa2024AtendimentoRedePct: pt.municipality.sinisa2024AtendimentoRedePct,
        sinisa2024EsgotoTratadoPct: pt.municipality.sinisa2024EsgotoTratadoPct,
        updatedAt: pt.municipality.updatedAt.toISOString(),
      },
      analyses: mappedAnalyses,
    };
  },

  async createMonitoringPoint(
    input: {
      code: string;
      name: string;
      riverStretch: string;
      municipalityId: string;
      lat: number;
      lng: number;
      source: string;
      description?: string;
    },
    actor: SessionUser
  ) {
    await ensureSeeded();
    const created = await prisma.monitoringPoint.create({
      data: {
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        riverStretch: input.riverStretch.trim(),
        municipalityId: input.municipalityId,
        lat: input.lat,
        lng: input.lng,
        source: input.source,
        description: input.description?.trim() || null,
      },
    });
    await this.logAudit(actor, "CREATE_MONITORING_POINT", "MonitoringPoint", created.id, {
      code: created.code,
      name: created.name,
    });
    return created;
  },

  async updateMonitoringPoint(
    id: string,
    input: {
      name?: string;
      riverStretch?: string;
      municipalityId?: string;
      lat?: number;
      lng?: number;
      source?: string;
      description?: string | null;
      isActive?: boolean;
    },
    actor: SessionUser
  ) {
    await ensureSeeded();
    const updated = await prisma.monitoringPoint.update({
      where: { id },
      data: input,
    });
    await this.logAudit(actor, "UPDATE_MONITORING_POINT", "MonitoringPoint", updated.id, {
      code: updated.code,
      changes: input,
    });
    return updated;
  },

  async deleteMonitoringPoint(id: string, actor: SessionUser) {
    await ensureSeeded();
    const existing = await prisma.monitoringPoint.findUnique({ where: { id } });
    if (!existing) throw new Error("Ponto de monitoramento não encontrado.");
    await prisma.monitoringPoint.delete({ where: { id } });
    await this.logAudit(actor, "DELETE_MONITORING_POINT", "MonitoringPoint", id, {
      code: existing.code,
      name: existing.name,
    });
  },

  async getAnalyses(filters?: {
    monitoringPointId?: string;
    municipalityId?: string;
    status?: string;
    limit?: number;
  }): Promise<LabAnalysisDTO[]> {
    await ensureSeeded();
    const rows = await prisma.labAnalysis.findMany({
      where: {
        monitoringPointId: filters?.monitoringPointId || undefined,
        computedStatus: filters?.status || undefined,
        monitoringPoint: filters?.municipalityId
          ? { municipalityId: filters.municipalityId }
          : undefined,
      },
      orderBy: { collectedAt: "desc" },
      take: filters?.limit ?? 200,
      include: {
        monitoringPoint: { include: { municipality: true } },
        values: {
          include: { parameterType: true },
          orderBy: { parameterType: { displayOrder: "asc" } },
        },
      },
    });

    return rows.map((row) => ({
      ...mapAnalysis(row),
      monitoringPointCode: row.monitoringPoint.code,
      monitoringPointName: row.monitoringPoint.name,
      municipalityName: row.monitoringPoint.municipality.name,
    }));
  },

  async createAnalysis(
    input: {
      monitoringPointId: string;
      collectedAt: Date;
      laboratory: string;
      source: string;
      notes?: string;
      measurements: { parameterTypeId: string; value: number; displayValue?: string | null }[];
    },
    actor: SessionUser
  ): Promise<LabAnalysisDTO> {
    await ensureSeeded();

    const paramIds = input.measurements.map((m) => m.parameterTypeId);
    const paramDefs = await prisma.parameterType.findMany({
      where: { id: { in: paramIds } },
    });
    const paramMap = new Map(paramDefs.map((p) => [p.id, p]));

    const evaluatedValues = input.measurements
      .filter((m) => paramMap.has(m.parameterTypeId))
      .map((m) => {
        const def = paramMap.get(m.parameterTypeId)!;
        const status = evaluateParameterStatus(m.value, def);
        return {
          parameterTypeId: def.id,
          value: m.value,
          displayValue: m.displayValue?.trim() || null,
          status,
        };
      });

    if (evaluatedValues.length === 0) {
      throw new Error("Informe pelo menos um parâmetro válido na análise.");
    }

    const computedStatus = computeOverallWaterStatus(evaluatedValues.map((v) => v.status));

    const created = await prisma.labAnalysis.create({
      data: {
        monitoringPointId: input.monitoringPointId,
        collectedAt: input.collectedAt,
        laboratory: input.laboratory.trim() || "Laboratório CBH-CM",
        source: input.source,
        notes: input.notes?.trim() || null,
        computedStatus,
        createdById: actor.id,
        values: {
          create: evaluatedValues,
        },
      },
      include: {
        monitoringPoint: { include: { municipality: true } },
        values: {
          include: { parameterType: true },
          orderBy: { parameterType: { displayOrder: "asc" } },
        },
      },
    });

    await this.logAudit(actor, "CREATE_ANALYSIS", "LabAnalysis", created.id, {
      pointCode: created.monitoringPoint.code,
      collectedAt: created.collectedAt.toISOString(),
      computedStatus,
      parametersCount: evaluatedValues.length,
    });

    return {
      ...mapAnalysis(created),
      monitoringPointCode: created.monitoringPoint.code,
      monitoringPointName: created.monitoringPoint.name,
      municipalityName: created.monitoringPoint.municipality.name,
    };
  },

  async deleteAnalysis(id: string, actor: SessionUser) {
    await ensureSeeded();
    const existing = await prisma.labAnalysis.findUnique({
      where: { id },
      include: { monitoringPoint: true },
    });
    if (!existing) throw new Error("Análise não encontrada.");
    await prisma.labAnalysis.delete({ where: { id } });
    await this.logAudit(actor, "DELETE_ANALYSIS", "LabAnalysis", id, {
      pointCode: existing.monitoringPoint.code,
      collectedAt: existing.collectedAt.toISOString(),
    });
  },

  // ==========================
  // PUBLIC COMPLAINTS (SUBMIT & PROTOCOL LOOKUP)
  // ==========================

  async createPublicComplaint(input: {
    reporterName: string;
    reporterCpf: string;
    reporterPhone: string;
    category: string;
    description: string;
    photoUrl?: string | null;
    municipalityId: string;
    lat: number;
    lng: number;
    locationNote?: string;
  }): Promise<PublicComplaintTrackingDTO> {
    await ensureSeeded();

    const year = new Date().getFullYear();
    const count = await prisma.complaint.count();
    let seq = count + 1;
    let protocol = `CM-${year}-${String(seq).padStart(5, "0")}`;

    // Evita colisão caso registros tenham sido removidos
    while (await prisma.complaint.findUnique({ where: { protocol } })) {
      seq++;
      protocol = `CM-${year}-${String(seq).padStart(5, "0")}`;
    }

    const cleanCpf = cleanDigits(input.reporterCpf);

    const created = await prisma.complaint.create({
      data: {
        protocol,
        reporterName: input.reporterName.trim(),
        reporterCpf: cleanCpf,
        reporterPhone: input.reporterPhone.trim(),
        category: input.category,
        description: input.description.trim(),
        photoUrl: input.photoUrl || null,
        municipalityId: input.municipalityId,
        lat: input.lat,
        lng: input.lng,
        locationNote: input.locationNote?.trim() || null,
        status: "RECEBIDA",
        history: {
          create: {
            status: "RECEBIDA",
            note: "Denúncia registrada pelo canal público ÁguaClara CM.",
            changedByName: "Portal Público",
          },
        },
      },
      include: {
        municipality: true,
        history: { orderBy: { createdAt: "asc" } },
      },
    });

    return {
      protocol: created.protocol,
      category: created.category,
      municipalityName: created.municipality.name,
      status: created.status as ComplaintStatus,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
      technicalOpinion: created.technicalOpinion,
      discountCode: created.discountCode,
      discountAmountBRL: created.discountAmountBRL,
      discountReleasedAt: created.discountReleasedAt
        ? created.discountReleasedAt.toISOString()
        : null,
      history: created.history.map((h) => ({
        status: h.status as ComplaintStatus,
        note: h.note,
        createdAt: h.createdAt.toISOString(),
      })),
    };
  },

  /**
   * Consulta pública estritamente por protocolo + validação do CPF (completo ou últimos 4 dígitos).
   * NUNCA retorna dados pessoais (nome, CPF, telefone) nem localização sensível de terceiros.
   */
  async trackComplaintPublic(
    protocol: string,
    cpfVerification: string
  ): Promise<PublicComplaintTrackingDTO | null> {
    await ensureSeeded();

    const normalizedProtocol = protocol.trim().toUpperCase();
    const digits = cleanDigits(cpfVerification);

    if (!normalizedProtocol || digits.length < 4) {
      return null;
    }

    const found = await prisma.complaint.findUnique({
      where: { protocol: normalizedProtocol },
      include: {
        municipality: true,
        history: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!found) return null;

    const storedDigits = cleanDigits(found.reporterCpf);
    const matchesFull = digits.length === 11 && digits === storedDigits;
    const matchesLast4 = digits.length === 4 && storedDigits.endsWith(digits);

    if (!matchesFull && !matchesLast4) {
      return null;
    }

    return {
      protocol: found.protocol,
      category: found.category,
      municipalityName: found.municipality.name,
      status: found.status as ComplaintStatus,
      createdAt: found.createdAt.toISOString(),
      updatedAt: found.updatedAt.toISOString(),
      technicalOpinion: found.technicalOpinion,
      discountCode: found.discountCode,
      discountAmountBRL: found.discountAmountBRL,
      discountReleasedAt: found.discountReleasedAt
        ? found.discountReleasedAt.toISOString()
        : null,
      history: found.history.map((h) => ({
        status: h.status as ComplaintStatus,
        note: h.note,
        createdAt: h.createdAt.toISOString(),
      })),
    };
  },

  // ==========================
  // RESTRICTED COMPLAINTS MODERATION (AUTH ONLY)
  // ==========================

  async getRestrictedComplaints(filters?: {
    status?: string;
    category?: string;
    municipalityId?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<RestrictedComplaintDTO[]> {
    await ensureSeeded();

    const rows = await prisma.complaint.findMany({
      where: {
        status: filters?.status || undefined,
        category: filters?.category || undefined,
        municipalityId: filters?.municipalityId || undefined,
        createdAt:
          filters?.fromDate || filters?.toDate
            ? {
                gte: filters.fromDate ? new Date(filters.fromDate) : undefined,
                lte: filters.toDate ? new Date(`${filters.toDate}T23:59:59.999Z`) : undefined,
              }
            : undefined,
      },
      orderBy: { createdAt: "desc" },
      include: {
        municipality: true,
        moderatedBy: true,
        history: { orderBy: { createdAt: "asc" } },
      },
    });

    return rows.map((c) => ({
      id: c.id,
      protocol: c.protocol,
      reporterName: c.reporterName,
      reporterCpf: c.reporterCpf,
      reporterPhone: c.reporterPhone,
      category: c.category,
      description: c.description,
      photoUrl: c.photoUrl,
      municipalityId: c.municipalityId,
      municipalityName: c.municipality.name,
      lat: c.lat,
      lng: c.lng,
      locationNote: c.locationNote,
      status: c.status as ComplaintStatus,
      technicalOpinion: c.technicalOpinion,
      discountCode: c.discountCode,
      discountAmountBRL: c.discountAmountBRL,
      discountReleasedAt: c.discountReleasedAt ? c.discountReleasedAt.toISOString() : null,
      moderatedByName: c.moderatedBy?.name ?? null,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      history: c.history.map((h) => ({
        id: h.id,
        status: h.status as ComplaintStatus,
        note: h.note,
        changedByName: h.changedByName,
        createdAt: h.createdAt.toISOString(),
      })),
    }));
  },

  async moderateComplaint(
    id: string,
    input: {
      status: ComplaintStatus;
      technicalOpinion?: string;
      discountAmountBRL?: number;
    },
    actor: SessionUser
  ): Promise<RestrictedComplaintDTO> {
    await ensureSeeded();
    const existing = await prisma.complaint.findUnique({ where: { id } });
    if (!existing) throw new Error("Denúncia não encontrada.");

    let discountCode = existing.discountCode;
    let discountAmountBRL = existing.discountAmountBRL;
    let discountReleasedAt = existing.discountReleasedAt;

    if (input.status === "DESCONTO_LIBERADO") {
      const suffix = existing.protocol.split("-").pop() || "0000";
      discountCode = discountCode || `DESC-CAERN-${new Date().getFullYear()}-${suffix}`;
      discountAmountBRL =
        input.discountAmountBRL ??
        discountAmountBRL ??
        APP_CONFIG.incentiveProgram.defaultDiscountBRL;
      discountReleasedAt = discountReleasedAt || new Date();
    }

    const updated = await prisma.complaint.update({
      where: { id },
      data: {
        status: input.status,
        technicalOpinion: input.technicalOpinion?.trim() || existing.technicalOpinion,
        discountCode,
        discountAmountBRL,
        discountReleasedAt,
        moderatedById: actor.id,
        history: {
          create: {
            status: input.status,
            note:
              input.technicalOpinion?.trim() ||
              `Status atualizado para ${input.status} pela moderação técnica.`,
            changedByName: actor.name,
          },
        },
      },
      include: {
        municipality: true,
        moderatedBy: true,
        history: { orderBy: { createdAt: "asc" } },
      },
    });

    await this.logAudit(actor, "MODERATE_COMPLAINT", "Complaint", updated.id, {
      protocol: updated.protocol,
      fromStatus: existing.status,
      toStatus: updated.status,
      discountCode: updated.discountCode,
    });

    return {
      id: updated.id,
      protocol: updated.protocol,
      reporterName: updated.reporterName,
      reporterCpf: updated.reporterCpf,
      reporterPhone: updated.reporterPhone,
      category: updated.category,
      description: updated.description,
      photoUrl: updated.photoUrl,
      municipalityId: updated.municipalityId,
      municipalityName: updated.municipality.name,
      lat: updated.lat,
      lng: updated.lng,
      locationNote: updated.locationNote,
      status: updated.status as ComplaintStatus,
      technicalOpinion: updated.technicalOpinion,
      discountCode: updated.discountCode,
      discountAmountBRL: updated.discountAmountBRL,
      discountReleasedAt: updated.discountReleasedAt
        ? updated.discountReleasedAt.toISOString()
        : null,
      moderatedByName: updated.moderatedBy?.name ?? null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
      history: updated.history.map((h) => ({
        id: h.id,
        status: h.status as ComplaintStatus,
        note: h.note,
        changedByName: h.changedByName,
        createdAt: h.createdAt.toISOString(),
      })),
    };
  },

  // ==========================
  // USERS & AUDIT (TI_ADMIN ONLY)
  // ==========================

  async getUsers(): Promise<UserDTO[]> {
    await ensureSeeded();
    const users = await prisma.user.findMany({ orderBy: { createdAt: "asc" } });
    return users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role as UserRole,
      active: u.active,
      createdAt: u.createdAt.toISOString(),
    }));
  },

  async createUser(
    input: { name: string; email: string; password: string; role: UserRole },
    actor: SessionUser
  ): Promise<UserDTO> {
    await ensureSeeded();
    const passwordHash = await hashPassword(input.password);
    const created = await prisma.user.create({
      data: {
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        passwordHash,
        role: input.role,
        active: true,
      },
    });
    await this.logAudit(actor, "CREATE_USER", "User", created.id, {
      email: created.email,
      role: created.role,
    });
    return {
      id: created.id,
      name: created.name,
      email: created.email,
      role: created.role as UserRole,
      active: created.active,
      createdAt: created.createdAt.toISOString(),
    };
  },

  async updateUser(
    id: string,
    input: { name?: string; role?: UserRole; active?: boolean; password?: string },
    actor: SessionUser
  ): Promise<UserDTO> {
    await ensureSeeded();
    const data: Record<string, unknown> = {};
    if (input.name !== undefined) data.name = input.name.trim();
    if (input.role !== undefined) data.role = input.role;
    if (input.active !== undefined) data.active = input.active;
    if (input.password && input.password.length >= 6) {
      data.passwordHash = await hashPassword(input.password);
    }

    const updated = await prisma.user.update({ where: { id }, data });
    await this.logAudit(actor, "UPDATE_USER", "User", updated.id, {
      email: updated.email,
      role: updated.role,
      active: updated.active,
    });

    return {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role as UserRole,
      active: updated.active,
      createdAt: updated.createdAt.toISOString(),
    };
  },

  async getAuditLogs(limit = 100): Promise<AuditLogDTO[]> {
    await ensureSeeded();
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return logs.map((l) => ({
      id: l.id,
      userEmail: l.userEmail,
      userRole: l.userRole,
      action: l.action,
      entity: l.entity,
      entityId: l.entityId,
      details: l.details,
      createdAt: l.createdAt.toISOString(),
    }));
  },
};

function mapAnalysis(row: {
  id: string;
  monitoringPointId: string;
  collectedAt: Date;
  laboratory: string;
  source: string;
  notes: string | null;
  computedStatus: string;
  values: {
    id: string;
    parameterTypeId: string;
    value: number;
    displayValue: string | null;
    status: string;
    parameterType: {
      code: string;
      name: string;
      category: string;
      unit: string;
      criticalRule: string;
      minAcceptable: number | null;
      maxAcceptable: number | null;
      referenceNorm: string | null;
    };
  }[];
}): LabAnalysisDTO {
  return {
    id: row.id,
    monitoringPointId: row.monitoringPointId,
    collectedAt: row.collectedAt.toISOString(),
    laboratory: row.laboratory,
    source: row.source,
    notes: row.notes,
    computedStatus: row.computedStatus as WaterStatus,
    values: row.values.map((v) => ({
      id: v.id,
      parameterTypeId: v.parameterTypeId,
      parameterCode: v.parameterType.code,
      parameterName: v.parameterType.name,
      category: v.parameterType.category,
      unit: v.parameterType.unit,
      value: v.value,
      displayValue: v.displayValue,
      status: v.status as WaterStatus,
      criticalRule: v.parameterType.criticalRule as CriticalRule,
      minAcceptable: v.parameterType.minAcceptable,
      maxAcceptable: v.parameterType.maxAcceptable,
      referenceNorm: v.parameterType.referenceNorm,
    })),
  };
}
