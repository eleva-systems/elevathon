"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  MapPin,
  CheckCircle2,
  Droplets,
  AlertTriangle,
  Layers,
  Lock,
  Printer,
  ShieldCheck,
  SearchCheck,
  Filter,
  Compass,
} from "lucide-react";
import { APP_CONFIG, COMPLAINT_STATUS_LABELS } from "@/config/app";
import type {
  CommunityImpactSummaryDTO,
  DashboardSummaryDTO,
  MonitoringPointDTO,
  MunicipalityDTO,
  RestrictedComplaintDTO,
} from "@/services/dataRepository/types";
import type { SanitationMetricKey } from "@/components/map/BasinMap";
import { DetailDrawer, type DrawerSelection } from "@/components/dashboard/DetailDrawer";
import { SanitationCharts } from "@/components/dashboard/SanitationCharts";
import { WaterDetectivePanel } from "@/components/dashboard/WaterDetectivePanel";
import { SanitationSimulator } from "@/components/dashboard/SanitationSimulator";
import { useAuth } from "@/components/auth/AuthContext";
import { formatDateBR, formatNumberBR } from "@/lib/utils";

const BasinMap = dynamic(() => import("@/components/map/BasinMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[540px] sm:h-[600px] rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center text-sm text-slate-500">
      Carregando mapa interativo do Rio Grande do Norte...
    </div>
  ),
});

interface PublicDashboardClientProps {
  initialSummary: DashboardSummaryDTO;
  initialMunicipalities: MunicipalityDTO[];
  initialPoints: MonitoringPointDTO[];
  communityImpact: CommunityImpactSummaryDTO;
}

