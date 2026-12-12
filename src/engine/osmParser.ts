import type {
  CityDataset,
  RawOsmNode,
  RawOsmSegment,
  RawPolygon,
} from '../types/game';

const DRIVABLE_HIGHWAYS = new Set([
  'primary',
  'secondary',
  'tertiary',
  'residential',
  'unclassified',
  'primary_link',
  'secondary_link',
  'tertiary_link',
]);

interface ParsedNode {
  id: string;
  lat: number;
  lon: number;
  tags: Record<string, string>;
}

interface ParsedWay {
  id: string;
  nds: string[];
  tags: Record<string, string>;
  validNds?: string[];
}

/**
 * Expands a 3–5 block city bounding box by ~1.72x around its center
 * to cover 6–10 real OpenStreetMap blocks.
 */
export function expandBboxForScope(
  bbox: [number, number, number, number],
  scale = 1.72
): [number, number, number, number] {
  const [minLon, minLat, maxLon, maxLat] = bbox;
  const cLon = (minLon + maxLon) * 0.5;
  const cLat = (minLat + maxLat) * 0.5;
  const halfLon = ((maxLon - minLon) * 0.5) * scale;
  const halfLat = ((maxLat - minLat) * 0.5) * scale;
  return [
    Number((cLon - halfLon).toFixed(6)),
    Number((cLat - halfLat).toFixed(6)),
    Number((cLon + halfLon).toFixed(6)),
    Number((cLat + halfLat).toFixed(6)),
  ];
}

function parseOsmXml(xml: string): { nodes: Map<string, ParsedNode>; ways: ParsedWay[] } {
  const nodes = new Map<string, ParsedNode>();
  const ways: ParsedWay[] = [];

  const nodeRegex = /<node\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/node>)/g;
  let m: RegExpExecArray | null;
  while ((m = nodeRegex.exec(xml)) !== null) {
    const attrs = m[1];
    const body = m[2] || '';
    const id = /id="(\d+)"/.exec(attrs)?.[1];
    const lat = parseFloat(/lat="([^"]+)"/.exec(attrs)?.[1] || 'NaN');
    const lon = parseFloat(/lon="([^"]+)"/.exec(attrs)?.[1] || 'NaN');
    if (!id || Number.isNaN(lat) || Number.isNaN(lon)) continue;
    const tags: Record<string, string> = {};
    const tagRegex = /<tag\s+k="([^"]+)"\s+v="([^"]+)"\s*\/>/g;
    let tm: RegExpExecArray | null;
    while ((tm = tagRegex.exec(body)) !== null) {
      tags[tm[1]] = tm[2];
    }
    nodes.set(id, { id, lat, lon, tags });
  }

  const wayRegex = /<way\s+([^>]*?)>([\s\S]*?)<\/way>/g;
  while ((m = wayRegex.exec(xml)) !== null) {
    const attrs = m[1];
    const body = m[2];
    const id = /id="(\d+)"/.exec(attrs)?.[1];
    if (!id) continue;
    const nds: string[] = [];
    const ndRegex = /<nd\s+ref="(\d+)"\s*\/>/g;
    let nm: RegExpExecArray | null;
    while ((nm = ndRegex.exec(body)) !== null) {
      nds.push(nm[1]);
    }
    const tags: Record<string, string> = {};
    const tagRegex = /<tag\s+k="([^"]+)"\s+v="([^"]+)"\s*\/>/g;
    let tm: RegExpExecArray | null;
    while ((tm = tagRegex.exec(body)) !== null) {
      tags[tm[1]] = tm[2];
    }
    ways.push({ id, nds, tags });
  }

  return { nodes, ways };
}

function insideBbox(
  lon: number,
  lat: number,
  [minLon, minLat, maxLon, maxLat]: [number, number, number, number],
  pad = 0.0005
): boolean {
  return (
    lon >= minLon - pad &&
    lon <= maxLon + pad &&
    lat >= minLat - pad &&
    lat <= maxLat + pad
  );
}

