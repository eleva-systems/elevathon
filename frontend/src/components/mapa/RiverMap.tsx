import L from "leaflet";
import { useEffect, useRef } from "react";
import {
  BBOX_BACIA,
  CENTRO_INICIAL_MAPA,
  formatarDataBR,
  LABELS_STATUS_QUALIDADE,
  PARAMETROS_POR_CHAVE,
} from "@/lib/constants";
import type { MapaZonaItem, ModoMapa, StatusQualidade, StatusSemaforo } from "@/types/api";

const URL_TRACADO_RIO = "/geo/rio-ceara-mirim.geojson";
const COR_RIO = "#1565c0";
const FRACOES_SETAS = [0.25, 0.5, 0.75];

type Coordenada = [number, number]; // [longitude, latitude] (ordem GeoJSON)

/** Junta as linhas do GeoJSON numa sequência única, mantendo a ordem nascente → foz. */
function extrairCoordenadasRio(geojson: GeoJSON.GeoJsonObject): Coordenada[] {
  const coords: Coordenada[] = [];
  const visitar = (geometria: GeoJSON.Geometry | null) => {
    if (!geometria) return;
    if (geometria.type === "LineString") {
      coords.push(...(geometria.coordinates as Coordenada[]));
    } else if (geometria.type === "MultiLineString") {
      for (const linha of geometria.coordinates) coords.push(...(linha as Coordenada[]));
    }
  };
  const obj = geojson as GeoJSON.FeatureCollection | GeoJSON.Feature | GeoJSON.Geometry;
  if (obj.type === "FeatureCollection") obj.features.forEach((f) => visitar(f.geometry));
  else if (obj.type === "Feature") visitar(obj.geometry);
  else visitar(obj as GeoJSON.Geometry);
  return coords;
}

/** Ponto e direção (graus, 0 = leste, sentido anti-horário) a uma fração do comprimento. */
function pontoAoLongo(coords: Coordenada[], fracao: number): { pos: L.LatLngTuple; angulo: number } | null {
  if (coords.length < 2) return null;
  const distancia = (a: Coordenada, b: Coordenada) => {
    const escala = Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
    return Math.hypot((b[0] - a[0]) * escala, b[1] - a[1]);
  };
  const total = coords.slice(1).reduce((soma, c, i) => soma + distancia(coords[i], c), 0);
  let alvo = total * fracao;
  for (let i = 1; i < coords.length; i++) {
    const trecho = distancia(coords[i - 1], coords[i]);
    if (alvo <= trecho || i === coords.length - 1) {
      const t = trecho > 0 ? Math.min(alvo / trecho, 1) : 0;
      const [lng0, lat0] = coords[i - 1];
      const [lng1, lat1] = coords[i];
      const escala = Math.cos((((lat0 + lat1) / 2) * Math.PI) / 180);
      const angulo = (Math.atan2(lat1 - lat0, (lng1 - lng0) * escala) * 180) / Math.PI;
      return { pos: [lat0 + (lat1 - lat0) * t, lng0 + (lng1 - lng0) * t], angulo };
    }
    alvo -= trecho;
  }
  return null;
}

