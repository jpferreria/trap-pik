import type {
  CityDataset,
  Crosswalk,
  DirectedEdge,
  GraphNode,
  MeterPoint,
  ProjectedPolygon,
  RoadGraph,
} from '../types/game';
import { distMeters, lngLatToMeters, offsetPolyline, samplePolyline } from './geo';

const HIGHWAY_SPEED_KMH: Record<string, number> = {
  primary: 48,
  primary_link: 40,
  secondary: 42,
  secondary_link: 36,
  tertiary: 36,
  tertiary_link: 32,
  residential: 28,
  unclassified: 30,
};

function computeCumLengths(points: MeterPoint[]): number[] {
  const cum = [0];
  for (let i = 1; i < points.length; i++) {
    cum.push(cum[i - 1] + distMeters(points[i - 1], points[i]));
  }
  return cum;
}

/**
 * Classifies an incoming edge bearing into Phase Group 'A' (mostly N-S) or 'B' (mostly E-W)
 * so opposing approaches at an intersection share a green phase.
 */
function classifyPhaseGroup(endBearing: number): 'A' | 'B' {
  // Fold bearing into [0, PI)
  let a = endBearing % Math.PI;
  if (a < 0) a += Math.PI;
  // Closer to vertical (PI/2) => 'A', closer to horizontal (0 or PI) => 'B'
  const distToVertical = Math.abs(a - Math.PI / 2);
  return distToVertical < Math.PI / 4 ? 'A' : 'B';
}