/**
 * Parses raw OpenStreetMap XML into a playable CityDataset for the expanded bbox.
 */
export function buildExpandedCityDataset(
  baseCity: CityDataset,
  expandedBbox: [number, number, number, number],
  xml: string
): CityDataset {
  const { nodes, ways } = parseOsmXml(xml);
  const [minLon, minLat, maxLon, maxLat] = expandedBbox;

  const roadWays = ways.filter((w) => {
    const hw = w.tags.highway;
    if (!hw || !DRIVABLE_HIGHWAYS.has(hw)) return false;
    if (w.tags.access === 'private' || w.tags.motor_vehicle === 'no') return false;
    return w.nds.length >= 2;
  });

  const nodeRefCount = new Map<string, number>();
  for (const w of roadWays) {
    const validNds = w.nds.filter((nid) => {
      const n = nodes.get(nid);
      return Boolean(n && insideBbox(n.lon, n.lat, expandedBbox, 0.0004));
    });
    if (validNds.length < 2) continue;
    w.validNds = validNds;
    for (let i = 0; i < validNds.length; i++) {
      const nid = validNds[i];
      const bump = i === 0 || i === validNds.length - 1 ? 1 : 2;
      nodeRefCount.set(nid, (nodeRefCount.get(nid) || 0) + bump);
    }
  }

  const rawSegments: {
    name: string;
    highway: string;
    oneway: -1 | 0 | 1;
    lanes: number;
    nodes: string[];
  }[] = [];

  for (const w of roadWays) {
    const nds = w.validNds;
    if (!nds || nds.length < 2) continue;

    let startIdx = 0;
    for (let i = 1; i < nds.length; i++) {
      const nid = nds[i];
      const isJunction = (nodeRefCount.get(nid) || 0) >= 3 || i === nds.length - 1;
      if (isJunction) {
        const segNodes = nds.slice(startIdx, i + 1);
        if (segNodes.length >= 2 && segNodes[0] !== segNodes[segNodes.length - 1]) {
          const onewayTag = w.tags.oneway;
          const isOneway = onewayTag === 'yes' || onewayTag === '1' || onewayTag === 'true';
          const isReverseOneway = onewayTag === '-1';
          const parsedLanes = parseInt(w.tags.lanes || '', 10);
          const lanes =
            Number.isFinite(parsedLanes) && parsedLanes > 0
              ? Math.min(parsedLanes, 4)
              : w.tags.highway === 'primary' || w.tags.highway === 'secondary'
              ? 2
              : 1;

          rawSegments.push({
            name: w.tags.name || `${w.tags.highway} road`,
            highway: w.tags.highway,
            oneway: isOneway ? 1 : isReverseOneway ? -1 : 0,
            lanes,
            nodes: segNodes,
          });
        }
        startIdx = i;
      }
    }
  }

  // Keep largest connected component
  const adj = new Map<string, Set<string>>();
  for (const seg of rawSegments) {
    const a = seg.nodes[0];
    const b = seg.nodes[seg.nodes.length - 1];
    if (!adj.has(a)) adj.set(a, new Set());
    if (!adj.has(b)) adj.set(b, new Set());
    adj.get(a)!.add(b);
    adj.get(b)!.add(a);
  }

  const visited = new Set<string>();
  let bestComp = new Set<string>();
  for (const n of adj.keys()) {
    if (visited.has(n)) continue;
    const comp = new Set<string>();
    const q = [n];
    visited.add(n);
    while (q.length) {
      const cur = q.shift()!;
      comp.add(cur);
      for (const nxt of adj.get(cur) || []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          q.push(nxt);
        }
      }
    }
    if (comp.size > bestComp.size) bestComp = comp;
  }

  const seenSegKey = new Set<string>();
  const finalSegments: RawOsmSegment[] = [];
  const finalNodeMap = new Map<string, RawOsmNode>();

  for (const seg of rawSegments) {
    const a = seg.nodes[0];
    const b = seg.nodes[seg.nodes.length - 1];
    if (!bestComp.has(a) || !bestComp.has(b)) continue;
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    if (seenSegKey.has(key)) continue;
    seenSegKey.add(key);

    const coords: [number, number][] = seg.nodes.map((nid) => {
      const n = nodes.get(nid)!;
      return [Number(n.lon.toFixed(6)), Number(n.lat.toFixed(6))];
    });

    for (const endId of [a, b]) {
      if (!finalNodeMap.has(endId)) {
        const n = nodes.get(endId)!;
        finalNodeMap.set(endId, {
          id: endId,
          lon: Number(n.lon.toFixed(6)),
          lat: Number(n.lat.toFixed(6)),
          hasSignalTag: n.tags.highway === 'traffic_signals',
          degree: 0,
        });
      }
      finalNodeMap.get(endId)!.degree += 1;
    }

    finalSegments.push({
      id: `seg_${finalSegments.length + 1}`,
      from: a,
      to: b,
      name: seg.name,
      highway: seg.highway,
      oneway: seg.oneway,
      lanes: seg.lanes,
      coords,
    });
  }

  const buildings: RawPolygon[] = [];
  const parks: RawPolygon[] = [];
  for (const w of ways) {
    if (w.nds.length < 4 || w.nds[0] !== w.nds[w.nds.length - 1]) continue;
    const isBuilding = Boolean(w.tags.building);
    const isPark =
      w.tags.leisure === 'park' ||
      w.tags.leisure === 'garden' ||
      w.tags.landuse === 'grass' ||
      w.tags.landuse === 'recreation_ground';
    if (!isBuilding && !isPark) continue;

    const coords: [number, number][] = [];
    let anyInside = false;
    for (const nid of w.nds) {
      const n = nodes.get(nid);
      if (!n) continue;
      if (insideBbox(n.lon, n.lat, expandedBbox, 0.0002)) anyInside = true;
      coords.push([Number(n.lon.toFixed(6)), Number(n.lat.toFixed(6))]);
    }
    if (!anyInside || coords.length < 4) continue;

    if (isBuilding && buildings.length < 340) {
      buildings.push({ id: w.id, name: w.tags.name, coords });
    } else if (isPark && parks.length < 70) {
      parks.push({ id: w.id, name: w.tags.name, coords });
    }
  }

  return {
    ...baseCity,
    bbox: expandedBbox,
    center: [
      Number(((minLon + maxLon) / 2).toFixed(6)),
      Number(((minLat + maxLat) / 2).toFixed(6)),
    ],
    nodes: Array.from(finalNodeMap.values()),
    segments: finalSegments,
    buildings,
    parks,
  };
}

const expandedCityCache = new Map<string, CityDataset>();

/**
 * Fetches & caches the expanded 6–10 block OpenStreetMap dataset for any city.
 */
export async function fetchExpandedCityDataset(baseCity: CityDataset): Promise<CityDataset> {
  const cached = expandedCityCache.get(baseCity.id);
  if (cached) return cached;

  const expandedBbox = expandBboxForScope(baseCity.bbox, 1.72);
  const [minLon, minLat, maxLon, maxLat] = expandedBbox;
  const url = `https://api.openstreetmap.org/api/0.6/map?bbox=${minLon},${minLat},${maxLon},${maxLat}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`OpenStreetMap API returned HTTP ${res.status}`);
  }
  const xml = await res.text();
  const expanded = buildExpandedCityDataset(baseCity, expandedBbox, xml);
  if (expanded.nodes.length < 10 || expanded.segments.length < 10) {
    throw new Error('Expanded OSM area returned insufficient road segments');
  }
  expandedCityCache.set(baseCity.id, expanded);
  return expanded;
}
