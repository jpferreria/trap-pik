export type DrivingSide = 'right' | 'left';
export type VehicleType = 'car' | 'truck' | 'van' | 'motorcycle';
export type PedestrianKind = 'regular' | 'jaywalker';
export type PedestrianState = 'waiting' | 'crossing' | 'struck';
export type SignalMode = 'manual' | 'timer' | 'adaptive';
export type LightColor = 'green' | 'yellow' | 'red';
export type MapRenderMode = 'vector' | 'osm';
export type MapScope = 'standard' | 'expanded';

export interface TrafficProfile {
  spawnRatePerMin: number;
  mix: Record<VehicleType, number>;
  aggressiveness: number; // 0..1
  baseSpeedKmh: number;
}

export interface RawOsmNode {
  id: string;
  lon: number;
  lat: number;
  hasSignalTag: boolean;
  degree: number;
}

export interface RawOsmSegment {
  id: string;
  from: string;
  to: string;
  name: string;
  highway: string;
  oneway: -1 | 0 | 1;
  lanes: number;
  coords: [number, number][]; // [lon, lat]
}

export interface RawPolygon {
  id: string;
  name?: string;
  coords: [number, number][];
}

export interface CityDataset {
  id: string;
  name: string;
  city: string;
  country: string;
  countryCode: string;
  drivingSide: DrivingSide;
  bbox: [number, number, number, number]; // [minLon, minLat, maxLon, maxLat]
  center: [number, number]; // [lon, lat]
  description: string;
  trafficProfile: TrafficProfile;
  nodes: RawOsmNode[];
  segments: RawOsmSegment[];
  buildings: RawPolygon[];
  parks: RawPolygon[];
}

export interface MeterPoint {
  x: number;
  y: number;
}

export interface DirectedEdge {
  id: string;
  segmentId: string;
  from: string;
  to: string;
  name: string;
  highway: string;
  lanes: number;
  maxSpeedMs: number;
  lengthM: number;
  // Centerline & lane-offset points in local meters (relative to city center)
  points: MeterPoint[];
  cumulativeLengths: number[];
  // Bearing (radians, 0 = East, PI/2 = North) at entry & exit
  startBearing: number;
  endBearing: number;
  // Which signal phase group this incoming edge belongs to at its `to` node ('A' | 'B')
  phaseGroup: 'A' | 'B';
}

export interface GraphNode {
  id: string;
  lon: number;
  lat: number;
  x: number; // local meters
  y: number; // local meters
  degree: number;
  isSignalized: boolean;
  isPortal: boolean;
  inEdges: string[];
  outEdges: string[];
  label: string;
}

export interface ProjectedPolygon {
  id: string;
  name?: string;
  points: MeterPoint[];
}

export interface Crosswalk {
  id: string;
  nodeId: string;
  edgeId: string;
  phaseGroup: 'A' | 'B';
  p1: MeterPoint;
  p2: MeterPoint;
  center: MeterPoint;
  angle: number; // road bearing (radians)
  distFromEdgeStart: number; // meters along edge where crosswalk sits
}

export interface RoadGraph {
  city: CityDataset;
  nodes: Map<string, GraphNode>;
  edges: Map<string, DirectedEdge>;
  signalNodeIds: string[];
  portalNodeIds: string[];
  crosswalks: Crosswalk[];
  buildings: ProjectedPolygon[];
  parks: ProjectedPolygon[];
  boundsMeters: { minX: number; maxX: number; minY: number; maxY: number };
}

export interface TimerConfig {
  greenASec: number;
  greenBSec: number;
  yellowSec: number;
  allRedSec: number;
  offsetSec: number;
}

export interface AdaptiveConfig {
  minGreenSec: number;
  maxGreenSec: number;
  queueThreshold: number;
  maxWaitSec: number;
}

export interface SignalState {
  nodeId: string;
  mode: SignalMode;
  phaseA: LightColor;
  phaseB: LightColor;
  // Internal timer state
  cycleTimer: number;
  activeGroup: 'A' | 'B';
  stage: 'green' | 'yellow' | 'all_red';
  timerConfig: TimerConfig;
  adaptiveConfig: AdaptiveConfig;
  // Derived warning if both phases are simultaneously green
  isConflicting: boolean;
}

export interface Vehicle {
  id: string;
  type: VehicleType;
  color: string;
  edgeId: string;
  route: string[]; // remaining edge IDs including current
  routeIndex: number;
  distanceAlongEdge: number; // meters
  lateralOffset: number; // meters (used for motorcycle filtering)
  speed: number; // m/s
  maxSpeed: number; // m/s
  accel: number; // m/s^2
  length: number; // meters
  width: number; // meters
  x: number; // local meters
  y: number; // local meters
  heading: number; // radians
  braking: boolean;
  turning: 'left' | 'right' | 'none';
  patience: number; // 0..1 (drops when stopped)
  aggressiveness: number; // 0..1
  waitTimeSec: number;
  crashed: boolean;
  incidentId: string | null;
}

export interface Pedestrian {
  id: string;
  kind: PedestrianKind;
  state: PedestrianState;
  edgeId: string;
  nodeId: string | null;
  phaseGroup: 'A' | 'B' | null;
  crosswalkId: string | null;
  distAlongEdge: number; // meters along edge where they cross
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  progress: number; // 0..1 across the road
  speed: number; // m/s
  x: number;
  y: number;
  heading: number;
  color: string;
  waitTimeSec: number;
  animPhase: number;
  incidentId: string | null;
}

export interface CollisionIncident {
  id: string;
  x: number;
  y: number;
  nodeId: string | null;
  edgeIds: string[];
  vehicleIds: string[];
  pedestrianIds?: string[];
  createdAtSec: number;
  remainingClearSec: number;
  totalClearSec: number;
  cause: string;
  officerAssignedId: string | null;
}

export interface PoliceOfficer {
  id: string;
  name: string;
  assignedNodeId: string | null;
  assignedIncidentId: string | null;
  x: number;
  y: number;
  priorityGroup: 'auto' | 'A' | 'B';
  animPhase: number;
}

export interface TelemetryPoint {
  simTimeSec: number;
  activeVehicles: number;
  exitedVehicles: number;
  avgWaitSec: number;
  congestionPct: number;
  collisionsTotal: number;
}

export interface SimulationStats {
  simTimeSec: number;
  activeVehicles: number;
  exitedVehicles: number;
  activePedestrians: number;
  activeJaywalkers: number;
  pedestriansCrossed: number;
  collisionsTotal: number;
  activeIncidents: number;
  avgWaitSec: number;
  congestionPct: number;
  throughputPerMin: number;
  score: number;
}

export interface SimulationSnapshot {
  cityId: string;
  stats: SimulationStats;
  vehicles: Vehicle[];
  pedestrians: Pedestrian[];
  signals: SignalState[];
  incidents: CollisionIncident[];
  officers: PoliceOfficer[];
  telemetry: TelemetryPoint[];
}
