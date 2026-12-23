import {
  Axis4,
  ColorCode4,
  Cubie4,
  FaceName4,
  FACE_DEFAULT_COLOR_4,
  MoveSpec4,
} from '../types/cube4x4';

const COORDS_4 = [-1.5, -0.5, 0.5, 1.5] as const;

const FACE_NORMALS_4: Record<FaceName4, [number, number, number]> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  R: [1, 0, 0],
  L: [-1, 0, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
};

function snapHalf(v: number): number {
  const snapped = Math.round(v * 2) / 2;
  return snapped === 0 ? 0 : snapped;
}

function normalToFace4([x, y, z]: [number, number, number]): FaceName4 {
  if (y > 0.5) return 'U';
  if (y < -0.5) return 'D';
  if (x > 0.5) return 'R';
  if (x < -0.5) return 'L';
  if (z > 0.5) return 'F';
  return 'B';
}

/**
 * Rotate a 3D vector 90 degrees around +axis by dir (+1 = +90deg, -1 = -90deg).
 * Snaps results to exact half-integers (±0.5, ±1.5, ±1, 0) to prevent floating-point drift.
 */
export function rotateVec90_4x4(
  [x, y, z]: [number, number, number],
  axis: Axis4,
  dir: 1 | -1
): [number, number, number] {
  if (axis === 'x') {
    return [snapHalf(x), snapHalf(-z * dir), snapHalf(y * dir)];
  }
  if (axis === 'y') {
    return [snapHalf(z * dir), snapHalf(y), snapHalf(-x * dir)];
  }
  // axis === 'z'
  return [snapHalf(-y * dir), snapHalf(x * dir), snapHalf(z)];
}

/**
 * Create a solved 4x4x4 cube with 56 exterior cubies.
 * Coordinates are in {-1.5, -0.5, 0.5, 1.5} where at least one |coord| === 1.5.
 */
export function createSolvedCube4x4(
  orientation: 'white-top' | 'yellow-top' = 'white-top'
): Cubie4[] {
  const cubies: Cubie4[] = [];

  for (const x of COORDS_4) {
    for (const y of COORDS_4) {
      for (const z of COORDS_4) {
        if (Math.abs(x) !== 1.5 && Math.abs(y) !== 1.5 && Math.abs(z) !== 1.5) {
          continue; // skip the 8 interior cubies
        }

        const stickers: Partial<Record<FaceName4, ColorCode4>> = {};
        if (y === 1.5) stickers.U = FACE_DEFAULT_COLOR_4.U;
        if (y === -1.5) stickers.D = FACE_DEFAULT_COLOR_4.D;
        if (x === 1.5) stickers.R = FACE_DEFAULT_COLOR_4.R;
        if (x === -1.5) stickers.L = FACE_DEFAULT_COLOR_4.L;
        if (z === 1.5) stickers.F = FACE_DEFAULT_COLOR_4.F;
        if (z === -1.5) stickers.B = FACE_DEFAULT_COLOR_4.B;

        cubies.push({
          id: `${x},${y},${z}`,
          pos: [x, y, z],
          stickers,
        });
      }
    }
  }

  if (orientation === 'yellow-top') {
    return applyMoves4x4(cubies, ['z2']);
  }

  return cubies;
}

/**
 * Parse a 4x4x4 move token:
 * - Outer layers: U, D, R, L, F, B
 * - Wide (2 outer layers): Uw, Dw, Rw, Lw, Fw, Bw (and aliases u, d, r, l, f, b)
 * - Inner slices (2nd layer only): 2U, 2D, 2R, 2L, 2F, 2B
 * - Whole cube rotations: x, y, z
 * - Modifiers: '', "'", '2'
 */
