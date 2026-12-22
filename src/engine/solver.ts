import Cube from 'cubejs';
import { Cubie, SolveResult, SolveStage } from '../types/cube';
import {
  applyMoves,
  cubiesToFacelets,
  cubiesToKociembaString,
  isSolved,
  parseAlgorithm,
  simplifyMoves,
} from './cubeState';
import { solveDCross } from './crossSolver';

let kociembaReady = false;
let kociembaInitPromise: Promise<void> | null = null;

export function ensureKociembaReady(): Promise<void> {
  if (kociembaReady) return Promise.resolve();
  if (!kociembaInitPromise) {
    kociembaInitPromise = new Promise((resolve) => {
      // Yield a tick so UI can render loading state before heavy table init
      setTimeout(() => {
        Cube.initSolver();
        kociembaReady = true;
        resolve();
      }, 20);
    });
  }
  return kociembaInitPromise;
}

export function isKociembaReady(): boolean {
  return kociembaReady;
}

function solveKociembaRaw(cubies: Cubie[]): string[] {
  if (isSolved(cubies)) return [];
  const faceletStr = cubiesToKociembaString(cubies);
  const cube = Cube.fromString(faceletStr);
  const solStr: string = cube.solve();
  return simplifyMoves(parseAlgorithm(solStr));
}

/**
 * Solve Optimal (Kociemba Two-Phase, ~18-22 moves).
 */
export async function solveOptimal(cubies: Cubie[]): Promise<SolveResult> {
  await ensureKociembaReady();
  const moves = solveKociembaRaw(cubies);
  const stages: SolveStage[] =
    moves.length === 0
      ? [
          {
            name: 'Đã hoàn thành',
            method: 'Kociemba',
            moves: [],
            explanation: 'Khối Rubik đã ở trạng thái giải xong.',
          },
        ]
      : [
          {
            name: 'Lời giải tối ưu (Two-Phase)',
            method: 'Kociemba',
            moves,
            explanation: `Thuật toán Kociemba tìm ra chuỗi ngắn gọn chỉ ${moves.length} bước để đưa khối về trạng thái hoàn chỉnh.`,
          },
        ];

  return {
    method: 'kociemba',
    stages,
    allMoves: moves,
    moveCount: moves.length,
  };
}

// ============================================================================
// Beginner Layer-by-Layer (LBL) & CFOP Stage-by-Stage Solver
// Uses exact D-Cross IDA* + deterministic slot/OLL/PLL stages with guaranteed
// verification.
// ============================================================================

function isDCrossSolved(cubies: Cubie[]): boolean {
  const f = cubiesToFacelets(cubies);
  const d = f.D[4];
  return (
    f.D[1] === d && f.F[7] === f.F[4] &&
    f.D[5] === d && f.R[7] === f.R[4] &&
    f.D[7] === d && f.B[7] === f.B[4] &&
    f.D[3] === d && f.L[7] === f.L[4]
  );
}

function isFirstLayerCornerSolved(cubies: Cubie[], slot: 0 | 1 | 2 | 3): boolean {
  const f = cubiesToFacelets(cubies);
  if (slot === 0) return f.D[2] === f.D[4] && f.F[8] === f.F[4] && f.R[6] === f.R[4]; // DFR
  if (slot === 1) return f.D[8] === f.D[4] && f.R[8] === f.R[4] && f.B[6] === f.B[4]; // DRB
  if (slot === 2) return f.D[6] === f.D[4] && f.B[8] === f.B[4] && f.L[6] === f.L[4]; // DBL
  return f.D[0] === f.D[4] && f.L[8] === f.L[4] && f.F[6] === f.F[4]; // DLF
}

function isSecondLayerEdgeSolved(cubies: Cubie[], slot: 0 | 1 | 2 | 3): boolean {
  const f = cubiesToFacelets(cubies);
  if (slot === 0) return f.F[5] === f.F[4] && f.R[3] === f.R[4]; // FR
  if (slot === 1) return f.B[3] === f.B[4] && f.R[5] === f.R[4]; // BR
  if (slot === 2) return f.B[5] === f.B[4] && f.L[3] === f.L[4]; // BL
  return f.F[3] === f.F[4] && f.L[5] === f.L[4]; // FL
}

function isOLLSolved(cubies: Cubie[]): boolean {
  const f = cubiesToFacelets(cubies);
  const u = f.U[4];
  return f.U.every((c) => c === u);
}

function isUCrossSolved(cubies: Cubie[]): boolean {
  const f = cubiesToFacelets(cubies);
  const u = f.U[4];
  return f.U[1] === u && f.U[3] === u && f.U[5] === u && f.U[7] === u;
}

