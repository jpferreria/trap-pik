import React from 'react';
import type {
  CollisionIncident,
  LightColor,
  Pedestrian,
  PoliceOfficer,
  SignalState,
  Vehicle,
} from '../types/game';

const LIGHT_HEX: Record<LightColor, string> = {
  green: '#22c55e',
  yellow: '#facc15',
  red: '#ef4444',
};

interface VehicleSpriteProps {
  vehicle: Vehicle;
  sx: number;
  sy: number;
  pxPerMeter: number;
  blinkOn: boolean;
}

export const VehicleSprite: React.FC<VehicleSpriteProps> = React.memo(
  ({ vehicle, sx, sy, pxPerMeter, blinkOn }) => {
    const lenPx = Math.max(8, vehicle.length * pxPerMeter);
    const widPx = Math.max(4, vehicle.width * pxPerMeter);
    // In screen coords, +y is DOWN, whereas simulation +y is NORTH (up), so negate heading
    const deg = (-vehicle.heading * 180) / Math.PI;
    const hazardFlash = vehicle.crashed && blinkOn;
    const leftBlink = (vehicle.turning === 'left' && blinkOn) || hazardFlash;
    const rightBlink = (vehicle.turning === 'right' && blinkOn) || hazardFlash;

    return (
      <g transform={`translate(${sx.toFixed(1)}, ${sy.toFixed(1)}) rotate(${deg.toFixed(1)})`}>
        {/* Subtle ground shadow */}
        <rect
          x={-lenPx * 0.5 + 1.2}
          y={-widPx * 0.5 + 1.5}
          width={lenPx}
          height={widPx}
          rx={vehicle.type === 'motorcycle' ? widPx * 0.45 : widPx * 0.28}
          fill="rgba(0,0,0,0.42)"
        />

        {vehicle.type === 'car' && (
          <>
            <rect
              x={-lenPx * 0.5}
              y={-widPx * 0.5}
              width={lenPx}
              height={widPx}
              rx={widPx * 0.3}
              fill={vehicle.color}
              stroke="#0f172a"
              strokeWidth={0.8}
            />
            {/* Windshield & cabin */}
            <rect
              x={-lenPx * 0.24}
              y={-widPx * 0.38}
              width={lenPx * 0.52}
              height={widPx * 0.76}
              rx={widPx * 0.18}
              fill="#0f172a"
              opacity={0.78}
            />
            <rect
              x={-lenPx * 0.14}
              y={-widPx * 0.3}
              width={lenPx * 0.28}
              height={widPx * 0.6}
              rx={widPx * 0.1}
              fill={vehicle.color}
              opacity={0.85}
            />
          </>
        )}

        {vehicle.type === 'van' && (
          <>
            <rect
              x={-lenPx * 0.5}
              y={-widPx * 0.5}
              width={lenPx}
              height={widPx}
              rx={widPx * 0.2}
              fill={vehicle.color}
              stroke="#0f172a"
              strokeWidth={0.85}
            />
            {/* Front windshield */}
            <rect
              x={lenPx * 0.18}
              y={-widPx * 0.38}
              width={lenPx * 0.2}
              height={widPx * 0.76}
              rx={1.2}
              fill="#0f172a"
              opacity={0.8}
            />
            {/* Roof ribs */}
            <line
              x1={-lenPx * 0.36}
              y1={-widPx * 0.26}
              x2={lenPx * 0.08}
              y2={-widPx * 0.26}
              stroke="#0f172a"
              strokeOpacity={0.25}
              strokeWidth={0.8}
            />
            <line
              x1={-lenPx * 0.36}
              y1={widPx * 0.26}
              x2={lenPx * 0.08}
              y2={widPx * 0.26}
              stroke="#0f172a"
              strokeOpacity={0.25}
              strokeWidth={0.8}
            />
          </>
        )}

        {vehicle.type === 'truck' && (
          <>
            {/* Cargo trailer */}
            <rect
              x={-lenPx * 0.5}
              y={-widPx * 0.5}
              width={lenPx * 0.72}
              height={widPx}
              rx={1.5}
              fill="#e2e8f0"
              stroke="#0f172a"
              strokeWidth={0.9}
            />
            {/* Cab */}
            <rect
              x={lenPx * 0.24}
              y={-widPx * 0.46}
              width={lenPx * 0.26}
              height={widPx * 0.92}
              rx={2}
              fill={vehicle.color}
              stroke="#0f172a"
              strokeWidth={0.9}
            />
            {/* Cab windshield */}
            <rect
              x={lenPx * 0.36}
              y={-widPx * 0.36}
              width={lenPx * 0.1}
              height={widPx * 0.72}
              rx={1}
              fill="#0f172a"
              opacity={0.85}
            />
          </>
        )}

        {vehicle.type === 'motorcycle' && (
          <>
            {/* Bike frame */}
            <rect
              x={-lenPx * 0.5}
              y={-widPx * 0.36}
              width={lenPx}
              height={widPx * 0.72}
              rx={widPx * 0.35}
              fill={vehicle.color}
              stroke="#0f172a"
              strokeWidth={0.7}
            />
            {/* Handlebars */}
            <line
              x1={lenPx * 0.2}
              y1={-widPx * 0.65}
              x2={lenPx * 0.2}
              y2={widPx * 0.65}
              stroke="#cbd5e1"
              strokeWidth={1.1}
            />
            {/* Rider helmet */}
            <circle cx={-lenPx * 0.05} cy={0} r={Math.max(1.8, widPx * 0.45)} fill="#f8fafc" stroke="#0f172a" strokeWidth={0.7} />
          </>
        )}

        {/* Headlights */}
        <circle cx={lenPx * 0.48} cy={-widPx * 0.28} r={Math.max(0.8, widPx * 0.12)} fill="#fef08a" />
        <circle cx={lenPx * 0.48} cy={widPx * 0.28} r={Math.max(0.8, widPx * 0.12)} fill="#fef08a" />

        {/* Brake lights */}
        {vehicle.braking && (
          <>
            <circle cx={-lenPx * 0.49} cy={-widPx * 0.3} r={Math.max(1.1, widPx * 0.16)} fill="#ff2a2a" />
            <circle cx={-lenPx * 0.49} cy={widPx * 0.3} r={Math.max(1.1, widPx * 0.16)} fill="#ff2a2a" />
          </>
        )}

        {/* Turn signals / Hazards */}
        {leftBlink && (
          <circle cx={lenPx * 0.46} cy={-widPx * 0.42} r={Math.max(1.3, widPx * 0.18)} fill="#fbbf24" />
        )}
        {rightBlink && (
          <circle cx={lenPx * 0.46} cy={widPx * 0.42} r={Math.max(1.3, widPx * 0.18)} fill="#fbbf24" />
        )}
      </g>
    );
  }
);

