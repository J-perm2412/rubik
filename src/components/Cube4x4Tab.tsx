import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Copy,
  Eye,
  Gamepad2,
  Hand,
  Layers,
  Play,
  PlayCircle,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Terminal,
  Wand2,
} from 'lucide-react';
import { Algorithm4x4, Cubie4, MaskMode4, Method4x4Guide, Method4x4Step } from '../types/cube4x4';
import { ALGORITHMS_4X4, METHODS_4X4 } from '../data/cube4x4Data';
import {
  applyMove4x4,
  applyMoves4x4,
  createSolvedCube4x4,
  generateScramble4x4,
  invertMove4x4,
  invertMoves4x4,
  isSolved4x4,
  parseAlgorithm4x4,
} from '../engine/cube4x4';
import { Cube4x4_3D } from './Cube4x4_3D';
import { PlaybackBar } from './PlaybackBar';

type SubView = 'guides' | 'algs' | 'freeplay';
type CategoryFilter = 'ALL' | Algorithm4x4['category'];

const CATEGORIES: { id: CategoryFilter; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'Centers', label: 'Centers' },
  { id: 'Edge Pairing', label: 'Edge Pairing' },
  { id: 'OLL Parity', label: 'OLL Parity' },
  { id: 'PLL Parity', label: 'PLL Parity' },
  { id: 'Yau / Hoya', label: 'Yau / Hoya' },
];

const MASK_OPTIONS: { value: MaskMode4 | 'auto'; label: string }[] = [
  { value: 'auto', label: 'Tự động' },
  { value: 'full', label: 'Đầy đủ' },
  { value: 'centers', label: 'Chỉ tâm 2×2' },
  { value: 'edges', label: 'Ghép cạnh' },
  { value: 'oll-parity', label: 'OLL Parity' },
  { value: 'pll-parity', label: 'PLL Parity' },
];

const OUTER_MOVES = ['U', 'R', 'F', 'D', 'L', 'B'];
const WIDE_MOVES = ['Uw', 'Rw', 'Fw', 'Dw', 'Lw', 'Bw'];
const INNER_MOVES = ['2U', '2R', '2F', '2D', '2L', '2B'];

