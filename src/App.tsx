import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  Database,
  Footprints,
  Globe,
  Layers,
  LocateFixed,
  Map as MapIcon,
  Pause,
  Play,
  RotateCcw,
  Save,
  Shield,
  Zap,
} from 'lucide-react';
import {
  CITY_LIST,
  DEFAULT_CITY,
  DEFAULT_CITY_ID,
  getCitySummary,
  loadCityById,
} from './data/cities';
import { TrafficSimulation } from './engine/simulation';
import { fetchExpandedCityDataset } from './engine/osmParser';
import { db, type IncidentRecord } from './db/database';
import type {
  MapRenderMode,
  MapScope,
  SignalMode,
  SimulationSnapshot,
} from './types/game';
import { TrafficViewport } from './components/TrafficViewport';
import { InspectorPanel } from './components/InspectorPanel';

const COUNTRY_FLAGS: Record<string, string> = {
  PH: '🇵🇭',
  IN: '🇮🇳',
  US: '🇺🇸',
  CN: '🇨🇳',
  RU: '🇷🇺',
  GB: '🇬🇧',
  SG: '🇸🇬',
  JM: '🇯🇲',
  JP: '🇯🇵',
  KR: '🇰🇷',
  ID: '🇮🇩',
  MX: '🇲🇽',
  FR: '🇫🇷',
  DE: '🇩🇪',
  ZA: '🇿🇦',
  AU: '🇦🇺',
  ZW: '🇿🇼',
  CL: '🇨🇱',
  BR: '🇧🇷',
  CO: '🇨🇴',
  TD: '🇹🇩',
  ML: '🇲🇱',
  NZ: '🇳🇿',
  ES: '🇪🇸',
  SE: '🇸🇪',
};

