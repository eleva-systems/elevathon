"use client";

import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { ArrowLeft, Compass, ZoomIn } from "lucide-react";
import { APP_CONFIG, COMPLAINT_STATUS_LABELS, WATER_STATUS_LABELS } from "@/config/app";
import {
  ACUDE_POCO_BRANCO_POLYGON,
  BASIN_OUTLINE_COORDS,
  BASIN_TRIBUTARIES,
  MUNICIPALITY_POLYGONS,
  RIO_CEARA_MIRIM_COORDS,
  RN_STATE_OUTLINE_COORDS,
} from "@/data/basinGeo";
import type {
  MonitoringPointDTO,
  MunicipalityDTO,
  RestrictedComplaintDTO,
} from "@/services/dataRepository/types";

export type SanitationMetricKey =
  | "sinisa2024AtendimentoRedePct"
  | "sinisa2024EsgotoTratadoPct"
  | "censo2022PrecariaPct";

interface BasinMapProps {
  municipalities: MunicipalityDTO[];
  points: MonitoringPointDTO[];
  /** Somente preenchido quando usuário está autenticado */
  complaints: RestrictedComplaintDTO[];
  showWaterLayer: boolean;
  showSanitationLayer: boolean;
  showComplaintsLayer: boolean;
  sanitationMetric: SanitationMetricKey;
  /** "rn" inicia na visão do Rio Grande do Norte; "basin" inicia com zoom na bacia */
  initialMapView?: "rn" | "basin";
  selectedPointId?: string | null;
  selectedMunicipalityId?: string | null;
  selectedComplaintId?: string | null;
  focusCoords?: [number, number] | null;
  onSelectPoint: (point: MonitoringPointDTO) => void;
  onSelectMunicipality: (municipality: MunicipalityDTO) => void;
  onSelectComplaint?: (complaint: RestrictedComplaintDTO) => void;
}

function getSanitationColor(value: number, metric: SanitationMetricKey): string {
  const isInverse = metric === "censo2022PrecariaPct";
  if (isInverse) {
    if (value >= 55) return "#EF4444";
    if (value >= 42) return "#F59E0B";
    if (value >= 30) return "#38BDF8";
    return "#10B981";
  }
  if (value >= 30) return "#0B4F6C";
  if (value >= 20) return "#0284C7";
  if (value >= 13) return "#38BDF8";
  return "#BAE6FD";
}

function getWaterPinColor(status: string): string {
  if (status === "CRITICO") return "#EF4444";
  if (status === "ATENCAO") return "#F59E0B";
  return "#10B981";
}

function getComplaintPinColor(status: string): string {
  if (status === "ACAO_ENCAMINHADA") return "#059669";
  if (status === "VALIDADA") return "#D97706";
  if (status === "EM_ANALISE") return "#0284C7";
  if (status === "INDEFERIDA") return "#64748B";
  return "#7C3AED";
}

