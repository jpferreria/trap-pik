import React from 'react';
import {
  AlertTriangle,
  Clock,
  Cpu,
  Hand,
  Shield,
  X,
} from 'lucide-react';
import type {
  AdaptiveConfig,
  GraphNode,
  LightColor,
  PoliceOfficer,
  SignalMode,
  SignalState,
  TimerConfig,
} from '../types/game';

interface InspectorPanelProps {
  node: GraphNode;
  signal: SignalState;
  waitingPedestrians: number;
  stationedOfficer: PoliceOfficer | null;
  availableOfficers: PoliceOfficer[];
  onClose: () => void;
  onSetMode: (mode: SignalMode) => void;
  onSetManualPhases: (a: LightColor, b: LightColor) => void;
  onUpdateTimer: (patch: Partial<TimerConfig>) => void;
  onUpdateAdaptive: (patch: Partial<AdaptiveConfig>) => void;
  onDeployOfficer: (officerId: string) => void;
  onRecallOfficer: (officerId: string) => void;
  onSetOfficerPriority: (officerId: string, priority: 'auto' | 'A' | 'B') => void;
}

const LIGHT_BTNS: { color: LightColor; label: string; activeClass: string }[] = [
  { color: 'green', label: 'GREEN', activeClass: 'bg-emerald-500 text-slate-950 font-bold' },
  { color: 'yellow', label: 'AMBER', activeClass: 'bg-amber-400 text-slate-950 font-bold' },
  { color: 'red', label: 'RED', activeClass: 'bg-rose-500 text-white font-bold' },
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  node,
  signal,
  waitingPedestrians,
  stationedOfficer,
  availableOfficers,
  onClose,
  onSetMode,
  onSetManualPhases,
  onUpdateTimer,
  onUpdateAdaptive,
  onDeployOfficer,
  onRecallOfficer,
  onSetOfficerPriority,
}) => {
  return (
    <aside className="w-80 bg-slate-900/95 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-2xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 bg-slate-800/80 border-b border-slate-700/80 flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-sky-400 font-semibold">
            Intersection Control
          </div>
          <h3 className="text-sm font-bold text-slate-100 leading-tight mt-0.5">
            {node.label}
          </h3>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {node.inEdges.length} incoming · {node.outEdges.length} outgoing ·{' '}
            <span className="text-sky-300 font-medium">{waitingPedestrians} waiting walkers</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/70 transition"
          aria-label="Close inspector"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-4 overflow-y-auto max-h-[70vh]">
        {/* Conflicting Green Alert */}
        {signal.isConflicting && (
          <div className="p-2.5 rounded-lg bg-rose-500/20 border border-rose-500/70 text-rose-200 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">CONFLICTING GREENS ACTIVE!</span> Cross-traffic can
              collide in this intersection.
            </div>
          </div>
        )}

        {/* Mode Selector */}
        <div>
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
            Control Mode
          </div>
          <div className="grid grid-cols-3 gap-1.5 bg-slate-950/70 p-1 rounded-lg border border-slate-800">
            {(
              [
                { id: 'manual', label: 'Manual', icon: Hand },
                { id: 'timer', label: 'Timer', icon: Clock },
                { id: 'adaptive', label: 'Adaptive', icon: Cpu },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onSetMode(id)}
                className={`flex items-center justify-center gap-1 py-1.5 rounded-md text-xs font-medium transition ${
                  signal.mode === id
                    ? 'bg-sky-500 text-slate-950 font-bold shadow'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Manual Controls (Always usable; switches mode to manual) */}
        <div className="space-y-2.5 bg-slate-950/50 p-3 rounded-lg border border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">Manual Signal Override</span>
            <span className="text-[10px] text-amber-400">Conflicts allowed</span>
          </div>

          <div className="space-y-2">
            <div>
              <div className="text-[11px] text-slate-400 mb-1">Phase A (North / South)</div>
              <div className="grid grid-cols-3 gap-1">
                {LIGHT_BTNS.map((b) => (
                  <button
                    key={b.color}
                    type="button"
                    onClick={() => onSetManualPhases(b.color, signal.phaseB)}
                    className={`py-1 rounded text-[11px] transition ${
                      signal.phaseA === b.color
                        ? b.activeClass
                        : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-slate-400 mb-1">Phase B (East / West)</div>
              <div className="grid grid-cols-3 gap-1">
                {LIGHT_BTNS.map((b) => (
                  <button
                    key={b.color}
                    type="button"
                    onClick={() => onSetManualPhases(signal.phaseA, b.color)}
                    className={`py-1 rounded text-[11px] transition ${
                      signal.phaseB === b.color
                        ? b.activeClass
                        : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <button
              type="button"
              onClick={() =>
                onSetManualPhases(
                  signal.phaseA === 'green' ? 'red' : 'green',
                  signal.phaseA === 'green' ? 'green' : 'red'
                )
              }
              className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium"
            >
              Swap A↔B
            </button>
            <button
              type="button"
              onClick={() => onSetManualPhases('red', 'red')}
              className="py-1.5 rounded bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-800/70 text-[11px] font-medium"
              title="Stop all vehicles & trigger Pedestrian Scramble across all crosswalks"
            >
              All Red (Walk)
            </button>
            <button
              type="button"
              onClick={() => onSetManualPhases('green', 'green')}
              className="py-1.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 border border-amber-500/60 text-[11px] font-semibold"
              title="Force both axes green simultaneously (collision risk!)"
            >
              Both Green
            </button>
          </div>
        </div>

        {/* Timer Automation Config */}
        {signal.mode === 'timer' && (
          <div className="space-y-2.5 bg-slate-950/50 p-3 rounded-lg border border-slate-800">
            <div className="text-xs font-semibold text-slate-200">Timer Schedule</div>
            <label className="block text-[11px] text-slate-400">
              <div className="flex justify-between">
                <span>Phase A Green</span>
                <span className="text-slate-200 font-mono">{signal.timerConfig.greenASec}s</span>
              </div>
              <input
                type="range"
                min={6}
                max={45}
                value={signal.timerConfig.greenASec}
                onChange={(e) => onUpdateTimer({ greenASec: Number(e.target.value) })}
                className="w-full accent-sky-400"
              />
            </label>
            <label className="block text-[11px] text-slate-400">
              <div className="flex justify-between">
                <span>Phase B Green</span>
                <span className="text-slate-200 font-mono">{signal.timerConfig.greenBSec}s</span>
              </div>
              <input
                type="range"
                min={6}
                max={45}
                value={signal.timerConfig.greenBSec}
                onChange={(e) => onUpdateTimer({ greenBSec: Number(e.target.value) })}
                className="w-full accent-sky-400"
              />
            </label>
            <label className="block text-[11px] text-slate-400">
              <div className="flex justify-between">
                <span>Yellow Clearance</span>
                <span className="text-slate-200 font-mono">{signal.timerConfig.yellowSec}s</span>
              </div>
              <input
                type="range"
                min={1}
                max={6}
                value={signal.timerConfig.yellowSec}
                onChange={(e) => onUpdateTimer({ yellowSec: Number(e.target.value) })}
                className="w-full accent-amber-400"
              />
            </label>
          </div>
        )}

        {/* Adaptive Congestion Config */}
        {signal.mode === 'adaptive' && (
          <div className="space-y-2.5 bg-slate-950/50 p-3 rounded-lg border border-slate-800">
            <div className="text-xs font-semibold text-sky-300">
              Congestion-Adaptive Rules
            </div>
            <label className="block text-[11px] text-slate-400">
              <div className="flex justify-between">
                <span>Queue Switch Threshold</span>
                <span className="text-slate-200 font-mono">
                  {signal.adaptiveConfig.queueThreshold} vehicles
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={signal.adaptiveConfig.queueThreshold}
                onChange={(e) => onUpdateAdaptive({ queueThreshold: Number(e.target.value) })}
                className="w-full accent-sky-400"
              />
            </label>
            <label className="block text-[11px] text-slate-400">
              <div className="flex justify-between">
                <span>Max Wait Before Switch</span>
                <span className="text-slate-200 font-mono">
                  {signal.adaptiveConfig.maxWaitSec}s
                </span>
              </div>
              <input
                type="range"
                min={8}
                max={40}
                value={signal.adaptiveConfig.maxWaitSec}
                onChange={(e) => onUpdateAdaptive({ maxWaitSec: Number(e.target.value) })}
                className="w-full accent-sky-400"
              />
            </label>
            <label className="block text-[11px] text-slate-400">
              <div className="flex justify-between">
                <span>Max Green Hold</span>
                <span className="text-slate-200 font-mono">
                  {signal.adaptiveConfig.maxGreenSec}s
                </span>
              </div>
              <input
                type="range"
                min={12}
                max={55}
                value={signal.adaptiveConfig.maxGreenSec}
                onChange={(e) => onUpdateAdaptive({ maxGreenSec: Number(e.target.value) })}
                className="w-full accent-sky-400"
              />
            </label>
          </div>
        )}

        {/* Traffic Police Stationing */}
        <div className="space-y-2 bg-slate-950/50 p-3 rounded-lg border border-slate-800">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
            <Shield className="w-3.5 h-3.5" />
            Traffic Police Post
          </div>
          {stationedOfficer ? (
            <div className="space-y-2">
              <div className="text-xs text-slate-200 flex items-center justify-between">
                <span>
                  On post: <strong>{stationedOfficer.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => onRecallOfficer(stationedOfficer.id)}
                  className="text-[11px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-rose-300"
                >
                  Recall
                </button>
              </div>
              <div className="text-[11px] text-slate-400">Direct traffic priority:</div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: 'A', label: 'Wave N/S' },
                    { id: 'B', label: 'Wave E/W' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSetOfficerPriority(stationedOfficer.id, opt.id)}
                    className={`py-1 rounded text-[11px] transition ${
                      stationedOfficer.priorityGroup === opt.id
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          ) : availableOfficers.length > 0 ? (
            <div className="space-y-1.5">
              <div className="text-[11px] text-slate-400">
                Deploy an officer to this intersection:
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {availableOfficers.map((ofc) => (
                  <button
                    key={ofc.id}
                    type="button"
                    onClick={() => onDeployOfficer(ofc.id)}
                    className="py-1.5 px-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-500/60 text-sky-300 text-[11px] font-semibold truncate transition"
                  >
                    {ofc.name}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-[11px] text-slate-500">
              All officers are currently deployed. Recall an officer to reassign.
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
