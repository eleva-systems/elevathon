import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { computeOverallWaterStatus, evaluateParameterStatus } from "@/lib/utils";
import {
  SEED_COMPLAINTS,
  SEED_MUNICIPALITIES,
  SEED_PARAMETERS,
  SEED_POINTS,
  type OfficialMeasurement,
} from "./seedData";
import type { WaterStatus } from "@/config/app";

let seedPromise: Promise<void> | null = null;

function classifyIqa(val: number): string {
  if (val >= 80) return `${val} (Ótimo)`;
  if (val >= 70) return `${val} (Bom)`;
  if (val >= 52) return `${val} (Médio)`;
  if (val >= 37) return `${val} (Ruim)`;
  return `${val} (Péssimo)`;
}

function classifyIet(val: number): string {
  if (val <= 47) return `${val} (Ultraoligotrófico)`;
  if (val <= 52) return `${val} (Oligotrófico)`;
  if (val <= 59) return `${val} (Mesotrófico)`;
  if (val <= 63) return `${val} (Eutrófico)`;
  return `${val} (Supereutrófico)`;
}

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;

  seedPromise = runSeedIfEmpty().catch((err) => {
    seedPromise = null;
    throw err;
  });

  return seedPromise;
}

async function runSeedIfEmpty(): Promise<void> {
  const existingMunicipalities = await prisma.municipality.count();
  if (existingMunicipalities > 0) {
    return;
  }

  console.log("[ÁguaClara CM] Executando seed inicial (26 parâmetros CONAMA 357/2005 + Tabela 3-5)...");

  // 1. Usuários iniciais (TI_ADMIN e OPERADOR_CRUD)
  const adminHash = await hashPassword("Admin@2026");
  const operatorHash = await hashPassword("Operador@2026");

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@aguaclara.rn.gov.br" },
    update: {},
    create: {
      name: "Equipe de TI — CBH-CM",
      email: "admin@aguaclara.rn.gov.br",
      passwordHash: adminHash,
      role: "TI_ADMIN",
      active: true,
    },
  });

  const operatorUser = await prisma.user.upsert({
    where: { email: "operador@aguaclara.rn.gov.br" },
    update: {},
    create: {
      name: "Técnico Operador — CBH-CM",
      email: "operador@aguaclara.rn.gov.br",
      passwordHash: operatorHash,
      role: "OPERADOR_CRUD",
      active: true,
    },
  });

  // 2. 16 Municípios da Bacia do Rio Ceará-Mirim
  const municipalityMap = new Map<string, string>();
  for (const m of SEED_MUNICIPALITIES) {
    const created = await prisma.municipality.upsert({
      where: { slug: m.slug },
      update: {},
      create: {
        name: m.name,
        slug: m.slug,
        ibgeCode: m.ibgeCode,
        lat: m.lat,
        lng: m.lng,
        population: m.population,
        isProvisional: Boolean(m.isProvisional),
        provisionalNote: m.provisionalNote ?? null,
        censo2022RedeGeralPct: m.censo2022RedeGeralPct,
        censo2022FossaSepticaPct: m.censo2022FossaSepticaPct,
        censo2022PrecariaPct: m.censo2022PrecariaPct,
        sinisa2024AtendimentoRedePct: m.sinisa2024AtendimentoRedePct,
        sinisa2024EsgotoTratadoPct: m.sinisa2024EsgotoTratadoPct,
      },
    });
    municipalityMap.set(m.slug, created.id);
  }

  // 3. Catálogo dinâmico com os 26 parâmetros oficiais (CONAMA 357/2005 — Tabela 3-5)
  const paramsByCode = new Map<
    string,
    {
      id: string;
      criticalRule: string;
      minAcceptable: number | null;
      maxAcceptable: number | null;
      warningMin: number | null;
      warningMax: number | null;
    }
  >();

  for (const p of SEED_PARAMETERS) {
    const created = await prisma.parameterType.upsert({
      where: { code: p.code },
      update: {},
      create: {
        code: p.code,
        name: p.name,
        unit: p.unit,
        category: p.category,
        minAcceptable: p.minAcceptable ?? null,
        maxAcceptable: p.maxAcceptable ?? null,
        warningMin: p.warningMin ?? null,
        warningMax: p.warningMax ?? null,
        criticalRule: p.criticalRule,
        referenceNorm: p.referenceNorm,
        description: p.description,
        isActive: true,
        displayOrder: p.displayOrder,
      },
    });
    paramsByCode.set(p.code, created);
  }

  // Helper to build analysis values from a record
  const createAnalysisFromRecord = async (
    pointId: string,
    collectedAt: Date,
    laboratory: string,
    source: string,
    notes: string,
    createdById: string,
    measurements: Record<string, OfficialMeasurement>
  ) => {
    const valueRows: {
      parameterTypeId: string;
      value: number;
      displayValue: string | null;
      status: WaterStatus;
    }[] = [];

    for (const [code, m] of Object.entries(measurements)) {
      const param = paramsByCode.get(code);
      if (!param) continue;
      const st = evaluateParameterStatus(m.value, param);
      valueRows.push({
        parameterTypeId: param.id,
        value: m.value,
        displayValue: m.displayValue ?? null,
        status: st,
      });
    }

    const overallStatus = computeOverallWaterStatus(valueRows.map((v) => v.status));

    await prisma.labAnalysis.create({
      data: {
        monitoringPointId: pointId,
        collectedAt,
        laboratory,
        source,
        notes,
        computedStatus: overallStatus,
        createdById,
        values: {
          create: valueRows,
        },
      },
    });
  };

  // 4. 16 Pontos de Monitoramento (4 oficiais da Tabela 3-5 + 12 complementares na bacia)
  const simDates = [
    new Date("2025-07-15T10:00:00Z"),
    new Date("2025-10-18T10:00:00Z"),
    new Date("2026-01-20T10:00:00Z"),
    new Date("2026-04-12T10:00:00Z"),
  ];

  for (let idx = 0; idx < SEED_POINTS.length; idx++) {
    const pt = SEED_POINTS[idx];
    const municipalityId = municipalityMap.get(pt.municipalitySlug);
    if (!municipalityId) continue;

    const point = await prisma.monitoringPoint.upsert({
      where: { code: pt.code },
      update: {},
      create: {
        code: pt.code,
        name: pt.name,
        riverStretch: pt.riverStretch,
        municipalityId,
        lat: pt.lat,
        lng: pt.lng,
        source: pt.source,
        description: pt.description,
        isActive: true,
      },
    });

    if (pt.officialSet2016) {
      // 1) Coleta oficial exata da Tabela 3-5 (Set/2016)
      await createAnalysisFromRecord(
        point.id,
        new Date("2016-09-15T10:00:00Z"),
        "Programa Água Azul — IGARN / IDEMA (Tabela 3-5)",
        pt.source,
        "Dados oficiais da Tabela 3-5 (Qualidade da água na Bacia do Rio Ceará-Mirim — Set/2016, VLP CONAMA Nº 357/2005).",
        adminUser.id,
        pt.officialSet2016
      );

      // 2) Coletas históricas simuladas recentes baseadas no perfil da estação para série temporal
      const recentDates = [
        new Date("2025-09-15T10:00:00Z"),
        new Date("2026-01-20T10:00:00Z"),
        new Date("2026-04-12T10:00:00Z"),
      ];

      for (let rIdx = 0; rIdx < recentDates.length; rIdx++) {
        const factor = rIdx === 0 ? 0.96 : rIdx === 1 ? 1.03 : 1.0;
        const derived: Record<string, OfficialMeasurement> = {};

        for (const [code, base] of Object.entries(pt.officialSet2016)) {
          if (base.displayValue === "< LD" || code === "INDICE_TOXIDEZ") {
            derived[code] = { ...base };
          } else if (code === "IQA" || code === "IQAC") {
            const v = Math.max(20, Math.min(95, Math.round(base.value * (2 - factor))));
            derived[code] = { value: v, displayValue: classifyIqa(v) };
          } else if (code === "IET") {
            const v = Math.max(35, Math.min(72, Math.round(base.value * factor)));
            derived[code] = { value: v, displayValue: classifyIet(v) };
          } else if (code === "COLIFORMES_TERMO" && base.displayValue === "> 2.420") {
            derived[code] = rIdx === 2 ? { ...base } : { value: Math.round(base.value * factor), displayValue: rIdx === 1 ? "> 2.420" : undefined };
          } else if (code === "PH") {
            derived[code] = { value: Number((base.value + (rIdx - 1) * 0.1).toFixed(2)) };
          } else {
            derived[code] = { value: Number((base.value * factor).toFixed(3)) };
          }
        }

        await createAnalysisFromRecord(
          point.id,
          recentDates[rIdx],
          "Rede Monitoramento CBH-CM (Série MVP baseada na Tabela 3-5)",
          pt.source,
          rIdx === 2
            ? "Campanha mais recente (MVP) espelhando os valores de referência da Tabela 3-5 (CONAMA 357/2005)."
            : "Campanha sazonal da série histórica MVP.",
          rIdx % 2 === 0 ? adminUser.id : operatorUser.id,
          derived
        );
      }
      continue;
    }

    // Demais pontos da bacia (CM-05..CM-16) com todos os parâmetros CONAMA 357/2005
    for (let dIdx = 0; dIdx < simDates.length; dIdx++) {
      const seasonalOffset = (dIdx - 1.5) * 0.12;
      const pointJitter = ((idx % 5) - 2) * 0.06;

      let temp = Number((27.2 + (idx % 3) * 0.6 + dIdx * 0.2).toFixed(1));
      let ph = 7.3;
      let od = 6.9;
      let dbo = 2.8;
      let coliformes = 180;
      let nitroTotal = 1.8;
      let fosforo = 0.04;
      let solidos = 640.5;
      let turbidez = 15.0;
      let iqa = 76;
      let iet = 51;
      let clorofila = 4.2;
      let salinidade = 0.32;
      let amoniacal = 0.22;

      if (pt.profile === "CONFORME") {
        ph = Number((7.2 + seasonalOffset * 1.1 + pointJitter).toFixed(2));
        od = Number((6.8 - seasonalOffset * 0.5).toFixed(2));
        dbo = Number((2.4 + (idx % 3) * 0.4).toFixed(1));
        coliformes = Math.round(95 + (idx * 23 + dIdx * 31) % 190);
        nitroTotal = Number((1.4 + (idx % 4) * 0.35).toFixed(2));
        fosforo = Number((0.03 + (idx % 3) * 0.01).toFixed(3));
        solidos = Number((520 + idx * 45 + dIdx * 20).toFixed(1));
        turbidez = Number((12 + (idx * 3 + dIdx * 4) % 18).toFixed(1));
        iqa = Math.round(74 + ((idx + dIdx) % 9));
        iet = Math.round(49 + ((idx + dIdx) % 6));
        clorofila = Number((2.1 + (idx % 4) * 0.9).toFixed(2));
        salinidade = Number((0.28 + (idx % 3) * 0.08).toFixed(3));
        amoniacal = Number((0.18 + (idx % 3) * 0.07).toFixed(2));
      } else if (pt.profile === "ATENCAO") {
        ph = Number((7.7 + seasonalOffset * 1.3).toFixed(2));
        od = Number((5.5 - seasonalOffset * 0.4).toFixed(2));
        dbo = Number((4.3 + (dIdx % 2) * 0.3).toFixed(1));
        coliformes = Math.round(540 + (idx * 47 + dIdx * 80) % 320);
        nitroTotal = Number((3.1 + (idx % 3) * 0.45).toFixed(2));
        fosforo = Number((0.07 + (dIdx % 2) * 0.015).toFixed(3));
        solidos = Number((1180 + idx * 75).toFixed(1));
        turbidez = Number((45 + (idx * 7 + dIdx * 9) % 30).toFixed(1));
        iqa = Math.round(57 + ((idx + dIdx) % 9));
        iet = Math.round(59 + (dIdx % 3));
        clorofila = Number((12.4 + (idx % 3) * 3.1).toFixed(2));
        salinidade = Number((0.85 + (idx % 4) * 0.35).toFixed(3));
        amoniacal = Number((0.72 + (dIdx % 3) * 0.14).toFixed(2));
      } else {
        const worsen = dIdx >= 2 ? 1.15 : 0.95;
        temp = Number((28.8 + dIdx * 0.3).toFixed(1));
        ph = Number((8.1 + seasonalOffset * 1.1).toFixed(2));
        od = Number(Math.max(2.1, 4.1 - dIdx * 0.25).toFixed(2));
        dbo = Number((6.2 * worsen).toFixed(1));
        coliformes = Math.round((1350 + (idx * 130 + dIdx * 220) % 900) * worsen);
        nitroTotal = Number((5.2 * worsen).toFixed(2));
        fosforo = Number((0.48 * worsen).toFixed(2));
        solidos = Number((1840 + idx * 90).toFixed(1));
        turbidez = Number(((68 + (idx * 9 + dIdx * 12) % 35) * worsen).toFixed(1));
        iqa = Math.round(Math.max(33, 46 - dIdx * 3));
        iet = Math.round(62 + (dIdx % 4));
        clorofila = Number((24.5 * worsen).toFixed(2));
        salinidade = Number((1.45 + (idx % 3) * 0.4).toFixed(3));
        amoniacal = Number((1.95 * worsen).toFixed(2));
      }

      const measurements: Record<string, OfficialMeasurement> = {
        TEMP_AMOSTRA: { value: temp },
        PH: { value: ph },
        OD: { value: od },
        DBO: { value: dbo },
        COLIFORMES_TERMO: { value: coliformes },
        NITROGENIO_TOTAL: { value: nitroTotal },
        FOSFORO_TOTAL: { value: fosforo },
        SOLIDOS_TOTAIS: { value: solidos },
        TURBIDEZ: { value: turbidez },
        IQA: { value: iqa, displayValue: classifyIqa(iqa) },
        COBRE_DISSOLVIDO: { value: 0, displayValue: "< LD" },
        CHUMBO_TOTAL: { value: 0, displayValue: "< LD" },
        CROMO_TOTAL: { value: 0, displayValue: "< LD" },
        CADMIO_TOTAL: { value: 0, displayValue: "< LD" },
        ZINCO_TOTAL: { value: 0, displayValue: "< LD" },
        NIQUEL_TOTAL: { value: 0, displayValue: "< LD" },
        MERCURIO_TOTAL: { value: 0, displayValue: "< LD" },
        INDICE_TOXIDEZ: { value: 1 },
        IQAC: { value: iqa, displayValue: classifyIqa(iqa) },
        IET: { value: iet, displayValue: classifyIet(iet) },
        CLOROFILA_A: { value: clorofila },
        SALINIDADE: { value: salinidade },
        NITROGENIO_AMONIACAL: { value: amoniacal },
      };

      await createAnalysisFromRecord(
        point.id,
        simDates[dIdx],
        pt.source === "IDEMA"
          ? "Laboratório Central IDEMA-RN"
          : pt.source === "IGARN"
            ? "Laboratório de Recursos Hídricos IGARN"
            : "Rede Parceira CBH-CM / UFRN",
        pt.source,
        pt.profile === "CRITICO"
          ? "Parâmetros fora dos VLPs CONAMA 357/2005 — recomendado reforço de fiscalização."
          : pt.profile === "ATENCAO"
            ? "Parâmetros em faixa de atenção; acompanhar próxima campanha."
            : "Coleta dentro dos VLPs recomendados pela Resolução CONAMA 357/2005.",
        dIdx % 2 === 0 ? adminUser.id : operatorUser.id,
        measurements
      );
    }
  }

  // 5. 8 Denúncias simuladas em diferentes status
  const now = Date.now();
  for (const c of SEED_COMPLAINTS) {
    const municipalityId = municipalityMap.get(c.municipalitySlug);
    if (!municipalityId) continue;

    const createdAt = new Date(now - c.daysAgo * 86400_000);
    const historyRows: { status: string; note: string; changedByName: string; createdAt: Date }[] = [
      {
        status: "RECEBIDA",
        note: "Denúncia registrada pelo canal público ÁguaClara CM com localização georreferenciada.",
        changedByName: "Portal Público",
        createdAt,
      },
    ];

    if (c.status !== "RECEBIDA") {
      historyRows.push({
        status: "EM_ANALISE",
        note: "Ocorrência encaminhada para triagem técnica e verificação geoespacial.",
        changedByName: operatorUser.name,
        createdAt: new Date(createdAt.getTime() + 2 * 86400_000),
      });
    }

    if (c.status === "VALIDADA" || c.status === "DESCONTO_LIBERADO") {
      historyRows.push({
        status: "VALIDADA",
        note: c.technicalOpinion || "Ocorrência confirmada pela equipe técnica.",
        changedByName: operatorUser.name,
        createdAt: new Date(createdAt.getTime() + 5 * 86400_000),
      });
    }

    if (c.status === "DESCONTO_LIBERADO") {
      historyRows.push({
        status: "DESCONTO_LIBERADO",
        note: `Crédito ambiental liberado (${c.discountCode}) — Programa Conta Clara CAERN/SAAE.`,
        changedByName: adminUser.name,
        createdAt: new Date(createdAt.getTime() + 7 * 86400_000),
      });
    }

    if (c.status === "INDEFERIDA") {
      historyRows.push({
        status: "INDEFERIDA",
        note: c.technicalOpinion || "Ocorrência indeferida após avaliação técnica.",
        changedByName: operatorUser.name,
        createdAt: new Date(createdAt.getTime() + 4 * 86400_000),
      });
    }

    await prisma.complaint.upsert({
      where: { protocol: c.protocol },
      update: {},
      create: {
        protocol: c.protocol,
        reporterName: c.reporterName,
        reporterCpf: c.reporterCpf,
        reporterPhone: c.reporterPhone,
        category: c.category,
        description: c.description,
        municipalityId,
        lat: c.lat,
        lng: c.lng,
        locationNote: c.locationNote,
        status: c.status,
        technicalOpinion: c.technicalOpinion ?? null,
        discountCode: c.discountCode ?? null,
        discountAmountBRL: c.discountAmountBRL ?? null,
        discountReleasedAt:
          c.status === "DESCONTO_LIBERADO"
            ? new Date(createdAt.getTime() + 7 * 86400_000)
            : null,
        moderatedById: c.status !== "RECEBIDA" ? operatorUser.id : null,
        createdAt,
        history: {
          create: historyRows,
        },
      },
    });
  }

  // 6. Log inicial de auditoria
  await prisma.auditLog.create({
    data: {
      userId: adminUser.id,
      userEmail: adminUser.email,
      userRole: adminUser.role,
      action: "SEED_INITIALIZED",
      entity: "System",
      details: JSON.stringify({
        municipalities: SEED_MUNICIPALITIES.length,
        parameters: SEED_PARAMETERS.length,
        monitoringPoints: SEED_POINTS.length,
        complaints: SEED_COMPLAINTS.length,
      }),
    },
  });

  console.log("[ÁguaClara CM] Seed concluído com sucesso (26 parâmetros CONAMA 357/2005).");
}
