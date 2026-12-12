import type {
  AdaptiveConfig,
  CityDataset,
  CollisionIncident,
  LightColor,
  MapScope,
  Pedestrian,
  PedestrianKind,
  PoliceOfficer,
  RoadGraph,
  SignalMode,
  SignalState,
  SimulationSnapshot,
  SimulationStats,
  TelemetryPoint,
  TimerConfig,
  Vehicle,
  VehicleType,
} from '../types/game';
import { normalizeAngle, samplePolyline } from './geo';
import { buildRoadGraph, findRoute } from './roadGraph';

const VEHICLE_SPECS: Record<
  VehicleType,
  {
    length: number;
    width: number;
    maxAccel: number;
    comfortDecel: number;
    speedFactor: number;
    colors: string[];
  }
> = {
  car: {
    length: 4.5,
    width: 2.0,
    maxAccel: 2.6,
    comfortDecel: 3.4,
    speedFactor: 1.0,
    colors: ['#38bdf8', '#f8fafc', '#ef4444', '#f59e0b', '#a78bfa', '#94a3b8', '#22c55e'],
  },
  van: {
    length: 5.6,
    width: 2.2,
    maxAccel: 2.0,
    comfortDecel: 2.9,
    speedFactor: 0.9,
    colors: ['#e2e8f0', '#60a5fa', '#fbbf24', '#cbd5e1'],
  },
  truck: {
    length: 8.6,
    width: 2.5,
    maxAccel: 1.35,
    comfortDecel: 2.2,
    speedFactor: 0.78,
    colors: ['#f97316', '#cbd5e1', '#3b82f6', '#10b981'],
  },
  motorcycle: {
    length: 2.3,
    width: 0.95,
    maxAccel: 3.6,
    comfortDecel: 4.2,
    speedFactor: 1.12,
    colors: ['#f43f5e', '#facc15', '#2dd4bf', '#e2e8f0', '#fb923c'],
  },
};

const OFFICER_NAMES_BY_COUNTRY: Record<string, string[]> = {
  PH: ['Ofc. Reyes', 'Ofc. Santos', 'Ofc. Cruz', 'Ofc. Bautista'],
  IN: ['Ofc. Sharma', 'Ofc. Patel', 'Ofc. Kumar', 'Ofc. Nair'],
  US: ['Ofc. Miller', 'Ofc. Garcia', 'Ofc. Brooks', 'Ofc. Carter'],
  CN: ['Ofc. Wang', 'Ofc. Li', 'Ofc. Zhang', 'Ofc. Chen'],
  RU: ['Ofc. Ivanov', 'Ofc. Petrov', 'Ofc. Volkov', 'Ofc. Sokolov'],
  GB: ['PC Smith', 'PC Jones', 'PC Taylor', 'PC Davies'],
  SG: ['Ofc. Tan', 'Ofc. Lim', 'Ofc. Lee', 'Ofc. Ng'],
  JM: ['Cst. Brown', 'Cst. Campbell', 'Cst. Williams', 'Cst. Clarke'],
  JP: ['Ofc. Sato', 'Ofc. Suzuki', 'Ofc. Takahashi', 'Ofc. Tanaka'],
  KR: ['Ofc. Kim', 'Ofc. Lee', 'Ofc. Park', 'Ofc. Choi'],
  ID: ['Ofc. Pratama', 'Ofc. Wijaya', 'Ofc. Santoso', 'Ofc. Putra'],
  MX: ['Ofc. Hernandez', 'Ofc. Lopez', 'Ofc. Martinez', 'Ofc. Gonzalez'],
  FR: ['Ofc. Martin', 'Ofc. Bernard', 'Ofc. Dubois', 'Ofc. Moreau'],
  DE: ['Ofc. Müller', 'Ofc. Schmidt', 'Ofc. Schneider', 'Ofc. Weber'],
  ZA: ['Ofc. Dlamini', 'Ofc. Nkosi', 'Ofc. Botha', 'Ofc. Ndlovu'],
  AU: ['Ofc. Wilson', 'Ofc. Kelly', 'Ofc. Nguyen', 'Ofc. Ryan'],
  ZW: ['Cst. Moyo', 'Cst. Ndlovu', 'Cst. Sibanda', 'Cst. Mpofu'],
  CL: ['Ofc. González', 'Ofc. Muñoz', 'Ofc. Rojas', 'Ofc. Díaz'],
  BR: ['Ofc. Silva', 'Ofc. Santos', 'Ofc. Oliveira', 'Ofc. Souza'],
  CO: ['Ofc. Rodríguez', 'Ofc. Gómez', 'Ofc. Vargas', 'Ofc. Ramírez'],
  TD: ['Ofc. Mahamat', 'Ofc. Moussa', 'Ofc. Ibrahim', 'Ofc. Abakar'],
  ML: ['Ofc. Traoré', 'Ofc. Diallo', 'Ofc. Coulibaly', 'Ofc. Keïta'],
  NZ: ['Cst. Smith', 'Cst. Williams', 'Cst. Brown', 'Cst. Patel'],
  ES: ['Ofc. García', 'Ofc. Fernández', 'Ofc. Sánchez', 'Ofc. Romero'],
  SE: ['Ofc. Andersson', 'Ofc. Johansson', 'Ofc. Karlsson', 'Ofc. Lindberg'],
};

const DEFAULT_OFFICER_NAMES = OFFICER_NAMES_BY_COUNTRY.PH;

const PEDESTRIAN_PROFILE_BY_COUNTRY: Record<
  string,
  { spawnRatePerMin: number; jaywalkRatio: number }
> = {
  PH: { spawnRatePerMin: 26, jaywalkRatio: 0.30 },
  IN: { spawnRatePerMin: 28, jaywalkRatio: 0.34 },
  ID: { spawnRatePerMin: 26, jaywalkRatio: 0.32 },
  MX: { spawnRatePerMin: 24, jaywalkRatio: 0.28 },
  BR: { spawnRatePerMin: 24, jaywalkRatio: 0.26 },
  CO: { spawnRatePerMin: 24, jaywalkRatio: 0.28 },
  TD: { spawnRatePerMin: 20, jaywalkRatio: 0.30 },
  ML: { spawnRatePerMin: 22, jaywalkRatio: 0.32 },
  JM: { spawnRatePerMin: 22, jaywalkRatio: 0.26 },
  ZA: { spawnRatePerMin: 22, jaywalkRatio: 0.24 },
  ZW: { spawnRatePerMin: 20, jaywalkRatio: 0.24 },
  CL: { spawnRatePerMin: 22, jaywalkRatio: 0.20 },
  US: { spawnRatePerMin: 24, jaywalkRatio: 0.22 },
  GB: { spawnRatePerMin: 22, jaywalkRatio: 0.18 },
  FR: { spawnRatePerMin: 24, jaywalkRatio: 0.22 },
  ES: { spawnRatePerMin: 24, jaywalkRatio: 0.20 },
  CN: { spawnRatePerMin: 26, jaywalkRatio: 0.16 },
  RU: { spawnRatePerMin: 20, jaywalkRatio: 0.16 },
  KR: { spawnRatePerMin: 24, jaywalkRatio: 0.14 },
  JP: { spawnRatePerMin: 26, jaywalkRatio: 0.06 },
  SG: { spawnRatePerMin: 24, jaywalkRatio: 0.07 },
  DE: { spawnRatePerMin: 20, jaywalkRatio: 0.08 },
  SE: { spawnRatePerMin: 18, jaywalkRatio: 0.06 },
  AU: { spawnRatePerMin: 20, jaywalkRatio: 0.10 },
  NZ: { spawnRatePerMin: 18, jaywalkRatio: 0.09 },
};

