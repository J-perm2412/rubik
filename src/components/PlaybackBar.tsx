import React, { useMemo } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Repeat,
  FlipHorizontal2,
} from 'lucide-react';
import { detectTriggers } from '../engine/analyzer';

interface PlaybackBarProps {
  moves: string[];
  currentIndex: number; // number of moves already applied (0..moves.length)
  isPlaying: boolean;
  speed: number;
  loop?: boolean;
  mirrored?: boolean;
  showMirrorToggle?: boolean;
  onPlayPause: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onReset: () => void;
  onJumpTo?: (index: number) => void;
  onSpeedChange: (speed: number) => void;
  onToggleLoop?: () => void;
  onToggleMirror?: () => void;
}

export const PlaybackBar: React.FC<PlaybackBarProps> = ({
  moves,
  currentIndex,
  isPlaying,
  speed,
  loop = false,
  mirrored = false,
  showMirrorToggle = false,
  onPlayPause,
  onStepForward,
  onStepBackward,
  onReset,
  onJumpTo,
  onSpeedChange,
  onToggleLoop,
  onToggleMirror,
}) => {
  const triggers = useMemo(() => detectTriggers(moves), [moves]);

  const getTriggerForIdx = (idx: number) =>
    triggers.find((t) => idx >= t.start && idx <= t.end);

  return (
    <div className="space-y-3 rounded-xl bg-slate-900/80 border border-slate-800 p-3.5">
      {/* Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onReset}
            title="Về đầu (Setup)"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={onStepBackward}
            disabled={currentIndex <= 0}
            title="Lùi 1 bước"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 transition cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            onClick={onPlayPause}
            disabled={moves.length === 0}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold text-sm transition cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {isPlaying ? 'Tạm dừng' : currentIndex >= moves.length && moves.length > 0 ? 'Phát lại' : 'Phát 3D'}
          </button>
          <button
            onClick={onStepForward}
            disabled={currentIndex >= moves.length}
            title="Tiến 1 bước"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 transition cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono text-slate-400 bg-slate-950 px-2 py-1 rounded-md border border-slate-800">
            {currentIndex} / {moves.length} bước
          </span>

          {onToggleLoop && (
            <button
              onClick={onToggleLoop}
              title="Lặp lại liên tục"
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border transition cursor-pointer ${
                loop
                  ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                  : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              Lặp
            </button>
          )}

          {showMirrorToggle && onToggleMirror && (
            <button
              onClick={onToggleMirror}
              title="Đảo gương Trái ↔ Phải (cho tay trái)"
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border transition cursor-pointer ${
                mirrored
                  ? 'bg-violet-500/20 border-violet-500/50 text-violet-300'
                  : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
              Đảo gương
            </button>
          )}

          <div className="flex items-center gap-1.5 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
            <span className="text-slate-400">Tốc độ</span>
            <input
              type="range"
              min={0.35}
              max={2.4}
              step={0.15}
              value={speed}
              onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
              className="w-16 accent-cyan-400 cursor-pointer"
            />
            <span className="font-mono text-cyan-300 w-8 text-right">{speed.toFixed(1)}x</span>
          </div>
        </div>
      </div>

      {/* Move Tape with Trigger Highlighting */}
      {moves.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
            {moves.map((mv, idx) => {
              const trigger = getTriggerForIdx(idx);
              const isCurrent = idx === currentIndex;
              const isDone = idx < currentIndex;
              return (
                <button
                  key={`${mv}-${idx}`}
                  onClick={() => onJumpTo?.(idx + 1)}
                  title={trigger ? `Cụm trigger: ${trigger.name}` : `Bước ${idx + 1}: ${mv}`}
                  style={
                    trigger && !isCurrent
                      ? { borderBottomColor: trigger.color, borderBottomWidth: '2px' }
                      : undefined
                  }
                  className={`px-2 py-1 rounded-md font-mono text-xs font-semibold transition cursor-pointer ${
                    isCurrent
                      ? 'bg-cyan-500 text-slate-950 ring-2 ring-cyan-300/60 scale-105'
                      : isDone
                      ? 'bg-slate-800/90 text-slate-400'
                      : 'bg-slate-950 text-slate-200 hover:bg-slate-800 border border-slate-800'
                  }`}
                >
                  {mv}
                </button>
              );
            })}
          </div>

          {triggers.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 pt-1 border-t border-slate-800/80">
              <span>Nhịp Trigger phát hiện:</span>
              {Array.from(new Map(triggers.map((t) => [t.name, t])).values()).map((t) => (
                <span
                  key={t.name}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950 border border-slate-800"
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: t.color }} />
                  {t.name}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
