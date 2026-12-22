import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Timer,
  Shuffle,
  Trash2,
  TrendingUp,
  Zap,
  Crosshair,
  Play,
  Activity,
  RotateCcw,
} from 'lucide-react';
import { COLOR_HEX, CrossSolution, Cubie, SolveRecord } from '../types/cube';
import {
  applyMove,
  applyMoves,
  createSolvedCube,
  cubiesToFacelets,
  generateScramble,
  invertMove,
  parseAlgorithm,
} from '../engine/cubeState';
import { solveColorNeutralCross } from '../engine/crossSolver';
import {
  analyzeReconstruction,
  computeAverage,
  formatTimeMs,
  getEffectiveTime,
} from '../engine/analyzer';
import { Cube3D } from './Cube3D';
import { NetEditor2D } from './NetEditor2D';
import { PlaybackBar } from './PlaybackBar';

const STORAGE_KEY = 'cubelab3d_solves_v1';

type TimerPhase = 'idle' | 'inspecting' | 'holding' | 'ready' | 'running';

export const SpeedcubeTab: React.FC = () => {
  // Scramble & Cross Optimizer
  const [scramble, setScramble] = useState<string[]>(() => generateScramble(20));
  const scrambledCube = useMemo(
    () => applyMoves(createSolvedCube('white-top'), scramble),
    [scramble]
  );
  const scrambleFacelets = useMemo(() => cubiesToFacelets(scrambledCube), [scrambledCube]);
  const crossSolutions = useMemo(() => solveColorNeutralCross(scrambledCube), [scrambledCube]);

  // Timer state
  const [useInspection, setUseInspection] = useState(true);
  const [phase, setPhase] = useState<TimerPhase>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [inspectionLeft, setInspectionLeft] = useState(15);
  const [records, setRecords] = useState<SolveRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const startTimeRef = useRef<number>(0);
  const holdTimeoutRef = useRef<number | null>(null);
  const inspectionStartRef = useRef<number>(0);
  const inspectionPenaltyRef = useRef<'none' | '+2' | 'DNF'>('none');
  const rafRef = useRef<number | null>(null);

  // 3D Cross / Reconstruction preview state
  const [previewLabel, setPreviewLabel] = useState<string>('Xem trước Scramble hiện tại');
  const [previewBase, setPreviewBase] = useState<Cubie[]>(scrambledCube);
  const [previewDisplay, setPreviewDisplay] = useState<Cubie[]>(scrambledCube);
  const [previewMoves, setPreviewMoves] = useState<string[]>([]);
  const [previewMask, setPreviewMask] = useState<'full' | 'cross'>('full');
  const [previewIndex, setPreviewIndex] = useState(0);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewSpeed, setPreviewSpeed] = useState(1.0);
  const [previewActiveMove, setPreviewActiveMove] = useState<string | null>(null);
  const [previewAnimKey, setPreviewAnimKey] = useState(0);
  const previewDirRef = useRef<'forward' | 'backward' | null>(null);

  // Reconstruction analyzer
  const [reconInput, setReconInput] = useState("D R' F D2 L' U R U' R' y' U' L' U L R U R' U R U2 R' R U R' U' R' F R2 U' R' U' R U R' F'");
  const [reconTime, setReconTime] = useState('14.5');
  const reconStats = useMemo(
    () => analyzeReconstruction(reconInput, parseFloat(reconTime) || undefined),
    [reconInput, reconTime]
  );

  // Persist records
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch {
      // ignore quota errors
    }
  }, [records]);

  // Sync default 3D preview when scramble changes
  useEffect(() => {
    setPreviewPlaying(false);
    setPreviewActiveMove(null);
    setPreviewBase(scrambledCube);
    setPreviewDisplay(scrambledCube);
    setPreviewMoves([]);
    setPreviewMask('full');
    setPreviewIndex(0);
    setPreviewLabel('Xem trước Scramble hiện tại');
  }, [scrambledCube]);

  const newScramble = useCallback(() => {
    setScramble(generateScramble(20));
  }, []);

  // Timer animation loop
  useEffect(() => {
    if (phase === 'running') {
      const tick = () => {
        setElapsedMs(performance.now() - startTimeRef.current);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
      return () => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
      };
    }
    if (phase === 'inspecting' || phase === 'holding' || phase === 'ready') {
      if (!useInspection || inspectionStartRef.current === 0) return;
      const interval = window.setInterval(() => {
        const spent = (performance.now() - inspectionStartRef.current) / 1000;
        const left = Math.ceil(15 - spent);
        setInspectionLeft(left);
        if (spent > 17) {
          inspectionPenaltyRef.current = 'DNF';
        } else if (spent > 15) {
          inspectionPenaltyRef.current = '+2';
        } else {
          inspectionPenaltyRef.current = 'none';
        }
      }, 100);
      return () => clearInterval(interval);
    }
  }, [phase, useInspection]);

  const stopTimerAndSave = useCallback(() => {
    const finalMs = Math.max(10, Math.round(performance.now() - startTimeRef.current));
    setElapsedMs(finalMs);
    setPhase('idle');
    const rec: SolveRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timeMs: finalMs,
      scramble: scramble.join(' '),
      penalty: inspectionPenaltyRef.current,
      timestamp: Date.now(),
    };
    inspectionStartRef.current = 0;
    inspectionPenaltyRef.current = 'none';
    setRecords((prev) => [rec, ...prev]);
    newScramble();
  }, [scramble, newScramble]);

  // Keyboard Spacebar handler (ignore when typing in inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (phase === 'running') {
        e.preventDefault();
        stopTimerAndSave();
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (e.repeat) return;

        if (phase === 'idle' && useInspection) {
          inspectionStartRef.current = performance.now();
          inspectionPenaltyRef.current = 'none';
          setInspectionLeft(15);
          setPhase('inspecting');
          return;
        }

        if (phase === 'idle' || phase === 'inspecting') {
          setPhase('holding');
          holdTimeoutRef.current = window.setTimeout(() => {
            setPhase('ready');
          }, 300);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code !== 'Space') return;
      e.preventDefault();

      if (holdTimeoutRef.current) {
        clearTimeout(holdTimeoutRef.current);
        holdTimeoutRef.current = null;
      }

      if (phase === 'ready') {
        startTimeRef.current = performance.now();
        setElapsedMs(0);
        setPhase('running');
      } else if (phase === 'holding') {
        setPhase(inspectionStartRef.current > 0 ? 'inspecting' : 'idle');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [phase, useInspection, stopTimerAndSave]);

  const handleTimerTap = () => {
    if (phase === 'running') {
      stopTimerAndSave();
    } else if (phase === 'idle' && useInspection) {
      inspectionStartRef.current = performance.now();
      inspectionPenaltyRef.current = 'none';
      setInspectionLeft(15);
      setPhase('inspecting');
    } else {
      startTimeRef.current = performance.now();
      setElapsedMs(0);
      setPhase('running');
    }
  };

  // Stats
  const stats = useMemo(() => {
    const validTimes = records
      .map(getEffectiveTime)
      .filter((t): t is number => t !== null);
    const best = validTimes.length > 0 ? Math.min(...validTimes) : null;
    const mean =
      validTimes.length > 0
        ? validTimes.reduce((a, b) => a + b, 0) / validTimes.length
        : null;
    return {
      best,
      mean,
      ao5: computeAverage(records, 5),
      ao12: computeAverage(records, 12),
      ao50: computeAverage(records, 50),
    };
  }, [records]);

  // 3D Preview animation
  const loadCrossPreview = (sol: CrossSolution) => {
    setPreviewPlaying(false);
    setPreviewActiveMove(null);
    const base =
      sol.setupRotations.length > 0
        ? applyMoves(scrambledCube, sol.setupRotations)
        : scrambledCube;
    setPreviewBase(base);
    setPreviewDisplay(base);
    setPreviewMoves(sol.moves);
    setPreviewMask('cross');
    setPreviewIndex(0);
    setPreviewLabel(`${sol.faceLabel} — Tối ưu ${sol.length} bước`);
    if (sol.moves.length > 0) setPreviewPlaying(true);
  };

  const loadReconPreview = () => {
    const moves = parseAlgorithm(reconInput);
    if (moves.length === 0) return;
    setPreviewPlaying(false);
    setPreviewActiveMove(null);
    const start = applyMoves(createSolvedCube('yellow-top'), moves.slice().reverse().map(invertMove));
    setPreviewBase(start);
    setPreviewDisplay(start);
    setPreviewMoves(moves);
    setPreviewMask('full');
    setPreviewIndex(0);
    setPreviewLabel(`Mô phỏng Reconstruction (${moves.length} bước)`);
    setPreviewPlaying(true);
  };

  const stepPreviewForward = useCallback(() => {
    if (previewActiveMove || previewIndex >= previewMoves.length) return;
    previewDirRef.current = 'forward';
    setPreviewActiveMove(previewMoves[previewIndex]);
    setPreviewAnimKey((k) => k + 1);
  }, [previewActiveMove, previewIndex, previewMoves]);

  const stepPreviewBackward = useCallback(() => {
    if (previewActiveMove || previewIndex <= 0) return;
    setPreviewPlaying(false);
    previewDirRef.current = 'backward';
    setPreviewActiveMove(invertMove(previewMoves[previewIndex - 1]));
    setPreviewAnimKey((k) => k + 1);
  }, [previewActiveMove, previewIndex, previewMoves]);

  const handlePreviewMoveComplete = useCallback(() => {
    const mv = previewActiveMove;
    const dir = previewDirRef.current;
    setPreviewActiveMove(null);
    previewDirRef.current = null;
    if (!mv) return;
    if (dir === 'forward') {
      setPreviewDisplay((p) => applyMove(p, mv));
      setPreviewIndex((i) => i + 1);
    } else if (dir === 'backward') {
      setPreviewDisplay((p) => applyMove(p, mv));
      setPreviewIndex((i) => Math.max(0, i - 1));
    }
  }, [previewActiveMove]);

  useEffect(() => {
    if (!previewPlaying || previewActiveMove) return;
    if (previewIndex >= previewMoves.length) {
      setPreviewPlaying(false);
      return;
    }
    const t = setTimeout(() => stepPreviewForward(), 70);
    return () => clearTimeout(t);
  }, [previewPlaying, previewActiveMove, previewIndex, previewMoves.length, stepPreviewForward]);

  const togglePenalty = (id: string, penalty: '+2' | 'DNF') => {
    setRecords((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, penalty: r.penalty === penalty ? 'none' : penalty } : r
      )
    );
  };

  const deleteRecord = (id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
  };

  // Mini SVG sparkline for recent solves
  const chartPoints = useMemo(() => {
    const recent = records
      .slice(0, 20)
      .reverse()
      .map(getEffectiveTime)
      .filter((t): t is number => t !== null);
    if (recent.length < 2) return null;
    const min = Math.min(...recent);
    const max = Math.max(...recent);
    const range = Math.max(100, max - min);
    const w = 320;
    const h = 76;
    const pts = recent
      .map((t, i) => {
        const x = (i / (recent.length - 1)) * (w - 16) + 8;
        const y = h - 10 - ((t - min) / range) * (h - 20);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    return { pts, w, h, min, max };
  }, [records]);

  return (
    <div className="space-y-6">
      {/* Top Row: Scramble + Pro Timer + Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Timer Panel */}
        <div className="lg:col-span-7 rounded-2xl bg-slate-900/80 border border-slate-800 p-5 flex flex-col justify-between gap-4">
          {/* Scramble Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
              <Shuffle className="w-4 h-4" />
              Scramble WCA 3x3
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useInspection}
                  onChange={(e) => setUseInspection(e.target.checked)}
                  className="accent-cyan-400"
                />
                15s Inspection
              </label>
              <button
                onClick={newScramble}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition cursor-pointer"
              >
                Scramble mới
              </button>
            </div>
          </div>

          <div className="text-center font-mono text-base sm:text-lg font-semibold text-slate-100 tracking-wide bg-slate-950/70 border border-slate-800/80 rounded-xl px-4 py-3">
            {scramble.join('  ')}
          </div>

          {/* Interactive Timer Zone */}
          <button
            type="button"
            onClick={handleTimerTap}
            className={`w-full py-10 rounded-2xl border-2 transition flex flex-col items-center justify-center gap-2 cursor-pointer select-none ${
              phase === 'ready'
                ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300'
                : phase === 'holding'
                ? 'bg-rose-500/15 border-rose-400 text-rose-300'
                : phase === 'running'
                ? 'bg-cyan-500/10 border-cyan-500/60 text-white'
                : phase === 'inspecting'
                ? 'bg-amber-500/15 border-amber-400/70 text-amber-300'
                : 'bg-slate-950/80 border-slate-800 hover:border-slate-700 text-white'
            }`}
          >
            <div className="font-mono text-5xl sm:text-6xl font-bold tracking-tight tabular-nums">
              {phase === 'inspecting'
                ? inspectionLeft > 0
                  ? `${inspectionLeft}`
                  : inspectionLeft > -2
                  ? '+2'
                  : 'DNF'
                : formatTimeMs(elapsedMs)}
            </div>
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5" />
              {phase === 'idle' &&
                (useInspection
                  ? 'Nhấn Space (hoặc chạm) để bắt đầu 15s quan sát'
                  : 'Giữ phím Space đến khi xanh rồi thả (hoặc chạm để chạy)')}
              {phase === 'inspecting' && 'Đang quan sát — Giữ phím Space để sẵn sàng xuất phát'}
              {phase === 'holding' && 'Tiếp tục giữ 0.3s...'}
              {phase === 'ready' && 'Sẵn sàng! Thả phím Space để bấm giờ'}
              {phase === 'running' && 'Nhấn phím bất kỳ hoặc chạm để dừng'}
            </div>
          </button>

          {/* Compact 2D scramble preview */}
          <div className="flex items-center justify-between gap-4 pt-1">
            <div className="text-xs text-slate-400 space-y-1">
              <div className="font-semibold text-slate-200">Kiểm tra xáo đúng (Trắng trên, Xanh lá trước)</div>
              <div>Đối chiếu nhanh 6 mặt trước khi bấm giờ.</div>
            </div>
            <NetEditor2D
              facelets={scrambleFacelets}
              selectedColor="W"
              onSelectColor={() => {}}
              onPaintSticker={() => {}}
              readOnly
              compact
            />
          </div>
        </div>

        {/* Stats & History Panel */}
        <div className="lg:col-span-5 rounded-2xl bg-slate-900/80 border border-slate-800 p-4 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              Thống kê Speedcubing ({records.length} lượt)
            </h3>
            {records.length > 0 && (
              <button
                onClick={() => setRecords([])}
                className="text-xs text-slate-500 hover:text-rose-400 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Xóa session
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
            {[
              { label: 'Best Single', val: formatTimeMs(stats.best), accent: 'text-emerald-400' },
              { label: 'Ao5 (TB 5)', val: formatTimeMs(stats.ao5), accent: 'text-cyan-300' },
              { label: 'Ao12 (TB 12)', val: formatTimeMs(stats.ao12), accent: 'text-blue-300' },
              { label: 'Mean (Tổng TB)', val: formatTimeMs(stats.mean), accent: 'text-slate-200' },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-xl bg-slate-950/80 border border-slate-800 p-3"
              >
                <div className="text-[11px] text-slate-400">{s.label}</div>
                <div className={`font-mono text-xl font-bold mt-0.5 ${s.accent}`}>{s.val}</div>
              </div>
            ))}
          </div>

          {/* Sparkline trend chart */}
          {chartPoints && (
            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3">
              <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                <span>Biểu đồ 20 lượt gần nhất</span>
                <span>
                  {formatTimeMs(chartPoints.min)}s – {formatTimeMs(chartPoints.max)}s
                </span>
              </div>
              <svg viewBox={`0 0 ${chartPoints.w} ${chartPoints.h}`} className="w-full h-20">
                <polyline
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={chartPoints.pts}
                />
              </svg>
            </div>
          )}

          {/* Solves list */}
          <div className="flex-1 max-h-56 overflow-y-auto space-y-1.5 pr-1">
            {records.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500">
                Chưa có lượt giải nào. Hãy bấm giờ lượt đầu tiên!
              </div>
            ) : (
              records.map((rec, i) => {
                const eff = getEffectiveTime(rec);
                return (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/70 border border-slate-800/80 px-3 py-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-slate-500 font-mono w-6">#{records.length - i}</span>
                      <span className="font-mono font-bold text-slate-100">
                        {rec.penalty === 'DNF'
                          ? 'DNF'
                          : `${formatTimeMs(eff)}${rec.penalty === '+2' ? '+' : ''}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => togglePenalty(rec.id, '+2')}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                          rec.penalty === '+2'
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        +2
                      </button>
                      <button
                        onClick={() => togglePenalty(rec.id, 'DNF')}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                          rec.penalty === 'DNF'
                            ? 'bg-rose-500 text-white'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        DNF
                      </button>
                      <button
                        onClick={() => deleteRecord(rec.id)}
                        className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                        title="Xóa lượt này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Color Neutral Cross Optimizer + 3D Preview + Reconstruction Analyzer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Cross Optimizer & Reconstruction Analyzer */}
        <div className="lg:col-span-6 space-y-5">
          {/* Optimal Cross Solver */}
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Crosshair className="w-4 h-4 text-emerald-400" />
                Tính Cross Tối Ưu (Color Neutral — 6 màu)
              </h3>
              <span className="text-[11px] text-slate-400">Từ scramble hiện tại</span>
            </div>
            <p className="text-xs text-slate-400">
              Hệ thống tự động tìm lời giải Cross ngắn nhất (≤ 8 bước) cho cả 6 mặt để bạn luyện kỹ năng nhìn trước (Inspection).
            </p>
            <div className="space-y-2">
              {crossSolutions.map((sol, idx) => (
                <div
                  key={sol.face}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2.5 border ${
                    idx === 0
                      ? 'bg-emerald-500/10 border-emerald-500/40'
                      : 'bg-slate-950/70 border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-4 h-4 rounded-sm border border-white/20 shrink-0"
                      style={{ backgroundColor: COLOR_HEX[sol.color] }}
                    />
                    <div>
                      <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                        {sol.faceLabel}
                        {idx === 0 && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300">
                            Ngắn nhất
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-xs text-cyan-300 mt-0.5">
                        {sol.setupRotations.length > 0 && (
                          <span className="text-slate-500 mr-1.5">[{sol.setupRotations.join(' ')}]</span>
                        )}
                        {sol.moves.length > 0 ? sol.moves.join(' ') : '(Đã xong Cross!)'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-400">{sol.length} bước</span>
                    <button
                      onClick={() => loadCrossPreview(sol)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-xs font-medium text-cyan-300 transition cursor-pointer"
                    >
                      <Play className="w-3 h-3" /> Xem 3D
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Solve Reconstruction Analyzer */}
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-violet-400" />
              Phân tích lượt giải (Solve Reconstruction & TPS)
            </h3>
            <div className="space-y-2">
              <textarea
                rows={2}
                value={reconInput}
                onChange={(e) => setReconInput(e.target.value)}
                placeholder="Dán chuỗi bước giải của bạn (vd: D R' F D2 ...)"
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500/60"
              />
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5">
                  <span className="text-slate-400">Thời gian giải (giây):</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={reconTime}
                    onChange={(e) => setReconTime(e.target.value)}
                    className="w-16 bg-transparent font-mono text-cyan-300 outline-none"
                  />
                </div>
                <button
                  onClick={loadReconPreview}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500 hover:bg-violet-400 text-slate-950 text-xs font-semibold transition cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" /> Mô phỏng 3D chuỗi này
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
                <div className="text-[10px] text-slate-500">Số bước HTM</div>
                <div className="font-mono text-base font-bold text-white">{reconStats.htmMoves}</div>
              </div>
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
                <div className="text-[10px] text-slate-500">Xoay khối (x/y/z)</div>
                <div className="font-mono text-base font-bold text-amber-300">{reconStats.rotations}</div>
              </div>
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
                <div className="text-[10px] text-slate-500">Tốc độ (TPS)</div>
                <div className="font-mono text-base font-bold text-cyan-300">
                  {reconStats.tps ?? '—'}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
                <div className="text-[10px] text-slate-500">Triggers</div>
                <div className="font-mono text-base font-bold text-emerald-300">
                  {reconStats.triggersFound.length}
                </div>
              </div>
            </div>

            {reconStats.tips.length > 0 && (
              <div className="space-y-1 rounded-xl bg-slate-950/70 border border-slate-800 p-3 text-xs text-slate-300">
                <div className="font-semibold text-violet-300 mb-1">Nhận xét & Đề xuất cải thiện:</div>
                {reconStats.tips.map((tip, i) => (
                  <div key={i}>• {tip}</div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: 3D Preview for Cross / Reconstruction */}
        <div className="lg:col-span-6 space-y-4">
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">{previewLabel}</h3>
              <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-800 text-cyan-300">
                {previewMask === 'cross' ? 'Mặt nạ Cross' : 'Đầy đủ 6 mặt'}
              </span>
            </div>

            <Cube3D
              cubies={previewDisplay}
              activeMove={previewActiveMove}
              animKey={previewAnimKey}
              speed={previewSpeed}
              maskMode={previewMask}
              onMoveComplete={handlePreviewMoveComplete}
              height="h-[360px]"
            />

            {previewMoves.length > 0 && (
              <PlaybackBar
                moves={previewMoves}
                currentIndex={previewIndex}
                isPlaying={previewPlaying}
                speed={previewSpeed}
                onPlayPause={() => {
                  if (previewPlaying) {
                    setPreviewPlaying(false);
                  } else {
                    if (previewIndex >= previewMoves.length) {
                      setPreviewDisplay(previewBase);
                      setPreviewIndex(0);
                    }
                    setPreviewPlaying(true);
                  }
                }}
                onStepForward={stepPreviewForward}
                onStepBackward={stepPreviewBackward}
                onReset={() => {
                  setPreviewPlaying(false);
                  setPreviewActiveMove(null);
                  setPreviewDisplay(previewBase);
                  setPreviewIndex(0);
                }}
                onJumpTo={(idx) => {
                  setPreviewPlaying(false);
                  setPreviewActiveMove(null);
                  const c = Math.max(0, Math.min(previewMoves.length, idx));
                  setPreviewDisplay(applyMoves(previewBase, previewMoves.slice(0, c)));
                  setPreviewIndex(c);
                }}
                onSpeedChange={setPreviewSpeed}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