const REGULAR_PED_COLORS = ['#38bdf8', '#94a3b8', '#a78bfa', '#2dd4bf', '#e2e8f0'];
const JAYWALKER_COLORS = ['#fb923c', '#f59e0b', '#f97316'];
const POLICE_DETERRENCE_RADIUS_M = 45;

export interface SavedSignalRule {
  nodeId: string;
  mode: SignalMode;
  phaseA: LightColor;
  phaseB: LightColor;
  timerConfig: TimerConfig;
  adaptiveConfig: AdaptiveConfig;
}

export class TrafficSimulation {
  public readonly graph: RoadGraph;
  public readonly city: CityDataset;
  public readonly scope: MapScope;

  private vehicles = new Map<string, Vehicle>();
  private pedestrians = new Map<string, Pedestrian>();
  private signals = new Map<string, SignalState>();
  private incidents = new Map<string, CollisionIncident>();
  private officers = new Map<string, PoliceOfficer>();
  private telemetry: TelemetryPoint[] = [];

  private simTimeSec = 0;
  private spawnAccumulator = 0;
  private pedSpawnAccumulator = 0;
  private telemetryTimer = 0;
  private nextVehicleSeq = 1;
  private nextPedestrianSeq = 1;
  private nextIncidentSeq = 1;

  private exitedVehicles = 0;
  private pedestriansCrossed = 0;
  private collisionsTotal = 0;
  private pedestrianCollisionsTotal = 0;
  private totalCompletedWaitSec = 0;
  private spawnDemandMultiplier = 1.0;
  private pedestriansEnabled = true;

  // Precomputed valid portal routes & mid-block jaywalking edges
  private cachedRoutes: string[][] = [];
  private jaywalkableEdgeIds: string[] = [];

  // Optional callback when an incident occurs (for DB logging / UI toast)
  public onIncident?: (incident: CollisionIncident) => void;

  constructor(city: CityDataset, scope: MapScope = 'standard') {
    this.city = city;
    this.scope = scope;
    this.graph = buildRoadGraph(city, scope === 'expanded' ? 28 : 14);
    this.initSignals();
    this.initOfficers();
    this.precomputeRoutes();
    this.jaywalkableEdgeIds = Array.from(this.graph.edges.values())
      .filter((e) => e.lengthM >= 28)
      .map((e) => e.id);
    this.seedInitialVehicles();
    this.seedInitialPedestrians();
  }

  private initSignals(): void {
    const ids = this.graph.signalNodeIds;
    ids.forEach((nodeId, idx) => {
      const startA = idx % 2 === 0;
      const offset = (idx % 4) * 4;
      this.signals.set(nodeId, {
        nodeId,
        mode: 'timer',
        phaseA: startA ? 'green' : 'red',
        phaseB: startA ? 'red' : 'green',
        cycleTimer: offset,
        activeGroup: startA ? 'A' : 'B',
        stage: 'green',
        timerConfig: {
          greenASec: 16,
          greenBSec: 16,
          yellowSec: 3,
          allRedSec: 1,
          offsetSec: offset,
        },
        adaptiveConfig: {
          minGreenSec: 8,
          maxGreenSec: 32,
          queueThreshold: 3,
          maxWaitSec: 18,
        },
        isConflicting: false,
      });
    });
  }

  private initOfficers(): void {
    const baseNames =
      OFFICER_NAMES_BY_COUNTRY[this.city.countryCode] ?? DEFAULT_OFFICER_NAMES;
    const prefix = baseNames[0]?.split(' ')[0] ?? 'Ofc.';
    const names =
      this.scope === 'expanded'
        ? [...baseNames, `${prefix} Unit 5`, `${prefix} Unit 6`]
        : baseNames;
    names.forEach((name, idx) => {
      const id = `ofc_${idx + 1}`;
      this.officers.set(id, {
        id,
        name,
        assignedNodeId: null,
        assignedIncidentId: null,
        x: 0,
        y: 0,
        priorityGroup: 'auto',
        animPhase: idx * 1.2,
      });
    });
  }

  private precomputeRoutes(): void {
    const portals = this.graph.portalNodeIds;
    const routes: string[][] = [];
    for (let i = 0; i < portals.length; i++) {
      const from = portals[i];
      const fromNode = this.graph.nodes.get(from);
      if (!fromNode || fromNode.outEdges.length === 0) continue;
      for (let j = 0; j < portals.length; j++) {
        if (i === j) continue;
        const to = portals[j];
        const toNode = this.graph.nodes.get(to);
        if (!toNode || toNode.inEdges.length === 0) continue;
        const route = findRoute(this.graph, from, to);
        if (route && route.length >= 2) {
          routes.push(route);
        }
      }
    }
    // Fallback: if map has mostly one-ways with few portal-to-portal pairs, include internal long routes
    if (routes.length < 6) {
      const allIds = Array.from(this.graph.nodes.keys());
      for (let i = 0; i < Math.min(allIds.length, 25); i++) {
        for (let j = allIds.length - 1; j >= Math.max(0, allIds.length - 25); j--) {
          if (i === j) continue;
          const r = findRoute(this.graph, allIds[i], allIds[j]);
          if (r && r.length >= 2) routes.push(r);
          if (routes.length >= 40) break;
        }
        if (routes.length >= 40) break;
      }
    }
    this.cachedRoutes = routes;
  }

  private seedInitialVehicles(): void {
    // Spawn a lively initial set of vehicles so the city is immediately in motion
    const count = this.scope === 'expanded' ? 24 : 14;
    for (let i = 0; i < count; i++) {
      this.trySpawnVehicle(true);
    }
  }

  private seedInitialPedestrians(): void {
    if (!this.pedestriansEnabled) return;
    const total = this.scope === 'expanded' ? 18 : 10;
    const regularCount = this.scope === 'expanded' ? 14 : 8;
    for (let i = 0; i < total; i++) {
      this.trySpawnPedestrian(i < regularCount ? 'regular' : 'jaywalker');
    }
  }

