export type FaceName = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';

export type ColorCode = 'W' | 'R' | 'G' | 'Y' | 'O' | 'B';

export type Axis = 'x' | 'y' | 'z';

export interface Cubie {
  /** Unique stable id from solved position, e.g. "1,1,1" */
  id: string;
  /** Original solved position (used for masking & piece identity) */
  homePos: [number, number, number];
  /** Current position in {-1, 0, 1}^3 */
  pos: [number, number, number];
  /** Map of outward face direction -> color currently on that face */
  stickers: Partial<Record<FaceName, ColorCode>>;
}

export type MaskMode =
  | 'full'
  | 'cross'
  | 'f2l'
  | 'oll'
  | 'pll'
  | 'cmll'
  | 'eo';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface SolveStage {
  name: string;
  method: string;
  moves: string[];
  explanation: string;
}

export interface SolveResult {
  method: 'kociemba' | 'beginner' | 'cfop';
  stages: SolveStage[];
  allMoves: string[];
  moveCount: number;
}

export interface CrossSolution {
  face: FaceName;
  faceLabel: string;
  color: ColorCode;
  moves: string[];
  setupRotations: string[];
  length: number;
}

export interface TriggerSpan {
  name: string;
  start: number;
  end: number; // inclusive token index
  color: string;
}

export interface AlgorithmItem {
  id: string;
  name: string;
  category: 'F2L' | '2-Look OLL' | 'OLL' | '2-Look PLL' | 'PLL' | 'WV' | 'COLL' | 'CMLL';
  subGroup: string;
  difficulty: 'Cơ bản' | 'Trung cấp' | 'Nâng cao' | 'Chuyên sâu';
  /** Algorithm to solve the case (in Yellow-on-U, White-on-D orientation) */
  alg: string;
  /** Alternative algorithms */
  alternatives?: string[];
  /** Default orientation setup before applying inverse(alg). Usually "z2" for Yellow-top */
  orientation?: 'yellow-top' | 'white-top';
  mask: MaskMode;
  recognition: string;
  fingertricks: string;
  description: string;
  /** Optional custom setup instead of inverse(alg) */
  customSetup?: string;
}

export interface SolveRecord {
  id: string;
  timeMs: number;
  scramble: string;
  penalty: 'none' | '+2' | 'DNF';
  timestamp: number;
}

export const COLOR_HEX: Record<ColorCode, string> = {
  W: '#f8fafc', // White
  Y: '#facc15', // Yellow
  G: '#22c55e', // Green
  B: '#2563eb', // Blue
  R: '#ef4444', // Red
  O: '#f97316', // Orange
};

export const COLOR_NAME_VI: Record<ColorCode, string> = {
  W: 'Trắng',
  Y: 'Vàng',
  G: 'Xanh lá',
  B: 'Xanh dương',
  R: 'Đỏ',
  O: 'Cam',
};

export const FACE_DEFAULT_COLOR: Record<FaceName, ColorCode> = {
  U: 'W',
  R: 'R',
  F: 'G',
  D: 'Y',
  L: 'O',
  B: 'B',
};