export function App() {
  const [cityId, setCityId] = useState<string>(DEFAULT_CITY_ID);
  const [mapScope, setMapScope] = useState<MapScope>('standard');
  const [isLoadingScope, setIsLoadingScope] = useState<boolean>(false);
  const [mapMode, setMapMode] = useState<MapRenderMode>('vector');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [simSpeed, setSimSpeed] = useState<number>(1);
  const [demandLevel, setDemandLevel] = useState<number>(1.0);
  const [pedestriansEnabled, setPedestriansEnabled] = useState<boolean>(true);
  const [recenterSignal, setRecenterSignal] = useState<number>(0);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [deployingOfficerId, setDeployingOfficerId] = useState<string | null>(null);

  const [dbLabel, setDbLabel] = useState<string>('SQLite…');
  const [toast, setToast] = useState<string | null>(null);
  const [recentIncidents, setRecentIncidents] = useState<IncidentRecord[]>([]);
  const [bestScore, setBestScore] = useState<number>(0);

  const citySummary = useMemo(() => getCitySummary(cityId), [cityId]);
  const simRef = useRef<TrafficSimulation | null>(null);
  const loadSeqRef = useRef<number>(0);
  const bestScoreRef = useRef<number>(0);
  const demandRef = useRef<number>(demandLevel);
  const pedEnabledRef = useRef<boolean>(pedestriansEnabled);
  demandRef.current = demandLevel;
  pedEnabledRef.current = pedestriansEnabled;
  bestScoreRef.current = bestScore;

  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(() => {
    const initial = new TrafficSimulation(DEFAULT_CITY);
    simRef.current = initial;
    return initial.getSnapshot();
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const attachIncidentHandler = useCallback(
    (sim: TrafficSimulation, targetCityId: string) => {
      sim.onIncident = (inc) => {
        showToast(`Collision! ${inc.cause}`);
        db.logIncident(targetCityId, inc.id, Math.round(inc.createdAtSec), inc.cause).then(
          async () => {
            if (simRef.current?.city.id === targetCityId) {
              setRecentIncidents(await db.getRecentIncidents(targetCityId, 5));
            }
          }
        );
      };
    },
    [showToast]
  );

  // Race-safe city & scope loader + SQLite hydration (guarded by loadSeqRef)
  const loadAndResetCity = useCallback(
    async (targetCityId: string, targetScope: MapScope, rebuildSim: boolean) => {
      const seq = ++loadSeqRef.current;
      if (targetScope === 'expanded') setIsLoadingScope(true);

      let dataset = await loadCityById(targetCityId);
      const label = await db.init();
      if (seq !== loadSeqRef.current) return;
      setDbLabel(label);

      let effectiveScope: MapScope = targetScope;
      if (targetScope === 'expanded') {
        try {
          dataset = await fetchExpandedCityDataset(dataset);
        } catch {
          if (seq !== loadSeqRef.current) return;
          effectiveScope = 'standard';
          setMapScope('standard');
          showToast('Could not fetch 6–10 block OSM area — using 3–5 blocks');
        }
      }
      if (seq !== loadSeqRef.current) return;
      setIsLoadingScope(false);

      let sim = simRef.current;
      if (
        rebuildSim ||
        !sim ||
        sim.city.id !== targetCityId ||
        sim.scope !== effectiveScope
      ) {
        sim = new TrafficSimulation(dataset, effectiveScope);
        sim.setDemandMultiplier(demandRef.current);
        sim.setPedestriansEnabled(pedEnabledRef.current);
        simRef.current = sim;
        setSelectedNodeId(null);
        setDeployingOfficerId(null);
        if (effectiveScope === 'expanded') {
          showToast(
            `Expanded 6–10 blocks loaded (${sim.graph.signalNodeIds.length} lights, ${sim.getSnapshot().officers.length} officers)`
          );
        }
      }
      attachIncidentHandler(sim, targetCityId);

      const [savedRules, scores, incidents] = await Promise.all([
        db.loadSignalRules(targetCityId),
        db.getCityScores(),
        db.getRecentIncidents(targetCityId, 5),
      ]);
      if (seq !== loadSeqRef.current) return;

      if (savedRules) {
        sim.importSignalRules(savedRules);
      }
      const foundScore = scores.find((s) => s.cityId === targetCityId)?.bestScore ?? 0;
      bestScoreRef.current = foundScore;
      setBestScore(foundScore);
      setRecentIncidents(incidents);
      setSnapshot(sim.getSnapshot());
    },
    [attachIncidentHandler, showToast]
  );

  // Hydrate initial starter city once on mount
  useEffect(() => {
    void loadAndResetCity(DEFAULT_CITY_ID, 'standard', false);
  }, [loadAndResetCity]);

  const handleCityChange = (nextCityId: string) => {
    setCityId(nextCityId);
    void loadAndResetCity(nextCityId, mapScope, true);
  };

  const handleScopeChange = (nextScope: MapScope) => {
    if (nextScope === mapScope || isLoadingScope) return;
    setMapScope(nextScope);
    void loadAndResetCity(cityId, nextScope, true);
  };

  // Main 60 FPS animation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const elapsedSec = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (isPlaying && simRef.current) {
        // Sub-step physics for stability at 2x/4x speed
        const totalSimDt = elapsedSec * simSpeed;
        const steps = simSpeed > 2 ? 4 : simSpeed > 1 ? 2 : 1;
        const subDt = totalSimDt / steps;
        for (let i = 0; i < steps; i++) {
          simRef.current.step(subDt);
        }
        setSnapshot(simRef.current.getSnapshot());
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, simSpeed]);

  // Periodically save high score to SQLite (stable interval via bestScoreRef)
  useEffect(() => {
    const timer = setInterval(() => {
      const sim = simRef.current;
      if (!sim) return;
      const stats = sim.getStats();
      if (stats.score > bestScoreRef.current) {
        bestScoreRef.current = stats.score;
        setBestScore(stats.score);
        void db.saveCityScore(sim.city.id, stats.score, stats.exitedVehicles);
      }
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  const handleSaveRules = async () => {
    const sim = simRef.current;
    if (!sim) return;
    const rules = sim.exportSignalRules();
    await db.saveSignalRules(sim.city.id, rules);
    await db.saveCityScore(sim.city.id, sim.getStats().score, sim.getStats().exitedVehicles);
    showToast(`Saved ${rules.length} signal configs to ${db.getEngineLabel()}`);
  };

  const handleSelectNode = (nodeId: string | null) => {
    if (deployingOfficerId && nodeId && simRef.current) {
      simRef.current.assignOfficerToNode(deployingOfficerId, nodeId, 'auto');
      setDeployingOfficerId(null);
      setSelectedNodeId(nodeId);
      setSnapshot(simRef.current.getSnapshot());
      showToast('Traffic officer deployed to intersection');
      return;
    }
    setSelectedNodeId(nodeId);
  };

  const handleQuickToggleNode = (nodeId: string) => {
    if (!simRef.current) return;
    simRef.current.toggleManualPhase(nodeId);
    setSnapshot(simRef.current.getSnapshot());
  };

  const handleSelectIncident = (incidentId: string) => {
    const sim = simRef.current;
    if (!sim) return;
    if (deployingOfficerId) {
      sim.assignOfficerToIncident(deployingOfficerId, incidentId);
      setDeployingOfficerId(null);
      setSnapshot(sim.getSnapshot());
      showToast('Officer dispatched to clear collision (3× speed)');
      return;
    }
    // Auto-dispatch first available officer on direct incident click
    const free = snapshot.officers.find(
      (o) => !o.assignedNodeId && !o.assignedIncidentId
    );
    if (free) {
      sim.assignOfficerToIncident(free.id, incidentId);
      setSnapshot(sim.getSnapshot());
      showToast(`${free.name} dispatched to collision!`);
    } else {
      showToast('No free officers — recall one from the Police panel');
    }
  };

  const handleSetAllMode = (mode: SignalMode) => {
    if (!simRef.current) return;
    simRef.current.setAllSignalsMode(mode);
    setSnapshot(simRef.current.getSnapshot());
    showToast(`All intersections set to ${mode.toUpperCase()} mode`);
  };

  const handleDemandChange = (mult: number) => {
    setDemandLevel(mult);
    simRef.current?.setDemandMultiplier(mult);
  };

  const handleTogglePedestrians = () => {
    const next = !pedestriansEnabled;
    setPedestriansEnabled(next);
    simRef.current?.setPedestriansEnabled(next);
    if (simRef.current) setSnapshot(simRef.current.getSnapshot());
  };

  const graph = simRef.current!.graph;
  const selectedNode = selectedNodeId ? graph.nodes.get(selectedNodeId) ?? null : null;
  const selectedSignal = selectedNodeId
    ? snapshot.signals.find((s) => s.nodeId === selectedNodeId) ?? null
    : null;
  const stationedOfficer = selectedNodeId
    ? snapshot.officers.find((o) => o.assignedNodeId === selectedNodeId) ?? null
    : null;
  const availableOfficers = snapshot.officers.filter(
    (o) => !o.assignedNodeId && !o.assignedIncidentId
  );

  const handleToggleOfficer = (officerId: string, isCurrentlyDeployed: boolean) => {
    const sim = simRef.current;
    if (!sim) return;
    if (isCurrentlyDeployed) {
      sim.recallOfficer(officerId);
      if (deployingOfficerId === officerId) setDeployingOfficerId(null);
      setSnapshot(sim.getSnapshot());
    } else {
      const result = sim.autoDeployOfficer(officerId, selectedNodeId);
      setDeployingOfficerId(null);
      setSnapshot(sim.getSnapshot());
      if (result) {
        const ofcName =
          sim.getSnapshot().officers.find((o) => o.id === officerId)?.name ?? 'Officer';
        showToast(
          result.targetType === 'incident'
            ? `${ofcName} dispatched to collision`
            : `${ofcName} deployed to ${result.label}`
        );
      }
    }
  };

  // Mini congestion sparkline points
  const sparklinePoints = useMemo(() => {
    const pts = snapshot.telemetry;
    if (pts.length < 2) return '';
    return pts
      .map((p, idx) => {
        const x = (idx / Math.max(1, pts.length - 1)) * 120;
        const y = 24 - (Math.min(100, p.congestionPct) / 100) * 22;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [snapshot.telemetry]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* Main Interactive Map & SVG Simulation Viewport */}
      <TrafficViewport
        graph={graph}
        snapshot={snapshot}
        mapMode={mapMode}
        selectedNodeId={selectedNodeId}
        deployingOfficerId={deployingOfficerId}
        recenterSignal={recenterSignal}
        onSelectNode={handleSelectNode}
        onQuickToggleNode={handleQuickToggleNode}
        onSelectIncident={handleSelectIncident}
      />

      {/* Full-Screen Flex HUD Overlay (Zero-Overlap Responsive Layout) */}
      <div className="absolute inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 gap-2.5">
        {/* Top Navigation & Control Bar */}
        <header className="flex flex-wrap items-center justify-between gap-2">
          {/* Left: Brand & City Selector */}
          <div className="pointer-events-auto flex items-center gap-2 bg-slate-900/92 backdrop-blur-md border border-slate-700/80 rounded-xl px-2.5 py-1.5 shadow-xl">
            <div className="flex items-center gap-1.5 pr-2 border-r border-slate-700/80">
              <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-emerald-400 via-amber-400 to-rose-500 flex items-center justify-center text-slate-950 font-black text-[11px] shadow">
                TP
              </div>
              <div className="text-xs font-extrabold tracking-wide text-white leading-none">
                TRAP-PIK
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <select
                aria-label="Select city"
                value={cityId}
                onChange={(e) => handleCityChange(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs font-semibold text-slate-100 focus:outline-none focus:border-sky-400"
              >
                {Array.from(new Set(CITY_LIST.map((c) => c.country))).map((country) => {
                  const group = CITY_LIST.filter((c) => c.country === country);
                  const flag = COUNTRY_FLAGS[group[0].countryCode] ?? '';
                  return (
                    <optgroup key={country} label={`${flag} ${country}`}>
                      {group.map((c) => (
                        <option key={c.id} value={c.id}>
                          {flag} {c.city} — {c.name} ({c.drivingSide === 'left' ? 'LHT' : 'RHT'})
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </div>

            <span
              className={`hidden xl:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                citySummary.drivingSide === 'left'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                  : 'bg-sky-500/15 text-sky-300 border-sky-500/40'
              }`}
            >
              {citySummary.drivingSide === 'left' ? 'LHT' : 'RHT'}
            </span>
          </div>

          {/* Center: Map Layer Toggle & Playback Controls */}
          <div className="pointer-events-auto flex items-center gap-2 bg-slate-900/92 backdrop-blur-md border border-slate-700/80 rounded-xl px-2.5 py-1.5 shadow-xl">
            {/* District Scope Toggle: 3–5 Blocks (default) vs 6–10 Blocks (expanded) */}
            <div
              className="flex items-center bg-slate-950/80 p-0.5 rounded-lg border border-slate-800"
              title="Switch between default 3–5 block district and expanded 6–10 block district"
            >
              <button
                type="button"
                disabled={isLoadingScope}
                onClick={() => handleScopeChange('standard')}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition ${
                  mapScope === 'standard'
                    ? 'bg-sky-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                3–5 Blk
              </button>
              <button
                type="button"
                disabled={isLoadingScope}
                onClick={() => handleScopeChange('expanded')}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition ${
                  mapScope === 'expanded'
                    ? 'bg-violet-500 text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {isLoadingScope ? 'Loading…' : '6–10 Blk'}
              </button>
            </div>

            <div className="w-px h-5 bg-slate-700" />

            {/* Vector SVG vs OSM Tile Overlay Toggle */}
            <div className="flex items-center bg-slate-950/80 p-0.5 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setMapMode('vector')}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition ${
                  mapMode === 'vector'
                    ? 'bg-sky-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Vector SVG
              </button>
              <button
                type="button"
                onClick={() => setMapMode('osm')}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition ${
                  mapMode === 'osm'
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                OSM Map
              </button>
            </div>

            <div className="w-px h-5 bg-slate-700" />

            {/* Play / Pause & Speed */}
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 transition"
              title={isPlaying ? 'Pause simulation' : 'Resume simulation'}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>

            <div className="flex items-center gap-0.5">
              {[1, 2, 4].map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSimSpeed(spd)}
                  className={`px-2 py-1 rounded text-[11px] font-bold transition ${
                    simSpeed === spd
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {spd}×
                </button>
              ))}
            </div>

            <div className="w-px h-5 bg-slate-700" />

            {/* Traffic Demand */}
            <div className="flex items-center gap-1 text-[11px]">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              {[
                { label: 'Low', val: 0.6 },
                { label: 'Norm', val: 1.0 },
                { label: 'Rush', val: 1.85 },
              ].map((d) => (
                <button
                  key={d.label}
                  type="button"
                  onClick={() => handleDemandChange(d.val)}
                  className={`px-2 py-1 rounded font-semibold transition ${
                    demandLevel === d.val
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleTogglePedestrians}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition ${
                pedestriansEnabled
                  ? 'bg-sky-500/20 text-sky-300 border-sky-500/50'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
              title="Toggle regular pedestrians and jaywalkers"
            >
              <Footprints className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Walkers</span>
            </button>

            <button
              type="button"
              onClick={() => setRecenterSignal((n) => n + 1)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
              title="Center map on district"
            >
              <LocateFixed className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => void loadAndResetCity(cityId, mapScope, true)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
              title="Reset district simulation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Right: SQLite Save & Status */}
          <div className="pointer-events-auto flex items-center gap-2 bg-slate-900/92 backdrop-blur-md border border-slate-700/80 rounded-xl px-2.5 py-1.5 shadow-xl">
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-medium">
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">{dbLabel}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleSaveRules()}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition"
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>
          </div>
        </header>

        {/* Middle Area: KPI Strip (Top-Left) + Intersection Inspector (Top-Right) */}
        <div className="flex-1 min-h-0 flex items-start justify-between gap-3">
          <div className="pointer-events-auto bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-xl px-3.5 py-2 shadow-xl flex items-center gap-3.5">
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-semibold">Score</div>
              <div className="text-base font-black text-emerald-400 font-mono leading-tight">
                {snapshot.stats.score}
              </div>
              <div className="text-[9px] text-slate-500">
                Best: {Math.max(bestScore, snapshot.stats.score)}
              </div>
            </div>
            <div className="w-px h-8 bg-slate-800" />
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-semibold">Active</div>
              <div className="text-base font-bold text-slate-100 font-mono leading-tight">
                {snapshot.stats.activeVehicles}
              </div>
              <div className="text-[9px] text-slate-500">
                {snapshot.stats.throughputPerMin}/min flow
              </div>
            </div>
            <div className="w-px h-8 bg-slate-800" />
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-semibold">Congestion</div>
              <div
                className={`text-base font-bold font-mono leading-tight ${
                  snapshot.stats.congestionPct > 65
                    ? 'text-rose-400'
                    : snapshot.stats.congestionPct > 35
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {snapshot.stats.congestionPct}%
              </div>
              <div className="text-[9px] text-slate-500">
                Avg wait {snapshot.stats.avgWaitSec}s
              </div>
            </div>
            <div className="w-px h-8 bg-slate-800" />
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-semibold">Walkers</div>
              <div className="text-base font-bold text-sky-300 font-mono leading-tight">
                {snapshot.stats.activePedestrians}
              </div>
              <div className="text-[9px] text-amber-400">
                {snapshot.stats.activeJaywalkers} jaywalking
              </div>
            </div>
            <div className="w-px h-8 bg-slate-800" />
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-semibold">Collisions</div>
              <div
                className={`text-base font-bold font-mono leading-tight ${
                  snapshot.stats.collisionsTotal > 0 ? 'text-rose-400' : 'text-slate-200'
                }`}
              >
                {snapshot.stats.collisionsTotal}
              </div>
              <div className="text-[9px] text-slate-500">
                {snapshot.stats.activeIncidents} active
              </div>
            </div>
            {sparklinePoints && (
              <>
                <div className="w-px h-8 bg-slate-800" />
                <div className="hidden sm:flex flex-col items-end">
                  <span className="text-[9px] uppercase text-slate-400">Congestion Trend</span>
                  <svg width={120} height={26} className="overflow-visible">
                    <polyline
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth={1.8}
                      points={sparklinePoints}
                    />
                  </svg>
                </div>
              </>
            )}
          </div>

          {selectedNode && selectedSignal && (
            <div className="pointer-events-auto">
              <InspectorPanel
                node={selectedNode}
                signal={selectedSignal}
                waitingPedestrians={
                  simRef.current?.getWaitingPedestriansAtNode(selectedNode.id) ?? 0
                }
                stationedOfficer={stationedOfficer}
                availableOfficers={availableOfficers}
                onClose={() => setSelectedNodeId(null)}
                onSetMode={(mode) => {
                  simRef.current?.setSignalMode(selectedNode.id, mode);
                  if (simRef.current) setSnapshot(simRef.current.getSnapshot());
                }}
                onSetManualPhases={(a, b) => {
                  simRef.current?.setManualPhases(selectedNode.id, a, b);
                  if (simRef.current) setSnapshot(simRef.current.getSnapshot());
                }}
                onUpdateTimer={(patch) => {
                  simRef.current?.updateTimerConfig(selectedNode.id, patch);
                  if (simRef.current) setSnapshot(simRef.current.getSnapshot());
                }}
                onUpdateAdaptive={(patch) => {
                  simRef.current?.updateAdaptiveConfig(selectedNode.id, patch);
                  if (simRef.current) setSnapshot(simRef.current.getSnapshot());
                }}
                onDeployOfficer={(officerId) => {
                  simRef.current?.assignOfficerToNode(officerId, selectedNode.id, 'auto');
                  if (simRef.current) setSnapshot(simRef.current.getSnapshot());
                }}
                onRecallOfficer={(officerId) => {
                  simRef.current?.recallOfficer(officerId);
                  if (simRef.current) setSnapshot(simRef.current.getSnapshot());
                }}
                onSetOfficerPriority={(officerId, priority) => {
                  simRef.current?.setOfficerPriority(officerId, priority);
                  if (simRef.current) setSnapshot(simRef.current.getSnapshot());
                }}
              />
            </div>
          )}
        </div>

        {/* Bottom Area: Police Dispatch (Bottom-Left) + Quick Controls (Bottom-Right) */}
        <div className="flex items-end justify-between gap-3">
          <section className="pointer-events-auto w-76 bg-slate-900/92 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-2xl p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                <Shield className="w-4 h-4" />
                Traffic Police Dispatch
              </div>
              <span className="text-[10px] text-slate-400">
                {
                  snapshot.officers.filter((o) => !o.assignedNodeId && !o.assignedIncidentId)
                    .length
                }
                /{snapshot.officers.length} Ready
              </span>
            </div>

            <div className="space-y-1.5">
              {snapshot.officers.map((ofc) => {
                const isDeployed = Boolean(ofc.assignedNodeId || ofc.assignedIncidentId);
                const isTargeting = deployingOfficerId === ofc.id;
                const statusText = isTargeting
                  ? 'Click junction or crash…'
                  : ofc.assignedIncidentId
                  ? 'Clearing crash (3×)'
                  : ofc.assignedNodeId
                  ? graph.nodes.get(ofc.assignedNodeId)?.label ?? 'At junction'
                  : 'Off-duty / Standby';

                return (
                  <div
                    key={ofc.id}
                    className={`flex items-center justify-between gap-2 border rounded-lg px-2.5 py-1.5 transition ${
                      isDeployed
                        ? 'bg-sky-950/35 border-sky-500/40'
                        : 'bg-slate-950/60 border-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {ofc.name}
                      </div>
                      <div
                        className={`text-[10px] truncate ${
                          isTargeting
                            ? 'text-amber-300 font-medium'
                            : isDeployed
                            ? 'text-sky-300/90'
                            : 'text-slate-400'
                        }`}
                      >
                        {statusText}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {/* Manual target / move pin for this specific officer */}
                      <button
                        type="button"
                        onClick={() =>
                          setDeployingOfficerId(isTargeting ? null : ofc.id)
                        }
                        title={
                          isTargeting
                            ? 'Cancel manual placement'
                            : isDeployed
                            ? `Move ${ofc.name} to another intersection or crash`
                            : `Pick intersection or crash for ${ofc.name}`
                        }
                        className={`p-1 rounded-md border transition ${
                          isTargeting
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : 'bg-slate-800/90 hover:bg-slate-700 text-slate-300 border-slate-700'
                        }`}
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                      </button>

                      {/* Independent ON/OFF Deploy Toggle */}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isDeployed}
                        aria-label={`Toggle deploy ${ofc.name}`}
                        onClick={() => handleToggleOfficer(ofc.id, isDeployed)}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none ${
                          isDeployed ? 'bg-sky-500' : 'bg-slate-700 hover:bg-slate-600'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                            isDeployed ? 'translate-x-4.5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Incidents */}
            {snapshot.incidents.length > 0 && (
              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                <div className="text-[10px] font-bold uppercase text-rose-400 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Active Disruptions ({snapshot.incidents.length})
                </div>
                {snapshot.incidents.map((inc) => (
                  <div
                    key={inc.id}
                    className="flex items-center justify-between gap-2 bg-rose-950/50 border border-rose-800/70 rounded-lg px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-rose-200 truncate">
                        {inc.cause}
                      </div>
                      <div className="text-[10px] text-rose-300/80">
                        Clearing in {Math.ceil(inc.remainingClearSec)}s
                      </div>
                    </div>
                    {!inc.officerAssignedId && (
                      <button
                        type="button"
                        onClick={() => handleSelectIncident(inc.id)}
                        className="px-2 py-1 rounded bg-rose-500 hover:bg-rose-400 text-slate-950 text-[10px] font-bold shrink-0"
                      >
                        Dispatch
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Recent Incident Log from SQLite */}
            {recentIncidents.length > 0 && snapshot.incidents.length === 0 && (
              <div className="pt-2 border-t border-slate-800">
                <div className="text-[10px] uppercase text-slate-500 font-semibold mb-1">
                  SQLite Incident Log
                </div>
                <div className="space-y-0.5 max-h-16 overflow-y-auto">
                  {recentIncidents.slice(0, 3).map((rec) => (
                    <div key={rec.id} className="text-[10px] text-slate-400 truncate">
                      • t={Math.round(rec.simTimeSec)}s — {rec.cause}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="pointer-events-auto bg-slate-900/92 backdrop-blur-md border border-slate-700/80 rounded-xl px-3 py-2.5 shadow-xl space-y-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase font-semibold text-slate-400 mr-1">
                All Lights:
              </span>
              {(['manual', 'timer', 'adaptive'] as SignalMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleSetAllMode(m)}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-semibold capitalize"
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3 text-[10px] text-slate-400">
              <span>Click light: Inspect</span>
              <span>•</span>
              <span>Double-click: Swap phase</span>
              <span>•</span>
              <span>Drag/Scroll: Pan & Zoom</span>
            </div>
          </section>
        </div>
      </div>

      {/* Floating Toast Notification */}
      {toast && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-slate-900/95 border border-sky-500/60 text-sky-200 text-xs font-semibold shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