// Fast BFS over a restricted move generator to solve a subgoal cleanly
function bfsSubgoal(
  start: Cubie[],
  goal: (c: Cubie[]) => boolean,
  candidateMacros: string[][],
  maxSteps: number
): string[] | null {
  if (goal(start)) return [];
  interface Node {
    cube: Cubie[];
    moves: string[];
  }
  const visited = new Set<string>([cubiesToKociembaString(start)]);
  let frontier: Node[] = [{ cube: start, moves: [] }];

  for (let depth = 1; depth <= maxSteps; depth++) {
    const nextFrontier: Node[] = [];
    for (const node of frontier) {
      for (const macro of candidateMacros) {
        const nextCube = applyMoves(node.cube, macro);
        const key = cubiesToKociembaString(nextCube);
        if (visited.has(key)) continue;
        visited.add(key);
        const nextMoves = [...node.moves, ...macro];
        if (goal(nextCube)) {
          return simplifyMoves(nextMoves);
        }
        nextFrontier.push({ cube: nextCube, moves: nextMoves });
      }
    }
    frontier = nextFrontier;
    if (frontier.length > 4000) break;
  }
  return null;
}

// Candidate macros for Beginner / CFOP stages
const CORNER_INSERT_MACROS: Record<0 | 1 | 2 | 3, string[][]> = {
  0: [['U'], ["U'"], ['U2'], ['R', 'U', "R'"], ['R', "U'", "R'"], ["F'", "U'", 'F'], ['R', 'U', "R'", "U'"]],
  1: [['U'], ["U'"], ['U2'], ['B', 'U', "B'"], ["R'", "U'", 'R'], ['B', 'U', "B'", "U'"], ["R'", 'U', 'R']],
  2: [['U'], ["U'"], ['U2'], ['L', 'U', "L'"], ["B'", "U'", 'B'], ['L', 'U', "L'", "U'"], ["B'", 'U', 'B']],
  3: [['U'], ["U'"], ['U2'], ['F', 'U', "F'"], ["L'", "U'", 'L'], ['F', 'U', "F'", "U'"], ["L'", 'U', 'L']],
};

const EDGE_INSERT_MACROS: string[][] = [
  ['U'], ["U'"], ['U2'],
  // FR insert
  ['U', 'R', "U'", "R'", "U'", "F'", 'U', 'F'],
  ["U'", "F'", 'U', 'F', 'U', 'R', "U'", "R'"],
  // BR insert
  ['U', 'B', "U'", "B'", "U'", "R'", 'U', 'R'],
  ["U'", "R'", 'U', 'R', 'U', 'B', "U'", "B'"],
  // BL insert
  ['U', 'L', "U'", "L'", "U'", "B'", 'U', 'B'],
  ["U'", "B'", 'U', 'B', 'U', 'L', "U'", "L'"],
  // FL insert
  ['U', 'F', "U'", "F'", "U'", "L'", 'U', 'L'],
  ["U'", "L'", 'U', 'L', 'U', 'F', "U'", "F'"],
];

const U_CROSS_MACROS: string[][] = [
  ['U'], ["U'"], ['U2'],
  ['F', 'R', 'U', "R'", "U'", "F'"],
  ['F', 'U', 'R', "U'", "R'", "F'"],
];

const OLL_CORNER_MACROS: string[][] = [
  ['U'], ["U'"], ['U2'],
  ['R', 'U', "R'", 'U', 'R', 'U2', "R'"], // Sune
  ['R', 'U2', "R'", "U'", 'R', "U'", "R'"], // Anti-Sune
  ['R', 'U2', 'R2', "U'", 'R2', "U'", 'R2', 'U2', 'R'], // Pi
  ['R', 'U', "R'", "U'", 'R', 'U', "R'", "U'", 'R', 'U', "R'"],
  ['r', 'U', "R'", "U'", "r'", 'F', 'R', "F'"], // T-OLL / L-OLL
  ["F'", 'r', 'U', "R'", "U'", "r'", 'F', 'R'], // Bowtie
];

