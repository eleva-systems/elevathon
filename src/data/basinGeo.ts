/**
 * Geometrias georreferenciadas simplificadas da Bacia Hidrográfica do Rio Ceará-Mirim (RN),
 * cobrindo o contorno da bacia, o traçado principal do Rio Ceará-Mirim e os 16 municípios.
 * Estruturado em GeoJSON padrão para fácil substituição futura por shapefiles oficiais (IGARN/IBGE).
 */

export const BASIN_OUTLINE_COORDS: [number, number][] = [
  [-5.61, -35.22],
  [-5.73, -35.24],
  [-5.82, -35.35],
  [-5.89, -35.53],
  [-5.90, -35.74],
  [-5.87, -35.92],
  [-5.82, -36.12],
  [-5.78, -36.35],
  [-5.77, -36.68],
  [-5.62, -36.72],
  [-5.52, -36.52],
  [-5.44, -36.34],
  [-5.48, -36.08],
  [-5.44, -35.82],
  [-5.50, -35.58],
  [-5.53, -35.34],
  [-5.61, -35.22],
];

/** Traçado principal aproximado do Rio Ceará-Mirim (da nascente em Angicos/Lajes até a foz em Extremoz/Barra do Rio) */
export const RIO_CEARA_MIRIM_COORDS: [number, number][] = [
  [-5.69, -36.62],
  [-5.70, -36.51],
  [-5.71, -36.34],
  [-5.70, -36.22],
  [-5.68, -36.06],
  [-5.67, -35.96],
  [-5.69, -35.84],
  [-5.65, -35.72],
  [-5.62, -35.65],
  [-5.62, -35.58],
  [-5.64, -35.48],
  [-5.63, -35.41],
  [-5.65, -35.32],
  [-5.64, -35.24],
];

/** Afluente principal Riacho Água Azul / Riacho dos Ventos */
export const RIO_TRIBUTARY_COORDS: [number, number][] = [
  [-5.53, -35.82],
  [-5.58, -35.76],
  [-5.62, -35.66],
];

/**
 * Gera um polígono municipal aproximado (hexágono orgânico) ao redor do centroide
 * de cada um dos 16 municípios para visualização temática (coroplética) no mapa.
 * Na integração futura com malha IBGE/IGARN, basta substituir este mapa por GeoJSON oficial.
 */
export const MUNICIPALITY_POLYGONS: Record<string, [number, number][]> = {
  angicos: [
    [-5.57, -36.70],
    [-5.56, -36.54],
    [-5.67, -36.52],
    [-5.76, -36.58],
    [-5.75, -36.70],
    [-5.65, -36.73],
  ],
  "fernando-pedroza": [
    [-5.61, -36.54],
    [-5.60, -36.42],
    [-5.70, -36.39],
    [-5.78, -36.47],
    [-5.76, -36.57],
    [-5.67, -36.52],
  ],
  "pedro-avelino": [
    [-5.44, -36.48],
    [-5.44, -36.28],
    [-5.55, -36.24],
    [-5.62, -36.38],
    [-5.60, -36.49],
    [-5.52, -36.52],
  ],
  lajes: [
    [-5.58, -36.39],
    [-5.56, -36.17],
    [-5.69, -36.13],
    [-5.79, -36.23],
    [-5.78, -36.39],
    [-5.69, -36.41],
  ],
  "pedra-preta": [
    [-5.49, -36.20],
    [-5.48, -36.02],
    [-5.59, -35.99],
    [-5.65, -36.09],
    [-5.63, -36.20],
    [-5.56, -36.22],
  ],
  "jardim-de-angicos": [
    [-5.58, -36.07],
    [-5.57, -35.89],
    [-5.67, -35.87],
    [-5.73, -35.96],
    [-5.72, -36.07],
    [-5.64, -36.09],
  ],
  "caicara-do-rio-dos-ventos": [
    [-5.69, -36.12],
    [-5.68, -35.91],
    [-5.78, -35.89],
    [-5.84, -35.99],
    [-5.83, -36.11],
    [-5.75, -36.14],
  ],
  "joao-camara": [
    [-5.44, -35.92],
    [-5.44, -35.72],
    [-5.56, -35.70],
    [-5.63, -35.80],
    [-5.61, -35.92],
    [-5.52, -35.95],
  ],
  "bento-fernandes": [
    [-5.62, -35.90],
    [-5.61, -35.74],
    [-5.71, -35.72],
    [-5.77, -35.81],
    [-5.76, -35.90],
    [-5.68, -35.92],
  ],
  riachuelo: [
    [-5.75, -35.91],
    [-5.74, -35.74],
    [-5.83, -35.73],
    [-5.89, -35.82],
    [-5.88, -35.91],
    [-5.81, -35.93],
  ],
  "poco-branco": [
    [-5.53, -35.73],
    [-5.53, -35.59],
    [-5.64, -35.58],
    [-5.72, -35.65],
    [-5.71, -35.74],
    [-5.61, -35.75],
  ],
  "santa-maria": [
    [-5.74, -35.76],
    [-5.73, -35.61],
    [-5.84, -35.60],
    [-5.90, -35.69],
    [-5.89, -35.77],
    [-5.81, -35.78],
  ],
  taipu: [
    [-5.52, -35.62],
    [-5.52, -35.48],
    [-5.64, -35.47],
    [-5.72, -35.55],
    [-5.71, -35.63],
    [-5.61, -35.64],
  ],
  "ielmo-marinho": [
    [-5.72, -35.62],
    [-5.72, -35.46],
    [-5.83, -35.45],
    [-5.90, -35.54],
    [-5.89, -35.63],
    [-5.80, -35.64],
  ],
  "ceara-mirim": [
    [-5.53, -35.50],
    [-5.54, -35.33],
    [-5.65, -35.31],
    [-5.73, -35.41],
    [-5.72, -35.50],
    [-5.62, -35.51],
  ],
  extremoz: [
    [-5.60, -35.35],
    [-5.61, -35.22],
    [-5.73, -35.23],
    [-5.79, -35.31],
    [-5.77, -35.39],
    [-5.68, -35.39],
  ],
};

export function isPointWithinBasin(lat: number, lng: number): boolean {
  return lat >= -6.05 && lat <= -5.28 && lng >= -36.85 && lng <= -35.12;
}