export function buildRoadGraph(city: CityDataset, maxSignals = 14): RoadGraph {
  const [centerLon, centerLat] = city.center;
  const nodes = new Map<string, GraphNode>();
  const edges = new Map<string, DirectedEdge>();

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  // 1. Project all nodes
  for (const rawNode of city.nodes) {
    const pt = lngLatToMeters(rawNode.lon, rawNode.lat, centerLon, centerLat);
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;

    nodes.set(rawNode.id, {
      id: rawNode.id,
      lon: rawNode.lon,
      lat: rawNode.lat,
      x: pt.x,
      y: pt.y,
      degree: rawNode.degree,
      isSignalized: false,
      isPortal: false,
      inEdges: [],
      outEdges: [],
      label: '',
    });
  }

  // Lateral offset for two-way roads so oncoming lanes stay neatly separated
  // Right-hand traffic => shift right (+2.2m); Left-hand traffic => shift left (-2.2m)
  const sideSign = city.drivingSide === 'right' ? 1 : -1;

  const addDirectedEdge = (
    id: string,
    segmentId: string,
    from: string,
    to: string,
    name: string,
    highway: string,
    lanes: number,
    rawPoints: MeterPoint[],
    isTwoWay: boolean
  ) => {
    const offsetM = isTwoWay ? sideSign * 2.1 : 0;
    const points = offsetPolyline(rawPoints, offsetM);
    const cum = computeCumLengths(points);
    const lengthM = cum[cum.length - 1];
    if (lengthM < 4) return; // skip tiny degenerate edges

    const p0 = points[0];
    const p1 = points[1];
    const pn1 = points[points.length - 2];
    const pn = points[points.length - 1];

    const startBearing = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    const endBearing = Math.atan2(pn.y - pn1.y, pn.x - pn1.x);
    const speedKmh = HIGHWAY_SPEED_KMH[highway] ?? city.trafficProfile.baseSpeedKmh;

    const edge: DirectedEdge = {
      id,
      segmentId,
      from,
      to,
      name,
      highway,
      lanes: Math.max(1, lanes),
      maxSpeedMs: (speedKmh * 1000) / 3600,
      lengthM,
      points,
      cumulativeLengths: cum,
      startBearing,
      endBearing,
      phaseGroup: classifyPhaseGroup(endBearing),
    };

    edges.set(id, edge);
    nodes.get(from)?.outEdges.push(id);
    nodes.get(to)?.inEdges.push(id);
  };

  // 2. Build directed edges from OSM segments
  for (const seg of city.segments) {
    const projected = seg.coords.map(([lon, lat]) =>
      lngLatToMeters(lon, lat, centerLon, centerLat)
    );
    if (projected.length < 2) continue;

    if (seg.oneway === 1) {
      addDirectedEdge(
        `${seg.id}_fwd`,
        seg.id,
        seg.from,
        seg.to,
        seg.name,
        seg.highway,
        seg.lanes,
        projected,
        false
      );
    } else if (seg.oneway === -1) {
      addDirectedEdge(
        `${seg.id}_rev`,
        seg.id,
        seg.to,
        seg.from,
        seg.name,
        seg.highway,
        seg.lanes,
        [...projected].reverse(),
        false
      );
    } else {
      const lanesPerDir = Math.max(1, Math.floor(seg.lanes / 2));
      addDirectedEdge(
        `${seg.id}_fwd`,
        seg.id,
        seg.from,
        seg.to,
        seg.name,
        seg.highway,
        lanesPerDir,
        projected,
        true
      );
      addDirectedEdge(
        `${seg.id}_rev`,
        seg.id,
        seg.to,
        seg.from,
        seg.name,
        seg.highway,
        lanesPerDir,
        [...projected].reverse(),
        true
      );
    }
  }

  // 3. Identify signalized intersections & portals, and generate readable street-crossing labels
  const signalNodeIds: string[] = [];
  const portalNodeIds: string[] = [];

  for (const node of nodes.values()) {
    const raw = city.nodes.find((n) => n.id === node.id);
    const streetNames = new Set<string>();
    for (const eid of [...node.inEdges, ...node.outEdges]) {
      const e = edges.get(eid);
      if (e && !e.name.endsWith(' road')) streetNames.add(e.name);
    }
    const nameArr = Array.from(streetNames).slice(0, 2);
    node.label =
      nameArr.length >= 2
        ? `${nameArr[0]} × ${nameArr[1]}`
        : nameArr[0] || `Junction #${node.id.slice(-4)}`;

    // Check if incoming edges span BOTH phase groups A and B (a true crossing)
    const groups = new Set(node.inEdges.map((eid) => edges.get(eid)?.phaseGroup));
    const hasCrossing = groups.has('A') && groups.has('B');

    if (
      (node.inEdges.length >= 2 && hasCrossing && node.outEdges.length >= 1) ||
      (raw?.hasSignalTag && node.inEdges.length >= 2)
    ) {
      node.isSignalized = true;
      signalNodeIds.push(node.id);
    }

    // Boundary portals: degree 1 or near bbox edge
    const nearEdge =
      node.x <= minX + 45 ||
      node.x >= maxX - 45 ||
      node.y <= minY + 45 ||
      node.y >= maxY - 45;
    if ((node.degree <= 2 && nearEdge) || node.degree === 1) {
      if (node.outEdges.length > 0 || node.inEdges.length > 0) {
        node.isPortal = true;
        portalNodeIds.push(node.id);
      }
    }
  }

  // Fallback if few portals found
  if (portalNodeIds.length < 4) {
    for (const node of nodes.values()) {
      if (!node.isSignalized && (node.outEdges.length > 0 || node.inEdges.length > 0)) {
        node.isPortal = true;
        if (!portalNodeIds.includes(node.id)) portalNodeIds.push(node.id);
      }
    }
  }

  // Cap signalized intersections to keep the map clean & playable (14 for 3-5 blocks, 28 for 6-10 blocks)
  if (signalNodeIds.length > maxSignals) {
    signalNodeIds.sort((a, b) => {
      const na = nodes.get(a)!;
      const nb = nodes.get(b)!;
      const scoreA = na.inEdges.length + na.outEdges.length;
      const scoreB = nb.inEdges.length + nb.outEdges.length;
      return scoreB - scoreA;
    });
    const keep = new Set(signalNodeIds.slice(0, maxSignals));
    for (const id of signalNodeIds) {
      if (!keep.has(id)) {
        const n = nodes.get(id);
        if (n) n.isSignalized = false;
      }
    }
    signalNodeIds.length = maxSignals;
  }

  // 4. Generate crosswalks at signalized intersection approaches
  const crosswalks: Crosswalk[] = [];
  const seenCrosswalkSegAtNode = new Set<string>();

  for (const nodeId of signalNodeIds) {
    const node = nodes.get(nodeId);
    if (!node) continue;

    for (const eid of node.inEdges) {
      const edge = edges.get(eid);
      if (!edge || edge.lengthM < 12) continue;
      const dedupeKey = `${nodeId}_${edge.segmentId}`;
      if (seenCrosswalkSegAtNode.has(dedupeKey)) continue;
      seenCrosswalkSegAtNode.add(dedupeKey);

      const distFromStart = Math.max(4, edge.lengthM - 6.2);
      const centerSample = samplePolyline(edge.points, edge.cumulativeLengths, distFromStart, 0);
      // Perpendicular normal to road heading
      const nx = Math.sin(centerSample.heading);
      const ny = -Math.cos(centerSample.heading);
      const halfSpan = edge.lanes > 1 ? 4.4 : 3.6;

      crosswalks.push({
        id: `cw_${crosswalks.length + 1}`,
        nodeId,
        edgeId: eid,
        phaseGroup: edge.phaseGroup,
        center: { x: centerSample.x, y: centerSample.y },
        p1: { x: centerSample.x - nx * halfSpan, y: centerSample.y - ny * halfSpan },
        p2: { x: centerSample.x + nx * halfSpan, y: centerSample.y + ny * halfSpan },
        angle: centerSample.heading,
        distFromEdgeStart: distFromStart,
      });
    }
  }

  // 5. Project buildings & parks
  const buildings: ProjectedPolygon[] = city.buildings.map((b) => ({
    id: b.id,
    name: b.name,
    points: b.coords.map(([lon, lat]) => lngLatToMeters(lon, lat, centerLon, centerLat)),
  }));

  const parks: ProjectedPolygon[] = city.parks.map((p) => ({
    id: p.id,
    name: p.name,
    points: p.coords.map(([lon, lat]) => lngLatToMeters(lon, lat, centerLon, centerLat)),
  }));

  return {
    city,
    nodes,
    edges,
    signalNodeIds,
    portalNodeIds,
    crosswalks,
    buildings,
    parks,
    boundsMeters: { minX, maxX, minY, maxY },
  };
}