export default function BasinMap({
  municipalities,
  points,
  complaints,
  showWaterLayer,
  showSanitationLayer,
  showComplaintsLayer,
  sanitationMetric,
  initialMapView = "rn",
  selectedPointId,
  selectedMunicipalityId,
  selectedComplaintId,
  focusCoords,
  onSelectPoint,
  onSelectMunicipality,
  onSelectComplaint,
}: BasinMapProps) {
  const [mapView, setMapView] = useState<"rn" | "basin">(initialMapView);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<{
    rnOverview: L.LayerGroup;
    rivers: L.LayerGroup;
    sanitation: L.LayerGroup;
    water: L.LayerGroup;
    complaints: L.LayerGroup;
  } | null>(null);

  const zoomToBasin = (targetCoords?: [number, number]) => {
    setMapView("basin");
    const map = mapRef.current;
    if (!map) return;
    if (targetCoords) {
      map.flyTo(targetCoords, 12, { duration: 0.95 });
    } else {
      map.flyToBounds(L.latLngBounds(BASIN_OUTLINE_COORDS), {
        padding: [28, 28],
        duration: 1.0,
      });
    }
  };

  const zoomToRN = () => {
    setMapView("rn");
    const map = mapRef.current;
    if (!map) return;
    map.flyToBounds(L.latLngBounds(RN_STATE_OUTLINE_COORDS), {
      padding: [24, 24],
      duration: 0.9,
    });
  };

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const rnBounds = L.latLngBounds(APP_CONFIG.map.rnBounds);

    const map = L.map(containerRef.current, {
      center: initialMapView === "rn" ? APP_CONFIG.map.rnCenter : APP_CONFIG.map.center,
      zoom: initialMapView === "rn" ? APP_CONFIG.map.rnZoom : APP_CONFIG.map.defaultZoom,
      minZoom: 7,
      maxZoom: 16,
      maxBounds: rnBounds.pad(0.18),
      maxBoundsViscosity: 0.85,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; CARTO | RN • Bacia do Rio Ceará-Mirim',
      subdomains: "abcd",
      maxZoom: 19,
    }).addTo(map);

    const rnOverview = L.layerGroup().addTo(map);
    const sanitation = L.layerGroup().addTo(map);
    const rivers = L.layerGroup().addTo(map);
    const water = L.layerGroup().addTo(map);
    const complaintsGroup = L.layerGroup().addTo(map);

    layersRef.current = {
      rnOverview,
      rivers,
      sanitation,
      water,
      complaints: complaintsGroup,
    };
    mapRef.current = map;

    if (initialMapView === "rn") {
      map.fitBounds(L.latLngBounds(RN_STATE_OUTLINE_COORDS), { padding: [24, 24] });
    } else {
      map.fitBounds(L.latLngBounds(BASIN_OUTLINE_COORDS), { padding: [26, 26] });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // External focus automatically zooms into the basin
  useEffect(() => {
    if (focusCoords && mapRef.current) {
      setMapView("basin");
      mapRef.current.flyTo(focusCoords, 12, { duration: 0.85 });
    }
  }, [focusCoords]);

  // Render RN Overview Layer vs. Basin Frame
  useEffect(() => {
    const group = layersRef.current?.rnOverview;
    if (!group) return;
    group.clearLayers();

    // Contorno do Estado do Rio Grande do Norte
    L.polygon(RN_STATE_OUTLINE_COORDS, {
      color: "#334155",
      weight: mapView === "rn" ? 2.2 : 1.2,
      fillColor: "#0B4F6C",
      fillOpacity: mapView === "rn" ? 0.06 : 0.02,
      interactive: false,
    }).addTo(group);

    if (mapView === "rn") {
      // Polígono clicável da Bacia do Rio Ceará-Mirim em destaque no mapa do RN
      const highlightBasin = L.polygon(BASIN_OUTLINE_COORDS, {
        color: "#0B4F6C",
        weight: 3,
        fillColor: "#01BAEF",
        fillOpacity: 0.36,
      });

      highlightBasin.bindTooltip(
        `<div style="min-width:210px">
          <div style="font-weight:800;font-size:13px;color:#38BDF8">Bacia do Rio Ceará-Mirim</div>
          <div style="font-size:11px;margin-top:3px">16 municípios • 2.635,7 km² • ${points.length} pontos monitorados</div>
          <div style="font-size:11px;margin-top:4px;font-weight:700;color:#FFFFFF">Clique aqui para dar zoom nos rios e estações →</div>
        </div>`,
        { sticky: true, direction: "top" }
      );

      highlightBasin.on("click", () => zoomToBasin());
      highlightBasin.addTo(group);

      // Etiqueta central chamativa sobre a bacia no mapa do RN
      const badgeIcon = L.divIcon({
        className: "rn-basin-cta",
        html: `<div style="
          background:#0B4F6C;
          color:#FFFFFF;
          padding:5px 10px;
          border-radius:9999px;
          border:2px solid #01BAEF;
          font-size:11px;
          font-weight:800;
          white-space:nowrap;
          box-shadow:0 6px 18px rgba(11,79,108,0.35);
          cursor:pointer;
          transform:translate(-50%,-50%);
        ">📍 Bacia do Ceará-Mirim (Clique)</div>`,
        iconSize: [0, 0],
      });
      const ctaMarker = L.marker([-5.66, -35.92], { icon: badgeIcon }).addTo(group);
      ctaMarker.on("click", () => zoomToBasin());

      // Referência discreta de Natal
      L.circleMarker([-5.794, -35.211], {
        radius: 4,
        color: "#0F172A",
        fillColor: "#FFFFFF",
        fillOpacity: 1,
        weight: 2,
        interactive: false,
      })
        .bindTooltip("Natal (Capital)", { direction: "right" })
        .addTo(group);
    } else {
      // No modo Bacia: máscara suave fora da bacia para foco total
      const worldRing: [number, number][] = [
        [-90, -180],
        [-90, 180],
        [90, 180],
        [90, -180],
      ];
      L.polygon([worldRing, BASIN_OUTLINE_COORDS], {
        color: "transparent",
        fillColor: "#0F172A",
        fillOpacity: 0.14,
        interactive: false,
      }).addTo(group);

      L.polygon(BASIN_OUTLINE_COORDS, {
        color: "#0B4F6C",
        weight: 2.5,
        dashArray: "6 5",
        fillColor: "#01BAEF",
        fillOpacity: 0.03,
        interactive: false,
      }).addTo(group);
    }
  }, [mapView, points.length]);

  // Render Rivers, Tributaries & Açude Poço Branco (Destaque Hidrográfico no modo Bacia)
  useEffect(() => {
    const group = layersRef.current?.rivers;
    if (!group) return;
    group.clearLayers();

    // Em RN overview, mostra uma linha sutil do rio principal; no modo bacia, destaca toda a hidrografia!
    if (mapView === "rn") {
      L.polyline(RIO_CEARA_MIRIM_COORDS, {
        color: "#0B4F6C",
        weight: 2.2,
        opacity: 0.85,
        interactive: false,
      }).addTo(group);
      return;
    }

    // Afluentes com tooltips
    for (const trib of BASIN_TRIBUTARIES) {
      L.polyline(trib.coords, {
        color: "#38BDF8",
        weight: 2.6,
        opacity: 0.85,
        dashArray: "5 4",
      })
        .bindTooltip(`<strong>Afluente:</strong> ${trib.name}`, { sticky: true })
        .addTo(group);
    }

    // Espelho d'água do Açude Poço Branco
    L.polygon(ACUDE_POCO_BRANCO_POLYGON, {
      color: "#0B4F6C",
      weight: 2,
      fillColor: "#01BAEF",
      fillOpacity: 0.65,
    })
      .bindTooltip("<strong>Açude Poço Branco</strong> — Principal reservatório da bacia (CEA01)", {
        sticky: true,
      })
      .addTo(group);

    // Calha Principal do Rio Ceará-Mirim (dupla camada para efeito brilhante)
    L.polyline(RIO_CEARA_MIRIM_COORDS, {
      color: "#0B4F6C",
      weight: 7,
      opacity: 0.35,
      interactive: false,
    }).addTo(group);

    L.polyline(RIO_CEARA_MIRIM_COORDS, {
      color: "#01BAEF",
      weight: 4,
      opacity: 0.98,
    })
      .bindTooltip(
        "<strong>Rio Ceará-Mirim (Calha Principal)</strong> — Nascentes em Angicos/Lajes até a foz em Barra do Rio",
        { sticky: true }
      )
      .addTo(group);
  }, [mapView]);

  // Render Sanitation Choropleth Layer (only in Basin view)
  useEffect(() => {
    const group = layersRef.current?.sanitation;
    if (!group) return;
    group.clearLayers();

    if (mapView !== "basin" || !showSanitationLayer) return;

    for (const mun of municipalities) {
      const coords = MUNICIPALITY_POLYGONS[mun.slug];
      if (!coords) continue;

      const metricValue = mun[sanitationMetric];
      const fillColor = getSanitationColor(metricValue, sanitationMetric);
      const isSelected = selectedMunicipalityId === mun.id;

      const poly = L.polygon(coords, {
        color: isSelected ? "#0B4F6C" : mun.isProvisional ? "#D97706" : "#475569",
        weight: isSelected ? 3 : mun.isProvisional ? 2 : 1.1,
        dashArray: mun.isProvisional ? "5 4" : undefined,
        fillColor,
        fillOpacity: isSelected ? 0.6 : 0.35,
      });

      const metricLabel =
        sanitationMetric === "sinisa2024AtendimentoRedePct"
          ? "Rede Coletora (SINISA 2024)"
          : sanitationMetric === "sinisa2024EsgotoTratadoPct"
            ? "Esgoto Tratado (SINISA 2024)"
            : "Soluções Precárias (Censo 2022)";

      poly.bindTooltip(
        `<div style="min-width:175px">
          <div style="font-weight:700;font-size:13px;margin-bottom:2px">${mun.name}${
            mun.isProvisional ? ' <span style="color:#FBBF24">(Provisório)</span>' : ""
          }</div>
          <div style="font-size:11px;opacity:0.9">${metricLabel}: <strong>${metricValue.toFixed(1)}%</strong></div>
          ${
            mun.isProvisional
              ? `<div style="font-size:10px;color:#FDE68A;margin-top:3px">Inclusão provisória — validar com CBH-CM/IGARN</div>`
              : ""
          }
          <div style="font-size:10px;opacity:0.75;margin-top:3px">Clique para abrir indicadores completos</div>
        </div>`,
        { sticky: true, direction: "top" }
      );

      poly.on("click", () => onSelectMunicipality(mun));
      poly.addTo(group);

      const labelIcon = L.divIcon({
        className: "municipality-label",
        html: `<div style="font-size:10px;font-weight:700;color:#0F172A;text-shadow:0 0 4px #fff, 0 0 4px #fff;white-space:nowrap;pointer-events:none;transform:translate(-50%,-50%)">${
          mun.name
        }${mun.isProvisional ? "*" : ""}</div>`,
        iconSize: [0, 0],
      });
      L.marker([mun.lat, mun.lng], { icon: labelIcon, interactive: false }).addTo(group);
    }
  }, [
    mapView,
    municipalities,
    showSanitationLayer,
    sanitationMetric,
    selectedMunicipalityId,
    onSelectMunicipality,
  ]);

  // Render Water Quality Monitoring Points Layer (highlighted in Basin view)
  useEffect(() => {
    const group = layersRef.current?.water;
    if (!group) return;
    group.clearLayers();

    if (mapView !== "basin" || !showWaterLayer) return;

    for (const pt of points) {
      const color = getWaterPinColor(pt.latestStatus);
      const isSelected = selectedPointId === pt.id;
      const isOfficial = pt.code.startsWith("CEA");
      const size = isSelected ? 36 : isOfficial ? 32 : 26;

      const icon = L.divIcon({
        className: "water-pin-icon",
        html: `<div style="
          width:${size}px;
          height:${size}px;
          border-radius:9999px;
          background:${color};
          border:${
            isSelected
              ? "3.5px solid #0B4F6C"
              : isOfficial
                ? "3px solid #0F172A"
                : "2.5px solid #FFFFFF"
          };
          box-shadow:${
            isOfficial
              ? "0 0 0 4px rgba(1,186,239,0.45), 0 4px 12px rgba(15,23,42,0.35)"
              : "0 3px 10px rgba(15,23,42,0.28)"
          };
          display:flex;
          align-items:center;
          justify-content:center;
          color:#FFFFFF;
          font-size:${isOfficial ? 9 : 8.5}px;
          font-weight:800;
          letter-spacing:-0.02em;
          cursor:pointer;
          transform:translate(-50%,-50%);
        ">${pt.code.replace(/^CM-/, "").replace(/^CEA/, "C")}</div>`,
        iconSize: [0, 0],
      });

      const marker = L.marker([pt.lat, pt.lng], {
        icon,
        zIndexOffset: isSelected ? 1000 : isOfficial ? 700 : 400,
      });

      marker.bindTooltip(
        `<div style="min-width:205px">
          ${
            isOfficial
              ? `<div style="font-size:10px;font-weight:800;color:#38BDF8;text-transform:uppercase;margin-bottom:2px">★ Estação Oficial Tabela 3-5</div>`
              : ""
          }
          <div style="font-weight:700;font-size:12px">${pt.code} — ${pt.name}</div>
          <div style="font-size:11px;opacity:0.85;margin-top:2px">${pt.municipalityName} • ${pt.source}</div>
          <div style="font-size:11px;margin-top:4px">Status: <strong style="color:${color}">${
            WATER_STATUS_LABELS[pt.latestStatus]
          }</strong> • Clique p/ Detetive Hídrico</div>
        </div>`,
        { direction: "top", offset: [0, -14] }
      );

      marker.on("click", () => onSelectPoint(pt));
      marker.addTo(group);
    }
  }, [mapView, points, showWaterLayer, selectedPointId, onSelectPoint]);

  // Render Anonymous Reports Layer (RESTRICTED — Authenticated Users Only, Basin view)
  useEffect(() => {
    const group = layersRef.current?.complaints;
    if (!group) return;
    group.clearLayers();

    if (mapView !== "basin" || !showComplaintsLayer || complaints.length === 0) return;

    for (const c of complaints) {
      const color = getComplaintPinColor(c.status);
      const isSelected = selectedComplaintId === c.id;

      const icon = L.divIcon({
        className: "complaint-pin-icon",
        html: `<div style="
          width:${isSelected ? 30 : 24}px;
          height:${isSelected ? 30 : 24}px;
          border-radius:6px;
          background:${color};
          border:${isSelected ? "3px solid #0F172A" : "2px solid #FFFFFF"};
          box-shadow:0 3px 10px rgba(15,23,42,0.32);
          display:flex;
          align-items:center;
          justify-content:center;
          color:#FFFFFF;
          font-size:12px;
          font-weight:900;
          cursor:pointer;
          transform:translate(-50%,-50%) rotate(45deg);
        "><span style="transform:rotate(-45deg)">!</span></div>`,
        iconSize: [0, 0],
      });

      const marker = L.marker([c.lat, c.lng], {
        icon,
        zIndexOffset: isSelected ? 1000 : 600,
      });

      marker.bindTooltip(
        `<div style="min-width:200px">
          <div style="font-weight:700;font-size:12px">${c.protocol} (Relato Anônimo)</div>
          <div style="font-size:11px;margin-top:2px">${c.category} — ${c.municipalityName}</div>
          <div style="font-size:11px;opacity:0.9;margin-top:3px">Status: <strong>${
            COMPLAINT_STATUS_LABELS[c.status]
          }</strong></div>
        </div>`,
        { direction: "top", offset: [0, -14] }
      );

      marker.on("click", () => onSelectComplaint?.(c));
      marker.addTo(group);
    }
  }, [mapView, complaints, showComplaintsLayer, selectedComplaintId, onSelectComplaint]);

  return (
    <div className="relative w-full h-[540px] sm:h-[600px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} className="w-full h-full" />

      {/* Top Overlay: RN Overview CTA OR Back-to-RN Button */}
      <div className="pointer-events-none absolute top-3 left-14 right-3 z-[400] flex flex-wrap items-center justify-between gap-2">
        {mapView === "rn" ? (
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl bg-white/95 backdrop-blur border border-[#0B4F6C]/30 px-3.5 py-2 shadow-lg">
            <Compass className="w-4 h-4 text-[#0B4F6C] shrink-0" />
            <span className="text-xs font-semibold text-slate-800">
              Visão Estadual: <strong>Rio Grande do Norte</strong> — selecione a área azul
              para explorar a bacia
            </span>
            <button
              type="button"
              onClick={() => zoomToBasin()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F6C] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#094159] transition"
            >
              <ZoomIn className="w-3.5 h-3.5 text-[#01BAEF]" />
              Explorar Bacia do Ceará-Mirim
            </button>
          </div>
        ) : (
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={zoomToRN}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/95 backdrop-blur border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-[#0B4F6C] hover:text-[#0B4F6C] shadow-md transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar ao Mapa do RN
            </button>
            <button
              type="button"
              onClick={() => zoomToBasin()}
              className="inline-flex items-center gap-1 rounded-xl bg-[#0B4F6C]/95 px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#094159] shadow-md transition"
            >
              Enquadrar Bacia Completa
            </button>
          </div>
        )}
      </div>

      {/* Bottom-Left Floating Legend */}
      <div className="pointer-events-auto absolute bottom-3 left-3 z-[400] max-w-[270px] rounded-xl bg-white/95 backdrop-blur border border-slate-200 p-3 shadow-md text-xs space-y-2">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
          <span className="font-bold text-slate-800">
            {mapView === "rn" ? "Rio Grande do Norte" : "Bacia do Rio Ceará-Mirim"}
          </span>
          <span className="text-[10px] text-slate-500">16 municípios</span>
        </div>

        {mapView === "rn" ? (
          <div className="space-y-1.5 text-[11px] text-slate-600">
            <div className="flex items-center gap-2">
              <span className="w-4 h-3 rounded bg-[#01BAEF]/40 border-2 border-[#0B4F6C] inline-block" />
              <span>Bacia do Rio Ceará-Mirim (clicável)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-4 h-3 rounded bg-[#0B4F6C]/10 border border-slate-600 inline-block" />
              <span>Limites do Estado do RN</span>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-1 text-[11px] text-slate-600">
              <div className="flex items-center gap-2">
                <span className="w-5 h-1.5 rounded-full bg-[#01BAEF] border border-[#0B4F6C] inline-block" />
                <span>Rio Ceará-Mirim (calha principal)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-0.5 border-t-2 border-dashed border-[#38BDF8] inline-block" />
                <span>Afluentes &amp; Açude Poço Branco</span>
              </div>
            </div>

            {showWaterLayer && (
              <div className="space-y-1 pt-1 border-t border-slate-100">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Qualidade da Água (CONAMA 357)
                </p>
                <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[11px]">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
                    Conforme
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                    Atenção
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />
                    Crítico
                  </span>
                </div>
                <p className="text-[10px] text-[#0B4F6C] font-medium">
                  Anel azul brilhante = Estação Oficial Tabela 3-5 (C01–C04)
                </p>
              </div>
            )}

            {showSanitationLayer && (
              <div className="space-y-1 pt-1 border-t border-slate-100">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  {sanitationMetric === "censo2022PrecariaPct"
                    ? "Soluções Precárias (%)"
                    : "Saneamento Municipal (%)"}
                </p>
                <div className="flex items-center gap-1">
                  {sanitationMetric === "censo2022PrecariaPct" ? (
                    <>
                      <span className="h-2 flex-1 rounded-l bg-[#10B981]" />
                      <span className="h-2 flex-1 bg-[#38BDF8]" />
                      <span className="h-2 flex-1 bg-[#F59E0B]" />
                      <span className="h-2 flex-1 rounded-r bg-[#EF4444]" />
                    </>
                  ) : (
                    <>
                      <span className="h-2 flex-1 rounded-l bg-[#BAE6FD]" />
                      <span className="h-2 flex-1 bg-[#38BDF8]" />
                      <span className="h-2 flex-1 bg-[#0284C7]" />
                      <span className="h-2 flex-1 rounded-r bg-[#0B4F6C]" />
                    </>
                  )}
                </div>
                <p className="text-[10px] text-amber-700">
                  * Lajes: inclusão provisória (CBH-CM/IGARN)
                </p>
              </div>
            )}

            {showComplaintsLayer && (
              <div className="space-y-1 border-t border-slate-100 pt-1">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-purple-700">
                  Relatos Anônimos (Restrito)
                </p>
                <div className="flex items-center gap-2 text-[11px] text-slate-600">
                  <span className="w-3 h-3 rotate-45 rounded-[2px] bg-[#7C3AED] inline-block" />
                  <span>Ocorrência georreferenciada</span>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
