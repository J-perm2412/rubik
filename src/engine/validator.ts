import { ColorCode, Cubie, FaceName, ValidationResult, COLOR_NAME_VI } from '../types/cube';
import { cubiesToFacelets } from './cubeState';

const FACES: FaceName[] = ['U', 'R', 'F', 'D', 'L', 'B'];

// Corner sticker triplets in (U/D, side1, side2) clockwise order
const CORNER_POSITIONS: [FaceName, number, FaceName, number, FaceName, number][] = [
  ['U', 8, 'R', 0, 'F', 2], // URF
  ['U', 6, 'F', 0, 'L', 2], // UFL
  ['U', 0, 'L', 0, 'B', 2], // ULB
  ['U', 2, 'B', 0, 'R', 2], // UBR
  ['D', 2, 'F', 8, 'R', 6], // DFR
  ['D', 0, 'L', 8, 'F', 6], // DLF
  ['D', 6, 'B', 8, 'L', 6], // DBL
  ['D', 8, 'R', 8, 'B', 6], // DRB
];

// Edge sticker pairs in (U/D or F/B primary, secondary) order
const EDGE_POSITIONS: [FaceName, number, FaceName, number][] = [
  ['U', 5, 'R', 1], // UR
  ['U', 7, 'F', 1], // UF
  ['U', 3, 'L', 1], // UL
  ['U', 1, 'B', 1], // UB
  ['D', 5, 'R', 7], // DR
  ['D', 1, 'F', 7], // DF
  ['D', 3, 'L', 7], // DL
  ['D', 7, 'B', 7], // DB
  ['F', 5, 'R', 3], // FR
  ['F', 3, 'L', 5], // FL
  ['B', 5, 'L', 3], // BL
  ['B', 3, 'R', 5], // BR
];

function countParity(perm: number[]): number {
  let swaps = 0;
  const visited = new Array(perm.length).fill(false);
  for (let i = 0; i < perm.length; i++) {
    if (visited[i]) continue;
    let cycleLen = 0;
    let cur = i;
    while (!visited[cur]) {
      visited[cur] = true;
      cur = perm[cur];
      cycleLen++;
    }
    if (cycleLen > 1) swaps += cycleLen - 1;
  }
  return swaps % 2;
}

