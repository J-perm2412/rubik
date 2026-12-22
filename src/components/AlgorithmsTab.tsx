import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Layers,
  Search,
  Sparkles,
  Hand,
  Eye,
  CheckCircle2,
  PlayCircle,
  Compass,
} from 'lucide-react';
import { AlgorithmItem, Cubie, MaskMode } from '../types/cube';
import { ALGORITHMS_DB } from '../data/algorithms';
import { SOLVING_METHODS, MethodGuide } from '../data/methods';
import {
  applyMove,
  applyMoves,
  createSolvedCube,
  invertMove,
  invertMoves,
  mirrorMoves,
  parseAlgorithm,
} from '../engine/cubeState';
import { Cube3D } from './Cube3D';
import { PlaybackBar } from './PlaybackBar';

type CategoryFilter = 'ALL' | AlgorithmItem['category'];

const CATEGORIES: { id: CategoryFilter; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'F2L', label: 'F2L' },
  { id: '2-Look OLL', label: '2-Look OLL' },
  { id: 'OLL', label: 'Full OLL' },
  { id: '2-Look PLL', label: '2-Look PLL' },
  { id: 'PLL', label: 'Full PLL (21)' },
  { id: 'WV', label: 'Winter Var.' },
  { id: 'COLL', label: 'COLL' },
  { id: 'CMLL', label: 'CMLL (Roux)' },
];