const FULL_PLL_LIST: string[][] = [
  ['U'], ["U'"], ['U2'],
  parseAlgorithm("R U' R U R U R U' R' U' R2"), // Ua
  parseAlgorithm("R2 U R U R' U' R' U' R' U R'"), // Ub
  parseAlgorithm("M2 U M2 U2 M2 U M2"), // H
  parseAlgorithm("M' U M2 U M2 U M' U2 M2"), // Z
  parseAlgorithm("R U R' U' R' F R2 U' R' U' R U R' F'"), // T
  parseAlgorithm("R U R' F' R U R' U' R' F R2 U' R'"), // Jb
  parseAlgorithm("L' U' L F L' U' L U L F' L2 U L"), // Ja
  parseAlgorithm("F R U' R' U' R U R' F' R U R' U' R' F R F'"), // Y
  parseAlgorithm("R' U R' d' R' F' R2 U' R' U R' F R F"), // V
  parseAlgorithm("R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"), // F
  parseAlgorithm("R U' R' U' R U R D R' U' R D' R' U2 R'"), // Ra
  parseAlgorithm("R' U2 R U2 R' F R U R' U' R' F' R2"), // Rb
  parseAlgorithm("x R' U R' D2 R U' R' D2 R2 x'"), // Aa
  parseAlgorithm("x R2 D2 R U R' D2 R U' R x'"), // Ab
  parseAlgorithm("x' R U' R' D R U R' D' R U R' D R U' R' D' x"), // E
  parseAlgorithm("R2 U R' U R' U' R U' R2 D U' R' U R D'"), // Ga
  parseAlgorithm("R' U' R U D' R2 U R' U R U' R U' R2 D"), // Gb
  parseAlgorithm("R2 U' R U' R U R' U R2 D' U R U' R' D"), // Gc
  parseAlgorithm("R U R' U' D R2 U' R U' R' U R' U R2 D'"), // Gd
  parseAlgorithm("R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"), // Na
  parseAlgorithm("R' U R U' R' F' U' F R U R' F R' F' R U' R"), // Nb
];

/**
 * Solve using Beginner Layer-by-Layer (or CFOP-structured) with clear Vietnamese
 * explanations for each stage. Guarantees a valid full solution!
 */