const DIFFICULTY_STYLES: Record<Algorithm4x4['difficulty'], string> = {
  'Cơ bản': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  'Trung cấp': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'Nâng cao': 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export const Cube4x4Tab: React.FC = () => {
  const [subView, setSubView] = useState<SubView>('guides');

  // Guides state
  const [selectedMethod, setSelectedMethod] = useState<Method4x4Guide>(METHODS_4X4[0]);
  const [activeStep, setActiveStep] = useState<Method4x4Step>(METHODS_4X4[0].steps[0]);

  // Algorithms state
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [search, setSearch] = useState('');
  const [selectedAlg, setSelectedAlg] = useState<Algorithm4x4>(ALGORITHMS_4X4[0]);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);

  // Freeplay & Scramble state
  const [freeplayBaseCubies, setFreeplayBaseCubies] = useState<Cubie4[]>(() =>
    createSolvedCube4x4('yellow-top')
  );
  const [freeplayMoves, setFreeplayMoves] = useState<string[]>([]);
  const [lastScramble, setLastScramble] = useState<string[]>([]);
  const [copiedScramble, setCopiedScramble] = useState(false);
  const [customInput, setCustomInput] = useState(
    "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'"
  );
  const [customFeedback, setCustomFeedback] = useState<string | null>(null);
  const [freeplayLabel, setFreeplayLabel] = useState('Xoay tự do 4×4');

  // Shared 3D stage & playback state
  const [maskOverride, setMaskOverride] = useState<MaskMode4 | 'auto'>('auto');
  const [showArrow, setShowArrow] = useState(true);
  const [speed, setSpeed] = useState(0.95);
  const [loop, setLoop] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeMove, setActiveMove] = useState<string | null>(null);
  const [animKey, setAnimKey] = useState(0);

  const pendingDirRef = useRef<'forward' | 'backward' | null>(null);
  const manualQueueRef = useRef<string[]>([]);

  // Active algorithm variants
  const algVariants = useMemo(
    () => [selectedAlg.alg, ...(selectedAlg.alternatives ?? [])],
    [selectedAlg]
  );

  // Parsed moves for guides / algs
  const guideMoves = useMemo(() => parseAlgorithm4x4(activeStep.demoAlg), [activeStep]);
  const algMoves = useMemo(
    () => parseAlgorithm4x4(algVariants[selectedVariantIdx] ?? selectedAlg.alg),
    [algVariants, selectedVariantIdx, selectedAlg.alg]
  );

  // Setup cubies for guides / algs
  const guideSetupCubies = useMemo(() => {
    const solved = createSolvedCube4x4('yellow-top');
    return applyMoves4x4(solved, invertMoves4x4(guideMoves));
  }, [guideMoves]);

  const algSetupCubies = useMemo(() => {
    const solved = createSolvedCube4x4('yellow-top');
    return applyMoves4x4(solved, invertMoves4x4(algMoves));
  }, [algMoves]);

  // Unified current sequence & base state
  const activeMoves = useMemo(() => {
    if (subView === 'guides') return guideMoves;
    if (subView === 'algs') return algMoves;
    return freeplayMoves;
  }, [subView, guideMoves, algMoves, freeplayMoves]);

  const activeBaseCubies = useMemo(() => {
    if (subView === 'guides') return guideSetupCubies;
    if (subView === 'algs') return algSetupCubies;
    return freeplayBaseCubies;
  }, [subView, guideSetupCubies, algSetupCubies, freeplayBaseCubies]);

  const effectiveMask: MaskMode4 = useMemo(() => {
    if (maskOverride !== 'auto') return maskOverride;
    if (subView === 'guides') return activeStep.mask;
    if (subView === 'algs') return selectedAlg.mask;
    return 'full';
  }, [maskOverride, subView, activeStep.mask, selectedAlg.mask]);

  const [displayCubies, setDisplayCubies] = useState<Cubie4[]>(guideSetupCubies);
  const autoPlayNextRef = useRef(false);

  // Sync stage when switching subView or changing guide step / algorithm
  useEffect(() => {
    if (subView === 'freeplay') return;
    const shouldPlay = autoPlayNextRef.current;
    autoPlayNextRef.current = false;
    manualQueueRef.current = [];
    pendingDirRef.current = null;
    setActiveMove(null);
    setCurrentIndex(0);
    setDisplayCubies(activeBaseCubies);
    setIsPlaying(shouldPlay);
  }, [subView, activeBaseCubies]);

  const triggerForward = useCallback(() => {
    if (activeMove || currentIndex >= activeMoves.length) return;
    pendingDirRef.current = 'forward';
    setActiveMove(activeMoves[currentIndex]);
    setAnimKey((k) => k + 1);
  }, [activeMove, currentIndex, activeMoves]);

  const triggerBackward = useCallback(() => {
    if (activeMove || currentIndex <= 0) return;
    setIsPlaying(false);
    manualQueueRef.current = [];
    pendingDirRef.current = 'backward';
    setActiveMove(invertMove4x4(activeMoves[currentIndex - 1]));
    setAnimKey((k) => k + 1);
  }, [activeMove, currentIndex, activeMoves]);

  const handleMoveComplete = useCallback(() => {
    const mv = activeMove;
    const dir = pendingDirRef.current;
    setActiveMove(null);
    pendingDirRef.current = null;
    if (!mv) return;

    if (dir === 'forward') {
      setDisplayCubies((prev) => applyMove4x4(prev, mv));
      setCurrentIndex((idx) => idx + 1);
    } else if (dir === 'backward') {
      setDisplayCubies((prev) => applyMove4x4(prev, mv));
      setCurrentIndex((idx) => Math.max(0, idx - 1));
    }

    // Drain manual keypad queue smoothly in freeplay
    if (manualQueueRef.current.length > 0) {
      const nextMv = manualQueueRef.current.shift()!;
      pendingDirRef.current = 'forward';
      setActiveMove(nextMv);
      setAnimKey((k) => k + 1);
    }
  }, [activeMove]);

  // Auto-playback timer
  useEffect(() => {
    if (!isPlaying || activeMove) return;
    if (currentIndex >= activeMoves.length) {
      if (loop && activeMoves.length > 0) {
        const t = setTimeout(() => {
          setDisplayCubies(activeBaseCubies);
          setCurrentIndex(0);
        }, 700);
        return () => clearTimeout(t);
      } else {
        setIsPlaying(false);
        return;
      }
    }
    const t = setTimeout(() => triggerForward(), 80);
    return () => clearTimeout(t);
  }, [isPlaying, activeMove, currentIndex, activeMoves.length, loop, activeBaseCubies, triggerForward]);

  const handlePlayPause = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      manualQueueRef.current = [];
      if (currentIndex >= activeMoves.length) {
        setDisplayCubies(activeBaseCubies);
        setCurrentIndex(0);
      }
      setIsPlaying(true);
    }
  };

  const handleResetPlayback = () => {
    setIsPlaying(false);
    setActiveMove(null);
    pendingDirRef.current = null;
    manualQueueRef.current = [];
    setDisplayCubies(activeBaseCubies);
    setCurrentIndex(0);
  };

  const handleJumpTo = (idx: number) => {
    setIsPlaying(false);
    setActiveMove(null);
    pendingDirRef.current = null;
    manualQueueRef.current = [];
    const clamped = Math.max(0, Math.min(activeMoves.length, idx));
    setDisplayCubies(applyMoves4x4(activeBaseCubies, activeMoves.slice(0, clamped)));
    setCurrentIndex(clamped);
  };

  // Switch sub-view handlers
  const switchToView = (view: SubView) => {
    if (view === subView) return;
    setIsPlaying(false);
    setActiveMove(null);
    pendingDirRef.current = null;
    manualQueueRef.current = [];
    setSubView(view);
    if (view === 'freeplay') {
      const targetCubies = applyMoves4x4(freeplayBaseCubies, freeplayMoves);
      setDisplayCubies(targetCubies);
      setCurrentIndex(freeplayMoves.length);
    }
  };

  // Guides demo click
  const handleTriggerStepDemo = (step: Method4x4Step) => {
    setMaskOverride('auto');
    if (step.title === activeStep.title && step.demoAlg === activeStep.demoAlg) {
      // Replay same step immediately
      setActiveMove(null);
      pendingDirRef.current = null;
      setDisplayCubies(guideSetupCubies);
      setCurrentIndex(0);
      setIsPlaying(true);
    } else {
      autoPlayNextRef.current = true;
      setActiveStep(step);
    }
  };

  // Filtered algorithms
  const filteredAlgs = useMemo(() => {
    return ALGORITHMS_4X4.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.alg.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  const handleSelectAlg = (item: Algorithm4x4) => {
    setSelectedAlg(item);
    setSelectedVariantIdx(0);
  };

  // Freeplay handlers
  const handleManualMove = (token: string) => {
    setIsPlaying(false);
    setCustomFeedback(null);
    setFreeplayLabel('Xoay tự do 4×4');

    setFreeplayMoves((prev) => {
      const baseList =
        activeMove || manualQueueRef.current.length > 0 ? prev : prev.slice(0, currentIndex);
      return [...baseList, token];
    });

    if (activeMove) {
      manualQueueRef.current.push(token);
    } else {
      pendingDirRef.current = 'forward';
      setActiveMove(token);
      setAnimKey((k) => k + 1);
    }
  };

  const handleScramble4x4 = () => {
    setIsPlaying(false);
    setActiveMove(null);
    pendingDirRef.current = null;
    manualQueueRef.current = [];
    setCustomFeedback(null);

    const scr = generateScramble4x4(40);
    const solved = createSolvedCube4x4('yellow-top');
    const scrambled = applyMoves4x4(solved, scr);

    setLastScramble(scr);
    setCopiedScramble(false);
    setFreeplayBaseCubies(scrambled);
    setFreeplayMoves([]);
    setDisplayCubies(scrambled);
    setCurrentIndex(0);
    setFreeplayLabel('Đã tráo WCA 4×4 (40 bước)');
  };

  const handleAnimateLastScramble = () => {
    if (lastScramble.length === 0) return;
    setActiveMove(null);
    pendingDirRef.current = null;
    manualQueueRef.current = [];
    const solved = createSolvedCube4x4('yellow-top');
    setFreeplayBaseCubies(solved);
    setFreeplayMoves(lastScramble);
    setDisplayCubies(solved);
    setCurrentIndex(0);
    setFreeplayLabel('Minh họa Scramble 4×4 (40 bước)');
    setIsPlaying(true);
  };

  const handleCopyScramble = () => {
    if (lastScramble.length === 0) return;
    navigator.clipboard?.writeText(lastScramble.join(' '));
    setCopiedScramble(true);
    setTimeout(() => setCopiedScramble(false), 1800);
  };

  const handleResetFreeplay = () => {
    setIsPlaying(false);
    setActiveMove(null);
    pendingDirRef.current = null;
    manualQueueRef.current = [];
    setCustomFeedback(null);

    const solved = createSolvedCube4x4('yellow-top');
    setLastScramble([]);
    setFreeplayBaseCubies(solved);
    setFreeplayMoves([]);
    setDisplayCubies(solved);
    setCurrentIndex(0);
    setFreeplayLabel('Xoay tự do 4×4');
  };

  const handleRunCustomAlg = (mode: 'setup-and-solve' | 'from-current') => {
    const parsed = parseAlgorithm4x4(customInput);
    if (parsed.length === 0) {
      setCustomFeedback('Không nhận diện được ký hiệu 4×4 hợp lệ. Ví dụ: Rw U2 2R2 Uw2 x');
      return;
    }

    setActiveMove(null);
    pendingDirRef.current = null;
    manualQueueRef.current = [];
    setCustomFeedback(`Đã nạp ${parsed.length} bước hợp lệ.`);

    const base =
      mode === 'setup-and-solve'
        ? applyMoves4x4(createSolvedCube4x4('yellow-top'), invertMoves4x4(parsed))
        : displayCubies;

    setFreeplayBaseCubies(base);
    setFreeplayMoves(parsed);
    setDisplayCubies(base);
    setCurrentIndex(0);
    setFreeplayLabel(
      mode === 'setup-and-solve' ? 'Thử công thức 4×4 (Setup → Giải)' : 'Chạy chuỗi từ trạng thái hiện tại'
    );
    setIsPlaying(true);
  };

  const solvedNow = useMemo(() => isSolved4x4(displayCubies), [displayCubies]);

  // Stage Header Info
  const stageBadge =
    subView === 'guides'
      ? selectedMethod.name
      : subView === 'algs'
      ? selectedAlg.category
      : 'Sandbox 4×4×4';

  const stageTitle =
    subView === 'guides'
      ? activeStep.title
      : subView === 'algs'
      ? selectedAlg.name
      : freeplayLabel;

  return (
    <div className="space-y-5">
      {/* Top Sub-switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl bg-slate-900 border border-slate-800 p-1 gap-1">
          <button
            onClick={() => switchToView('guides')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              subView === 'guides'
                ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Compass className="w-4 h-4" />
            Hướng dẫn Giải (Cơ bản &amp; Nâng cao)
          </button>
          <button
            onClick={() => switchToView('algs')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              subView === 'algs'
                ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
            Công thức 4×4 &amp; Parity 3D ({ALGORITHMS_4X4.length})
          </button>
          <button
            onClick={() => switchToView('freeplay')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              subView === 'freeplay'
                ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            Xoay tự do &amp; Scramble 4×4
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span
            className={`px-2.5 py-1.5 rounded-xl border font-medium ${
              solvedNow
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            {solvedNow ? '✓ Khối 4×4 đã hoàn thành' : 'Khối 4×4 đang ở trạng thái thế/tráo'}
          </span>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Persistent Interactive 3D 4x4 Stage + Mask + PlaybackBar */}
        <div className="lg:col-span-6 space-y-4">
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
            {/* Stage Header */}
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                    {stageBadge}
                  </span>
                  {subView === 'algs' && (
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] border ${
                        DIFFICULTY_STYLES[selectedAlg.difficulty]
                      }`}
                    >
                      {selectedAlg.difficulty}
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-white mt-1">{stageTitle}</h2>
              </div>

              <button
                onClick={() => setShowArrow((s) => !s)}
                className={`text-[11px] px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                  showArrow
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Mũi tên 3D: {showArrow ? 'Bật' : 'Tắt'}
              </button>
            </div>

            {/* Mask Selector Bar */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-950/80 border border-slate-800/90 rounded-xl p-2">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 px-1.5">
                <Eye className="w-3.5 h-3.5 text-cyan-400" />
                <span>Mặt nạ:</span>
              </div>
              {MASK_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setMaskOverride(opt.value)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                    maskOverride === opt.value
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* 3D 4x4 Viewport */}
            <Cube4x4_3D
              cubies={displayCubies}
              activeMove={activeMove}
              animKey={animKey}
              speed={speed}
              maskMode={effectiveMask}
              showArrow={showArrow}
              onMoveComplete={handleMoveComplete}
              height="h-[340px] md:h-[400px]"
            />

            {/* Shared PlaybackBar */}
            <PlaybackBar
              moves={activeMoves}
              currentIndex={currentIndex}
              isPlaying={isPlaying}
              speed={speed}
              loop={loop}
              onPlayPause={handlePlayPause}
              onStepForward={triggerForward}
              onStepBackward={triggerBackward}
              onReset={handleResetPlayback}
              onJumpTo={handleJumpTo}
              onSpeedChange={setSpeed}
              onToggleLoop={() => setLoop((l) => !l)}
            />

            {/* Algorithm Details when in 'algs' view */}
            {subView === 'algs' && (
              <div className="space-y-3 pt-1">
                {algVariants.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-400">Biến thể công thức:</span>
                    {algVariants.map((v, i) => (
                      <button
                        key={i}
                        onClick={() => setSelectedVariantIdx(i)}
                        className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border transition cursor-pointer ${
                          selectedVariantIdx === i
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {i === 0 ? 'Chuẩn' : `Cách ${i + 1}`}: {v}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300 mb-1">
                      <Sparkles className="w-3.5 h-3.5" /> Cách nhận diện (Recognition)
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {selectedAlg.recognition}
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300 mb-1">
                      <Hand className="w-3.5 h-3.5" /> Gợi ý Fingertricks
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {selectedAlg.fingertricks}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-400 bg-slate-950/50 rounded-xl px-3 py-2 border border-slate-800/70">
                  <strong className="text-slate-200">Mô tả:</strong> {selectedAlg.description}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Dynamic Panel for Guides / Algorithms / Freeplay */}
        <div className="lg:col-span-6">
          {/* VIEW 1: GUIDES */}
          {subView === 'guides' && (
            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-4">
              {/* Method selector cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {METHODS_4X4.map((m) => {
                  const active = selectedMethod.id === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => {
                        setSelectedMethod(m);
                        setActiveStep(m.steps[0]);
                      }}
                      className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-cyan-500/15 border-cyan-400 text-white shadow-sm'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold leading-snug">{m.name}</div>
                      <div className="text-[10px] opacity-80 mt-1">{m.avgMoves}</div>
                      <div className="text-[10px] text-cyan-300/90 mt-0.5">{m.level}</div>
                    </button>
                  );
                })}
              </div>

              {/* Method Overview */}
              <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 space-y-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-cyan-400" />
                    {selectedMethod.name}
                  </h3>
                  <p className="text-xs text-cyan-300 mt-0.5">{selectedMethod.subtitle}</p>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{selectedMethod.summary}</p>

                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
                    Cấp độ: <strong className="text-white">{selectedMethod.level}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
                    Số bước TB: <strong className="text-cyan-300">{selectedMethod.avgMoves}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
                    Mục tiêu:{' '}
                    <strong className="text-emerald-300">{selectedMethod.targetTime}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-1">
                  <div className="space-y-1">
                    <div className="font-semibold text-emerald-400">Ưu điểm</div>
                    {selectedMethod.pros.map((p, i) => (
                      <div key={i} className="flex items-start gap-1.5 text-slate-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{p}</span>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <div className="font-semibold text-amber-400">Lưu ý / Hạn chế</div>
                    {selectedMethod.cons.map((c, i) => (
                      <div key={i} className="text-slate-400">
                        • {c}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Step-by-step Cards */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-400">
                  Các giai đoạn giải 4×4 (bấm &quot;Minh họa 3D&quot; để mô phỏng trực tiếp bên trái):
                </div>
                {selectedMethod.steps.map((step, idx) => {
                  const isCurrent =
                    activeStep.title === step.title && activeStep.demoAlg === step.demoAlg;
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl p-3.5 border transition ${
                        isCurrent
                          ? 'bg-cyan-500/10 border-cyan-400/60'
                          : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-white">{step.title}</div>
                          <p className="text-xs text-slate-300 mt-1 leading-relaxed">{step.goal}</p>
                        </div>
                        <button
                          onClick={() => handleTriggerStepDemo(step)}
                          className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition cursor-pointer"
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          Minh họa 3D
                        </button>
                      </div>

                      <div className="mt-2 font-mono text-[11px] text-cyan-300/90 bg-slate-900/90 border border-slate-800/80 rounded-lg px-2.5 py-1.5">
                        {step.demoAlg}
                      </div>

                      <div className="mt-2 text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
                        <strong>Mẹo:</strong> {step.tip}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VIEW 2: ALGORITHMS & PARITY */}
          {subView === 'algs' && (
            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3.5">
              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm công thức 4×4 (vd: OLL Parity, PLL Parity, Lucas, 3-2-3, Yau)..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60"
                />
              </div>

              {/* Category filter pills */}
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                      category === cat.id
                        ? 'bg-cyan-500 text-slate-950 font-semibold'
                        : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Algorithm Cards */}
              <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1">
                {filteredAlgs.map((item) => {
                  const active = item.id === selectedAlg.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelectAlg(item)}
                      className={`w-full text-left rounded-xl p-3 border transition cursor-pointer ${
                        active
                          ? 'bg-cyan-500/12 border-cyan-400/70'
                          : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">{item.name}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                            {item.category}
                          </span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full border ${
                              DIFFICULTY_STYLES[item.difficulty]
                            }`}
                          >
                            {item.difficulty}
                          </span>
                        </div>
                      </div>
                      <div className="mt-1.5 font-mono text-xs text-cyan-300 bg-slate-900/90 rounded-lg px-2.5 py-1.5">
                        {item.alg}
                      </div>
                    </button>
                  );
                })}
                {filteredAlgs.length === 0 && (
                  <div className="text-center py-10 text-sm text-slate-500">
                    Không tìm thấy công thức 4×4 phù hợp.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW 3: FREEPLAY & SCRAMBLE 4x4 */}
          {subView === 'freeplay' && (
            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-4">
              {/* Scramble & Reset Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleScramble4x4}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition cursor-pointer"
                  >
                    <Shuffle className="w-4 h-4" />
                    Scramble WCA 4×4 (40 bước)
                  </button>
                  <button
                    onClick={handleResetFreeplay}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Reset khối 4×4
                  </button>
                </div>
              </div>

              {/* Last Scramble Display */}
              {lastScramble.length > 0 && (
                <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-cyan-300">
                      Chuỗi Scramble WCA 4×4 ({lastScramble.length} bước):
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={handleAnimateLastScramble}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-[11px] font-medium transition cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        Xem 3D
                      </button>
                      <button
                        onClick={handleCopyScramble}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] transition cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        {copiedScramble ? 'Đã chép' : 'Chép'}
                      </button>
                    </div>
                  </div>
                  <p className="font-mono text-xs text-slate-300 leading-relaxed break-words">
                    {lastScramble.join(' ')}
                  </p>
                </div>
              )}

              {/* Manual Move Keypad */}
              <div className="space-y-3 rounded-xl bg-slate-950/80 border border-slate-800 p-3.5">
                <div className="text-xs font-semibold text-slate-300">
                  Bảng phím xoay 4×4 trực tiếp
                </div>

                {/* Outer Layer */}
                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-400">
                    Tầng ngoài (Outer — 1 tầng):
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {OUTER_MOVES.map((m) => (
                      <button
                        key={m}
                        onClick={() => handleManualMove(m)}
                        className="py-1.5 rounded-lg bg-slate-900 hover:bg-cyan-500 hover:text-slate-950 border border-slate-700 font-mono text-xs font-semibold text-slate-200 transition cursor-pointer"
                      >
                        {m}
                      </button>
                    ))}
                    {OUTER_MOVES.map((m) => (
                      <button
                        key={`${m}'`}
                        onClick={() => handleManualMove(`${m}'`)}
                        className="py-1.5 rounded-lg bg-slate-900/70 hover:bg-cyan-500/80 hover:text-slate-950 border border-slate-800 font-mono text-xs font-medium text-slate-300 transition cursor-pointer"
                      >
                        {m}&apos;
                      </button>
                    ))}
                  </div>
                </div>

                {/* Wide Moves */}
                <div className="space-y-1.5">
                  <div className="text-[11px] text-cyan-300/90">
                    Xoay 2 tầng (Wide — tầng ngoài + tầng kề):
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {WIDE_MOVES.map((m) => (
                      <button
                        key={m}
                        onClick={() => handleManualMove(m)}
                        className="py-1.5 rounded-lg bg-cyan-950/50 hover:bg-cyan-500 hover:text-slate-950 border border-cyan-500/30 font-mono text-xs font-semibold text-cyan-200 transition cursor-pointer"
                      >
                        {m}
                      </button>
                    ))}
                    {WIDE_MOVES.map((m) => (
                      <button
                        key={`${m}'`}
                        onClick={() => handleManualMove(`${m}'`)}
                        className="py-1.5 rounded-lg bg-cyan-950/30 hover:bg-cyan-500/80 hover:text-slate-950 border border-cyan-500/20 font-mono text-xs font-medium text-cyan-300/90 transition cursor-pointer"
                      >
                        {m}&apos;
                      </button>
                    ))}
                  </div>
                </div>

                {/* Inner Slices */}
                <div className="space-y-1.5">
                  <div className="text-[11px] text-violet-300/90">
                    Lát trong (Inner slices — chỉ tầng thứ 2):
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {INNER_MOVES.map((m) => (
                      <button
                        key={m}
                        onClick={() => handleManualMove(m)}
                        className="py-1.5 rounded-lg bg-violet-950/50 hover:bg-violet-400 hover:text-slate-950 border border-violet-500/30 font-mono text-xs font-semibold text-violet-200 transition cursor-pointer"
                      >
                        {m}
                      </button>
                    ))}
                    {INNER_MOVES.map((m) => (
                      <button
                        key={`${m}'`}
                        onClick={() => handleManualMove(`${m}'`)}
                        className="py-1.5 rounded-lg bg-violet-950/30 hover:bg-violet-400/80 hover:text-slate-950 border border-violet-500/20 font-mono text-xs font-medium text-violet-300/90 transition cursor-pointer"
                      >
                        {m}&apos;
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Custom Algorithm Input Box */}
              <div className="space-y-2.5 rounded-xl bg-slate-950/80 border border-slate-800 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                  Thử nghiệm chuỗi công thức 4×4 tùy chỉnh
                </div>
                <textarea
                  rows={2}
                  value={customInput}
                  onChange={(e) => {
                    setCustomInput(e.target.value);
                    setCustomFeedback(null);
                  }}
                  placeholder="Nhập chuỗi 4×4 (hỗ trợ U/R/F/D/L/B, Uw/Rw/Fw/Dw/Lw/Bw, 2U/2R/2F/2D/2L/2B, x/y/z)..."
                  className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 font-mono text-xs text-cyan-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => handleRunCustomAlg('setup-and-solve')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    Setup &amp; Giải 3D
                  </button>
                  <button
                    onClick={() => handleRunCustomAlg('from-current')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Chạy từ trạng thái hiện tại
                  </button>
                </div>
                {customFeedback && (
                  <p className="text-[11px] text-cyan-300/90">{customFeedback}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
