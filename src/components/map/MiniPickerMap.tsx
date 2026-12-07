"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { APP_CONFIG } from "@/config/app";
import { BASIN_OUTLINE_COORDS, RIO_CEARA_MIRIM_COORDS } from "@/data/basinGeo";

interface MiniPickerMapProps {
  lat: number | null;
  lng: number | null;
  onSelect: (lat: number, lng: number) => void;
  heightClass?: string;
}

export default function MiniPickerMap({
  lat,
  lng,
  onSelect,
  heightClass = "h-64",
}: MiniPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const bounds = L.latLngBounds(APP_CONFIG.map.maxBounds);
    const map = L.map(containerRef.current, {
      center: lat && lng ? [lat, lng] : APP_CONFIG.map.center,
      zoom: lat && lng ? 11 : 9,
      minZoom: 9,
      maxZoom: 16,
      maxBounds: bounds.pad(0.05),
      maxBoundsViscosity: 0.9,
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
      attribution: "&copy; OSM &copy; CARTO",
      subdomains: "abcd",
    }).addTo(map);

    L.polygon(BASIN_OUTLINE_COORDS, {
      color: "#0B4F6C",
      weight: 2,
      dashArray: "5 5",
      fillColor: "#01BAEF",
      fillOpacity: 0.06,
      interactive: false,
    }).addTo(map);

    L.polyline(RIO_CEARA_MIRIM_COORDS, {
      color: "#01BAEF",
      weight: 3,
      opacity: 0.85,
      interactive: false,
    }).addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      onSelect(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (lat != null && lng != null) {
      const pinIcon = L.divIcon({
        className: "picker-pin",
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:#0B4F6C;border:3px solid #01BAEF;box-shadow:0 3px 10px rgba(0,0,0,0.3);transform:translate(-50%,-50%)"></div>`,
        iconSize: [0, 0],
      });

      if (!markerRef.current) {
        markerRef.current = L.marker([lat, lng], { icon: pinIcon }).addTo(map);
      } else {
        markerRef.current.setLatLng([lat, lng]);
      }
      map.panTo([lat, lng]);
    }
  }, [lat, lng]);

  return (
    <div
      className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-300 bg-slate-100`}
    >
      <div ref={containerRef} className="w-full h-full cursor-crosshair" />
    </div>
  );
}
