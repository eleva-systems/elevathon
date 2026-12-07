/**
 * Geometrias georreferenciadas do Rio Grande do Norte e da Bacia Hidrográfica do Rio Ceará-Mirim (RN):
 * - Contorno do Estado do RN (visão inicial contextual)
 * - Contorno da Bacia Hidrográfica do Rio Ceará-Mirim
 * - Calha principal do Rio Ceará-Mirim, principais afluentes e Açude Poço Branco
 * - Polígonos dos 16 municípios da bacia
 */

/** Contorno simplificado realista do Estado do Rio Grande do Norte (RN) */
export const RN_STATE_OUTLINE_COORDS: [number, number][] = [
  [-4.83, -37.25], // Tibau / divisa CE
  [-4.96, -37.13], // Areia Branca
  [-5.11, -36.64], // Macau
  [-5.09, -36.05], // Guamaré / Galinhos
  [-5.12, -35.63], // São Miguel do Gostoso
  [-5.20, -35.46], // Touros
  [-5.52, -35.25], // Maxaranguape
  [-5.64, -35.23], // Foz Ceará-Mirim / Extremoz
  [-5.79, -35.19], // Natal
  [-5.97, -35.15], // Nísia Floresta
  [-6.23, -35.04], // Tibau do Sul
  [-6.37, -35.00], // Baía Formosa
  [-6.49, -35.08], // Divisa PB litoral sul
  [-6.47, -35.43], // Nova Cruz
  [-6.28, -35.86], // Santa Cruz / Serra Caiada
  [-6.48, -36.38], // Parelhas / Currais Novos
  [-6.93, -36.93], // Equador / Jardim do Seridó
  [-6.67, -37.26], // Caicó / São João do Sabugi
  [-6.44, -37.65], // Patu / Alexandria
  [-6.44, -38.18], // Marcelino Vieira
  [-6.45, -38.48], // Luís Gomes / Venha-Ver
  [-6.19, -38.52], // São Miguel
  [-5.88, -38.30], // Pau dos Ferros / Pereiro
  [-5.65, -37.82], // Apodi
  [-5.35, -37.70], // Governador Dix-Sept Rosado
  [-5.07, -37.55], // Baraúna / Mossoró
  [-4.83, -37.25],
];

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

/** Traçado principal do Rio Ceará-Mirim (das nascentes em Angicos/Lajes até a foz em Extremoz/Barra do Rio) */
export const RIO_CEARA_MIRIM_COORDS: [number, number][] = [
  [-5.69, -36.62],
  [-5.70, -36.51],
  [-5.71, -36.34],
  [-5.70, -36.22],
  [-5.68, -36.06],
  [-5.67, -35.96],
  [-5.69, -35.84],
  [-5.65, -35.72],
  [-5.62, -35.66], // Açude Poço Branco
  [-5.62, -35.58], // Taipu
  [-5.63, -35.48], // Vale / Usina S. Francisco
  [-5.636, -35.42], // Ponte BR-406 Ceará-Mirim
  [-5.643, -35.32], // Ponte BR-101
  [-5.642, -35.24], // Foz Barra do Rio
];

/** Principais afluentes da Bacia do Rio Ceará-Mirim */
export const BASIN_TRIBUTARIES: { name: string; coords: [number, number][] }[] = [
  {
    name: "Riacho Água Azul (João Câmara → Poço Branco)",
    coords: [
      [-5.52, -35.83],
      [-5.55, -35.80],
      [-5.59, -35.73],
      [-5.62, -35.66],
    ],
  },
  {
    name: "Riacho dos Ventos (Caiçara → Jardim de Angicos)",
    coords: [
      [-5.77, -36.01],
      [-5.73, -35.99],
      [-5.67, -35.96],
    ],
  },
  {
    name: "Riacho dos Cachorros (Riachuelo → Bento Fernandes)",
    coords: [
      [-5.82, -35.83],
      [-5.76, -35.82],
      [-5.69, -35.83],
    ],
  },
  {
    name: "Sub-bacia Sudeste (Santa Maria / Ielmo Marinho → Taipu)",
    coords: [
      [-5.84, -35.69],
      [-5.81, -35.56],
      [-5.71, -35.57],
      [-5.63, -35.58],
    ],
  },
  {
    name: "Riacho Pedra Preta (Noroeste → Calha Média)",
    coords: [
      [-5.54, -36.36],
      [-5.58, -36.11],
      [-5.66, -35.98],
    ],
  },
];

/** Espelho d'água aproximado do Açude Poço Branco (estação CEA01) */
export const ACUDE_POCO_BRANCO_POLYGON: [number, number][] = [
  [-5.611, -35.676],
  [-5.613, -35.656],
  [-5.627, -35.652],
  [-5.631, -35.668],
  [-5.622, -35.680],
];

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