interface SignalBadgeProps {
  signal: SignalState;
  sx: number;
  sy: number;
  selected: boolean;
  onSelect: (nodeId: string) => void;
  onQuickToggle: (nodeId: string) => void;
}

export const SignalBadge: React.FC<SignalBadgeProps> = React.memo(
  ({ signal, sx, sy, selected, onSelect, onQuickToggle }) => {
    const modeChar = signal.mode === 'manual' ? 'M' : signal.mode === 'adaptive' ? 'A' : 'T';

    return (
      <g
        transform={`translate(${sx.toFixed(1)}, ${sy.toFixed(1)})`}
        className="cursor-pointer"
        onClick={(e) => {
          e.stopPropagation();
          onSelect(signal.nodeId);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onQuickToggle(signal.nodeId);
        }}
      >
        {/* Conflicting green warning pulse */}
        {signal.isConflicting && (
          <circle
            r={19}
            fill="none"
            stroke="#ef4444"
            strokeWidth={2.5}
            strokeDasharray="4 3"
            opacity={0.95}
          >
            <animate attributeName="r" values="14;22;14" dur="0.9s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="1;0.35;1" dur="0.9s" repeatCount="indefinite" />
          </circle>
        )}

        {/* Selection ring */}
        {selected && (
          <circle r={17} fill="rgba(56, 189, 248, 0.18)" stroke="#38bdf8" strokeWidth={2} />
        )}

        {/* Signal controller housing */}
        <circle
          r={12}
          fill="#0f172a"
          stroke={signal.isConflicting ? '#ef4444' : selected ? '#38bdf8' : '#475569'}
          strokeWidth={1.8}
        />

        {/* Phase A (N/S vertical bar) */}
        <line
          x1={0}
          y1={-7}
          x2={0}
          y2={7}
          stroke={LIGHT_HEX[signal.phaseA]}
          strokeWidth={3.2}
          strokeLinecap="round"
        />
        {/* Phase B (E/W horizontal bar) */}
        <line
          x1={-7}
          y1={0}
          x2={7}
          y2={0}
          stroke={LIGHT_HEX[signal.phaseB]}
          strokeWidth={3.2}
          strokeLinecap="round"
        />

        {/* Center mode pill */}
        <circle cx={8.5} cy={-8.5} r={5.2} fill="#1e293b" stroke="#64748b" strokeWidth={0.9} />
        <text
          x={8.5}
          y={-6.2}
          textAnchor="middle"
          fontSize={6.5}
          fontWeight={700}
          fill={signal.mode === 'adaptive' ? '#38bdf8' : signal.mode === 'manual' ? '#fbbf24' : '#e2e8f0'}
        >
          {modeChar}
        </text>
      </g>
    );
  }
);

interface OfficerSpriteProps {
  officer: PoliceOfficer;
  sx: number;
  sy: number;
}

