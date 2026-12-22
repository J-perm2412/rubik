import { ColorCode, CrossSolution, Cubie, FaceName, COLOR_NAME_VI } from '../types/cube';
import { applyMoves, cubiesToFacelets } from './cubeState';

/**
 * Fast IDA* Optimal Cross Solver for the D face (bottom cross).
 * Represents only the 4 D-cross edges (positions 0..11, orientation 0..1)
 * using compact integer arrays so depth 6-7 searches run in a few milliseconds.
 */

// 12 edge slots in standard order:
// 0:UF, 1:UR, 2:UB, 3:UL, 4:DF, 5:DR, 6:DB, 7:DL, 8:FR, 9:BR, 10:BL, 11:FL
// Target solved state for the 4 D-cross edges:
// edge 0 (DF) -> pos 4, ori 0
// edge 1 (DR) -> pos 5, ori 0
// edge 2 (DB) -> pos 6, ori 0
// edge 3 (DL) -> pos 7, ori 0

interface EdgeMoveTable {
  perm: number[]; // newPos = perm[oldPos]
  flip: number[]; // newOri = ori ^ flip[oldPos]
}

const BASE_MOVES = ['U', 'D', 'R', 'L', 'F', 'B'] as const;
type BaseFace = (typeof BASE_MOVES)[number];

// Define quarter-turn clockwise permutations & flips for 12 edges
// Orientation convention: U/D moves flip 0; R/L moves flip 0; F/B moves flip 1 on their 4 edges!
function buildBaseMove(cycles: number[], flipMask: boolean): EdgeMoveTable {
  const perm = Array.from({ length: 12 }, (_, i) => i);
  const flip = new Array(12).fill(0);
  // cycles = [a, b, c, d] means a -> b -> c -> d -> a
  for (let i = 0; i < 4; i++) {
    const from = cycles[i];
    const to = cycles[(i + 1) % 4];
    perm[from] = to;
    if (flipMask) flip[from] = 1;
  }
  return { perm, flip };
}

// Verify cycles with our 3D geometry:
// U clockwise (looking from top): UF(0) -> UL(3) -> UB(2) -> UR(1) -> UF(0)
// D clockwise (looking from bottom): DF(4) -> DR(5) -> DB(6) -> DL(7) -> DF(4)
// R clockwise (looking from right): UR(1) -> BR(9) -> DR(5) -> FR(8) -> UR(1)
// L clockwise (looking from left): UL(3) -> FL(11) -> DL(7) -> BL(10) -> UL(3)
// F clockwise (looking from front): UF(0) -> FR(8) -> DF(4) -> FL(11) -> UF(0) (flips!)
// B clockwise (looking from back): UB(2) -> BL(10) -> DB(6) -> BR(9) -> UB(2) (flips!)
const QUARTER_MOVES: Record<BaseFace, EdgeMoveTable> = {
  U: buildBaseMove([0, 3, 2, 1], false),
  D: buildBaseMove([4, 5, 6, 7], false),
  R: buildBaseMove([1, 9, 5, 8], false),
  L: buildBaseMove([3, 11, 7, 10], false),
  F: buildBaseMove([0, 8, 4, 11], true),
  B: buildBaseMove([2, 10, 6, 9], true),
};

function composeMove(a: EdgeMoveTable, b: EdgeMoveTable): EdgeMoveTable {
  const perm = new Array(12);
  const flip = new Array(12);
  for (let i = 0; i < 12; i++) {
    const mid = a.perm[i];
    perm[i] = b.perm[mid];
    flip[i] = a.flip[i] ^ b.flip[mid];
  }
  return { perm, flip };
}

interface CompiledMove {
  name: string;
  faceIdx: number;
  axisIdx: number;
  perm: number[];
  flip: number[];
}

const ALL_MOVES: CompiledMove[] = [];
const FACE_AXIS = [0, 0, 1, 1, 2, 2]; // U/D=0, R/L=1, F/B=2

BASE_MOVES.forEach((face, faceIdx) => {
  const m1 = QUARTER_MOVES[face];
  const m2 = composeMove(m1, m1);
  const m3 = composeMove(m2, m1);
  ALL_MOVES.push({ name: face, faceIdx, axisIdx: FACE_AXIS[faceIdx], ...m1 });
  ALL_MOVES.push({ name: `${face}2`, faceIdx, axisIdx: FACE_AXIS[faceIdx], ...m2 });
  ALL_MOVES.push({ name: `${face}'`, faceIdx, axisIdx: FACE_AXIS[faceIdx], ...m3 });
});

// Precompute 1-edge distance tables for admissible heuristic (max over 4 edges)
// distTable[edgeTargetIdx][pos * 2 + ori] = min moves to place that single edge into target slot (4+edgeTargetIdx, ori 0)
const SINGLE_EDGE_DIST: number[][] = [];

function initSingleEdgeTables() {
  if (SINGLE_EDGE_DIST.length > 0) return;
  for (let t = 0; t < 4; t++) {
    const targetState = (4 + t) * 2;
    const dist = new Array(24).fill(-1);
    dist[targetState] = 0;
    const queue = [targetState];
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const pos = cur >> 1;
      const ori = cur & 1;
      for (const mv of ALL_MOVES) {
        const npos = mv.perm[pos];
        const nori = ori ^ mv.flip[pos];
        const next = (npos << 1) | nori;
        if (dist[next] === -1) {
          dist[next] = dist[cur] + 1;
          queue.push(next);
        }
      }
    }
    SINGLE_EDGE_DIST.push(dist);
  }
}

