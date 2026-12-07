"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { APP_CONFIG, COMPLAINT_STATUS_LABELS, WATER_STATUS_LABELS } from "@/config/app";
import {
  BASIN_OUTLINE_COORDS,
  MUNICIPALITY_POLYGONS,
  RIO_CEARA_MIRIM_COORDS,
  RIO_TRIBUTARY_COORDS,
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
  selectedPointId?: string | null;
  selectedMunicipalityId?: string | null;
  selectedComplaintId?: string | null;
  focusCoords?: [number, number] | null;
  onSelectPoint: (point: MonitoringPointDTO) => void;
  onSelectMunicipality: (municipality: MunicipalityDTO) => void;
  onSelectComplaint?: (complaint: RestrictedComplaintDTO) => void;
}

function getSanitationColor(value: number, metric: SanitationMetricKey): string {
  // Para soluções precárias, quanto MAIOR pior (escala invertida)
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
  if (status === "DESCONTO_LIBERADO") return "#059669";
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
  selectedPointId,
  selectedMunicipalityId,
  selectedComplaintId,
  focusCoords,
  onSelectPoint,
  onSelectMunicipality,
  onSelectComplaint,
}: BasinMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<{
    sanitation: L.LayerGroup;
    water: L.LayerGroup;
    complaints: L.LayerGroup;
  } | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const bounds = L.latLngBounds(APP_CONFIG.map.maxBounds);

    const map = L.map(containerRef.current, {
      center: APP_CONFIG.map.center,
      zoom: APP_CONFIG.map.defaultZoom,
      minZoom: APP_CONFIG.map.minZoom,
      maxZoom: APP_CONFIG.map.maxZoom,
      maxBounds: bounds.pad(0.08),
      maxBoundsViscosity: 0.9,
      zoomControl: true,
    });

    // Clean CartoDB Positron light civic tiles
    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; CARTO | Bacia do Rio Ceará-Mirim (RN)',
      subdomains: "abcd",
      maxZoom: 19,
    }).addTo(map);

    // Subtle visual mask around outside of basin (world polygon with basin hole)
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
    }).addTo(map);

    // Highlighted Basin perimeter
    L.polygon(BASIN_OUTLINE_COORDS, {
      color: "#0B4F6C",
      weight: 2.5,
      dashArray: "6 5",
      fillColor: "#01BAEF",
      fillOpacity: 0.04,
      interactive: false,
    }).addTo(map);

    // Rio Ceará-Mirim main river course + main tributary
    L.polyline(RIO_CEARA_MIRIM_COORDS, {
      color: "#01BAEF",
      weight: 3.5,
      opacity: 0.9,
      interactive: false,
    }).addTo(map);

    L.polyline(RIO_TRIBUTARY_COORDS, {
      color: "#01BAEF",
      weight: 2,
      opacity: 0.7,
      dashArray: "4 4",
      interactive: false,
    }).addTo(map);

    const sanitationGroup = L.layerGroup().addTo(map);
    const waterGroup = L.layerGroup().addTo(map);
    const complaintsGroup = L.layerGroup().addTo(map);

    layersRef.current = {
      sanitation: sanitationGroup,
      water: waterGroup,
      complaints: complaintsGroup,
    };
    mapRef.current = map;

    map.fitBounds(L.latLngBounds(BASIN_OUTLINE_COORDS), { padding: [24, 24] });

    return () => {
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, []);

  // Focus coordinates when requested externally
  useEffect(() => {
    if (focusCoords && mapRef.current) {
      mapRef.current.flyTo(focusCoords, 12, { duration: 0.65 });
    }
  }, [focusCoords]);

  // Render Sanitation Choropleth Layer (Public)
  useEffect(() => {
    const group = layersRef.current?.sanitation;
    if (!group) return;
    group.clearLayers();

    if (!showSanitationLayer) return;

    for (const mun of municipalities) {
      const coords = MUNICIPALITY_POLYGONS[mun.slug];
      if (!coords) continue;

      const metricValue = mun[sanitationMetric];
      const fillColor = getSanitationColor(metricValue, sanitationMetric);
      const isSelected = selectedMunicipalityId === mun.id;

      const poly = L.polygon(coords, {
        color: isSelected ? "#0B4F6C" : mun.isProvisional ? "#D97706" : "#475569",
        weight: isSelected ? 3 : mun.isProvisional ? 2 : 1.2,
        dashArray: mun.isProvisional ? "5 4" : undefined,
        fillColor,
        fillOpacity: isSelected ? 0.68 : 0.46,
      });

      const metricLabel =
        sanitationMetric === "sinisa2024AtendimentoRedePct"
          ? "Rede Coletora (SINISA 2024)"
          : sanitationMetric === "sinisa2024EsgotoTratadoPct"
            ? "Esgoto Tratado (SINISA 2024)"
            : "Soluções Precárias (Censo 2022)";

      poly.bindTooltip(
        `<div style="min-width:170px">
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

      // Subtle municipality label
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
    municipalities,
    showSanitationLayer,
    sanitationMetric,
    selectedMunicipalityId,
    onSelectMunicipality,
  ]);

  // Render Water Quality Monitoring Points Layer (Public)
  useEffect(() => {
    const group = layersRef.current?.water;
    if (!group) return;
    group.clearLayers();

    if (!showWaterLayer) return;

    for (const pt of points) {
      const color = getWaterPinColor(pt.latestStatus);
      const isSelected = selectedPointId === pt.id;
      const size = isSelected ? 34 : 28;

      const icon = L.divIcon({
        className: "water-pin-icon",
        html: `<div style="
          width:${size}px;
          height:${size}px;
          border-radius:9999px;
          background:${color};
          border:${isSelected ? "3px solid #0B4F6C" : "2.5px solid #FFFFFF"};
          box-shadow:0 3px 10px rgba(15,23,42,0.28);
          display:flex;
          align-items:center;
          justify-content:center;
          color:#FFFFFF;
          font-size:9px;
          font-weight:800;
          letter-spacing:-0.02em;
          cursor:pointer;
          transform:translate(-50%,-50%);
        ">${pt.code.replace(/^CM-/, "").replace(/^CEA/, "C")}</div>`,
        iconSize: [0, 0],
      });

      const marker = L.marker([pt.lat, pt.lng], { icon, zIndexOffset: isSelected ? 900 : 400 });

      marker.bindTooltip(
        `<div style="min-width:190px">
          <div style="font-weight:700;font-size:12px">${pt.code} — ${pt.name}</div>
          <div style="font-size:11px;opacity:0.85;margin-top:2px">${pt.municipalityName} • ${pt.source}</div>
          <div style="font-size:11px;margin-top:4px">Status: <strong style="color:${color}">${
            WATER_STATUS_LABELS[pt.latestStatus]
          }</strong></div>
        </div>`,
        { direction: "top", offset: [0, -14] }
      );

      marker.on("click", () => onSelectPoint(pt));
      marker.addTo(group);
    }
  }, [points, showWaterLayer, selectedPointId, onSelectPoint]);

  // Render Complaints Layer (RESTRICTED — Authenticated Users Only)
  useEffect(() => {
    const group = layersRef.current?.complaints;
    if (!group) return;
    group.clearLayers();

    if (!showComplaintsLayer || complaints.length === 0) return;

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

      const marker = L.marker([c.lat, c.lng], { icon, zIndexOffset: isSelected ? 1000 : 600 });

      marker.bindTooltip(
        `<div style="min-width:200px">
          <div style="font-weight:700;font-size:12px">${c.protocol} (Restrito)</div>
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
  }, [complaints, showComplaintsLayer, selectedComplaintId, onSelectComplaint]);

  return (
    <div className="relative w-full h-[520px] sm:h-[580px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} className="w-full h-full" />

      {/* Map Floating Legend */}
      <div className="pointer-events-auto absolute bottom-3 left-3 z-[400] max-w-[260px] rounded-xl bg-white/95 backdrop-blur border border-slate-200 p-3 shadow-md text-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
          <span className="font-bold text-slate-800">Legenda da Bacia</span>
          <span className="text-[10px] text-slate-500">16 municípios</span>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-600">
          <span className="w-4 h-1 rounded-full bg-[#01BAEF] inline-block" />
          <span>Rio Ceará-Mirim</span>
        </div>

        {showWaterLayer && (
          <div className="space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Qualidade da Água
            </p>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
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
          </div>
        )}

        {showSanitationLayer && (
          <div className="space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              {sanitationMetric === "censo2022PrecariaPct"
                ? "Soluções Precárias (%)"
                : "Saneamento Municipal (%)"}
            </p>
            <div className="flex items-center gap-1 text-[10px] text-slate-600">
              {sanitationMetric === "censo2022PrecariaPct" ? (
                <>
                  <span className="h-2.5 flex-1 rounded-l bg-[#10B981]" />
                  <span className="h-2.5 flex-1 bg-[#38BDF8]" />
                  <span className="h-2.5 flex-1 bg-[#F59E0B]" />
                  <span className="h-2.5 flex-1 rounded-r bg-[#EF4444]" />
                </>
              ) : (
                <>
                  <span className="h-2.5 flex-1 rounded-l bg-[#BAE6FD]" />
                  <span className="h-2.5 flex-1 bg-[#38BDF8]" />
                  <span className="h-2.5 flex-1 bg-[#0284C7]" />
                  <span className="h-2.5 flex-1 rounded-r bg-[#0B4F6C]" />
                </>
              )}
            </div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Menor</span>
              <span>Maior</span>
            </div>
            <p className="text-[10px] text-amber-700">
              * Lajes: inclusão provisória (CBH-CM/IGARN)
            </p>
          </div>
        )}

        {showComplaintsLayer && (
          <div className="space-y-1 border-t border-slate-100 pt-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-purple-700">
              Denúncias Cidadãs (Restrito)
            </p>
            <div className="flex items-center gap-2 text-[11px] text-slate-600">
              <span className="w-3 h-3 rotate-45 rounded-[2px] bg-[#7C3AED] inline-block" />
              <span>Ocorrência georreferenciada</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