export function validateCube(cubies: Cubie[]): ValidationResult {
  const facelets = cubiesToFacelets(cubies);
  const errors: string[] = [];

  // 1. Check 6 unique centers
  const centers: Record<FaceName, ColorCode> = {
    U: facelets.U[4],
    R: facelets.R[4],
    F: facelets.F[4],
    D: facelets.D[4],
    L: facelets.L[4],
    B: facelets.B[4],
  };

  const centerSet = new Set(Object.values(centers));
  if (centerSet.size !== 6) {
    errors.push('6 viên tâm phải có 6 màu khác nhau.');
  }

  // 2. Check color counts (each color must appear exactly 9 times)
  const counts: Record<ColorCode, number> = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 };
  for (const f of FACES) {
    for (const c of facelets[f]) {
      counts[c] = (counts[c] ?? 0) + 1;
    }
  }
  for (const [color, cnt] of Object.entries(counts) as [ColorCode, number][]) {
    if (cnt !== 9) {
      errors.push(`Màu ${COLOR_NAME_VI[color]} hiện có ${cnt} ô (cần đúng 9 ô).`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  // Build reference solved corners & edges from current center colors
  const colorToFace: Record<ColorCode, FaceName> = {
    [centers.U]: 'U',
    [centers.R]: 'R',
    [centers.F]: 'F',
    [centers.D]: 'D',
    [centers.L]: 'L',
    [centers.B]: 'B',
  } as Record<ColorCode, FaceName>;

  const refCorners: [FaceName, FaceName, FaceName][] = [
    ['U', 'R', 'F'],
    ['U', 'F', 'L'],
    ['U', 'L', 'B'],
    ['U', 'B', 'R'],
    ['D', 'F', 'R'],
    ['D', 'L', 'F'],
    ['D', 'B', 'L'],
    ['D', 'R', 'B'],
  ];

  const refEdges: [FaceName, FaceName][] = [
    ['U', 'R'],
    ['U', 'F'],
    ['U', 'L'],
    ['U', 'B'],
    ['D', 'R'],
    ['D', 'F'],
    ['D', 'L'],
    ['D', 'B'],
    ['F', 'R'],
    ['F', 'L'],
    ['B', 'L'],
    ['B', 'R'],
  ];

  // 3. Validate corners + twist parity
  const cornerPerm: number[] = [];
  const seenCorners = new Set<number>();
  let cornerTwistSum = 0;

  for (let i = 0; i < 8; i++) {
    const [f0, i0, f1, i1, f2, i2] = CORNER_POSITIONS[i];
    const cFaces: FaceName[] = [
      colorToFace[facelets[f0][i0]],
      colorToFace[facelets[f1][i1]],
      colorToFace[facelets[f2][i2]],
    ];

    let foundIdx = -1;
    let twist = 0;
    for (let j = 0; j < 8; j++) {
      const ref = refCorners[j];
      for (let ori = 0; ori < 3; ori++) {
        if (
          cFaces[ori] === ref[0] &&
          cFaces[(ori + 1) % 3] === ref[1] &&
          cFaces[(ori + 2) % 3] === ref[2]
        ) {
          foundIdx = j;
          twist = ori;
          break;
        }
      }
      if (foundIdx !== -1) break;
    }

    if (foundIdx === -1) {
      errors.push(`Viên góc tại vị trí ${refCorners[i].join('')} không hợp lệ (sai tổ hợp màu hoặc ngược chiều kim đồng hồ).`);
    } else if (seenCorners.has(foundIdx)) {
      errors.push(`Có viên góc bị trùng lặp (${refCorners[foundIdx].join('')}).`);
    } else {
      seenCorners.add(foundIdx);
      cornerPerm.push(foundIdx);
      cornerTwistSum += twist;
    }
  }

  // 4. Validate edges + flip parity
  const edgePerm: number[] = [];
  const seenEdges = new Set<number>();
  let edgeFlipSum = 0;

  for (let i = 0; i < 12; i++) {
    const [f0, i0, f1, i1] = EDGE_POSITIONS[i];
    const eFaces: [FaceName, FaceName] = [
      colorToFace[facelets[f0][i0]],
      colorToFace[facelets[f1][i1]],
    ];

    let foundIdx = -1;
    let flip = 0;
    for (let j = 0; j < 12; j++) {
      const ref = refEdges[j];
      if (eFaces[0] === ref[0] && eFaces[1] === ref[1]) {
        foundIdx = j;
        flip = 0;
        break;
      }
      if (eFaces[0] === ref[1] && eFaces[1] === ref[0]) {
        foundIdx = j;
        flip = 1;
        break;
      }
    }

    if (foundIdx === -1) {
      errors.push(`Viên cạnh tại vị trí ${refEdges[i].join('')} có cặp màu không tồn tại.`);
    } else if (seenEdges.has(foundIdx)) {
      errors.push(`Có viên cạnh bị trùng lặp (${refEdges[foundIdx].join('')}).`);
    } else {
      seenEdges.add(foundIdx);
      edgePerm.push(foundIdx);
      edgeFlipSum += flip;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  // 5. Orientation & permutation parities
  if (cornerTwistSum % 3 !== 0) {
    errors.push('Lỗi xoắn góc (Corner Twist): Có 1 viên góc bị xoay sai chiều. Hãy kiểm tra lại màu các góc hoặc tháo lắp lại viên góc bị xoắn.');
  }

  if (edgeFlipSum % 2 !== 0) {
    errors.push('Lỗi lật cạnh (Edge Flip): Có 1 viên cạnh bị lật ngược. Hãy kiểm tra lại màu các cạnh.');
  }

  if (countParity(cornerPerm) !== countParity(edgePerm)) {
    errors.push('Lỗi hoán vị chẵn lẻ (Permutation Parity): Có 2 viên bị tráo chỗ cho nhau (không thể giải được nếu không tháo lắp).');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
