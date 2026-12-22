import { Axis, ColorCode, Cubie, FaceName, FACE_DEFAULT_COLOR } from '../types/cube';

export interface MoveSpec {
  axis: Axis;
  /** Direction multiplier: +1 means +90 deg around +axis, -1 means -90 deg around +axis */
  dir: 1 | -1;
  /** Number of 90-degree quarter turns (1 or 2) */
  turns: 1 | 2;
  /** Predicate to pick cubies affected by this move */
  filter: (pos: [number, number, number]) => boolean;
  /** Base token without modifier, e.g. 'R', 'M', 'r', 'y' */
  base: string;
  /** Modifier: '', "'", '2' */
  modifier: '' | "'" | '2';
  /** Raw token */
  raw: string;
}

const FACE_NORMALS: Record<FaceName, [number, number, number]> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  R: [1, 0, 0],
  L: [-1, 0, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
};

function normalToFace([x, y, z]: [number, number, number]): FaceName {
  if (y === 1) return 'U';
  if (y === -1) return 'D';
  if (x === 1) return 'R';
  if (x === -1) return 'L';
  if (z === 1) return 'F';
  return 'B';
}

/** Rotate an integer vector 90 degrees around +axis by dir (+1 = +90deg, -1 = -90deg) */
export function rotateVec90(
  [x, y, z]: [number, number, number],
  axis: Axis,
  dir: 1 | -1
): [number, number, number] {
  if (axis === 'x') {
    // y' = y*0 - z*dir = -z*dir, z' = y*dir + z*0 = y*dir
    return [x, -z * dir, y * dir];
  }
  if (axis === 'y') {
    // x' = x*0 + z*dir = z*dir, z' = -x*dir
    return [z * dir, y, -x * dir];
  }
  // axis === 'z'
  // x' = -y*dir, y' = x*dir
  return [-y * dir, x * dir, z];
}

export function createSolvedCube(orientation: 'white-top' | 'yellow-top' = 'white-top'): Cubie[] {
  const cubies: Cubie[] = [];
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const stickers: Partial<Record<FaceName, ColorCode>> = {};
        if (y === 1) stickers.U = FACE_DEFAULT_COLOR.U;
        if (y === -1) stickers.D = FACE_DEFAULT_COLOR.D;
        if (x === 1) stickers.R = FACE_DEFAULT_COLOR.R;
        if (x === -1) stickers.L = FACE_DEFAULT_COLOR.L;
        if (z === 1) stickers.F = FACE_DEFAULT_COLOR.F;
        if (z === -1) stickers.B = FACE_DEFAULT_COLOR.B;

        cubies.push({
          id: `${x},${y},${z}`,
          homePos: [x, y, z],
          pos: [x, y, z],
          stickers,
        });
      }
    }
  }
  if (orientation === 'yellow-top') {
    return applyMoves(cubies, ['z2']);
  }
  return cubies;
}

export function cloneCube(cubies: Cubie[]): Cubie[] {
  return cubies.map((c) => ({
    id: c.id,
    homePos: [...c.homePos] as [number, number, number],
    pos: [...c.pos] as [number, number, number],
    stickers: { ...c.stickers },
  }));
}