function rotuloMapa(texto: string): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<span style="display:inline-block;transform:translate(-50%,-140%);white-space:nowrap;font-size:11px;font-weight:600;color:${COR_RIO};background:rgba(255,255,255,0.9);padding:1px 6px;border-radius:6px;border:1px solid #bfdbfe">${texto}</span>`,
    iconSize: [0, 0],
  });
}

const COR_SEMAFORO: Record<StatusSemaforo, string> = {
  VERDE: "#047857",
  AMARELO: "#d97706",
  VERMELHO: "#dc2626",
  SEM_DADOS: "#64748b",
};

const LABEL_SEMAFORO: Record<StatusSemaforo, string> = {
  VERDE: "Pode usar",
  AMARELO: "Atenção",
  VERMELHO: "Não recomendado",
  SEM_DADOS: "Sem dado recente",
};

function escapeHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const COR_QUALIDADE: Record<StatusQualidade, string> = {
  BOM: "#047857",
  ATENCAO: "#d97706",
  CRITICO: "#dc2626",
  SEM_DADOS: "#64748b",
};

interface RiverMapProps {
  mode: "zones" | "picker" | "point";
  heightClass?: string;
  zonas?: MapaZonaItem[];
  modoCamada?: ModoMapa;
  mostrarColetas?: boolean;
  mostrarDenuncias?: boolean;
  satelite?: boolean;
  /** Quando há uso selecionado (`?uso=`), as zonas são pintadas pelo semáforo daquele uso. */
  colorirPorUso?: boolean;
  /** Chamado quando o traçado do rio foi desenhado (o arquivo pode não existir). */
  onRioCarregado?: () => void;
  zonaDestacadaId?: number | null;
  onSelectZona?: (zonaId: number) => void;
  point?: { latitude: number; longitude: number } | null;
  onPickPoint?: (latitude: number, longitude: number) => void;
}

/** Desenha o traçado do rio, setas de sentido e rótulos Montante/Jusante. */
function desenharRio(map: L.Map, grupo: L.LayerGroup, geojson: GeoJSON.GeoJsonObject) {
  L.geoJSON(geojson, {
    style: { color: COR_RIO, weight: 4, opacity: 0.85 },
    interactive: false,
  }).addTo(grupo);

  const coords = extrairCoordenadasRio(geojson);
  for (const fracao of FRACOES_SETAS) {
    const ponto = pontoAoLongo(coords, fracao);
    if (!ponto) continue;
    // "➤" aponta para a direita (leste); a tela gira no sentido horário, por isso o sinal negativo.
    L.marker(ponto.pos, {
      interactive: false,
      icon: L.divIcon({
        className: "",
        html: `<span style="display:block;transform:translate(-50%,-50%) rotate(${-ponto.angulo}deg);color:${COR_RIO};font-size:16px;line-height:1;text-shadow:0 0 3px #fff">➤</span>`,
        iconSize: [0, 0],
      }),
    }).addTo(grupo);
  }
  if (coords.length >= 2) {
    const [lngIni, latIni] = coords[0];
    const [lngFim, latFim] = coords[coords.length - 1];
    L.marker([latIni, lngIni], { interactive: false, icon: rotuloMapa("Montante") }).addTo(grupo);
    L.marker([latFim, lngFim], { interactive: false, icon: rotuloMapa("Jusante (foz)") }).addTo(grupo);
  }

  const fonte = (geojson as GeoJSON.FeatureCollection).features?.[0]?.properties?.fonte;
  if (typeof fonte === "string" && fonte) {
    map.attributionControl.addAttribution(`Traçado do rio: ${escapeHtml(fonte)}`);
  }
}

export function RiverMap({
  mode,
  heightClass = "h-[480px]",
  zonas = [],
  modoCamada = "combinado",
  mostrarColetas = true,
  mostrarDenuncias = true,
  satelite = false,
  colorirPorUso = false,
  onRioCarregado,
  zonaDestacadaId = null,
  onSelectZona,
  point = null,
  onPickPoint,
}: RiverMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const rioGroupRef = useRef<L.LayerGroup | null>(null);
  const onPickRef = useRef(onPickPoint);
  const onSelectZonaRef = useRef(onSelectZona);
  const onRioCarregadoRef = useRef(onRioCarregado);
  onRioCarregadoRef.current = onRioCarregado;

  useEffect(() => {
    onPickRef.current = onPickPoint;
  }, [onPickPoint]);

  useEffect(() => {
    onSelectZonaRef.current = onSelectZona;
  }, [onSelectZona]);

  // Inicializa instância Leaflet uma única vez
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialCenter: [number, number] = point
      ? [point.latitude, point.longitude]
      : CENTRO_INICIAL_MAPA;

    const map = L.map(el, {
      center: initialCenter,
      zoom: mode === "zones" ? 12 : 13,
      scrollWheelZoom: mode === "zones",
      maxBounds: [
        [BBOX_BACIA.latMin - 0.15, BBOX_BACIA.lngMin - 0.15],
        [BBOX_BACIA.latMax + 0.15, BBOX_BACIA.lngMax + 0.15],
      ],
    });

    // Camada do rio fica abaixo dos marcadores das zonas
    const rioGroup = L.layerGroup().addTo(map);
    const overlayGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    overlayGroupRef.current = overlayGroup;
    rioGroupRef.current = rioGroup;

    if (mode === "zones") {
      let cancelado = false;
      fetch(URL_TRACADO_RIO)
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
        .then((geojson: GeoJSON.GeoJsonObject) => {
          if (cancelado) return;
          desenharRio(map, rioGroup, geojson);
          onRioCarregadoRef.current?.();
        })
        .catch((err) => {
          console.warn("Traçado do Rio Ceará-Mirim indisponível:", err);
        });
      map.once("unload", () => {
        cancelado = true;
      });
    }

    if (mode === "picker") {
      map.on("click", (e: L.LeafletMouseEvent) => {
        const lat = Number(e.latlng.lat.toFixed(6));
        const lng = Number(e.latlng.lng.toFixed(6));
        onPickRef.current?.(lat, lng);
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      overlayGroupRef.current = null;
      rioGroupRef.current = null;
    };
  }, [mode]);

  // Alterna camada base OSM / Satélite Esri
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const url = satelite
      ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
      : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

    const attribution = satelite
      ? "Tiles &copy; Esri"
      : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

    tileLayerRef.current = L.tileLayer(url, {
      attribution,
      maxZoom: 18,
    }).addTo(map);
  }, [satelite]);

  // Atualiza marcadores / camadas de zona ou ponto único
  useEffect(() => {
    const map = mapRef.current;
    const group = overlayGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (mode === "zones") {
      const bounds: L.LatLngTuple[] = [];

      for (const zona of zonas) {
        if (!zona.tem_centroide || !zona.centroide) continue;
        const pos: L.LatLngTuple = [zona.centroide.latitude, zona.centroide.longitude];
        bounds.push(pos);

        const statusAgua: StatusQualidade =
          zona.coletas?.status_ultima_coleta ?? "SEM_DADOS";
        const totalDenuncias = zona.denuncias?.total_denuncias ?? 0;

        const exibeAgua =
          mostrarColetas && (modoCamada === "agua" || modoCamada === "combinado");
        const exibeDen =
          mostrarDenuncias && (modoCamada === "denuncias" || modoCamada === "combinado");

        const usoAgua = colorirPorUso && exibeAgua ? zona.uso_agua : null;
        let cor = usoAgua ? COR_SEMAFORO[usoAgua.status] : COR_QUALIDADE[statusAgua];
        if (!exibeAgua && exibeDen) {
          cor = totalDenuncias >= 3 ? "#dc2626" : totalDenuncias >= 1 ? "#d97706" : "#64748b";
        }

        const destacada = zonaDestacadaId === zona.zona_id;

        if (exibeAgua || exibeDen) {
          // Halos suaves ao redor do centroide da zona (nunca coordenadas exatas de denúncias)
          L.circle(pos, {
            radius: destacada ? 1500 : 1150,
            color: cor,
            weight: 0,
            fillColor: cor,
            fillOpacity: destacada ? 0.16 : 0.1,
          }).addTo(group);

          L.circle(pos, {
            radius: destacada ? 720 : 540,
            color: cor,
            weight: 0,
            fillColor: cor,
            fillOpacity: 0.2,
          }).addTo(group);

          const marker = L.circleMarker(pos, {
            radius: destacada ? 10 : 8,
            color: "#ffffff",
            weight: 2.5,
            fillColor: cor,
            fillOpacity: 1,
          }).addTo(group);

          const linhasPopup: string[] = [
            `<div style="min-width:210px">`,
            `<div style="font-weight:600;color:#0f172a;font-size:14px">${escapeHtml(zona.nome)}</div>`,
            `<div style="color:#64748b;font-size:12px;margin-bottom:8px">${escapeHtml(zona.municipio)} — ${escapeHtml(zona.uf)}</div>`,
          ];

          if (usoAgua) {
            linhasPopup.push(
              `<div style="margin-bottom:6px;padding:6px 8px;border-radius:8px;border:1px solid ${COR_SEMAFORO[usoAgua.status]}">`,
              `<div style="font-size:12px"><strong>${escapeHtml(usoAgua.uso_nome)}:</strong> <span style="color:${COR_SEMAFORO[usoAgua.status]};font-weight:600">${escapeHtml(LABEL_SEMAFORO[usoAgua.status])}</span></div>`,
              `<div style="font-size:11px;color:#475569;margin-top:2px">${escapeHtml(usoAgua.motivo)}</div>`,
              usoAgua.coleta_data_hora
                ? `<div style="font-size:11px;color:#475569;margin-top:2px">Coleta avaliada: ${escapeHtml(formatarDataBR(usoAgua.coleta_data_hora))}</div>`
                : "",
              `<div style="font-size:10px;color:#94a3b8;margin-top:4px">${escapeHtml(usoAgua.aviso)}</div>`,
              `</div>`,
            );
          }

          if (exibeAgua && zona.coletas) {
            const labelStatus = LABELS_STATUS_QUALIDADE[statusAgua] ?? statusAgua;
            linhasPopup.push(
              `<div style="margin-bottom:6px;padding:6px 8px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0">`,
              `<div style="font-size:12px"><strong>Água:</strong> ${escapeHtml(labelStatus)} (${zona.coletas.total_coletas} ${zona.coletas.total_coletas === 1 ? "coleta" : "coletas"})</div>`,
            );
            if (zona.coletas.ultima_coleta_protocolo) {
              linhasPopup.push(
                `<div style="font-size:11px;color:#475569;margin-top:2px">Última: ${escapeHtml(zona.coletas.ultima_coleta_protocolo)} · ${escapeHtml(formatarDataBR(zona.coletas.ultima_coleta_em))}</div>`,
              );
            }
            if (zona.coletas.coleta_desatualizada) {
              linhasPopup.push(
                `<div style="font-size:11px;color:#b45309;font-weight:500;margin-top:2px">⚠ Coleta com mais de 90 dias</div>`,
              );
            }
            if (zona.coletas.parametro_selecionado) {
              const meta = PARAMETROS_POR_CHAVE[zona.coletas.parametro_selecionado.parametro];
              const valorExib =
                zona.coletas.parametro_selecionado.abaixo_lq ??
                (zona.coletas.parametro_selecionado.valor !== null
                  ? String(zona.coletas.parametro_selecionado.valor)
                  : "—");
              linhasPopup.push(
                `<div style="font-size:11px;color:#00796b;margin-top:2px">${escapeHtml(meta?.shortLabel ?? zona.coletas.parametro_selecionado.parametro)}: <strong>${escapeHtml(valorExib)}</strong> ${escapeHtml(meta?.unit ?? "")}</div>`,
              );
            }
            linhasPopup.push(`</div>`);
          }

          if (exibeDen && zona.denuncias) {
            linhasPopup.push(
              `<div style="padding:6px 8px;border-radius:8px;background:#fffbeb;border:1px solid #fde68a;font-size:12px">`,
              `<strong>Denúncias públicas na zona:</strong> ${zona.denuncias.total_denuncias}`,
              `<div style="font-size:11px;color:#78716c;margin-top:2px">Agregado por zona para preservação de anonimato.</div>`,
              `</div>`,
            );
          }

          linhasPopup.push(`</div>`);
          marker.bindPopup(linhasPopup.join(""));
          marker.on("click", () => {
            onSelectZonaRef.current?.(zona.zona_id);
          });
        }
      }

      if (zonaDestacadaId !== null) {
        const alvo = zonas.find((z) => z.zona_id === zonaDestacadaId && z.centroide);
        if (alvo?.centroide) {
          map.setView([alvo.centroide.latitude, alvo.centroide.longitude], 13, { animate: true });
        }
      } else if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [48, 48], maxZoom: 13 });
      } else if (bounds.length === 1) {
        map.setView(bounds[0], 13);
      }
      return;
    }

    // Modos "picker" ou "point"
    if (point) {
      const pos: L.LatLngTuple = [point.latitude, point.longitude];
      L.circleMarker(pos, {
        radius: 8,
        color: "#ffffff",
        weight: 2.5,
        fillColor: "#00695c",
        fillOpacity: 1,
      }).addTo(group);
      map.setView(pos, 13);
    }
  }, [
    mode,
    zonas,
    modoCamada,
    mostrarColetas,
    mostrarDenuncias,
    colorirPorUso,
    zonaDestacadaId,
    point,
  ]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${heightClass}`}
    />
  );
}
