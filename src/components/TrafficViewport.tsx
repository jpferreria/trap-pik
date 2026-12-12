import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import type {
  MapRenderMode,
  MeterPoint,
  RoadGraph,
  SimulationSnapshot,
} from '../types/game';
import { metersToLngLat } from '../engine/geo';
import {
  IncidentMarker,
  OfficerSprite,
  PedestrianSprite,
  SignalBadge,
  VehicleSprite,
} from './SvgSprites';

interface TrafficViewportProps {
  graph: RoadGraph;
  snapshot: SimulationSnapshot;
  mapMode: MapRenderMode;
  selectedNodeId: string | null;
  deployingOfficerId: string | null;
  recenterSignal?: number;
  onSelectNode: (nodeId: string | null) => void;
  onQuickToggleNode: (nodeId: string) => void;
  onSelectIncident: (incidentId: string) => void;
}

interface ScreenProjection {
  originX: number;
  originY: number;
  pxPerMeterX: number;
  pxPerMeterY: number;
  width: number;
  height: number;
}

const OSM_RASTER_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '&copy; OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      paint: {
        'raster-opacity': 0.88,
        'raster-saturation': -0.25,
        'raster-brightness-max': 0.85,
      },
    },
  ],
};

export const TrafficViewport: React.FC<TrafficViewportProps> = ({
  graph,
  snapshot,
  mapMode,
  selectedNodeId,
  deployingOfficerId,
  recenterSignal = 0,
  onSelectNode,
  onQuickToggleNode,
  onSelectIncident,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const userInteractedRef = useRef<boolean>(false);
  const [proj, setProj] = useState<ScreenProjection>({
    originX: 720,
    originY: 450,
    pxPerMeterX: 2.2,
    pxPerMeterY: 2.2,
    width: 1440,
    height: 900,
  });

  const [centerLon, centerLat] = graph.city.center;
  const { minX, maxX, minY, maxY } = graph.boundsMeters;

  const fitCityToScreen = (map: maplibregl.Map, el: HTMLDivElement, animate = false) => {
    const rect = el.getBoundingClientRect();
    if (rect.width < 100 || rect.height < 100) return;

    const hasValidBounds =
      Number.isFinite(minX) &&
      Number.isFinite(maxX) &&
      Number.isFinite(minY) &&
      Number.isFinite(maxY) &&
      maxX > minX &&
      maxY > minY;

    const targetCenter: [number, number] = hasValidBounds
      ? metersToLngLat((minX + maxX) * 0.5, (minY + maxY) * 0.5, centerLon, centerLat)
      : [centerLon, centerLat];

    let targetZoom = 16.7;
    if (hasValidBounds) {
      const spanX = Math.max(80, maxX - minX);
      const spanY = Math.max(80, maxY - minY);
      const usableW = Math.max(320, rect.width - 180);
      const usableH = Math.max(260, rect.height - 200);
      const targetPxPerMeter = Math.min(usableW / spanX, usableH / spanY);
      const metersPerWorld = 40075016.686 * Math.cos((centerLat * Math.PI) / 180);
      // MapLibre GL uses a 512px world base tile size
      const computedZoom = Math.log2((targetPxPerMeter * metersPerWorld) / 512);
      targetZoom = Math.max(15.8, Math.min(17.4, computedZoom));
    }

    map.resize();
    if (animate) {
      map.easeTo({ center: targetCenter, zoom: targetZoom, duration: 350 });
    } else {
      map.jumpTo({ center: targetCenter, zoom: targetZoom });
    }
  };

  // Initialize MapLibre camera & OSM tile layer once per city
  useEffect(() => {
    const el = containerRef.current;
    const outer = viewportRef.current;
    if (!el || !outer) return;

    userInteractedRef.current = false;

    const initialCenter =
      Number.isFinite(minX) && Number.isFinite(maxX)
        ? metersToLngLat((minX + maxX) * 0.5, (minY + maxY) * 0.5, centerLon, centerLat)
        : ([centerLon, centerLat] as [number, number]);

    const map = new maplibregl.Map({
      container: el,
      style: OSM_RASTER_STYLE,
      center: initialCenter,
      zoom: 16.7,
      minZoom: 14.5,
      maxZoom: 19.2,
      pitchWithRotate: false,
      dragRotate: false,
      attributionControl: { compact: true },
    });

    mapRef.current = map;

    const updateProjection = () => {
      const rect = outer.getBoundingClientRect();
      const c = map.project([centerLon, centerLat]);
      const east = map.project(metersToLngLat(100, 0, centerLon, centerLat));
      const north = map.project(metersToLngLat(0, 100, centerLon, centerLat));
      setProj({
        originX: c.x,
        originY: c.y,
        pxPerMeterX: (east.x - c.x) / 100,
        pxPerMeterY: (c.y - north.y) / 100,
        width: rect.width || window.innerWidth || 1440,
        height: rect.height || window.innerHeight || 900,
      });
    };

    const markUserInteracted = () => {
      userInteractedRef.current = true;
    };

    map.on('dragstart', markUserInteracted);
    map.on('wheel', markUserInteracted);
    map.on('touchstart', markUserInteracted);

    map.on('load', () => {
      if (!userInteractedRef.current) {
        fitCityToScreen(map, outer, false);
      }
      updateProjection();
    });
    map.on('move', updateProjection);
    map.on('resize', updateProjection);

    fitCityToScreen(map, outer, false);
    updateProjection();

    const rafId = requestAnimationFrame(() => {
      if (!userInteractedRef.current) {
        fitCityToScreen(map, outer, false);
      }
      updateProjection();
    });

    const ro = new ResizeObserver(() => {
      map.resize();
      if (!userInteractedRef.current) {
        fitCityToScreen(map, outer, false);
      }
      updateProjection();
    });
    ro.observe(outer);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [graph.city.id, centerLon, centerLat, minX, maxX, minY, maxY]);

  // Allow manual re-center button from HUD
  useEffect(() => {
    if (recenterSignal <= 0 || !mapRef.current || !viewportRef.current) return;
    userInteractedRef.current = false;
    fitCityToScreen(mapRef.current, viewportRef.current, true);
  }, [recenterSignal]);

  const toScreen = (pt: MeterPoint): [number, number] => [
    proj.originX + pt.x * proj.pxPerMeterX,
    proj.originY - pt.y * proj.pxPerMeterY,
  ];

  const pxPerMeter = Math.max(0.5, (proj.pxPerMeterX + proj.pxPerMeterY) * 0.5);
  const blinkOn = Math.floor(snapshot.stats.simTimeSec * 2.5) % 2 === 0;

  // Pre-build static SVG path strings whenever projection changes
  const { parkPolys, buildingPolys, roadPaths, crosswalkLines, streetLabels } = useMemo(() => {
    const ptsToStr = (pts: MeterPoint[]) =>
      pts
        .map((p) => {
          const [sx, sy] = toScreen(p);
          return `${sx.toFixed(1)},${sy.toFixed(1)}`;
        })
        .join(' ');

    const pPolys = graph.parks.map((p) => ({
      id: p.id,
      points: ptsToStr(p.points),
    }));

    const bPolys = graph.buildings.map((b) => ({
      id: b.id,
      points: ptsToStr(b.points),
    }));

    const seenSegments = new Set<string>();
    const rPaths: {
      id: string;
      d: string;
      widthPx: number;
      isMajor: boolean;
      name: string;
      midX: number;
      midY: number;
      angleDeg: number;
    }[] = [];
    const labels: { id: string; text: string; x: number; y: number; angleDeg: number }[] = [];
    const labeledNames = new Set<string>();

    for (const edge of graph.edges.values()) {
      const d = edge.points
        .map((p, idx) => {
          const [sx, sy] = toScreen(p);
          return `${idx === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
        })
        .join(' ');

      const isMajor =
        edge.highway === 'primary' ||
        edge.highway === 'secondary' ||
        edge.highway === 'tertiary';
      const widthPx = Math.max(4.5, (isMajor ? 5.6 : 4.2) * pxPerMeter);

      const midIdx = Math.floor(edge.points.length / 2);
      const [mx, my] = toScreen(edge.points[midIdx]);
      let angleDeg = (-edge.startBearing * 180) / Math.PI;
      if (angleDeg > 90) angleDeg -= 180;
      if (angleDeg < -90) angleDeg += 180;

      rPaths.push({
        id: edge.id,
        d,
        widthPx,
        isMajor,
        name: edge.name,
        midX: mx,
        midY: my,
        angleDeg,
      });

      if (
        !seenSegments.has(edge.segmentId) &&
        !edge.name.endsWith(' road') &&
        !labeledNames.has(edge.name) &&
        edge.lengthM > 45
      ) {
        seenSegments.add(edge.segmentId);
        labeledNames.add(edge.name);
        labels.push({
          id: edge.id,
          text: edge.name,
          x: mx,
          y: my,
          angleDeg,
        });
      }
    }

    const cwLines = graph.crosswalks.map((cw) => {
      const [x1, y1] = toScreen(cw.p1);
      const [x2, y2] = toScreen(cw.p2);
      return { id: cw.id, x1, y1, x2, y2 };
    });

    return {
      parkPolys: pPolys,
      buildingPolys: bPolys,
      roadPaths: rPaths,
      crosswalkLines: cwLines,
      streetLabels: labels,
    };
  }, [graph, proj, pxPerMeter]);

  return (
    <div ref={viewportRef} className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* MapLibre OSM Tile Base Layer (inline absolute 100% overrides .maplibregl-map { position: relative }) */}
      <div
        ref={containerRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        className={`transition-opacity duration-300 ${
          mapMode === 'osm' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Interactive SVG Game & Vector Terrain Overlay */}
      <svg
        width={proj.width}
        height={proj.height}
        className={`absolute inset-0 pointer-events-none ${
          deployingOfficerId ? 'cursor-crosshair' : ''
        }`}
      >
        {/* Vector Mode Backdrop, Parks & Buildings */}
        {mapMode === 'vector' && (
          <g>
            <rect width={proj.width} height={proj.height} fill="#0b1220" />
            {/* Subtle tactical grid */}
            <defs>
              <pattern id="tacticalGrid" width="48" height="48" patternUnits="userSpaceOnUse">
                <path
                  d="M 48 0 L 0 0 0 48"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="0.6"
                  opacity="0.45"
                />
              </pattern>
            </defs>
            <rect width={proj.width} height={proj.height} fill="url(#tacticalGrid)" />

            {/* Parks */}
            {parkPolys.map((p) => (
              <polygon
                key={p.id}
                points={p.points}
                fill="#064e3b"
                fillOpacity={0.55}
                stroke="#10b981"
                strokeOpacity={0.35}
                strokeWidth={1}
              />
            ))}

            {/* Buildings */}
            {buildingPolys.map((b) => (
              <polygon
                key={b.id}
                points={b.points}
                fill="#172033"
                stroke="#334155"
                strokeWidth={0.9}
              />
            ))}
          </g>
        )}

        {/* Road Network Layer */}
        <g opacity={mapMode === 'osm' ? 0.55 : 1}>
          {/* Asphalt outer casing */}
          {roadPaths.map((r) => (
            <path
              key={`bg_${r.id}`}
              d={r.d}
              fill="none"
              stroke={mapMode === 'osm' ? '#0f172a' : '#1e293b'}
              strokeWidth={r.widthPx + 2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {/* Road lane surface */}
          {roadPaths.map((r) => (
            <path
              key={`fg_${r.id}`}
              d={r.d}
              fill="none"
              stroke={r.isMajor ? '#334155' : '#263349'}
              strokeWidth={r.widthPx}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {/* Lane center dashed markings */}
          {mapMode === 'vector' &&
            roadPaths.map((r) => (
              <path
                key={`dash_${r.id}`}
                d={r.d}
                fill="none"
                stroke="#64748b"
                strokeOpacity={0.35}
                strokeWidth={0.8}
                strokeDasharray="4 6"
              />
            ))}
        </g>

        {/* Street Names (Vector mode) */}
        {mapMode === 'vector' && (
          <g>
            {streetLabels.map((lbl) => (
              <text
                key={lbl.id}
                x={lbl.x}
                y={lbl.y}
                transform={`rotate(${lbl.angleDeg.toFixed(1)}, ${lbl.x.toFixed(1)}, ${lbl.y.toFixed(1)})`}
                textAnchor="middle"
                fontSize={9.5}
                fontWeight={600}
                fill="#94a3b8"
                stroke="#020617"
                strokeWidth={2.6}
                paintOrder="stroke"
                opacity={0.9}
              >
                {lbl.text}
              </text>
            ))}
          </g>
        )}

        {/* Zebra Crosswalk Markings */}
        <g opacity={mapMode === 'osm' ? 0.5 : 0.72}>
          {crosswalkLines.map((cw) => (
            <line
              key={cw.id}
              x1={cw.x1}
              y1={cw.y1}
              x2={cw.x2}
              y2={cw.y2}
              stroke="#e2e8f0"
              strokeWidth={Math.max(2.6, 2.2 * pxPerMeter)}
              strokeDasharray={`${Math.max(1.8, 1.1 * pxPerMeter).toFixed(1)} ${Math.max(1.8, 1.1 * pxPerMeter).toFixed(1)}`}
            />
          ))}
        </g>

        {/* Independent Vehicles Layer */}
        <g>
          {snapshot.vehicles.map((v) => {
            const [sx, sy] = toScreen({ x: v.x, y: v.y });
            if (sx < -40 || sx > proj.width + 40 || sy < -40 || sy > proj.height + 40) {
              return null;
            }
            return (
              <VehicleSprite
                key={v.id}
                vehicle={v}
                sx={sx}
                sy={sy}
                pxPerMeter={pxPerMeter}
                blinkOn={blinkOn}
              />
            );
          })}
        </g>

        {/* Pedestrians (Regular & Jaywalkers) Layer */}
        <g>
          {snapshot.pedestrians.map((ped) => {
            const [sx, sy] = toScreen({ x: ped.x, y: ped.y });
            if (sx < -20 || sx > proj.width + 20 || sy < -20 || sy > proj.height + 20) {
              return null;
            }
            return (
              <PedestrianSprite
                key={ped.id}
                pedestrian={ped}
                sx={sx}
                sy={sy}
                pxPerMeter={pxPerMeter}
              />
            );
          })}
        </g>

        {/* Traffic Lights Layer (Interactive) */}
        <g className="pointer-events-auto">
          {snapshot.signals.map((sig) => {
            const node = graph.nodes.get(sig.nodeId);
            if (!node) return null;
            const [sx, sy] = toScreen({ x: node.x, y: node.y });
            return (
              <SignalBadge
                key={sig.nodeId}
                signal={sig}
                sx={sx}
                sy={sy}
                selected={selectedNodeId === sig.nodeId}
                onSelect={(id) => onSelectNode(id)}
                onQuickToggle={onQuickToggleNode}
              />
            );
          })}
        </g>

        {/* Active Collision Incidents (Interactive) */}
        <g className="pointer-events-auto">
          {snapshot.incidents.map((inc) => {
            const [sx, sy] = toScreen({ x: inc.x, y: inc.y });
            return (
              <IncidentMarker
                key={inc.id}
                incident={inc}
                sx={sx}
                sy={sy}
                onSelect={onSelectIncident}
              />
            );
          })}
        </g>

        {/* Deployed Traffic Police Officers */}
        <g>
          {snapshot.officers
            .filter((o) => o.assignedNodeId || o.assignedIncidentId)
            .map((o) => {
              const [sx, sy] = toScreen({ x: o.x, y: o.y });
              return <OfficerSprite key={o.id} officer={o} sx={sx} sy={sy} />;
            })}
        </g>
      </svg>

      {/* Deploying Officer Banner */}
      {deployingOfficerId && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-full bg-sky-500/95 text-slate-950 font-semibold text-xs shadow-lg flex items-center gap-2 pointer-events-none">
          <span className="inline-block w-2 h-2 rounded-full bg-slate-950 animate-ping" />
          Click any traffic light or collision marker to deploy officer
        </div>
      )}
    </div>
  );
};