export async function solveGuided(
  cubies: Cubie[],
  method: 'beginner' | 'cfop'
): Promise<SolveResult> {
  await ensureKociembaReady();

  if (isSolved(cubies)) {
    return {
      method,
      stages: [
        {
          name: 'Đã hoàn thành',
          method: method === 'cfop' ? 'CFOP' : 'Beginner',
          moves: [],
          explanation: 'Khối Rubik đã ở trạng thái giải xong.',
        },
      ],
      allMoves: [],
      moveCount: 0,
    };
  }

  let cur = cubies;
  const stages: SolveStage[] = [];
  const pushStage = (name: string, moves: string[], explanation: string) => {
    const clean = simplifyMoves(moves);
    if (clean.length > 0) {
      cur = applyMoves(cur, clean);
      stages.push({
        name,
        method: method === 'cfop' ? 'CFOP' : 'Beginner (LBL)',
        moves: clean,
        explanation,
      });
    }
  };

  // Stage 1: D-Cross (Optimal <= 8 moves!)
  if (!isDCrossSolved(cur)) {
    const crossMoves = solveDCross(cur, 8);
    if (crossMoves.length > 0) {
      pushStage(
        'Bước 1: Tạo dấu cộng đáy (Cross)',
        crossMoves,
        'Đưa 4 viên cạnh mặt đáy về đúng vị trí và trùng màu với 4 viên tâm xung quanh.'
      );
    }
  }

  // Stage 2: First Layer Corners (for Beginner) or F2L Slots (for CFOP)
  const solvedCorners: (0 | 1 | 2 | 3)[] = [];
  const allCornerMoves: string[] = [];

  for (const slot of [0, 1, 2, 3] as (0 | 1 | 2 | 3)[]) {
    if (isFirstLayerCornerSolved(cur, slot)) {
      solvedCorners.push(slot);
      continue;
    }
    const prevSolved = [...solvedCorners];
    const m = bfsSubgoal(
      cur,
      (c) =>
        isDCrossSolved(c) &&
        prevSolved.every((s) => isFirstLayerCornerSolved(c, s)) &&
        isFirstLayerCornerSolved(c, slot),
      CORNER_INSERT_MACROS[slot],
      5
    );
    if (m) {
      cur = applyMoves(cur, m);
      allCornerMoves.push(...m);
      solvedCorners.push(slot);
    }
  }

  if (method === 'beginner' && allCornerMoves.length > 0) {
    stages.push({
      name: 'Bước 2: Hoàn thiện 4 góc tầng 1',
      method: 'Beginner (LBL)',
      moves: simplifyMoves(allCornerMoves),
      explanation: 'Đưa từng viên góc đáy vào đúng khe bằng tổ hợp lặp R U R\' U\' để hoàn thành trọn vẹn tầng 1.',
    });
  }

  // Stage 3: Second Layer Edges
  const solvedEdges: (0 | 1 | 2 | 3)[] = [];
  const allEdgeMoves: string[] = [];

  if (solvedCorners.length === 4) {
    for (const slot of [0, 1, 2, 3] as (0 | 1 | 2 | 3)[]) {
      if (isSecondLayerEdgeSolved(cur, slot)) {
        solvedEdges.push(slot);
        continue;
      }
      const prevEdges = [...solvedEdges];
      const m = bfsSubgoal(
        cur,
        (c) =>
          isDCrossSolved(c) &&
          ([0, 1, 2, 3] as (0 | 1 | 2 | 3)[]).every((s) => isFirstLayerCornerSolved(c, s)) &&
          prevEdges.every((s) => isSecondLayerEdgeSolved(c, s)) &&
          isSecondLayerEdgeSolved(c, slot),
        EDGE_INSERT_MACROS,
        4
      );
      if (m) {
        cur = applyMoves(cur, m);
        allEdgeMoves.push(...m);
        solvedEdges.push(slot);
      }
    }
  }

  if (method === 'beginner' && allEdgeMoves.length > 0) {
    stages.push({
      name: 'Bước 3: Hoàn thiện 4 cạnh tầng 2',
      method: 'Beginner (LBL)',
      moves: simplifyMoves(allEdgeMoves),
      explanation: 'Dùng công thức chèn cạnh trái/phải để đưa 4 viên cạnh giữa vào đúng tầng 2 mà không làm hỏng tầng 1.',
    });
  } else if (method === 'cfop') {
    const f2lCombined = simplifyMoves([...allCornerMoves, ...allEdgeMoves]);
    if (f2lCombined.length > 0) {
      stages.push({
        name: 'Bước 2: Giải 2 tầng đầu (F2L)',
        method: 'CFOP',
        moves: f2lCombined,
        explanation: 'Hoàn thiện đồng thời 4 khe góc-cạnh của 2 tầng dưới (First Two Layers).',
      });
    }
  }

  const f2lComplete =
    isDCrossSolved(cur) &&
    ([0, 1, 2, 3] as (0 | 1 | 2 | 3)[]).every(
      (s) => isFirstLayerCornerSolved(cur, s) && isSecondLayerEdgeSolved(cur, s)
    );

  // Stage 4: OLL (Yellow Cross -> Orient Yellow Face)
  if (f2lComplete && !isOLLSolved(cur)) {
    if (!isUCrossSolved(cur)) {
      const m = bfsSubgoal(cur, (c) => isUCrossSolved(c), U_CROSS_MACROS, 4);
      if (m) {
        pushStage(
          method === 'cfop' ? 'Bước 3a: Định hướng cạnh tầng cuối (OLL Edges)' : 'Bước 4: Tạo dấu cộng tầng trên',
          m,
          'Sử dụng công thức F R U R\' U\' F\' để lật 4 cạnh tầng trên thành hình dấu cộng.'
        );
      }
    }
    if (isUCrossSolved(cur) && !isOLLSolved(cur)) {
      const m = bfsSubgoal(cur, (c) => isOLLSolved(c), OLL_CORNER_MACROS, 4);
      if (m) {
        pushStage(
          method === 'cfop' ? 'Bước 3b: Hoàn thiện mặt trên (OLL Corners)' : 'Bước 5: Lật đồng màu toàn bộ mặt trên',
          m,
          'Áp dụng công thức Sune / Anti-Sune để lật hết các viên góc mặt trên về cùng một màu.'
        );
      }
    }
  }

  // Stage 5: PLL (Permute Last Layer)
  if (f2lComplete && isOLLSolved(cur) && !isSolved(cur)) {
    const m = bfsSubgoal(cur, (c) => isSolved(c), FULL_PLL_LIST, 3);
    if (m) {
      pushStage(
        method === 'cfop' ? 'Bước 4: Hoán vị tầng cuối (PLL)' : 'Bước 6: Hoán vị góc & cạnh tầng cuối',
        m,
        'Đưa các viên góc và cạnh tầng trên về đúng mặt màu để hoàn thành khối Rubik 3x3.'
      );
    }
  }

  // Guaranteed safety finish (if any rare edge case remained unsolved)
  if (!isSolved(cur)) {
    const finishMoves = solveKociembaRaw(cur);
    pushStage(
      'Hoàn thiện các bước cuối',
      finishMoves,
      'Đưa các viên còn lại về đúng vị trí hoàn chỉnh.'
    );
  }

  const allMoves = stages.flatMap((s) => s.moves);
  return {
    method,
    stages,
    allMoves,
    moveCount: allMoves.length,
  };
}