export function PublicDashboardClient({
  initialSummary,
  initialMunicipalities,
  initialPoints,
  communityImpact,
}: PublicDashboardClientProps) {
  const { user } = useAuth();

  const [summary] = useState(initialSummary);
  const [municipalities] = useState(initialMunicipalities);
  const [points] = useState(initialPoints);

  // Map Layers
  const [showWaterLayer, setShowWaterLayer] = useState(true);
  const [showSanitationLayer, setShowSanitationLayer] = useState(true);
  const [sanitationMetric, setSanitationMetric] = useState<SanitationMetricKey>(
    "sinisa2024AtendimentoRedePct"
  );

  const [waterStatusFilter, setWaterStatusFilter] = useState<string>("ALL");

  // RESTRICTED LAYER — ONLY loaded and visible when authenticated
  const [showComplaintsLayer, setShowComplaintsLayer] = useState(false);
  const [restrictedComplaints, setRestrictedComplaints] = useState<RestrictedComplaintDTO[]>([]);
  const [complaintStatusFilter, setComplaintStatusFilter] = useState<string>("ALL");

  const [selection, setSelection] = useState<DrawerSelection>(null);
  const [focusCoords, setFocusCoords] = useState<[number, number] | null>(null);

  useEffect(() => {
    if (!user) {
      setRestrictedComplaints([]);
      setShowComplaintsLayer(false);
      return;
    }

    let cancelled = false;
    fetch("/api/complaints", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { complaints: [] }))
      .then((data) => {
        if (!cancelled && Array.isArray(data.complaints)) {
          setRestrictedComplaints(data.complaints);
        }
      })
      .catch(() => {
        if (!cancelled) setRestrictedComplaints([]);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const filteredPoints = useMemo(() => {
    if (waterStatusFilter === "ALL") return points;
    return points.filter((p) => p.latestStatus === waterStatusFilter);
  }, [points, waterStatusFilter]);

  const filteredComplaints = useMemo(() => {
    if (!user) return [];
    if (complaintStatusFilter === "ALL") return restrictedComplaints;
    return restrictedComplaints.filter((c) => c.status === complaintStatusFilter);
  }, [user, restrictedComplaints, complaintStatusFilter]);

  const handleSelectPoint = useCallback((point: MonitoringPointDTO) => {
    setSelection({ type: "point", point });
    setFocusCoords([point.lat, point.lng]);
  }, []);

  const handleSelectMunicipality = useCallback((municipality: MunicipalityDTO) => {
    setSelection({ type: "municipality", municipality });
    setFocusCoords([municipality.lat, municipality.lng]);
  }, []);

  const handleSelectComplaint = useCallback((complaint: RestrictedComplaintDTO) => {
    setSelection({ type: "complaint", complaint });
    setFocusCoords([complaint.lat, complaint.lng]);
  }, []);

  const handleQuickZoomMunicipality = (slug: string) => {
    if (!slug) return;
    const found = municipalities.find((m) => m.slug === slug);
    if (found) {
      setFocusCoords([found.lat, found.lng]);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-7">
      {/* Civic Hero Strip */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B4F6C] bg-[#EEF7FA] border border-[#AAD6E5] rounded-full px-3 py-1">
            <span>{APP_CONFIG.committeeName}</span>
            <span>•</span>
            <span>{APP_CONFIG.state}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Inteligência Hídrica — Bacia do Rio Ceará-Mirim
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Explore o mapa do RN com zoom na bacia, investigue a assinatura química dos 26
            parâmetros CONAMA 357/2005, simule avanços no saneamento e envie relatos 100%
            anônimos.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B4F6C] hover:text-[#0B4F6C] transition"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir / PDF
          </button>
          <Link
            href="/acompanhar"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B4F6C] hover:text-[#0B4F6C] transition"
          >
            <SearchCheck className="w-3.5 h-3.5" />
            Protocolo Anônimo
          </Link>
          <Link
            href="/denunciar"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F6C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#094159] transition"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#01BAEF]" />
            Enviar Relato Anônimo
          </Link>
        </div>
      </div>

      {/* KPI Header Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="civic-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Pontos Monitorados</span>
            <MapPin className="w-4 h-4 text-[#0B4F6C]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900 tabular-nums">
            {summary.totalPoints}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            4 oficiais (Tab. 3-5) + rede em {summary.municipalitiesCount} municípios
          </p>
        </div>

        <div className="civic-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Conformidade CONAMA</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-emerald-600 tabular-nums">
            {formatNumberBR(summary.conformityPct)}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.conformePoints} conformes • {summary.atencaoPoints} em atenção
          </p>
        </div>

        <div className="civic-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Esgotamento Médio</span>
            <Droplets className="w-4 h-4 text-[#01BAEF]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#0B4F6C] tabular-nums">
            {formatNumberBR(summary.avgSanitationNetworkPct)}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Rede (SINISA 24) • Tratado: {formatNumberBR(summary.avgTreatedSewagePct)}%
          </p>
        </div>

        <div className="civic-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Alertas Críticos</span>
            <AlertTriangle className="w-4 h-4 text-red-500" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-red-600 tabular-nums">
            {summary.recentCriticalAlerts}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {communityImpact.totalCommunityPoints} pts coletivos •{" "}
            {summary.lastUpdatedAt
              ? `Atualizado: ${formatDateBR(summary.lastUpdatedAt)}`
              : "Sem alertas"}
          </p>
        </div>
      </section>

      {/* Main Interactive RN -> Basin Map Card */}
      <section className="civic-card p-4 sm:p-5 space-y-4">
        <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 mr-1">
              <Layers className="w-3.5 h-3.5 text-[#0B4F6C]" />
              Camadas:
            </span>

            <button
              type="button"
              onClick={() => setShowWaterLayer((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                showWaterLayer
                  ? "bg-[#0B4F6C] text-white border-[#0B4F6C]"
                  : "bg-white text-slate-600 border-slate-300 hover:border-slate-400"
              }`}
            >
              Qualidade da Água ({filteredPoints.length})
            </button>

            <button
              type="button"
              onClick={() => setShowSanitationLayer((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                showSanitationLayer
                  ? "bg-[#01BAEF]/15 text-[#0B4F6C] border-[#01BAEF]"
                  : "bg-white text-slate-600 border-slate-300 hover:border-slate-400"
              }`}
            >
              Saneamento Municipal (16)
            </button>

            {/* STRICT PRIVACY RULE: Relatos layer ONLY appears for authenticated users */}
            {user && (
              <button
                type="button"
                onClick={() => setShowComplaintsLayer((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  showComplaintsLayer
                    ? "bg-purple-700 text-white border-purple-700"
                    : "bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100"
                }`}
              >
                <Lock className="w-3 h-3" />
                Relatos Anônimos ({filteredComplaints.length})
              </button>
            )}
          </div>

          {/* Contextual Filters & Quick Municipality Zoom */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-[#0B4F6C]" />
              <select
                aria-label="Dar zoom rápido em um município da bacia"
                defaultValue=""
                onChange={(e) => handleQuickZoomMunicipality(e.target.value)}
                className="rounded-lg border border-[#AAD6E5] bg-[#EEF7FA] px-2.5 py-1.5 text-xs font-semibold text-[#0B4F6C] focus:border-[#0B4F6C] focus:outline-none"
              >
                <option value="">Zoom rápido: escolher município...</option>
                {municipalities.map((m) => (
                  <option key={m.id} value={m.slug}>
                    {m.name}
                    {m.isProvisional ? " (Provisório)" : ""}
                  </option>
                ))}
              </select>
            </div>

            {showWaterLayer && (
              <div className="inline-flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  aria-label="Filtrar pontos por status"
                  value={waterStatusFilter}
                  onChange={(e) => setWaterStatusFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0B4F6C] focus:outline-none"
                >
                  <option value="ALL">Todos os status hídricos</option>
                  <option value="CONFORME">Somente Conformes</option>
                  <option value="ATENCAO">Somente Atenção</option>
                  <option value="CRITICO">Somente Críticos</option>
                </select>
              </div>
            )}

            {showSanitationLayer && (
              <select
                aria-label="Indicador coroplético de saneamento"
                value={sanitationMetric}
                onChange={(e) =>
                  setSanitationMetric(e.target.value as SanitationMetricKey)
                }
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0B4F6C] focus:outline-none"
              >
                <option value="sinisa2024AtendimentoRedePct">
                  Mapa: Rede Coletora (SINISA 2024)
                </option>
                <option value="sinisa2024EsgotoTratadoPct">
                  Mapa: Esgoto Tratado (SINISA 2024)
                </option>
                <option value="censo2022PrecariaPct">
                  Mapa: Soluções Precárias (Censo 2022)
                </option>
              </select>
            )}

            {user && showComplaintsLayer && (
              <select
                aria-label="Filtrar relatos por status"
                value={complaintStatusFilter}
                onChange={(e) => setComplaintStatusFilter(e.target.value)}
                className="rounded-lg border border-purple-300 bg-purple-50 px-2.5 py-1.5 text-xs font-medium text-purple-900 focus:border-purple-600 focus:outline-none"
              >
                <option value="ALL">Todos os relatos</option>
                {Object.entries(COMPLAINT_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* RN -> Basin Interactive Leaflet Map */}
        <BasinMap
          municipalities={municipalities}
          points={filteredPoints}
          complaints={user ? filteredComplaints : []}
          showWaterLayer={showWaterLayer}
          showSanitationLayer={showSanitationLayer}
          showComplaintsLayer={Boolean(user && showComplaintsLayer)}
          sanitationMetric={sanitationMetric}
          initialMapView="rn"
          selectedPointId={selection?.type === "point" ? selection.point.id : null}
          selectedMunicipalityId={
            selection?.type === "municipality" ? selection.municipality.id : null
          }
          selectedComplaintId={
            selection?.type === "complaint" ? selection.complaint.id : null
          }
          focusCoords={focusCoords}
          onSelectPoint={handleSelectPoint}
          onSelectMunicipality={handleSelectMunicipality}
          onSelectComplaint={user ? handleSelectComplaint : undefined}
        />

        <p className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>
            Clique na <strong>Bacia do Rio Ceará-Mirim</strong> no mapa do RN (ou escolha um
            município acima) para dar zoom nos rios, açude e estações monitoradas.
          </span>
          <span className="text-amber-700 font-medium">
            Nota: Lajes consta como inclusão provisória — validar com CBH-CM/IGARN.
          </span>
        </p>
      </section>

      {/* Inovação 1: Detetive Hídrico & Ranking de Prioridade de Ação (IPA) */}
      <WaterDetectivePanel
        points={points}
        municipalities={municipalities}
        onInvestigatePoint={(pt) => {
          handleSelectPoint(pt);
          window.scrollTo({ top: 180, behavior: "smooth" });
        }}
      />

      {/* Inovação 2: Simulador Interativo "E se o Saneamento Melhorasse?" */}
      <SanitationSimulator municipalities={municipalities} points={points} />

      {/* Comparative Sanitation Charts & 16-Municipality Table */}
      <SanitationCharts
        summary={summary}
        municipalities={municipalities}
        onSelectMunicipality={handleSelectMunicipality}
      />

      {/* Side Drawer with Water Detective + 26 CONAMA Parameters + Sanitation */}
      <DetailDrawer
        selection={selection}
        allPoints={points}
        onClose={() => setSelection(null)}
        onSelectPoint={handleSelectPoint}
      />
    </div>
  );
}
