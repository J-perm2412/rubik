import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Shuffle,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Eye,
  Paintbrush,
  Wand2,
} from 'lucide-react';
import { ColorCode, Cubie, FaceName, MaskMode, SolveResult } from '../types/cube';
import {
  applyMove,
  applyMoves,
  createSolvedCube,
  cubiesToFacelets,
  faceletsToCubies,
  generateScramble,
  invertMove,
  isSolved,
  parseAlgorithm,
} from '../engine/cubeState';
import { validateCube } from '../engine/validator';
import { solveGuided, solveOptimal } from '../engine/solver';
import { Cube3D } from './Cube3D';
import { PlaybackBar } from './PlaybackBar';
import { NetEditor2D } from './NetEditor2D';

const MANUAL_MOVES = ['U', "U'", 'R', "R'", 'F', "F'", 'D', "D'", 'L', "L'", 'B', "B'"];

export const SolverTab: React.FC = () => {
  const [baseCubies, setBaseCubies] = useState<Cubie[]>(() => createSolvedCube('white-top'));
  const [displayCubies, setDisplayCubies] = useState<Cubie[]>(() => createSolvedCube('white-top'));
  const [selectedColor, setSelectedColor] = useState<ColorCode>('W');
  const [customInput, setCustomInput] = useState('');
  const [maskMode, setMaskMode] = useState<MaskMode>('full');

  const [solveMethod, setSolveMethod] = useState<'kociemba' | 'beginner' | 'cfop'>('beginner');
  const [solving, setSolving] = useState(false);
  const [solution, setSolution] = useState<SolveResult | null>(null);

  // Playback state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1.1);
  const [activeMove, setActiveMove] = useState<string | null>(null);
  const [animKey, setAnimKey] = useState(0);
  const pendingActionRef = useRef<'forward' | 'backward' | 'manual' | null>(null);

  const facelets = useMemo(() => cubiesToFacelets(displayCubies), [displayCubies]);
  const validation = useMemo(() => validateCube(displayCubies), [displayCubies]);
  const solvedNow = useMemo(() => isSolved(displayCubies), [displayCubies]);

  const stopPlayback = useCallback(() => {
    setIsPlaying(false);
    setActiveMove(null);
    pendingActionRef.current = null;
  }, []);

  const triggerStepForward = useCallback(() => {
    if (!solution || currentIndex >= solution.allMoves.length || activeMove) return;
    pendingActionRef.current = 'forward';
    setActiveMove(solution.allMoves[currentIndex]);
    setAnimKey((k) => k + 1);
  }, [solution, currentIndex, activeMove]);

  const triggerStepBackward = useCallback(() => {
    if (!solution || currentIndex <= 0 || activeMove) return;
    setIsPlaying(false);
    pendingActionRef.current = 'backward';
    setActiveMove(invertMove(solution.allMoves[currentIndex - 1]));
    setAnimKey((k) => k + 1);
  }, [solution, currentIndex, activeMove]);

  const handleMoveComplete = useCallback(() => {
    const mv = activeMove;
    const action = pendingActionRef.current;
    setActiveMove(null);
    pendingActionRef.current = null;
    if (!mv) return;

    if (action === 'forward') {
      setDisplayCubies((prev) => applyMove(prev, mv));
      setCurrentIndex((idx) => {
        const next = idx + 1;
        if (solution && next >= solution.allMoves.length) {
          setIsPlaying(false);
        }
        return next;
      });
    } else if (action === 'backward') {
      setDisplayCubies((prev) => applyMove(prev, mv));
      setCurrentIndex((idx) => Math.max(0, idx - 1));
    } else if (action === 'manual') {
      setDisplayCubies((prev) => {
        const next = applyMove(prev, mv);
        setBaseCubies(next);
        return next;
      });
      setSolution(null);
      setCurrentIndex(0);
    }
  }, [activeMove, solution]);

  // Auto-advance when playing
  useEffect(() => {
    if (!isPlaying || activeMove || !solution) return;
    if (currentIndex >= solution.allMoves.length) {
      setIsPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      triggerStepForward();
    }, 60);
    return () => clearTimeout(timer);
  }, [isPlaying, activeMove, currentIndex, solution, triggerStepForward]);

  const handleManualMove = (mv: string) => {
    if (activeMove) return;
    stopPlayback();
    pendingActionRef.current = 'manual';
    setActiveMove(mv);
    setAnimKey((k) => k + 1);
  };

  const handleScramble = () => {
    stopPlayback();
    const sc = generateScramble(18);
    const scrambled = applyMoves(createSolvedCube('white-top'), sc);
    setBaseCubies(scrambled);
    setDisplayCubies(scrambled);
    setSolution(null);
    setCurrentIndex(0);
    setCustomInput(sc.join(' '));
  };

  const handleResetCube = () => {
    stopPlayback();
    const fresh = createSolvedCube('white-top');
    setBaseCubies(fresh);
    setDisplayCubies(fresh);
    setSolution(null);
    setCurrentIndex(0);
    setCustomInput('');
  };

  const handleApplyCustom = () => {
    const moves = parseAlgorithm(customInput);
    if (moves.length === 0) return;
    stopPlayback();
    const next = applyMoves(createSolvedCube('white-top'), moves);
    setBaseCubies(next);
    setDisplayCubies(next);
    setSolution(null);
    setCurrentIndex(0);
  };

  const handlePaintSticker = (face: FaceName, idx: number) => {
    if (idx === 4) return;
    stopPlayback();
    const nextFacelets = {
      ...facelets,
      [face]: facelets[face].map((c, i) => (i === idx ? selectedColor : c)),
    };
    const nextCubies = faceletsToCubies(nextFacelets);
    setBaseCubies(nextCubies);
    setDisplayCubies(nextCubies);
    setSolution(null);
    setCurrentIndex(0);
  };

  const handleSolve = async () => {
    if (!validation.valid) return;
    stopPlayback();
    setSolving(true);
    try {
      const startState = displayCubies;
      setBaseCubies(startState);
      const res =
        solveMethod === 'kociemba'
          ? await solveOptimal(startState)
          : await solveGuided(startState, solveMethod);
      setSolution(res);
      setCurrentIndex(0);
    } finally {
      setSolving(false);
    }
  };

  const handlePlayPause = () => {
    if (!solution || solution.allMoves.length === 0) return;
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (currentIndex >= solution.allMoves.length) {
        setDisplayCubies(baseCubies);
        setCurrentIndex(0);
      }
      setIsPlaying(true);
    }
  };

  const handleResetPlayback = () => {
    stopPlayback();
    setDisplayCubies(baseCubies);
    setCurrentIndex(0);
  };

  const handleJumpTo = (index: number) => {
    if (!solution) return;
    stopPlayback();
    const clamped = Math.max(0, Math.min(solution.allMoves.length, index));
    setDisplayCubies(applyMoves(baseCubies, solution.allMoves.slice(0, clamped)));
    setCurrentIndex(clamped);
  };

  // Compute which stage is currently active
  const stageRanges = useMemo(() => {
    if (!solution) return [];
    let offset = 0;
    return solution.stages.map((st) => {
      const start = offset;
      const end = offset + st.moves.length;
      offset = end;
      return { ...st, start, end };
    });
  }, [solution]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: 3D Cube + Controls */}
      <div className="lg:col-span-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleScramble}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium text-slate-100 border border-slate-700 transition cursor-pointer"
            >
              <Shuffle className="w-4 h-4 text-cyan-400" />
              Xáo ngẫu nhiên
            </button>
            <button
              onClick={handleResetCube}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-sm font-medium text-slate-300 border border-slate-800 transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Đặt lại khối
            </button>
          </div>

          {/* Mask selector */}
          <div className="flex items-center gap-1.5 text-xs bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
            <Eye className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-slate-400">Hiển thị:</span>
            <select
              value={maskMode}
              onChange={(e) => setMaskMode(e.target.value as MaskMode)}
              className="bg-transparent text-cyan-300 font-medium outline-none cursor-pointer"
            >
              <option value="full" className="bg-slate-900">Đầy đủ 6 mặt</option>
              <option value="cross" className="bg-slate-900">Chỉ hiện Cross</option>
              <option value="f2l" className="bg-slate-900">Mặt nạ F2L</option>
              <option value="oll" className="bg-slate-900">Mặt nạ OLL</option>
              <option value="pll" className="bg-slate-900">Mặt nạ PLL</option>
            </select>
          </div>
        </div>

        <Cube3D
          cubies={displayCubies}
          activeMove={activeMove}
          animKey={animKey}
          speed={speed}
          maskMode={maskMode}
          onMoveComplete={handleMoveComplete}
        />

        {/* Playback bar when a solution exists */}
        {solution && (
          <PlaybackBar
            moves={solution.allMoves}
            currentIndex={currentIndex}
            isPlaying={isPlaying}
            speed={speed}
            onPlayPause={handlePlayPause}
            onStepForward={triggerStepForward}
            onStepBackward={triggerStepBackward}
            onReset={handleResetPlayback}
            onJumpTo={handleJumpTo}
            onSpeedChange={setSpeed}
          />
        )}

        {/* Quick manual turns */}
        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Xoay thử trực tiếp trên khối 3D:</span>
            {solvedNow && (
              <span className="text-xs font-medium text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Đã hoàn chỉnh
              </span>
            )}
          </div>
          <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
            {MANUAL_MOVES.map((m) => (
              <button
                key={m}
                onClick={() => handleManualMove(m)}
                className="py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 font-mono text-xs font-semibold text-slate-200 transition cursor-pointer"
              >
                {m}
              </button>
            ))}
          </div>
          <div className="flex gap-2 pt-1">
            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="Hoặc dán chuỗi scramble (vd: R U R' U' F2 D' L)..."
              className="flex-1 rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs font-mono text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60"
            />
            <button
              onClick={handleApplyCustom}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition cursor-pointer"
            >
              Áp dụng
            </button>
          </div>
        </div>
      </div>

      {/* Right: Method Picker + Solution Breakdown + 2D Color Input */}
      <div className="lg:col-span-5 space-y-4">
        {/* Solve panel */}
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-cyan-400" />
              Bộ Giải Rubik 3x3 Thông Minh
            </h2>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                validation.valid
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
              }`}
            >
              {validation.valid ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Hợp lệ
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3.5 h-3.5" /> Lỗi trạng thái
                </>
              )}
            </span>
          </div>

          {!validation.valid && (
            <div className="rounded-xl bg-rose-950/50 border border-rose-500/40 p-3 space-y-1">
              <p className="text-xs font-semibold text-rose-300">Phát hiện lỗi nhập màu / lắp sai viên:</p>
              <ul className="list-disc list-inside text-xs text-rose-200/90 space-y-0.5">
                {validation.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Method chooser */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'beginner', label: 'Người mới', desc: 'Từng tầng dễ hiểu' },
                { id: 'cfop', label: 'CFOP', desc: 'Cross-F2L-OLL-PLL' },
                { id: 'kociemba', label: 'Tối ưu nhất', desc: '~20 nước (Kociemba)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => setSolveMethod(opt.id)}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  solveMethod === opt.id
                    ? 'bg-cyan-500/15 border-cyan-400/70 text-white'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <div className="text-xs font-semibold">{opt.label}</div>
                <div className="text-[10px] opacity-80 mt-0.5">{opt.desc}</div>
              </button>
            ))}
          </div>

          <button
            onClick={handleSolve}
            disabled={!validation.valid || solving}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 disabled:opacity-40 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 transition cursor-pointer"
          >
            {solving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang tính toán lời giải...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Tính Lời Giải & Minh Họa 3D
              </>
            )}
          </button>

          {/* Stage-by-stage breakdown */}
          {solution && (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1 pt-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Tổng số bước: <strong className="text-cyan-300">{solution.moveCount}</strong></span>
                <span>Bấm vào từng giai đoạn để nhảy tới</span>
              </div>
              {stageRanges.map((st, idx) => {
                const isActive = currentIndex >= st.start && currentIndex < st.end;
                const isFinished = currentIndex >= st.end && st.moves.length > 0;
                return (
                  <div
                    key={idx}
                    onClick={() => handleJumpTo(st.start)}
                    className={`rounded-xl p-3 border transition cursor-pointer ${
                      isActive
                        ? 'bg-cyan-500/10 border-cyan-400/60'
                        : isFinished
                        ? 'bg-emerald-950/20 border-emerald-800/50'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">{st.name}</span>
                      <span className="font-mono text-[11px] text-cyan-300 shrink-0">
                        {st.moves.length} bước
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{st.explanation}</p>
                    {st.moves.length > 0 && (
                      <div className="mt-2 font-mono text-[11px] text-slate-300 bg-slate-900/90 rounded-lg px-2.5 py-1.5 break-words">
                        {st.moves.join(' ')}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 2D Net Painter */}
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Paintbrush className="w-4 h-4 text-amber-400" />
              Nhập màu từ khối Rubik thực tế
            </h3>
            <span className="text-[11px] text-slate-500">6 tâm cố định</span>
          </div>
          <div className="flex justify-center overflow-x-auto py-1">
            <NetEditor2D
              facelets={facelets}
              selectedColor={selectedColor}
              onSelectColor={setSelectedColor}
              onPaintSticker={handlePaintSticker}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