  public setPedestriansEnabled(enabled: boolean): void {
    this.pedestriansEnabled = enabled;
    if (!enabled) {
      for (const [id, p] of this.pedestrians.entries()) {
        if (p.state !== 'struck') {
          this.pedestrians.delete(id);
        }
      }
    } else if (this.pedestrians.size === 0) {
      this.seedInitialPedestrians();
    }
  }

  public getPedestriansEnabled(): boolean {
    return this.pedestriansEnabled;
  }

  public getWaitingPedestriansAtNode(nodeId: string): number {
    let count = 0;
    for (const p of this.pedestrians.values()) {
      if (p.nodeId === nodeId && p.state === 'waiting') count++;
    }
    return count;
  }

  public setDemandMultiplier(mult: number): void {
    this.spawnDemandMultiplier = Math.max(0.2, Math.min(3.0, mult));
  }

  public getDemandMultiplier(): number {
    return this.spawnDemandMultiplier;
  }

  // --- Signal Control API ---

  public setSignalMode(nodeId: string, mode: SignalMode): void {
    const sig = this.signals.get(nodeId);
    if (!sig) return;
    sig.mode = mode;
    if (mode !== 'manual') {
      // Restore non-conflicting state when returning to automated control
      if (sig.phaseA === 'green' && sig.phaseB === 'green') {
        sig.phaseB = 'red';
        sig.activeGroup = 'A';
        sig.stage = 'green';
        sig.cycleTimer = 0;
        sig.isConflicting = false;
      }
    }
  }

  /**
   * Manual override: allows setting Phase A and Phase B independently — including
   * conflicting greens (both 'green'), which creates realistic intersection collision risks.
   */
  public setManualPhases(nodeId: string, phaseA: LightColor, phaseB: LightColor): void {
    const sig = this.signals.get(nodeId);
    if (!sig) return;
    sig.mode = 'manual';
    sig.phaseA = phaseA;
    sig.phaseB = phaseB;
    sig.isConflicting = phaseA === 'green' && phaseB === 'green';
    if (phaseA === 'green' && phaseB !== 'green') sig.activeGroup = 'A';
    else if (phaseB === 'green' && phaseA !== 'green') sig.activeGroup = 'B';
  }

  public toggleManualPhase(nodeId: string): void {
    const sig = this.signals.get(nodeId);
    if (!sig) return;
    sig.mode = 'manual';
    if (sig.phaseA === 'green' && sig.phaseB === 'red') {
      sig.phaseA = 'red';
      sig.phaseB = 'green';
      sig.activeGroup = 'B';
    } else {
      sig.phaseA = 'green';
      sig.phaseB = 'red';
      sig.activeGroup = 'A';
    }
    sig.isConflicting = false;
  }

  public updateTimerConfig(nodeId: string, patch: Partial<TimerConfig>): void {
    const sig = this.signals.get(nodeId);
    if (!sig) return;
    sig.timerConfig = { ...sig.timerConfig, ...patch };
  }

  public updateAdaptiveConfig(nodeId: string, patch: Partial<AdaptiveConfig>): void {
    const sig = this.signals.get(nodeId);
    if (!sig) return;
    sig.adaptiveConfig = { ...sig.adaptiveConfig, ...patch };
  }

  public setAllSignalsMode(mode: SignalMode): void {
    for (const id of this.signals.keys()) {
      this.setSignalMode(id, mode);
    }
  }

  // --- Police Deployment API ---

  public assignOfficerToNode(
    officerId: string,
    nodeId: string,
    priorityGroup: 'auto' | 'A' | 'B' = 'auto'
  ): boolean {
    const officer = this.officers.get(officerId);
    const node = this.graph.nodes.get(nodeId);
    if (!officer || !node) return false;

    // Unassign from any previous incident
    if (officer.assignedIncidentId) {
      const prevInc = this.incidents.get(officer.assignedIncidentId);
      if (prevInc && prevInc.officerAssignedId === officerId) {
        prevInc.officerAssignedId = null;
      }
    }

    officer.assignedNodeId = nodeId;
    officer.assignedIncidentId = null;
    officer.priorityGroup = priorityGroup;
    officer.x = node.x;
    officer.y = node.y;
    return true;
  }

  public assignOfficerToIncident(officerId: string, incidentId: string): boolean {
    const officer = this.officers.get(officerId);
    const inc = this.incidents.get(incidentId);
    if (!officer || !inc) return false;

    // Clear previous incident assignment if any
    if (officer.assignedIncidentId) {
      const prevInc = this.incidents.get(officer.assignedIncidentId);
      if (prevInc && prevInc.officerAssignedId === officerId) {
        prevInc.officerAssignedId = null;
      }
    }

    officer.assignedNodeId = null;
    officer.assignedIncidentId = incidentId;
    officer.x = inc.x + 3.2;
    officer.y = inc.y + 3.2;
    inc.officerAssignedId = officerId;
    return true;
  }

  public setOfficerPriority(officerId: string, priority: 'auto' | 'A' | 'B'): void {
    const officer = this.officers.get(officerId);
    if (officer) officer.priorityGroup = priority;
  }

  public recallOfficer(officerId: string): void {
    const officer = this.officers.get(officerId);
    if (!officer) return;
    if (officer.assignedIncidentId) {
      const inc = this.incidents.get(officer.assignedIncidentId);
      if (inc && inc.officerAssignedId === officerId) inc.officerAssignedId = null;
    }
    officer.assignedNodeId = null;
    officer.assignedIncidentId = null;
    officer.priorityGroup = 'auto';
  }

  /**
   * Independently deploys a specific officer to the highest-priority target:
   * 1) an unassigned active collision incident,
   * 2) the preferred (currently selected) unstaffed intersection, or
   * 3) the most congested unstaffed signalized intersection.
   */
  public autoDeployOfficer(
    officerId: string,
    preferredNodeId?: string | null
  ): { targetType: 'incident' | 'node'; label: string } | null {
    const officer = this.officers.get(officerId);
    if (!officer) return null;

    // 1. Prioritize any unassigned active collision
    for (const inc of this.incidents.values()) {
      if (!inc.officerAssignedId) {
        this.assignOfficerToIncident(officerId, inc.id);
        return { targetType: 'incident', label: inc.cause };
      }
    }

    const staffedNodes = new Set<string>();
    for (const o of this.officers.values()) {
      if (o.id !== officerId && o.assignedNodeId) {
        staffedNodes.add(o.assignedNodeId);
      }
    }

    // 2. Use currently selected intersection if unstaffed
    if (
      preferredNodeId &&
      this.signals.has(preferredNodeId) &&
      !staffedNodes.has(preferredNodeId)
    ) {
      this.assignOfficerToNode(officerId, preferredNodeId, 'auto');
      return {
        targetType: 'node',
        label: this.graph.nodes.get(preferredNodeId)?.label ?? 'Intersection',
      };
    }

    // 3. Pick the busiest unstaffed signalized intersection
    let bestNodeId: string | null = null;
    let bestScore = -1;
    for (const nodeId of this.graph.signalNodeIds) {
      if (staffedNodes.has(nodeId)) continue;
      const q = this.getApproachQueueStats(nodeId);
      const node = this.graph.nodes.get(nodeId);
      const score = q.queueA + q.queueB + (node ? node.inEdges.length * 0.2 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestNodeId = nodeId;
      }
    }

    if (bestNodeId) {
      this.assignOfficerToNode(officerId, bestNodeId, 'auto');
      return {
        targetType: 'node',
        label: this.graph.nodes.get(bestNodeId)?.label ?? 'Intersection',
      };
    }

    return null;
  }