export const AlgorithmsTab: React.FC = () => {
  const [subView, setSubView] = useState<'algs' | 'methods'>('algs');
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [search, setSearch] = useState('');
  const [selectedAlg, setSelectedAlg] = useState<AlgorithmItem>(ALGORITHMS_DB[0]);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0); // 0 = main, 1.. = alternatives
  const [selectedMethod, setSelectedMethod] = useState<MethodGuide>(SOLVING_METHODS[1]); // CFOP default
  const [activeMethodDemo, setActiveMethodDemo] = useState<{ title: string; alg: string; mask: MaskMode } | null>(null);

  // 3D Playback state
  const [mirrored, setMirrored] = useState(false);
  const [loop, setLoop] = useState(false);
  const [speed, setSpeed] = useState(0.95);
  const [maskOverride, setMaskOverride] = useState<MaskMode | 'auto'>('auto');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeMove, setActiveMove] = useState<string | null>(null);
  const [animKey, setAnimKey] = useState(0);
  const pendingDirRef = useRef<'forward' | 'backward' | null>(null);

  // Active algorithm string & mask
  const activeAlgString = useMemo(() => {
    if (subView === 'methods' && activeMethodDemo) {
      return activeMethodDemo.alg;
    }
    const variants = [selectedAlg.alg, ...(selectedAlg.alternatives ?? [])];
    return variants[selectedVariantIdx] ?? selectedAlg.alg;
  }, [subView, activeMethodDemo, selectedAlg, selectedVariantIdx]);

  const effectiveMask: MaskMode = useMemo(() => {
    if (maskOverride !== 'auto') return maskOverride;
    if (subView === 'methods' && activeMethodDemo) return activeMethodDemo.mask;
    return selectedAlg.mask;
  }, [maskOverride, subView, activeMethodDemo, selectedAlg]);

  const moves = useMemo(() => {
    const parsed = parseAlgorithm(activeAlgString);
    return mirrored ? mirrorMoves(parsed) : parsed;
  }, [activeAlgString, mirrored]);

  // Setup state = Yellow-top solved cube with inverse(moves) applied so executing `moves` solves the case!
  const setupCubies = useMemo(() => {
    const solved = createSolvedCube('yellow-top');
    return applyMoves(solved, invertMoves(moves));
  }, [moves]);

  const [displayCubies, setDisplayCubies] = useState<Cubie[]>(setupCubies);

  // Reset display whenever algorithm / mirror / demo changes
  useEffect(() => {
    setIsPlaying(false);
    setActiveMove(null);
    pendingDirRef.current = null;
    setCurrentIndex(0);
    setDisplayCubies(setupCubies);
  }, [setupCubies]);

  const triggerForward = useCallback(() => {
    if (activeMove || currentIndex >= moves.length) return;
    pendingDirRef.current = 'forward';
    setActiveMove(moves[currentIndex]);
    setAnimKey((k) => k + 1);
  }, [activeMove, currentIndex, moves]);

  const triggerBackward = useCallback(() => {
    if (activeMove || currentIndex <= 0) return;
    setIsPlaying(false);
    pendingDirRef.current = 'backward';
    setActiveMove(invertMove(moves[currentIndex - 1]));
    setAnimKey((k) => k + 1);
  }, [activeMove, currentIndex, moves]);

  const handleMoveComplete = useCallback(() => {
    const mv = activeMove;
    const dir = pendingDirRef.current;
    setActiveMove(null);
    pendingDirRef.current = null;
    if (!mv) return;

    if (dir === 'forward') {
      setDisplayCubies((prev) => applyMove(prev, mv));
      setCurrentIndex((idx) => idx + 1);
    } else if (dir === 'backward') {
      setDisplayCubies((prev) => applyMove(prev, mv));
      setCurrentIndex((idx) => Math.max(0, idx - 1));
    }
  }, [activeMove]);

  useEffect(() => {
    if (!isPlaying || activeMove) return;
    if (currentIndex >= moves.length) {
      if (loop && moves.length > 0) {
        const t = setTimeout(() => {
          setDisplayCubies(setupCubies);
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
  }, [isPlaying, activeMove, currentIndex, moves.length, loop, setupCubies, triggerForward]);

  const filteredAlgs = useMemo(() => {
    return ALGORITHMS_DB.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.subGroup.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.alg.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  const handleSelectAlg = (item: AlgorithmItem) => {
    setSelectedAlg(item);
    setSelectedVariantIdx(0);
    setActiveMethodDemo(null);
  };

  const handlePlayPause = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (currentIndex >= moves.length) {
        setDisplayCubies(setupCubies);
        setCurrentIndex(0);
      }
      setIsPlaying(true);
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    setActiveMove(null);
    pendingDirRef.current = null;
    setDisplayCubies(setupCubies);
    setCurrentIndex(0);
  };

  const handleJumpTo = (idx: number) => {
    setIsPlaying(false);
    setActiveMove(null);
    pendingDirRef.current = null;
    const clamped = Math.max(0, Math.min(moves.length, idx));
    setDisplayCubies(applyMoves(setupCubies, moves.slice(0, clamped)));
    setCurrentIndex(clamped);
  };

  const variants = [selectedAlg.alg, ...(selectedAlg.alternatives ?? [])];

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-1">
          <button
            onClick={() => {
              setSubView('algs');
              setActiveMethodDemo(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              subView === 'algs'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
            Thư viện Công thức 3D ({ALGORITHMS_DB.length})
          </button>
          <button
            onClick={() => {
              setSubView('methods');
              setActiveMethodDemo({
                title: selectedMethod.steps[0].title,
                alg: selectedMethod.steps[0].demoAlg,
                mask: selectedMethod.steps[0].mask,
              });
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              subView === 'methods'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Compass className="w-4 h-4" />
            Phương pháp giải (LBL / CFOP / Roux / ZZ)
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2">
          <Eye className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-slate-400">Che màu 3D:</span>
          <select
            value={maskOverride}
            onChange={(e) => setMaskOverride(e.target.value as MaskMode | 'auto')}
            className="bg-transparent text-cyan-300 font-medium outline-none cursor-pointer"
          >
            <option value="auto" className="bg-slate-900">Tự động theo thế học</option>
            <option value="full" className="bg-slate-900">Hiện đầy đủ 6 mặt</option>
            <option value="cross" className="bg-slate-900">Chỉ Cross</option>
            <option value="f2l" className="bg-slate-900">Mặt nạ F2L</option>
            <option value="oll" className="bg-slate-900">Mặt nạ OLL (chỉ vàng)</option>
            <option value="pll" className="bg-slate-900">Mặt nạ PLL</option>
            <option value="cmll" className="bg-slate-900">Mặt nạ CMLL (Roux)</option>
            <option value="eo" className="bg-slate-900">Mặt nạ EO (ZZ)</option>
          </select>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interactive 3D Follow-Along Stage */}
        <div className="lg:col-span-6 space-y-4">
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                    {subView === 'methods' ? selectedMethod.name : selectedAlg.category}
                  </span>
                  {subView === 'algs' && (
                    <span className="px-2 py-0.5 rounded-md text-[11px] bg-slate-800 text-slate-300">
                      {selectedAlg.difficulty}
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-white mt-1">
                  {subView === 'methods' && activeMethodDemo
                    ? activeMethodDemo.title
                    : selectedAlg.name}
                </h2>
              </div>
              <span className="text-[11px] text-slate-400 bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-lg">
                Đang ở hướng: <strong className="text-amber-300">Mặt Vàng trên</strong>
              </span>
            </div>

            <Cube3D
              cubies={displayCubies}
              activeMove={activeMove}
              animKey={animKey}
              speed={speed}
              maskMode={effectiveMask}
              onMoveComplete={handleMoveComplete}
              height="h-[340px] md:h-[380px]"
            />

            <PlaybackBar
              moves={moves}
              currentIndex={currentIndex}
              isPlaying={isPlaying}
              speed={speed}
              loop={loop}
              mirrored={mirrored}
              showMirrorToggle
              onPlayPause={handlePlayPause}
              onStepForward={triggerForward}
              onStepBackward={triggerBackward}
              onReset={handleReset}
              onJumpTo={handleJumpTo}
              onSpeedChange={setSpeed}
              onToggleLoop={() => setLoop((l) => !l)}
              onToggleMirror={() => setMirrored((m) => !m)}
            />

            {/* Algorithm details: Recognition, Fingertricks, Alternatives */}
            {subView === 'algs' && (
              <div className="space-y-3 pt-1">
                {variants.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-400">Biến thể công thức:</span>
                    {variants.map((v, i) => (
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
                    <p className="text-xs text-slate-300 leading-relaxed">{selectedAlg.recognition}</p>
                  </div>

                  <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300 mb-1">
                      <Hand className="w-3.5 h-3.5" /> Gợi ý Fingertricks
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{selectedAlg.fingertricks}</p>
                  </div>
                </div>

                <p className="text-xs text-slate-400 bg-slate-950/50 rounded-xl px-3 py-2 border border-slate-800/70">
                  <strong className="text-slate-200">Ghi chú:</strong> {selectedAlg.description}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Catalog or Method Guide */}
        <div className="lg:col-span-6">
          {subView === 'algs' ? (
            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3.5">
              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm công thức (vd: Sune, T-Perm, Keyhole, G-Perm, Roux)..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60"
                />
              </div>

              {/* Category pills */}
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

              {/* List of algorithms */}
              <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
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
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 shrink-0">
                          {item.category} • {item.subGroup}
                        </span>
                      </div>
                      <div className="mt-1.5 font-mono text-xs text-cyan-300 bg-slate-900/90 rounded-lg px-2.5 py-1.5">
                        {item.alg}
                      </div>
                    </button>
                  );
                })}
                {filteredAlgs.length === 0 && (
                  <div className="text-center py-10 text-sm text-slate-500">
                    Không tìm thấy công thức phù hợp.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-4">
              {/* Method tabs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SOLVING_METHODS.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setSelectedMethod(m);
                      setActiveMethodDemo({
                        title: m.steps[0].title,
                        alg: m.steps[0].demoAlg,
                        mask: m.steps[0].mask,
                      });
                    }}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      selectedMethod.id === m.id
                        ? 'bg-cyan-500/15 border-cyan-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-bold">{m.name.split(' ')[0]}</div>
                    <div className="text-[10px] opacity-80 mt-0.5">{m.avgMoves}</div>
                  </button>
                ))}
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
                    Mục tiêu: <strong className="text-emerald-300">{selectedMethod.targetTime}</strong>
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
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
                    <div className="font-semibold text-amber-400">Lưu ý</div>
                    {selectedMethod.cons.map((c, i) => (
                      <div key={i} className="text-slate-400">• {c}</div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Method Steps with 3D Demo Triggers */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-400">
                  Các giai đoạn (bấm "Minh họa 3D" để xem trực tiếp bên trái):
                </div>
                {selectedMethod.steps.map((st, idx) => {
                  const isCurrentDemo = activeMethodDemo?.title === st.title;
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl p-3.5 border transition ${
                        isCurrentDemo
                          ? 'bg-cyan-500/10 border-cyan-400/60'
                          : 'bg-slate-950/70 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-white">{st.title}</div>
                          <p className="text-xs text-slate-300 mt-1">{st.goal}</p>
                        </div>
                        <button
                          onClick={() => {
                            setActiveMethodDemo({ title: st.title, alg: st.demoAlg, mask: st.mask });
                            setIsPlaying(true);
                          }}
                          className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition cursor-pointer"
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          Minh họa 3D
                        </button>
                      </div>
                      <div className="mt-2 text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
                        <strong>Mẹo:</strong> {st.tip}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
