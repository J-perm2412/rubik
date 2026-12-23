import React, { useState } from 'react';
import { Box, Wand2, Layers, Timer, Grid2x2 } from 'lucide-react';
import { SolverTab } from './components/SolverTab';
import { AlgorithmsTab } from './components/AlgorithmsTab';
import { SpeedcubeTab } from './components/SpeedcubeTab';
import { Cube4x4Tab } from './components/Cube4x4Tab';

type TabId = 'solver' | 'algorithms' | 'speedcube' | 'cube4x4';

const TABS: { id: TabId; label: string; sub: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'solver', label: 'Giải Rubik 3D', sub: 'Nhập màu • Giải từng bước', icon: Wand2 },
  { id: 'algorithms', label: 'Phương pháp & Công thức', sub: 'F2L • OLL • PLL • Roux • ZZ', icon: Layers },
  { id: 'speedcube', label: 'Luyện tốc độ & Phân tích', sub: 'Timer WCA • Cross tối ưu • TPS', icon: Timer },
  { id: 'cube4x4', label: 'Rubik 4×4', sub: 'Reduction • Yau • Parity 3D', icon: Grid2x2 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('solver');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Box className="w-5 h-5 text-slate-950 stroke-[2.5]" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
                CubeLab 3D
                <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  3×3 &amp; 4×4
                </span>
              </h1>
              <p className="text-xs text-slate-400">
                Giải Rubik trực quan 3D • Học công thức nâng cao • Tối ưu Speedcubing
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap gap-1.5">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-left transition cursor-pointer ${
                    isActive
                      ? 'bg-cyan-500/15 border-cyan-400/70 text-white shadow-sm'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-cyan-400' : 'text-slate-500'}`} />
                  <div>
                    <div className="text-xs font-semibold leading-tight">{tab.label}</div>
                    <div className="text-[10px] text-slate-500 hidden sm:block">{tab.sub}</div>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'solver' && <SolverTab />}
        {activeTab === 'algorithms' && <AlgorithmsTab />}
        {activeTab === 'speedcube' && <SpeedcubeTab />}
        {activeTab === 'cube4x4' && <Cube4x4Tab />}
      </main>
    </div>
  );
}