  // --- Persistence Helpers ---

  public exportSignalRules(): SavedSignalRule[] {
    return Array.from(this.signals.values()).map((s) => ({
      nodeId: s.nodeId,
      mode: s.mode,
      phaseA: s.phaseA,
      phaseB: s.phaseB,
      timerConfig: { ...s.timerConfig },
      adaptiveConfig: { ...s.adaptiveConfig },
    }));
  }

  public importSignalRules(rules: SavedSignalRule[]): void {
    for (const r of rules) {
      const sig = this.signals.get(r.nodeId);
      if (!sig) continue;
      sig.mode = r.mode;
      sig.phaseA = r.phaseA;
      sig.phaseB = r.phaseB;
      sig.timerConfig = { ...r.timerConfig };
      sig.adaptiveConfig = { ...r.adaptiveConfig };
      sig.isConflicting = sig.phaseA === 'green' && sig.phaseB === 'green';
    }
  }

  // --- Main Simulation Step ---

  public step(rawDt: number): void {
    const dt = Math.min(rawDt, 0.1);
    if (dt <= 0) return;

    this.simTimeSec += dt;

    this.updateOfficers(dt);
    this.updateSignals(dt);
    this.updateSpawning(dt);
    this.updatePedestrianSpawning(dt);
    this.updatePedestrians(dt);
    this.updateVehicles(dt);
    this.detectCollisions();
    this.detectPedestrianCollisions();
    this.updateIncidents(dt);
    this.updateTelemetry(dt);
  }

  private updateOfficers(dt: number): void {
    for (const officer of this.officers.values()) {
      if (officer.assignedNodeId || officer.assignedIncidentId) {
        officer.animPhase = (officer.animPhase + dt * 4.5) % (Math.PI * 2);
      }
      // If officer is directing an intersection with an explicit priority group, override signal cleanly
      if (officer.assignedNodeId) {
        const sig = this.signals.get(officer.assignedNodeId);
        if (sig && officer.priorityGroup !== 'auto') {
          sig.phaseA = officer.priorityGroup === 'A' ? 'green' : 'red';
          sig.phaseB = officer.priorityGroup === 'B' ? 'green' : 'red';
          sig.isConflicting = false;
        }
      }
    }
  }

  private getApproachQueueStats(nodeId: string): {
    queueA: number;
    queueB: number;
    maxWaitA: number;
    maxWaitB: number;
  } {
    const node = this.graph.nodes.get(nodeId);
    if (!node) return { queueA: 0, queueB: 0, maxWaitA: 0, maxWaitB: 0 };

    let queueA = 0;
    let queueB = 0;
    let maxWaitA = 0;
    let maxWaitB = 0;

    const inSet = new Set(node.inEdges);
    for (const v of this.vehicles.values()) {
      if (v.crashed || !inSet.has(v.edgeId)) continue;
      const edge = this.graph.edges.get(v.edgeId);
      if (!edge) continue;
      // Count vehicles within 55m of the intersection moving slowly
      if (edge.lengthM - v.distanceAlongEdge < 55 && v.speed < 3.0) {
        if (edge.phaseGroup === 'A') {
          queueA++;
          if (v.waitTimeSec > maxWaitA) maxWaitA = v.waitTimeSec;
        } else {
          queueB++;
          if (v.waitTimeSec > maxWaitB) maxWaitB = v.waitTimeSec;
        }
      }
    }

    return { queueA, queueB, maxWaitA, maxWaitB };
  }

  private updateSignals(dt: number): void {
    for (const sig of this.signals.values()) {
      if (sig.mode === 'manual') {
        sig.isConflicting = sig.phaseA === 'green' && sig.phaseB === 'green';
        continue;
      }

      // Check if an officer is manually prioritizing a specific phase here
      const officerHere = this.getOfficerAtNode(sig.nodeId);
      if (officerHere && officerHere.priorityGroup !== 'auto') {
        continue;
      }

      sig.cycleTimer += dt;
      const cfg = sig.timerConfig;

      if (sig.mode === 'timer') {
        const greenDur = sig.activeGroup === 'A' ? cfg.greenASec : cfg.greenBSec;
        if (sig.stage === 'green' && sig.cycleTimer >= greenDur) {
          sig.stage = 'yellow';
          sig.cycleTimer = 0;
        } else if (sig.stage === 'yellow' && sig.cycleTimer >= cfg.yellowSec) {
          sig.stage = cfg.allRedSec > 0 ? 'all_red' : 'green';
          sig.cycleTimer = 0;
          if (sig.stage === 'green') {
            sig.activeGroup = sig.activeGroup === 'A' ? 'B' : 'A';
          }
        } else if (sig.stage === 'all_red' && sig.cycleTimer >= cfg.allRedSec) {
          sig.stage = 'green';
          sig.cycleTimer = 0;
          sig.activeGroup = sig.activeGroup === 'A' ? 'B' : 'A';
        }
      } else if (sig.mode === 'adaptive') {
        const acfg = sig.adaptiveConfig;
        if (sig.stage === 'green') {
          const q = this.getApproachQueueStats(sig.nodeId);
          const curQueue = sig.activeGroup === 'A' ? q.queueA : q.queueB;
          const oppQueue = sig.activeGroup === 'A' ? q.queueB : q.queueA;
          const oppWait = sig.activeGroup === 'A' ? q.maxWaitB : q.maxWaitA;

          const shouldSwitch =
            sig.cycleTimer >= acfg.maxGreenSec ||
            (sig.cycleTimer >= acfg.minGreenSec &&
              ((oppQueue >= acfg.queueThreshold && oppQueue > curQueue) ||
                oppWait >= acfg.maxWaitSec ||
                (curQueue === 0 && oppQueue > 0)));

          if (shouldSwitch) {
            sig.stage = 'yellow';
            sig.cycleTimer = 0;
          }
        } else if (sig.stage === 'yellow' && sig.cycleTimer >= cfg.yellowSec) {
          sig.stage = 'all_red';
          sig.cycleTimer = 0;
        } else if (sig.stage === 'all_red' && sig.cycleTimer >= Math.max(0.8, cfg.allRedSec)) {
          sig.stage = 'green';
          sig.cycleTimer = 0;
          sig.activeGroup = sig.activeGroup === 'A' ? 'B' : 'A';
        }
      }

      // Apply stage to phase colors
      if (sig.stage === 'all_red') {
        sig.phaseA = 'red';
        sig.phaseB = 'red';
      } else if (sig.activeGroup === 'A') {
        sig.phaseA = sig.stage === 'green' ? 'green' : 'yellow';
        sig.phaseB = 'red';
      } else {
        sig.phaseA = 'red';
        sig.phaseB = sig.stage === 'green' ? 'green' : 'yellow';
      }
      sig.isConflicting = false;
    }
  }

