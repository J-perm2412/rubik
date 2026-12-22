import { SolveRecord, TriggerSpan } from '../types/cube';
import { parseAlgorithm } from './cubeState';

interface TriggerPattern {
  name: string;
  moves: string[];
  color: string;
}

const KNOWN_TRIGGERS: TriggerPattern[] = [
  { name: 'Sune', moves: ['R', 'U', "R'", 'U', 'R', 'U2', "R'"], color: '#f59e0b' },
  { name: 'Anti-Sune', moves: ['R', 'U2', "R'", "U'", 'R', "U'", "R'"], color: '#f97316' },
  { name: 'Sexy Move', moves: ['R', 'U', "R'", "U'"], color: '#22d3ee' },
  { name: 'Reverse Sexy', moves: ['U', 'R', "U'", "R'"], color: '#38bdf8' },
  { name: 'Left Sexy', moves: ["L'", "U'", 'L', 'U'], color: '#818cf8' },
  { name: 'Sledgehammer', moves: ["R'", 'F', 'R', "F'"], color: '#f43f5e' },
  { name: 'Hedgeslammer', moves: ['F', "R'", "F'", 'R'], color: '#fb7185' },
  { name: 'Fat Sexy', moves: ['r', 'U', "R'", "U'"], color: '#2dd4bf' },
  { name: 'Insert R', moves: ['R', 'U', "R'"], color: '#34d399' },
  { name: 'Insert L', moves: ["L'", "U'", 'L'], color: '#a78bfa' },
];

/** Detect well-known fingertrick triggers inside a move list for visual chunking */
export function detectTriggers(moves: string[]): TriggerSpan[] {
  const spans: TriggerSpan[] = [];
  let i = 0;
  while (i < moves.length) {
    let matched = false;
    for (const pat of KNOWN_TRIGGERS) {
      if (i + pat.moves.length <= moves.length) {
        let ok = true;
        for (let k = 0; k < pat.moves.length; k++) {
          if (moves[i + k] !== pat.moves[k]) {
            ok = false;
            break;
          }
        }
        if (ok) {
          spans.push({
            name: pat.name,
            start: i,
            end: i + pat.moves.length - 1,
            color: pat.color,
          });
          i += pat.moves.length;
          matched = true;
          break;
        }
      }
    }
    if (!matched) i++;
  }
  return spans;
}

export function getEffectiveTime(record: SolveRecord): number | null {
  if (record.penalty === 'DNF') return null;
  return record.penalty === '+2' ? record.timeMs + 2000 : record.timeMs;
}

/** WCA-style trimmed average (drops best & worst 5% rounded up, at least 1 each) */
export function computeAverage(records: SolveRecord[], size: number): number | null {
  if (records.length < size) return null;
  const slice = records.slice(0, size);
  const times = slice.map(getEffectiveTime);
  const dnfCount = times.filter((t) => t === null).length;
  const trim = Math.max(1, Math.ceil(size * 0.05));
  if (dnfCount > trim) return null; // DNF average

  const numeric = times.map((t) => (t === null ? Infinity : t)).sort((a, b) => a - b);
  const trimmed = numeric.slice(trim, size - trim);
  const sum = trimmed.reduce((acc, v) => acc + v, 0);
  return sum / trimmed.length;
}

export function formatTimeMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  const totalSeconds = ms / 1000;
  if (totalSeconds >= 60) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = (totalSeconds % 60).toFixed(2).padStart(5, '0');
    return `${mins}:${secs}`;
  }
  return totalSeconds.toFixed(2);
}

export interface ReconstructionStats {
  totalMoves: number;
  htmMoves: number; // Half Turn Metric (excluding rotations)
  rotations: number;
  sliceMoves: number;
  wideMoves: number;
  tps: number | null;
  triggersFound: string[];
  tips: string[];
}

export function analyzeReconstruction(algText: string, solveTimeSec?: number): ReconstructionStats {
  const moves = parseAlgorithm(algText);
  let rotations = 0;
  let sliceMoves = 0;
  let wideMoves = 0;
  let htmMoves = 0;

  for (const m of moves) {
    const base = m[0];
    if ('xyz'.includes(base)) {
      rotations++;
    } else {
      htmMoves++;
      if ('MES'.includes(base)) sliceMoves++;
      if ('urfdlb'.includes(base)) wideMoves++;
    }
  }

  const triggers = detectTriggers(moves);
  const tps = solveTimeSec && solveTimeSec > 0 ? Number((htmMoves / solveTimeSec).toFixed(2)) : null;

  const tips: string[] = [];
  if (rotations > 4) {
    tips.push(`Bạn xoay cả khối (x/y/z) ${rotations} lần — nên luyện giải cặp F2L ở khe sau (back-slotting) để giảm xuống ≤ 3 lần.`);
  } else if (rotations <= 2 && htmMoves >= 30) {
    tips.push('Số lần xoay khối rất tối ưu! Khả năng kiểm soát góc nhìn (lookahead) tốt.');
  }

  if (htmMoves > 65) {
    tips.push(`Tổng số bước (${htmMoves} HTM) còn hơi dài cho CFOP (mục tiêu chuẩn là 50–60 bước). Hãy tối ưu Cross ≤ 8 bước và các cặp F2L ≤ 8 bước/cặp.`);
  } else if (htmMoves > 0 && htmMoves <= 58) {
    tips.push(`Hiệu suất số bước (${htmMoves} HTM) đạt mức Speedcuber tốt!`);
  }

  if (tps !== null) {
    if (tps < 3) {
      tips.push(`TPS hiện tại là ${tps} bước/giây — tập giảm thời gian dừng (pause) giữa các cặp F2L sẽ tăng tốc độ nhanh hơn là xoay tay nhanh.`);
    } else if (tps >= 5) {
      tips.push(`Tốc độ tay (${tps} TPS) rất ấn tượng!`);
    }
  }

  return {
    totalMoves: moves.length,
    htmMoves,
    rotations,
    sliceMoves,
    wideMoves,
    tps,
    triggersFound: Array.from(new Set(triggers.map((t) => t.name))),
    tips,
  };
}
