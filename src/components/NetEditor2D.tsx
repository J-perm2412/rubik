import React from 'react';
import { ColorCode, COLOR_HEX, COLOR_NAME_VI, FaceName } from '../types/cube';

interface NetEditor2DProps {
  facelets: Record<FaceName, ColorCode[]>;
  selectedColor: ColorCode;
  onSelectColor: (c: ColorCode) => void;
  onPaintSticker: (face: FaceName, index: number) => void;
  readOnly?: boolean;
  compact?: boolean;
}

const PALETTE: ColorCode[] = ['W', 'Y', 'G', 'B', 'R', 'O'];

const FACE_TITLES: Record<FaceName, string> = {
  U: 'U (Trên)',
  L: 'L (Trái)',
  F: 'F (Trước)',
  R: 'R (Phải)',
  B: 'B (Sau)',
  D: 'D (Dưới)',
};

export const NetEditor2D: React.FC<NetEditor2DProps> = ({
  facelets,
  selectedColor,
  onSelectColor,
  onPaintSticker,
  readOnly = false,
  compact = false,
}) => {
  const cellSize = compact ? 'w-4 h-4 rounded-[3px]' : 'w-6 h-6 sm:w-7 sm:h-7 rounded-md';

  const renderFace = (face: FaceName) => (
    <div className="flex flex-col items-center gap-0.5">
      {!compact && <span className="text-[10px] font-mono text-slate-500">{FACE_TITLES[face]}</span>}
      <div className="grid grid-cols-3 gap-0.5 sm:gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
        {facelets[face].map((color, idx) => {
          const isCenter = idx === 4;
          return (
            <button
              key={idx}
              type="button"
              disabled={readOnly || isCenter}
              onClick={() => onPaintSticker(face, idx)}
              title={
                isCenter
                  ? `Tâm mặt ${face} (${COLOR_NAME_VI[color]}) - cố định`
                  : `Ô ${face}${idx + 1}: ${COLOR_NAME_VI[color]}`
              }
              style={{ backgroundColor: COLOR_HEX[color] }}
              className={`${cellSize} transition ${
                isCenter
                  ? 'ring-1 ring-slate-950/60 cursor-not-allowed'
                  : readOnly
                  ? 'cursor-default'
                  : 'hover:scale-105 hover:ring-2 hover:ring-cyan-400 cursor-pointer'
              }`}
            />
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400 mr-1">Chọn màu để tô:</span>
          {PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onSelectColor(c)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                selectedColor === c
                  ? 'border-cyan-400 bg-slate-800 text-white ring-2 ring-cyan-400/30'
                  : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
              }`}
            >
              <span
                className="w-3.5 h-3.5 rounded-sm border border-black/30"
                style={{ backgroundColor: COLOR_HEX[c] }}
              />
              {COLOR_NAME_VI[c]}
            </button>
          ))}
        </div>
      )}

      {/* Standard 4x3 unfolded cube net: U on row 1 col 2; L F R B on row 2; D on row 3 col 2 */}
      <div className="inline-grid grid-cols-4 gap-1.5 sm:gap-2 items-center">
        <div />
        {renderFace('U')}
        <div />
        <div />

        {renderFace('L')}
        {renderFace('F')}
        {renderFace('R')}
        {renderFace('B')}

        <div />
        {renderFace('D')}
        <div />
        <div />
      </div>
    </div>
  );
};