  private updateSpawning(dt: number): void {
    const scopeMult = this.scope === 'expanded' ? 1.55 : 1.0;
    const ratePerSec =
      (this.city.trafficProfile.spawnRatePerMin / 60) *
      this.spawnDemandMultiplier *
      scopeMult;
    this.spawnAccumulator += dt * ratePerSec;

    const maxVehicles = this.scope === 'expanded' ? 170 : 95;
    while (this.spawnAccumulator >= 1 && this.vehicles.size < maxVehicles) {
      this.spawnAccumulator -= 1;
      this.trySpawnVehicle(false);
    }
  }

  private isOfficerNear(x: number, y: number, radiusM = POLICE_DETERRENCE_RADIUS_M): boolean {
    const r2 = radiusM * radiusM;
    for (const o of this.officers.values()) {
      if (!o.assignedNodeId && !o.assignedIncidentId) continue;
      const dx = o.x - x;
      const dy = o.y - y;
      if (dx * dx + dy * dy <= r2) return true;
    }
    return false;
  }

  private updatePedestrianSpawning(dt: number): void {
    if (!this.pedestriansEnabled) return;
    const profile = PEDESTRIAN_PROFILE_BY_COUNTRY[this.city.countryCode] ?? {
      spawnRatePerMin: 22,
      jaywalkRatio: 0.2,
    };
    const scopeMult = this.scope === 'expanded' ? 1.5 : 1.0;
    const ratePerSec =
      (profile.spawnRatePerMin / 60) * this.spawnDemandMultiplier * scopeMult;
    this.pedSpawnAccumulator += dt * ratePerSec;

    const maxPedestrians = this.scope === 'expanded' ? 80 : 45;
    while (this.pedSpawnAccumulator >= 1 && this.pedestrians.size < maxPedestrians) {
      this.pedSpawnAccumulator -= 1;
      const kind: PedestrianKind =
        Math.random() < profile.jaywalkRatio ? 'jaywalker' : 'regular';
      this.trySpawnPedestrian(kind);
    }
  }

  public trySpawnPedestrian(kind: PedestrianKind): Pedestrian | null {
    if (kind === 'regular' || this.jaywalkableEdgeIds.length === 0) {
      const cws = this.graph.crosswalks;
      if (cws.length === 0) return null;
      const cw = cws[Math.floor(Math.random() * cws.length)];
      const flip = Math.random() < 0.5;
      const start = flip ? cw.p2 : cw.p1;
      const end = flip ? cw.p1 : cw.p2;
      const jitter = (Math.random() - 0.5) * 1.4;
      const sx = start.x + Math.cos(cw.angle) * jitter;
      const sy = start.y + Math.sin(cw.angle) * jitter;
      const ex = end.x + Math.cos(cw.angle) * jitter;
      const ey = end.y + Math.sin(cw.angle) * jitter;

      const id = `ped_${this.nextPedestrianSeq++}`;
      const ped: Pedestrian = {
        id,
        kind: 'regular',
        state: 'waiting',
        edgeId: cw.edgeId,
        nodeId: cw.nodeId,
        phaseGroup: cw.phaseGroup,
        crosswalkId: cw.id,
        distAlongEdge: cw.distFromEdgeStart,
        startX: sx,
        startY: sy,
        endX: ex,
        endY: ey,
        progress: 0,
        speed: 1.35 + Math.random() * 0.3,
        x: sx,
        y: sy,
        heading: Math.atan2(ey - sy, ex - sx),
        color: REGULAR_PED_COLORS[Math.floor(Math.random() * REGULAR_PED_COLORS.length)],
        waitTimeSec: 0,
        animPhase: Math.random() * Math.PI * 2,
        incidentId: null,
      };
      this.pedestrians.set(id, ped);
      return ped;
    }

    // Jaywalker: mid-block crossing on an edge > 28m
    for (let attempt = 0; attempt < 5; attempt++) {
      const edgeId =
        this.jaywalkableEdgeIds[Math.floor(Math.random() * this.jaywalkableEdgeIds.length)];
      const edge = this.graph.edges.get(edgeId);
      if (!edge) continue;

      const distAlong = 10 + Math.random() * Math.max(4, edge.lengthM - 20);
      const sample = samplePolyline(edge.points, edge.cumulativeLengths, distAlong, 0);

      // Police deterrence: jaywalkers won't step off curb within 45m of a deployed officer
      if (this.isOfficerNear(sample.x, sample.y, POLICE_DETERRENCE_RADIUS_M)) {
        continue;
      }

      const nx = Math.sin(sample.heading);
      const ny = -Math.cos(sample.heading);
      const halfSpan = edge.lanes > 1 ? 4.2 : 3.5;
      const flip = Math.random() < 0.5;
      const sSign = flip ? 1 : -1;
      const sx = sample.x + nx * halfSpan * sSign;
      const sy = sample.y + ny * halfSpan * sSign;
      const ex = sample.x - nx * halfSpan * sSign;
      const ey = sample.y - ny * halfSpan * sSign;

      const id = `ped_${this.nextPedestrianSeq++}`;
      const ped: Pedestrian = {
        id,
        kind: 'jaywalker',
        state: 'waiting',
        edgeId,
        nodeId: null,
        phaseGroup: null,
        crosswalkId: null,
        distAlongEdge: distAlong,
        startX: sx,
        startY: sy,
        endX: ex,
        endY: ey,
        progress: 0,
        speed: 1.85 + Math.random() * 0.5,
        x: sx,
        y: sy,
        heading: Math.atan2(ey - sy, ex - sx),
        color: JAYWALKER_COLORS[Math.floor(Math.random() * JAYWALKER_COLORS.length)],
        waitTimeSec: 0,
        animPhase: Math.random() * Math.PI * 2,
        incidentId: null,
      };
      this.pedestrians.set(id, ped);
      return ped;
    }

    return null;
  }