export function parseMove(token: string): MoveSpec | null {
  const clean = token.trim();
  if (!clean) return null;
  const match = clean.match(/^([URFDLBMESurfdlbxyz])(['2]?)$/);
  if (!match) return null;
  const base = match[1];
  const modifier = (match[2] || '') as '' | "'" | '2';

  let axis: Axis = 'y';
  let baseDir: 1 | -1 = -1;
  let filter: (pos: [number, number, number]) => boolean = () => false;

  switch (base) {
    case 'R':
      axis = 'x'; baseDir = -1; filter = ([x]) => x === 1; break;
    case 'L':
      axis = 'x'; baseDir = 1; filter = ([x]) => x === -1; break;
    case 'M':
      axis = 'x'; baseDir = 1; filter = ([x]) => x === 0; break;
    case 'r':
      axis = 'x'; baseDir = -1; filter = ([x]) => x >= 0; break;
    case 'l':
      axis = 'x'; baseDir = 1; filter = ([x]) => x <= 0; break;
    case 'x':
      axis = 'x'; baseDir = -1; filter = () => true; break;

    case 'U':
      axis = 'y'; baseDir = -1; filter = ([, y]) => y === 1; break;
    case 'D':
      axis = 'y'; baseDir = 1; filter = ([, y]) => y === -1; break;
    case 'E':
      axis = 'y'; baseDir = 1; filter = ([, y]) => y === 0; break;
    case 'u':
      axis = 'y'; baseDir = -1; filter = ([, y]) => y >= 0; break;
    case 'd':
      axis = 'y'; baseDir = 1; filter = ([, y]) => y <= 0; break;
    case 'y':
      axis = 'y'; baseDir = -1; filter = () => true; break;

    case 'F':
      axis = 'z'; baseDir = -1; filter = ([, , z]) => z === 1; break;
    case 'B':
      axis = 'z'; baseDir = 1; filter = ([, , z]) => z === -1; break;
    case 'S':
      axis = 'z'; baseDir = -1; filter = ([, , z]) => z === 0; break;
    case 'f':
      axis = 'z'; baseDir = -1; filter = ([, , z]) => z >= 0; break;
    case 'b':
      axis = 'z'; baseDir = 1; filter = ([, , z]) => z <= 0; break;
    case 'z':
      axis = 'z'; baseDir = -1; filter = () => true; break;
  }

  const dir: 1 | -1 = modifier === "'" ? (baseDir === 1 ? -1 : 1) : baseDir;
  const turns: 1 | 2 = modifier === '2' ? 2 : 1;

  return { axis, dir, turns, filter, base, modifier, raw: clean };
}

export function parseAlgorithm(alg: string): string[] {
  return alg
    .replace(/[()[\]]/g, ' ')
    .replace(/’/g, "'")
    .trim()
    .split(/\s+/)
    .filter((t) => parseMove(t) !== null);
}

export function applyMove(cubies: Cubie[], token: string): Cubie[] {
  const spec = parseMove(token);
  if (!spec) return cubies;

  return cubies.map((c) => {
    if (!spec.filter(c.pos)) return c;

    let newPos: [number, number, number] = [...c.pos] as [number, number, number];
    let stickers = { ...c.stickers };

    for (let t = 0; t < spec.turns; t++) {
      newPos = rotateVec90(newPos, spec.axis, spec.dir);
      const nextStickers: Partial<Record<FaceName, ColorCode>> = {};
      for (const [face, color] of Object.entries(stickers) as [FaceName, ColorCode][]) {
        const rotatedNormal = rotateVec90(FACE_NORMALS[face], spec.axis, spec.dir);
        nextStickers[normalToFace(rotatedNormal)] = color;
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

export function applyMoves(cubies: Cubie[], moves: string[] | string): Cubie[] {
  const list = typeof moves === 'string' ? parseAlgorithm(moves) : moves;
  let state = cubies;
  for (const m of list) {
    state = applyMove(state, m);
  }
  return state;
}

export function invertMove(token: string): string {
  const spec = parseMove(token);
  if (!spec) return token;
  if (spec.modifier === '2') return `${spec.base}2`;
  if (spec.modifier === "'") return spec.base;
  return `${spec.base}'`;
}

export function invertMoves(moves: string[] | string): string[] {
  const list = typeof moves === 'string' ? parseAlgorithm(moves) : moves;
  return [...list].reverse().map(invertMove);
}

/** Left <-> Right mirror of a move sequence (for left-handed practice) */
export function mirrorMove(token: string): string {
  const spec = parseMove(token);
  if (!spec) return token;
  const swapMap: Record<string, string> = {
    R: 'L', L: 'R', r: 'l', l: 'r',
    U: 'U', D: 'D', F: 'F', B: 'B',
    u: 'u', d: 'd', f: 'f', b: 'b',
    M: 'M', E: 'E', S: 'S',
    x: 'x', y: 'y', z: 'z',
  };
  const newBase = swapMap[spec.base] ?? spec.base;
  // Mirror across YZ plane reverses direction for all except M and x!
  const keepDir = spec.base === 'M' || spec.base === 'x';
  if (spec.modifier === '2') return `${newBase}2`;
  if (keepDir) return `${newBase}${spec.modifier}`;
  return spec.modifier === "'" ? newBase : `${newBase}'`;
}

export function mirrorMoves(moves: string[] | string): string[] {
  const list = typeof moves === 'string' ? parseAlgorithm(moves) : moves;
  return list.map(mirrorMove);
}

/** Simplify consecutive same-face moves (e.g. U U -> U2, R R' -> empty) */
export function simplifyMoves(moves: string[]): string[] {
  const stack: { base: string; q: number }[] = [];
  for (const m of moves) {
    const spec = parseMove(m);
    if (!spec) continue;
    const q = spec.modifier === '2' ? 2 : spec.modifier === "'" ? 3 : 1;
    const top = stack[stack.length - 1];
    if (top && top.base === spec.base) {
      top.q = (top.q + q) % 4;
      if (top.q === 0) stack.pop();
    } else {
      stack.push({ base: spec.base, q });
    }
  }
  return stack.map(({ base, q }) => (q === 1 ? base : q === 2 ? `${base}2` : `${base}'`));
}

/**
 * Convert Cubie[] into 6x9 sticker grid (FaceName -> 9 ColorCodes in reading order:
 * top-left to bottom-right when looking directly at that face).
 */
export function cubiesToFacelets(cubies: Cubie[]): Record<FaceName, ColorCode[]> {
  const map = new Map<string, Cubie>();
  for (const c of cubies) {
    map.set(`${c.pos[0]},${c.pos[1]},${c.pos[2]}`, c);
  }
  const get = (x: number, y: number, z: number, f: FaceName): ColorCode =>
    map.get(`${x},${y},${z}`)?.stickers[f] ?? 'W';

  const U: ColorCode[] = [];
  for (const z of [-1, 0, 1]) for (const x of [-1, 0, 1]) U.push(get(x, 1, z, 'U'));

  const R: ColorCode[] = [];
  for (const y of [1, 0, -1]) for (const z of [1, 0, -1]) R.push(get(1, y, z, 'R'));

  const F: ColorCode[] = [];
  for (const y of [1, 0, -1]) for (const x of [-1, 0, 1]) F.push(get(x, y, 1, 'F'));

  const D: ColorCode[] = [];
  for (const z of [1, 0, -1]) for (const x of [-1, 0, 1]) D.push(get(x, -1, z, 'D'));

  const L: ColorCode[] = [];
  for (const y of [1, 0, -1]) for (const z of [-1, 0, 1]) L.push(get(-1, y, z, 'L'));

  const B: ColorCode[] = [];
  for (const y of [1, 0, -1]) for (const x of [1, 0, -1]) B.push(get(x, y, -1, 'B'));

  return { U, R, F, D, L, B };
}

/**
 * Update Cubie[] from a 6x9 facelets map (preserving center-based colors).
 */
export function faceletsToCubies(facelets: Record<FaceName, ColorCode[]>): Cubie[] {
  const cubies = createSolvedCube('white-top');
  const map = new Map<string, Cubie>();
  for (const c of cubies) {
    map.set(`${c.pos[0]},${c.pos[1]},${c.pos[2]}`, c);
  }
  const set = (x: number, y: number, z: number, f: FaceName, color: ColorCode) => {
    const c = map.get(`${x},${y},${z}`);
    if (c) c.stickers[f] = color;
  };

  let i = 0;
  for (const z of [-1, 0, 1]) for (const x of [-1, 0, 1]) set(x, 1, z, 'U', facelets.U[i++]);
  i = 0;
  for (const y of [1, 0, -1]) for (const z of [1, 0, -1]) set(1, y, z, 'R', facelets.R[i++]);
  i = 0;
  for (const y of [1, 0, -1]) for (const x of [-1, 0, 1]) set(x, y, 1, 'F', facelets.F[i++]);
  i = 0;
  for (const z of [1, 0, -1]) for (const x of [-1, 0, 1]) set(x, -1, z, 'D', facelets.D[i++]);
  i = 0;
  for (const y of [1, 0, -1]) for (const z of [-1, 0, 1]) set(-1, y, z, 'L', facelets.L[i++]);
  i = 0;
  for (const y of [1, 0, -1]) for (const x of [1, 0, -1]) set(x, y, -1, 'B', facelets.B[i++]);

  return cubies;
}

/**
 * Convert Cubie[] into 54-char Kociemba facelet string (U R F D L B order)
 * using the current center colors to map ColorCode -> FaceName.
 */
export function cubiesToKociembaString(cubies: Cubie[]): string {
  const facelets = cubiesToFacelets(cubies);
  const colorToFace: Partial<Record<ColorCode, FaceName>> = {
    [facelets.U[4]]: 'U',
    [facelets.R[4]]: 'R',
    [facelets.F[4]]: 'F',
    [facelets.D[4]]: 'D',
    [facelets.L[4]]: 'L',
    [facelets.B[4]]: 'B',
  };
  const order: FaceName[] = ['U', 'R', 'F', 'D', 'L', 'B'];
  return order
    .map((f) => facelets[f].map((c) => colorToFace[c] ?? 'U').join(''))
    .join('');
}

export function isSolved(cubies: Cubie[]): boolean {
  const facelets = cubiesToFacelets(cubies);
  const faces: FaceName[] = ['U', 'R', 'F', 'D', 'L', 'B'];
  return faces.every((f) => {
    const center = facelets[f][4];
    return facelets[f].every((c) => c === center);
  });
}

/** Generate a standard 20-move WCA-style non-redundant scramble */
export function generateScramble(length = 20): string[] {
  const faces = ['U', 'D', 'R', 'L', 'F', 'B'];
  const axisOf: Record<string, number> = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };
  const mods = ['', "'", '2'];
  const result: string[] = [];

  let prevFace = '';
  let prevPrevFace = '';

  while (result.length < length) {
    const face = faces[Math.floor(Math.random() * faces.length)];
    if (face === prevFace) continue;
    if (prevFace && prevPrevFace && axisOf[face] === axisOf[prevFace] && axisOf[face] === axisOf[prevPrevFace]) {
      continue;
    }
    const mod = mods[Math.floor(Math.random() * mods.length)];
    result.push(`${face}${mod}`);
    prevPrevFace = prevFace;
    prevFace = face;
  }

  return result;
}