// Edge facelet positions matching our 12 slots (primary face, primary idx, secondary face, secondary idx)
// Primary facelet matches U/D for U/D edges, and F/B for E-slice edges (matches our flip table!)
const SLOT_FACELETS: [FaceName, number, FaceName, number][] = [
  ['U', 7, 'F', 1], // 0: UF
  ['U', 5, 'R', 1], // 1: UR
  ['U', 1, 'B', 1], // 2: UB
  ['U', 3, 'L', 1], // 3: UL
  ['D', 1, 'F', 7], // 4: DF
  ['D', 5, 'R', 7], // 5: DR
  ['D', 7, 'B', 7], // 6: DB
  ['D', 3, 'L', 7], // 7: DL
  ['F', 5, 'R', 3], // 8: FR
  ['B', 3, 'R', 5], // 9: BR
  ['B', 5, 'L', 3], // 10: BL
  ['F', 3, 'L', 5], // 11: FL
];

function extractDCrossState(cubies: Cubie[]): { pos: number[]; ori: number[] } | null {
  const f = cubiesToFacelets(cubies);
  const dColor = f.D[4];
  const sideColors: ColorCode[] = [f.F[4], f.R[4], f.B[4], f.L[4]];

  const pos = [-1, -1, -1, -1];
  const ori = [0, 0, 0, 0];

  for (let slot = 0; slot < 12; slot++) {
    const [f0, i0, f1, i1] = SLOT_FACELETS[slot];
    const c0 = f[f0][i0];
    const c1 = f[f1][i1];

    for (let e = 0; e < 4; e++) {
      if (c0 === dColor && c1 === sideColors[e]) {
        pos[e] = slot;
        ori[e] = 0;
      } else if (c1 === dColor && c0 === sideColors[e]) {
        pos[e] = slot;
        ori[e] = 1;
      }
    }
  }

  if (pos.some((p) => p === -1)) return null;
  return { pos, ori };
}

/**
 * Solve the D-face Cross optimally (usually 4-7 moves, max depth 8).
 */
export function solveDCross(cubies: Cubie[], maxDepth = 8): string[] {
  initSingleEdgeTables();
  const start = extractDCrossState(cubies);
  if (!start) return [];

  const path: string[] = [];

  function heuristic(p0: number, o0: number, p1: number, o1: number, p2: number, o2: number, p3: number, o3: number): number {
    const d0 = SINGLE_EDGE_DIST[0][(p0 << 1) | o0];
    const d1 = SINGLE_EDGE_DIST[1][(p1 << 1) | o1];
    const d2 = SINGLE_EDGE_DIST[2][(p2 << 1) | o2];
    const d3 = SINGLE_EDGE_DIST[3][(p3 << 1) | o3];
    let h = d0;
    if (d1 > h) h = d1;
    if (d2 > h) h = d2;
    if (d3 > h) h = d3;
    return h;
  }

  function dfs(
    depth: number,
    lastFace: number,
    lastAxis: number,
    p0: number, o0: number,
    p1: number, o1: number,
    p2: number, o2: number,
    p3: number, o3: number
  ): boolean {
    const h = heuristic(p0, o0, p1, o1, p2, o2, p3, o3);
    if (h === 0) return true;
    if (h > depth) return false;

    for (let i = 0; i < ALL_MOVES.length; i++) {
      const mv = ALL_MOVES[i];
      if (mv.faceIdx === lastFace) continue;
      // Avoid redundant commuting opposite-face ordering (e.g., D then U when U then D was searched)
      if (mv.axisIdx === lastAxis && mv.faceIdx < lastFace) continue;

      const np0 = mv.perm[p0], no0 = o0 ^ mv.flip[p0];
      const np1 = mv.perm[p1], no1 = o1 ^ mv.flip[p1];
      const np2 = mv.perm[p2], no2 = o2 ^ mv.flip[p2];
      const np3 = mv.perm[p3], no3 = o3 ^ mv.flip[p3];

      path.push(mv.name);
      if (dfs(depth - 1, mv.faceIdx, mv.axisIdx, np0, no0, np1, no1, np2, no2, np3, no3)) {
        return true;
      }
      path.pop();
    }
    return false;
  }

  for (let limit = 0; limit <= maxDepth; limit++) {
    path.length = 0;
    if (
      dfs(
        limit, -1, -1,
        start.pos[0], start.ori[0],
        start.pos[1], start.ori[1],
        start.pos[2], start.ori[2],
        start.pos[3], start.ori[3]
      )
    ) {
      return [...path];
    }
  }
  return [];
}

/**
 * Solve optimal Cross for all 6 faces (Color Neutral) or specific faces.
 * Returns solutions sorted from shortest to longest!
 */
export function solveColorNeutralCross(cubies: Cubie[]): CrossSolution[] {
  const facelets = cubiesToFacelets(cubies);
  // Rotations to bring each face to D (bottom)
  const faceSetups: { face: FaceName; rot: string[] }[] = [
    { face: 'D', rot: [] },
    { face: 'U', rot: ['z2'] },
    { face: 'F', rot: ["x'"] },
    { face: 'B', rot: ['x'] },
    { face: 'R', rot: ['z'] },
    { face: 'L', rot: ["z'"] },
  ];

  const results: CrossSolution[] = faceSetups.map(({ face, rot }) => {
    const oriented = rot.length > 0 ? applyMoves(cubies, rot) : cubies;
    const moves = solveDCross(oriented, 8);
    const color = facelets[face][4];
    return {
      face,
      faceLabel: `Cross ${COLOR_NAME_VI[color]} (mặt ${face})`,
      color,
      moves,
      setupRotations: rot,
      length: moves.length,
    };
  });

  return results.sort((a, b) => a.length - b.length);
}