  private updatePedestrians(dt: number): void {
    const completed: string[] = [];

    for (const ped of this.pedestrians.values()) {
      if (ped.state === 'struck') {
        ped.waitTimeSec += dt;
        continue;
      }

      if (ped.state === 'waiting') {
        ped.waitTimeSec += dt;

        if (ped.kind === 'regular' && ped.nodeId && ped.phaseGroup) {
          const sig = this.signals.get(ped.nodeId);
          if (!sig) {
            ped.state = 'crossing';
          } else {
            const vehicleLight =
              ped.phaseGroup === 'A' ? sig.phaseA : sig.phaseB;
            const isAllRedScramble = sig.phaseA === 'red' && sig.phaseB === 'red';
            if (isAllRedScramble || vehicleLight === 'red') {
              ped.state = 'crossing';
            }
          }
        } else if (ped.kind === 'jaywalker') {
          // Police deterrence holds jaywalkers on the curb
          if (this.isOfficerNear(ped.x, ped.y, POLICE_DETERRENCE_RADIUS_M)) {
            if (ped.waitTimeSec > 18) completed.push(ped.id);
            continue;
          }
          // Jaywalkers dart out after a brief glance (0.6-1.8s) even with live traffic
          if (ped.waitTimeSec >= 0.8) {
            ped.state = 'crossing';
          }
        }
      }

      if (ped.state === 'crossing') {
        const span = Math.max(2, Math.hypot(ped.endX - ped.startX, ped.endY - ped.startY));
        ped.progress += (ped.speed * dt) / span;
        ped.animPhase = (ped.animPhase + dt * (ped.kind === 'jaywalker' ? 11 : 7)) % (Math.PI * 2);

        if (ped.progress >= 1) {
          completed.push(ped.id);
          this.pedestriansCrossed += 1;
        } else {
          ped.x = ped.startX + (ped.endX - ped.startX) * ped.progress;
          ped.y = ped.startY + (ped.endY - ped.startY) * ped.progress;
        }
      }
    }

    for (const id of completed) {
      this.pedestrians.delete(id);
    }
  }

  private pickVehicleType(): VehicleType {
    const mix = this.city.trafficProfile.mix;
    const r = Math.random();
    let acc = 0;
    for (const type of ['car', 'motorcycle', 'van', 'truck'] as VehicleType[]) {
      acc += mix[type] ?? 0;
      if (r <= acc) return type;
    }
    return 'car';
  }