export function parseMove4x4(token: string): MoveSpec4 | null {
  const clean = token.trim().replace(/’/g, "'");
  if (!clean) return null;

  const match = clean.match(/^((?:2[URFDLB])|(?:[URFDLB]w)|(?:[URFDLBurfdlbxyz]))(['2]?)$/);
  if (!match) return null;

  const base = match[1];
  const modifier = (match[2] || '') as '' | "'" | '2';

  let axis: Axis4 = 'y';
  let baseDir: 1 | -1 = -1;
  let layerOffset = 0;
  let filter: (pos: [number, number, number]) => boolean = () => false;

  switch (base) {
    // X-axis moves (R / L)
    case 'R':
      axis = 'x'; baseDir = -1; layerOffset = 1.5; filter = ([x]) => x === 1.5; break;
    case 'L':
      axis = 'x'; baseDir = 1; layerOffset = -1.5; filter = ([x]) => x === -1.5; break;
    case 'Rw':
    case 'r':
      axis = 'x'; baseDir = -1; layerOffset = 1.0; filter = ([x]) => x >= 0.5; break;
    case 'Lw':
    case 'l':
      axis = 'x'; baseDir = 1; layerOffset = -1.0; filter = ([x]) => x <= -0.5; break;
    case '2R':
      axis = 'x'; baseDir = -1; layerOffset = 0.5; filter = ([x]) => x === 0.5; break;
    case '2L':
      axis = 'x'; baseDir = 1; layerOffset = -0.5; filter = ([x]) => x === -0.5; break;
    case 'x':
      axis = 'x'; baseDir = -1; layerOffset = 0; filter = () => true; break;

    // Y-axis moves (U / D)
    case 'U':
      axis = 'y'; baseDir = -1; layerOffset = 1.5; filter = ([, y]) => y === 1.5; break;
    case 'D':
      axis = 'y'; baseDir = 1; layerOffset = -1.5; filter = ([, y]) => y === -1.5; break;
    case 'Uw':
    case 'u':
      axis = 'y'; baseDir = -1; layerOffset = 1.0; filter = ([, y]) => y >= 0.5; break;
    case 'Dw':
    case 'd':
      axis = 'y'; baseDir = 1; layerOffset = -1.0; filter = ([, y]) => y <= -0.5; break;
    case '2U':
      axis = 'y'; baseDir = -1; layerOffset = 0.5; filter = ([, y]) => y === 0.5; break;
    case '2D':
      axis = 'y'; baseDir = 1; layerOffset = -0.5; filter = ([, y]) => y === -0.5; break;
    case 'y':
      axis = 'y'; baseDir = -1; layerOffset = 0; filter = () => true; break;

    // Z-axis moves (F / B)
    case 'F':
      axis = 'z'; baseDir = -1; layerOffset = 1.5; filter = ([, , z]) => z === 1.5; break;
    case 'B':
      axis = 'z'; baseDir = 1; layerOffset = -1.5; filter = ([, , z]) => z === -1.5; break;
    case 'Fw':
    case 'f':
      axis = 'z'; baseDir = -1; layerOffset = 1.0; filter = ([, , z]) => z >= 0.5; break;
    case 'Bw':
    case 'b':
      axis = 'z'; baseDir = 1; layerOffset = -1.0; filter = ([, , z]) => z <= -0.5; break;
    case '2F':
      axis = 'z'; baseDir = -1; layerOffset = 0.5; filter = ([, , z]) => z === 0.5; break;
    case '2B':
      axis = 'z'; baseDir = 1; layerOffset = -0.5; filter = ([, , z]) => z === -0.5; break;
    case 'z':
      axis = 'z'; baseDir = -1; layerOffset = 0; filter = () => true; break;

    default:
      return null;
  }

  const dir: 1 | -1 = modifier === "'" ? (baseDir === 1 ? -1 : 1) : baseDir;
  const turns: 1 | 2 = modifier === '2' ? 2 : 1;

  return { axis, dir, turns, filter, base, modifier, raw: clean, layerOffset };
}

export function parseAlgorithm4x4(alg: string): string[] {
  return alg
    .replace(/[()[\]]/g, ' ')
    .replace(/’/g, "'")
    .trim()
    .split(/\s+/)
    .filter((t) => parseMove4x4(t) !== null);
}

export function applyMove4x4(cubies: Cubie4[], token: string): Cubie4[] {
  const spec = parseMove4x4(token);
  if (!spec) return cubies;

  return cubies.map((c) => {
    if (!spec.filter(c.pos)) return c;

    let newPos: [number, number, number] = [c.pos[0], c.pos[1], c.pos[2]];
    let stickers: Partial<Record<FaceName4, ColorCode4>> = { ...c.stickers };

    for (let t = 0; t < spec.turns; t++) {
      newPos = rotateVec90_4x4(newPos, spec.axis, spec.dir);
      const nextStickers: Partial<Record<FaceName4, ColorCode4>> = {};
      for (const [face, color] of Object.entries(stickers) as [FaceName4, ColorCode4][]) {
        const rotatedNormal = rotateVec90_4x4(FACE_NORMALS_4[face], spec.axis, spec.dir);
        nextStickers[normalToFace4(rotatedNormal)] = color;
      }
      stickers = nextStickers;
    }

    return {
      ...c,
      pos: newPos,
      stickers,
    };
  });
}

export function applyMoves4x4(cubies: Cubie4[], moves: string[] | string): Cubie4[] {
  const list = typeof moves === 'string' ? parseAlgorithm4x4(moves) : moves;
  let state = cubies;
  for (const m of list) {
    state = applyMove4x4(state, m);
  }
  return state;
}

export function invertMove4x4(token: string): string {
  const spec = parseMove4x4(token);
  if (!spec) return token;
  if (spec.modifier === '2') return `${spec.base}2`;
  if (spec.modifier === "'") return spec.base;
  return `${spec.base}'`;
}

export function invertMoves4x4(moves: string[] | string): string[] {
  const list = typeof moves === 'string' ? parseAlgorithm4x4(moves) : moves;
  return [...list].reverse().map(invertMove4x4);
}

/**
 * Generate a WCA-style 4x4x4 scramble (default 40 moves).
 * Includes outer moves (U, D, R, L, F, B) and wide moves (Uw, Rw, Fw).
 */
export function generateScramble4x4(length = 40): string[] {
  const moves = ['U', 'D', 'Uw', 'R', 'L', 'Rw', 'F', 'B', 'Fw'];
  const axisOf: Record<string, Axis4> = {
    U: 'y', D: 'y', Uw: 'y',
    R: 'x', L: 'x', Rw: 'x',
    F: 'z', B: 'z', Fw: 'z',
  };
  const mods = ['', "'", '2'];

  const result: string[] = [];
  let currentAxis: Axis4 | null = null;
  let usedOnAxis = new Set<string>();

  while (result.length < length) {
    const base = moves[Math.floor(Math.random() * moves.length)];
    const axis = axisOf[base];

    if (axis === currentAxis) {
      if (usedOnAxis.has(base)) continue;
      usedOnAxis.add(base);
    } else {
      currentAxis = axis;
      usedOnAxis = new Set([base]);
    }

    const mod = mods[Math.floor(Math.random() * mods.length)];
    result.push(`${base}${mod}`);
  }

  return result;
}

/**
 * Check whether every face of the 4x4x4 cube has 16 uniform-color stickers.
 */
export function isSolved4x4(cubies: Cubie4[]): boolean {
  const faces: FaceName4[] = ['U', 'R', 'F', 'D', 'L', 'B'];
  const faceStickers: Record<FaceName4, ColorCode4[]> = {
    U: [],
    R: [],
    F: [],
    D: [],
    L: [],
    B: [],
  };

  for (const c of cubies) {
    for (const f of faces) {
      const color = c.stickers[f];
      if (color) faceStickers[f].push(color);
    }
  }

  return faces.every((f) => {
    const list = faceStickers[f];
    if (list.length !== 16) return false;
    const first = list[0];
    return list.every((color) => color === first);
  });
}