/**
 * A* shortest path over the directed road graph, returning an array of DirectedEdge IDs.
 */
export function findRoute(
  graph: RoadGraph,
  startNodeId: string,
  goalNodeId: string,
  blockedEdgeIds?: Set<string>
): string[] | null {
  if (startNodeId === goalNodeId) return null;
  const goalNode = graph.nodes.get(goalNodeId);
  if (!goalNode) return null;

  const open = new Set<string>([startNodeId]);
  const cameFromEdge = new Map<string, string>();
  const cameFromNode = new Map<string, string>();
  const gScore = new Map<string, number>([[startNodeId, 0]]);
  const fScore = new Map<string, number>();

  const startNode = graph.nodes.get(startNodeId);
  if (!startNode) return null;
  fScore.set(startNodeId, distMeters(startNode, goalNode));

  while (open.size > 0) {
    let current = '';
    let bestF = Infinity;
    for (const nid of open) {
      const f = fScore.get(nid) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        current = nid;
      }
    }

    if (current === goalNodeId) {
      const path: string[] = [];
      let cur = current;
      while (cameFromEdge.has(cur)) {
        path.push(cameFromEdge.get(cur)!);
        cur = cameFromNode.get(cur)!;
      }
      path.reverse();
      return path;
    }

    open.delete(current);
    const curNode = graph.nodes.get(current);
    if (!curNode) continue;

    for (const edgeId of curNode.outEdges) {
      const edge = graph.edges.get(edgeId);
      if (!edge) continue;
      // Avoid immediate U-turn to same segment
      const prevEdgeId = cameFromEdge.get(current);
      if (prevEdgeId) {
        const prevEdge = graph.edges.get(prevEdgeId);
        if (prevEdge && prevEdge.segmentId === edge.segmentId) continue;
      }

      const penalty = blockedEdgeIds?.has(edgeId) ? 250 : 0;
      const tentativeG = (gScore.get(current) ?? Infinity) + edge.lengthM + penalty;

      if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
        cameFromNode.set(edge.to, current);
        cameFromEdge.set(edge.to, edgeId);
        gScore.set(edge.to, tentativeG);
        const nextNode = graph.nodes.get(edge.to)!;
        fScore.set(edge.to, tentativeG + distMeters(nextNode, goalNode));
        open.add(edge.to);
      }
    }
  }

  return null;
}