  private trySpawnVehicle(randomProgress: boolean): void {
    if (this.cachedRoutes.length === 0) return;

    for (let attempt = 0; attempt < 6; attempt++) {
      const route = this.cachedRoutes[Math.floor(Math.random() * this.cachedRoutes.length)];
      const firstEdgeId = route[0];
      const edge = this.graph.edges.get(firstEdgeId);
      if (!edge) continue;

      const spawnDist = randomProgress ? Math.random() * Math.max(1, edge.lengthM * 0.65) : 1.5;

      // Ensure clear spawn space
      let blocked = false;
      for (const v of this.vehicles.values()) {
        if (v.edgeId === firstEdgeId && Math.abs(v.distanceAlongEdge - spawnDist) < 11) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const type = this.pickVehicleType();
      const spec = VEHICLE_SPECS[type];
      const color = spec.colors[Math.floor(Math.random() * spec.colors.length)];
      const aggr = Math.max(
        0.05,
        Math.min(0.98, this.city.trafficProfile.aggressiveness + (Math.random() - 0.5) * 0.35)
      );

      const maxSpeed = edge.maxSpeedMs * spec.speedFactor * (0.9 + Math.random() * 0.22);
      const sideSign = this.city.drivingSide === 'right' ? 1 : -1;
      const lateralOffset = type === 'motorcycle' ? sideSign * (Math.random() * 1.1 - 0.3) : 0;
      const sample = samplePolyline(edge.points, edge.cumulativeLengths, spawnDist, lateralOffset);

      const id = `veh_${this.nextVehicleSeq++}`;
      const vehicle: Vehicle = {
        id,
        type,
        color,
        edgeId: firstEdgeId,
        route,
        routeIndex: 0,
        distanceAlongEdge: spawnDist,
        lateralOffset,
        speed: randomProgress ? maxSpeed * 0.65 : maxSpeed * 0.5,
        maxSpeed,
        accel: 0,
        length: spec.length,
        width: spec.width,
        x: sample.x,
        y: sample.y,
        heading: sample.heading,
        braking: false,
        turning: 'none',
        patience: 1.0,
        aggressiveness: aggr,
        waitTimeSec: 0,
        crashed: false,
        incidentId: null,
      };

      this.vehicles.set(id, vehicle);
      return;
    }
  }

  private getOfficerAtNode(nodeId: string): PoliceOfficer | null {
    for (const o of this.officers.values()) {
      if (o.assignedNodeId === nodeId) return o;
    }
    return null;
  }

  private updateVehicles(dt: number): void {
    // Group vehicles by edge for O(k log k) car-following lookup
    const byEdge = new Map<string, Vehicle[]>();
    for (const v of this.vehicles.values()) {
      let arr = byEdge.get(v.edgeId);
      if (!arr) {
        arr = [];
        byEdge.set(v.edgeId, arr);
      }
      arr.push(v);
    }
    for (const arr of byEdge.values()) {
      arr.sort((a, b) => a.distanceAlongEdge - b.distanceAlongEdge);
    }

    const toRemove: string[] = [];

    for (const [edgeId, list] of byEdge.entries()) {
      const edge = this.graph.edges.get(edgeId);
      if (!edge) continue;

      const destSignal = this.signals.get(edge.to);
      const officerAtDest = this.getOfficerAtNode(edge.to);

      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        if (v.crashed) {
          v.speed = 0;
          v.accel = 0;
          v.braking = true;
          v.waitTimeSec += dt;
          continue;
        }

        const spec = VEHICLE_SPECS[v.type];
        const desiredSpeed = Math.min(v.maxSpeed, edge.maxSpeedMs * spec.speedFactor);

        // Compute distance to closest obstacle ahead (leading vehicle, stop line, or incident)
        let obstacleGap = Infinity;
        let obstacleSpeed = desiredSpeed;

        // 1. Leading vehicle on same edge
        if (i < list.length - 1) {
          const lead = list[i + 1];
          // Motorcycles can filter slightly closer past stopped cars
          const filterBonus = v.type === 'motorcycle' && lead.speed < 1.5 ? 0.65 : 0;
          const gap =
            lead.distanceAlongEdge -
            v.distanceAlongEdge -
            (lead.length + v.length) * 0.5 +
            filterBonus;
          if (gap < obstacleGap) {
            obstacleGap = gap;
            obstacleSpeed = lead.speed;
          }
        } else if (v.routeIndex + 1 < v.route.length) {
          // Check tail of next edge in route so vehicles don't pile into gridlock
          const nextEdgeId = v.route[v.routeIndex + 1];
          const nextList = byEdge.get(nextEdgeId);
          if (nextList && nextList.length > 0) {
            const tail = nextList[0];
            const gap =
              edge.lengthM -
              v.distanceAlongEdge +
              tail.distanceAlongEdge -
              (tail.length + v.length) * 0.5;
            if (gap < obstacleGap) {
              obstacleGap = gap;
              obstacleSpeed = tail.speed;
            }
          }
        }

        // 2. Traffic light stop line at edge.to
        const stopLineDist = Math.max(0, edge.lengthM - 5.5);
        const distToStopLine = stopLineDist - v.distanceAlongEdge;
        if (destSignal && distToStopLine > -1.2 && distToStopLine < 42) {
          const light: LightColor =
            edge.phaseGroup === 'A' ? destSignal.phaseA : destSignal.phaseB;

          // Impatient aggressive drivers might run late-yellow or red if NO police officer is present
          const canRunRed =
            !officerAtDest &&
            v.patience < 0.12 &&
            v.aggressiveness > 0.72 &&
            distToStopLine < 6 &&
            light === 'red';

          const mustStop =
            !canRunRed &&
            (light === 'red' || (light === 'yellow' && distToStopLine > 6.5));

          if (mustStop && distToStopLine < obstacleGap) {
            obstacleGap = Math.max(0.1, distToStopLine - v.length * 0.5);
            obstacleSpeed = 0;
          }
        }

        // 3. Crossing pedestrians (regular crosswalks & mid-block jaywalkers) on this edge
        for (const ped of this.pedestrians.values()) {
          if (ped.state !== 'crossing' || ped.edgeId !== edgeId) continue;
          if (ped.progress < 0.08 || ped.progress > 0.92) continue;

          const distToPed = ped.distAlongEdge - v.distanceAlongEdge - (v.length * 0.5 + 1.2);
          const detectRange = ped.kind === 'jaywalker' ? 11.5 : 24;
          if (distToPed > -1.0 && distToPed < detectRange && distToPed < obstacleGap) {
            obstacleGap = Math.max(0.1, distToPed);
            obstacleSpeed = 0;
          }
        }

        // 4. Active collision incidents near this edge
        for (const inc of this.incidents.values()) {
          if (!inc.edgeIds.includes(edgeId) && inc.nodeId !== edge.to) continue;
          // If an officer is directing traffic at the incident and it's > 40% cleared, let vehicles creep past
          const canBypass =
            inc.officerAssignedId !== null &&
            inc.remainingClearSec < inc.totalClearSec * 0.6;
          if (canBypass) continue;

          const distToInc = Math.hypot(inc.x - v.x, inc.y - v.y) - (v.length * 0.5 + 3.5);
          if (distToInc > -2 && distToInc < 22 && distToInc < obstacleGap) {
            obstacleGap = Math.max(0.1, distToInc);
            obstacleSpeed = 0;
          }
        }

        // Intelligent Driver Model (IDM) acceleration
        const aMax = spec.maxAccel * (officerAtDest ? 1.25 : 1.0);
        const bComf = spec.comfortDecel;
        const s0 = v.type === 'motorcycle' ? 1.2 : 2.2;
        const T = v.type === 'motorcycle' ? 0.85 : 1.25;

        const freeTerm = 1 - Math.pow(v.speed / Math.max(1, desiredSpeed), 4);
        let interactionTerm = 0;

        if (obstacleGap < 60) {
          const dv = v.speed - obstacleSpeed;
          const sStar =
            s0 +
            Math.max(0, v.speed * T + (v.speed * dv) / (2 * Math.sqrt(aMax * bComf)));
          const safeGap = Math.max(0.25, obstacleGap);
          interactionTerm = Math.pow(sStar / safeGap, 2);
        }

        const accel = Math.max(-7.5, Math.min(aMax, aMax * (freeTerm - interactionTerm)));
        v.accel = accel;
        v.speed = Math.max(0, Math.min(desiredSpeed * 1.15, v.speed + accel * dt));
        v.braking = accel < -0.6 || v.speed < 0.4;

        // Track wait time & patience
        if (v.speed < 0.8) {
          v.waitTimeSec += dt;
          v.patience = Math.max(0, v.patience - dt * 0.022 * (0.6 + v.aggressiveness));
        } else {
          v.patience = Math.min(1, v.patience + dt * 0.05);
        }

        // Advance along edge
        v.distanceAlongEdge += v.speed * dt;

        // Compute turn indicator when approaching end of edge
        v.turning = 'none';
        if (
          edge.lengthM - v.distanceAlongEdge < 22 &&
          v.routeIndex + 1 < v.route.length
        ) {
          const nextEdge = this.graph.edges.get(v.route[v.routeIndex + 1]);
          if (nextEdge) {
            const diff = normalizeAngle(nextEdge.startBearing - edge.endBearing);
            if (diff > 0.42) v.turning = 'left';
            else if (diff < -0.42) v.turning = 'right';
          }
        }

        // Transition to next edge or exit simulation
        if (v.distanceAlongEdge >= edge.lengthM) {
          const overflow = v.distanceAlongEdge - edge.lengthM;
          v.routeIndex += 1;
          if (v.routeIndex >= v.route.length) {
            toRemove.push(v.id);
            this.exitedVehicles += 1;
            this.totalCompletedWaitSec += v.waitTimeSec;
            continue;
          }
          v.edgeId = v.route[v.routeIndex];
          v.distanceAlongEdge = overflow;
        }

        const curEdge = this.graph.edges.get(v.edgeId)!;
        const sample = samplePolyline(
          curEdge.points,
          curEdge.cumulativeLengths,
          v.distanceAlongEdge,
          v.lateralOffset
        );
        v.x = sample.x;
        v.y = sample.y;
        v.heading = sample.heading;
      }
    }

    for (const id of toRemove) {
      this.vehicles.delete(id);
    }
  }

  private detectCollisions(): void {
    const active = Array.from(this.vehicles.values()).filter((v) => !v.crashed && v.speed > 1.2);
    const n = active.length;
    if (n < 2) return;

    for (let i = 0; i < n; i++) {
      const a = active[i];
      if (a.crashed) continue;
      for (let j = i + 1; j < n; j++) {
        const b = active[j];
        if (b.crashed) continue;

        // Only trigger collisions between vehicles on DIFFERENT edges (crossing/conflicting paths)
        // or aggressive perpendicular movements
        if (a.edgeId === b.edgeId) continue;

        const headingDiff = Math.abs(normalizeAngle(a.heading - b.heading));
        // Ignore opposite-direction parallel traffic on adjacent lanes (headingDiff ~ PI)
        if (headingDiff > 2.65 || headingDiff < 0.38) continue;

        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const hitRadius = (a.width + b.width) * 0.42 + (a.length + b.length) * 0.14;
        if (dx * dx + dy * dy < hitRadius * hitRadius) {
          this.triggerCollision(a, b);
          break;
        }
      }
    }
  }

