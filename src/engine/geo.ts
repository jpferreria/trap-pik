import type { MeterPoint } from '../types/game';

const METERS_PER_DEG_LAT = 110574;
const METERS_PER_DEG_LON_EQUATOR = 111320;

export function lngLatToMeters(
  lon: number,
  lat: number,
  centerLon: number,
  centerLat: number
): MeterPoint {
  const cosLat = Math.cos((centerLat * Math.PI) / 180);
  return {
    x: (lon - centerLon) * METERS_PER_DEG_LON_EQUATOR * cosLat,
    y: (lat - centerLat) * METERS_PER_DEG_LAT,
  };
}

export function metersToLngLat(
  x: number,
  y: number,
  centerLon: number,
  centerLat: number
): [number, number] {
  const cosLat = Math.cos((centerLat * Math.PI) / 180);
  return [
    centerLon + x / (METERS_PER_DEG_LON_EQUATOR * cosLat),
    centerLat + y / METERS_PER_DEG_LAT,
  ];
}

export function distMeters(a: MeterPoint, b: MeterPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.hypot(dx, dy);
}

/**
 * Offsets a polyline laterally (positive = right of travel direction, negative = left).
 */
export function offsetPolyline(points: MeterPoint[], offsetM: number): MeterPoint[] {
  if (points.length < 2 || Math.abs(offsetM) < 0.001) return points;
  const result: MeterPoint[] = [];
  for (let i = 0; i < points.length; i++) {
    let dx = 0;
    let dy = 0;
    if (i === 0) {
      dx = points[1].x - points[0].x;
      dy = points[1].y - points[0].y;
    } else if (i === points.length - 1) {
      dx = points[i].x - points[i - 1].x;
      dy = points[i].y - points[i - 1].y;
    } else {
      dx = points[i + 1].x - points[i - 1].x;
      dy = points[i + 1].y - points[i - 1].y;
    }
    const len = Math.hypot(dx, dy) || 1;
    // Right-hand normal for direction (dx, dy) in (+x East, +y North) is (dy/len, -dx/len)
    const nx = dy / len;
    const ny = -dx / len;
    result.push({
      x: points[i].x + nx * offsetM,
      y: points[i].y + ny * offsetM,
    });
  }
  return result;
}

/**
 * Samples position and heading along a polyline at distance `d` (meters).
 */
export function samplePolyline(
  points: MeterPoint[],
  cumLengths: number[],
  d: number,
  lateralOffsetM = 0
): { x: number; y: number; heading: number } {
  const totalLen = cumLengths[cumLengths.length - 1] || 1;
  const clamped = Math.max(0, Math.min(d, totalLen));

  let segIdx = 0;
  for (let i = 0; i < cumLengths.length - 1; i++) {
    if (clamped <= cumLengths[i + 1] || i === cumLengths.length - 2) {
      segIdx = i;
      break;
    }
  }

  const segStart = cumLengths[segIdx];
  const segEnd = cumLengths[segIdx + 1];
  const segLen = Math.max(0.0001, segEnd - segStart);
  const t = (clamped - segStart) / segLen;

  const p0 = points[segIdx];
  const p1 = points[segIdx + 1];
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const heading = Math.atan2(dy, dx);

  let x = p0.x + dx * t;
  let y = p0.y + dy * t;

  if (Math.abs(lateralOffsetM) > 0.001) {
    const len = Math.hypot(dx, dy) || 1;
    x += (dy / len) * lateralOffsetM;
    y += (-dx / len) * lateralOffsetM;
  }

  return { x, y, heading };
}

export function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}