export const OfficerSprite: React.FC<OfficerSpriteProps> = React.memo(({ officer, sx, sy }) => {
  const wave = Math.sin(officer.animPhase) * 3.5;

  return (
    <g transform={`translate(${sx.toFixed(1)}, ${sy.toFixed(1)})`} className="pointer-events-none">
      {/* Jurisdiction aura */}
      <circle
        r={24}
        fill="rgba(56, 189, 248, 0.08)"
        stroke="#38bdf8"
        strokeWidth={1.1}
        strokeDasharray="3 3"
      />
      {/* High-vis vest & arms */}
      <line
        x1={-8}
        y1={wave}
        x2={8}
        y2={-wave}
        stroke="#a3e635"
        strokeWidth={3.2}
        strokeLinecap="round"
      />
      <circle r={6.2} fill="#1d4ed8" stroke="#a3e635" strokeWidth={2} />
      {/* Police cap emblem */}
      <circle r={2.2} fill="#f8fafc" />
      <text
        y={15}
        textAnchor="middle"
        fontSize={8.5}
        fontWeight={700}
        fill="#7dd3fc"
        stroke="#020617"
        strokeWidth={2.2}
        paintOrder="stroke"
      >
        {officer.name}
      </text>
    </g>
  );
});

interface IncidentMarkerProps {
  incident: CollisionIncident;
  sx: number;
  sy: number;
  onSelect: (incidentId: string) => void;
}

export const IncidentMarker: React.FC<IncidentMarkerProps> = React.memo(
  ({ incident, sx, sy, onSelect }) => {
    const pct = Math.max(0, Math.min(1, incident.remainingClearSec / incident.totalClearSec));
    const r = 15;
    const circ = 2 * Math.PI * r;

    return (
      <g
        transform={`translate(${sx.toFixed(1)}, ${sy.toFixed(1)})`}
        className="cursor-pointer"
        onClick={(e) => {
          e.stopPropagation();
          onSelect(incident.id);
        }}
      >
        {/* Pulsing alert halo */}
        <circle r={20} fill="rgba(239, 68, 68, 0.22)" stroke="#ef4444" strokeWidth={1.6}>
          <animate attributeName="r" values="16;24;16" dur="1.1s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.9;0.25;0.9" dur="1.1s" repeatCount="indefinite" />
        </circle>
        {/* Clearance progress ring */}
        <circle
          r={r}
          fill="rgba(15, 23, 42, 0.85)"
          stroke={incident.officerAssignedId ? '#38bdf8' : '#f97316'}
          strokeWidth={3}
          strokeDasharray={`${(circ * pct).toFixed(1)} ${circ.toFixed(1)}`}
          transform="rotate(-90)"
        />
        <text y={3.5} textAnchor="middle" fontSize={10} fontWeight={800} fill="#fef08a">
          !
        </text>
        <text
          y={-20}
          textAnchor="middle"
          fontSize={8.5}
          fontWeight={700}
          fill="#fca5a5"
          stroke="#020617"
          strokeWidth={2.5}
          paintOrder="stroke"
        >
          {Math.ceil(incident.remainingClearSec)}s
        </text>
      </g>
    );
  }
);

interface PedestrianSpriteProps {
  pedestrian: Pedestrian;
  sx: number;
  sy: number;
  pxPerMeter: number;
}

export const PedestrianSprite: React.FC<PedestrianSpriteProps> = React.memo(
  ({ pedestrian, sx, sy, pxPerMeter }) => {
    const scale = Math.max(0.75, Math.min(1.6, pxPerMeter * 0.45));
    const deg = (-pedestrian.heading * 180) / Math.PI;
    const stride =
      pedestrian.state === 'crossing' ? Math.sin(pedestrian.animPhase) * 2.2 * scale : 0;
    const isJaywalker = pedestrian.kind === 'jaywalker';

    return (
      <g
        transform={`translate(${sx.toFixed(1)}, ${sy.toFixed(1)}) rotate(${deg.toFixed(1)})`}
        className="pointer-events-none"
      >
        {/* Jaywalker warning halo while actively darting across live traffic */}
        {isJaywalker && pedestrian.state === 'crossing' && (
          <circle
            r={7.5 * scale}
            fill="rgba(249, 115, 22, 0.22)"
            stroke="#fb923c"
            strokeWidth={1.2}
          >
            <animate
              attributeName="r"
              values={`${(5.5 * scale).toFixed(1)};${(9.5 * scale).toFixed(1)};${(5.5 * scale).toFixed(1)}`}
              dur="0.7s"
              repeatCount="indefinite"
            />
          </circle>
        )}

        {/* Stride / swinging arms */}
        <line
          x1={-stride}
          y1={-2.6 * scale}
          x2={stride}
          y2={2.6 * scale}
          stroke={pedestrian.color}
          strokeWidth={2.1 * scale}
          strokeLinecap="round"
        />

        {/* Shoulders / torso */}
        <ellipse
          cx={0}
          cy={0}
          rx={1.7 * scale}
          ry={2.8 * scale}
          fill={pedestrian.color}
          stroke="#020617"
          strokeWidth={0.7}
        />

        {/* Head */}
        <circle
          cx={0.5 * scale}
          cy={0}
          r={1.55 * scale}
          fill={pedestrian.state === 'struck' ? '#ef4444' : '#f8fafc'}
          stroke="#020617"
          strokeWidth={0.65}
        />
      </g>
    );
  }
);