  private triggerCollision(a: Vehicle, b: Vehicle): void {
    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5;

    // Find nearest intersection node
    let nearestNodeId: string | null = null;
    let bestDist = 24;
    let cause = 'Intersection crossing collision';

    for (const node of this.graph.nodes.values()) {
      const d = Math.hypot(node.x - midX, node.y - midY);
      if (d < bestDist) {
        bestDist = d;
        nearestNodeId = node.id;
      }
    }

    if (nearestNodeId) {
      const sig = this.signals.get(nearestNodeId);
      if (sig?.isConflicting) {
        cause = 'Conflicting green signal override!';
      } else {
        cause = 'Red-light violation / aggressive merge';
      }
    }

    const incidentId = `inc_${this.nextIncidentSeq++}`;
    a.crashed = true;
    b.crashed = true;
    a.speed = 0;
    b.speed = 0;
    a.incidentId = incidentId;
    b.incidentId = incidentId;

    const totalClearSec = 28;
    const incident: CollisionIncident = {
      id: incidentId,
      x: midX,
      y: midY,
      nodeId: nearestNodeId,
      edgeIds: Array.from(new Set([a.edgeId, b.edgeId])),
      vehicleIds: [a.id, b.id],
      createdAtSec: this.simTimeSec,
      remainingClearSec: totalClearSec,
      totalClearSec,
      cause,
      officerAssignedId: null,
    };

    this.incidents.set(incidentId, incident);
    this.collisionsTotal += 1;
    this.onIncident?.(incident);
  }

  private detectPedestrianCollisions(): void {
    if (this.pedestrians.size === 0) return;

    for (const ped of this.pedestrians.values()) {
      if (ped.state !== 'crossing') continue;
      if (ped.progress < 0.16 || ped.progress > 0.84) continue;

      for (const v of this.vehicles.values()) {
        if (v.crashed || v.speed < 2.2) continue;
        if (v.edgeId !== ped.edgeId) continue;

        const dx = v.x - ped.x;
        const dy = v.y - ped.y;
        const hitRadius = v.width * 0.45 + 0.85;
        if (dx * dx + dy * dy < hitRadius * hitRadius) {
          this.triggerPedestrianCollision(v, ped);
          break;
        }
      }
    }
  }

  private triggerPedestrianCollision(v: Vehicle, ped: Pedestrian): void {
    const incidentId = `inc_${this.nextIncidentSeq++}`;
    v.crashed = true;
    v.speed = 0;
    v.incidentId = incidentId;

    ped.state = 'struck';
    ped.incidentId = incidentId;

    const totalClearSec = 32;
    const cause =
      ped.kind === 'jaywalker'
        ? 'Jaywalker struck in live lane!'
        : 'Crosswalk pedestrian struck!';

    const incident: CollisionIncident = {
      id: incidentId,
      x: ped.x,
      y: ped.y,
      nodeId: ped.nodeId,
      edgeIds: [v.edgeId],
      vehicleIds: [v.id],
      pedestrianIds: [ped.id],
      createdAtSec: this.simTimeSec,
      remainingClearSec: totalClearSec,
      totalClearSec,
      cause,
      officerAssignedId: null,
    };

    this.incidents.set(incidentId, incident);
    this.collisionsTotal += 1;
    this.pedestrianCollisionsTotal += 1;
    this.onIncident?.(incident);
  }

  private updateIncidents(dt: number): void {
    const cleared: string[] = [];
    for (const inc of this.incidents.values()) {
      const rate = inc.officerAssignedId ? 3.2 : 1.0;
      inc.remainingClearSec -= dt * rate;
      if (inc.remainingClearSec <= 0) {
        cleared.push(inc.id);
      }
    }

    for (const id of cleared) {
      const inc = this.incidents.get(id);
      if (!inc) continue;
      // Remove wrecked vehicles, struck pedestrians & free assigned police officer
      for (const vid of inc.vehicleIds) {
        this.vehicles.delete(vid);
      }
      if (inc.pedestrianIds) {
        for (const pid of inc.pedestrianIds) {
          this.pedestrians.delete(pid);
        }
      }
      if (inc.officerAssignedId) {
        const ofc = this.officers.get(inc.officerAssignedId);
        if (ofc && ofc.assignedIncidentId === id) {
          ofc.assignedIncidentId = null;
        }
      }
      this.incidents.delete(id);
    }
  }

  private updateTelemetry(dt: number): void {
    this.telemetryTimer += dt;
    if (this.telemetryTimer >= 4) {
      this.telemetryTimer = 0;
      const stats = this.getStats();
      this.telemetry.push({
        simTimeSec: Math.round(this.simTimeSec),
        activeVehicles: stats.activeVehicles,
        exitedVehicles: stats.exitedVehicles,
        avgWaitSec: stats.avgWaitSec,
        congestionPct: stats.congestionPct,
        collisionsTotal: stats.collisionsTotal,
      });
      if (this.telemetry.length > 60) {
        this.telemetry.shift();
      }
    }
  }

  public getStats(): SimulationStats {
    const activeCount = this.vehicles.size;
    let stoppedCount = 0;
    let activeWaitSum = 0;

    for (const v of this.vehicles.values()) {
      if (v.speed < 1.2 || v.crashed) stoppedCount++;
      activeWaitSum += v.waitTimeSec;
    }

    const congestionPct =
      activeCount > 0 ? Math.round((stoppedCount / activeCount) * 100) : 0;

    const totalSamples = this.exitedVehicles + activeCount;
    const avgWaitSec =
      totalSamples > 0
        ? Number(((this.totalCompletedWaitSec + activeWaitSum) / totalSamples).toFixed(1))
        : 0;

    const throughputPerMin =
      this.simTimeSec > 5
        ? Math.round((this.exitedVehicles / this.simTimeSec) * 60)
        : 0;

    let activeJaywalkers = 0;
    for (const p of this.pedestrians.values()) {
      if (p.kind === 'jaywalker') activeJaywalkers++;
    }

    const score = Math.max(
      0,
      Math.round(
        this.exitedVehicles * 15 +
          this.pedestriansCrossed * 5 -
          (this.collisionsTotal - this.pedestrianCollisionsTotal) * 120 -
          this.pedestrianCollisionsTotal * 250 -
          congestionPct * 0.8
      )
    );

    return {
      simTimeSec: this.simTimeSec,
      activeVehicles: activeCount,
      exitedVehicles: this.exitedVehicles,
      activePedestrians: this.pedestrians.size,
      activeJaywalkers,
      pedestriansCrossed: this.pedestriansCrossed,
      collisionsTotal: this.collisionsTotal,
      activeIncidents: this.incidents.size,
      avgWaitSec,
      congestionPct,
      throughputPerMin,
      score,
    };
  }

  public getSnapshot(): SimulationSnapshot {
    return {
      cityId: this.city.id,
      stats: this.getStats(),
      vehicles: Array.from(this.vehicles.values()),
      pedestrians: Array.from(this.pedestrians.values()),
      signals: Array.from(this.signals.values()),
      incidents: Array.from(this.incidents.values()),
      officers: Array.from(this.officers.values()),
      telemetry: [...this.telemetry],
    };
  }
}
