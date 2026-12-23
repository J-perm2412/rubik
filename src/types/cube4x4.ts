export type FaceName4 = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';

export type ColorCode4 = 'W' | 'R' | 'G' | 'Y' | 'O' | 'B';

export type Axis4 = 'x' | 'y' | 'z';

export type MaskMode4 = 'full' | 'centers' | 'edges' | 'oll-parity' | 'pll-parity';

export interface Cubie4 {
  /** Unique stable id from solved position, e.g. "1.5,1.5,1.5" */
  id: string;
  /** Current position in {-1.5, -0.5, 0.5, 1.5}^3 (56 exterior cubies where at least one |coord| === 1.5) */
  pos: [number, number, number];
  /** Map of outward face direction -> color currently on that face */
  stickers: Partial<Record<FaceName4, ColorCode4>>;
}

export interface MoveSpec4 {
  axis: Axis4;
  /** Direction multiplier: +1 means +90 deg around +axis, -1 means -90 deg around +axis */
  dir: 1 | -1;
  /** Number of 90-degree quarter turns (1 or 2) */
  turns: 1 | 2;
  /** Predicate to pick cubies affected by this move */
  filter: (pos: [number, number, number]) => boolean;
  /** Base token without modifier, e.g. 'R', 'Rw', '2R', 'x' */
  base: string;
  /** Modifier: '', "'", '2' */
  modifier: '' | "'" | '2';
  /** Raw token */
  raw: string;
  /** Geometric offset along axis for 3D visual indicator (±1.5 outer, ±1.0 wide, ±0.5 inner, 0 rotation) */
  layerOffset: number;
}

export interface Algorithm4x4 {
  id: string;
  name: string;
  category: 'Centers' | 'Edge Pairing' | 'OLL Parity' | 'PLL Parity' | 'Yau / Hoya';
  difficulty: 'Cơ bản' | 'Trung cấp' | 'Nâng cao';
  alg: string;
  alternatives?: string[];
  mask: MaskMode4;
  recognition: string;
  fingertricks: string;
  description: string;
}

export interface Method4x4Step {
  title: string;
  goal: string;
  demoAlg: string;
  mask: MaskMode4;
  tip: string;
}

export interface Method4x4Guide {
  id: 'reduction' | 'yau' | 'hoya';
  name: string;
  subtitle: string;
  level: string;
  avgMoves: string;
  targetTime: string;
  summary: string;
  pros: string[];
  cons: string[];
  steps: Method4x4Step[];
}

export const FACE_DEFAULT_COLOR_4: Record<FaceName4, ColorCode4> = {
  U: 'W',
  R: 'R',
  F: 'G',
  D: 'Y',
  L: 'O',
  B: 'B',
};
