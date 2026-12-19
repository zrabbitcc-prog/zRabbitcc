import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CAMPUS_EDGES,
  CAMPUS_LABELS,
  CAMPUS_NODES,
  CAMPUS_ZONES,
  MAP_BOUNDS,
  OAU_STOPS,
} from '../data/oauStops';
import { ON_PATH_THRESHOLD_M, REMOVE_AFTER_MS, STALE_AFTER_MS, toRad } from '../lib/geo';
import type { BusStop, DriverBus, LatLng } from '../types';

interface CampusMapProps {
  buses: DriverBus[];
  userLocation: LatLng;
  selectedBusId: string | null;
  selectedStopId: BusStop['id'] | null;
  onSelectBus: (busId: string) => void;
  onSelectStop: (stopId: BusStop['id']) => void;
  onMoveUser: (pos: LatLng) => void;
  onClearSelection: () => void;
  placeUserMode: boolean;
  onExitPlaceUserMode: () => void;
  darkMode: boolean;
  nowMs: number;
  recenterSignal: number;
  zoomDeltaSignal: { seq: number; delta: number };
}

const WORLD_W = 1000;
const MID_LAT = (MAP_BOUNDS.minLat + MAP_BOUNDS.maxLat) / 2;
const COS_LAT = Math.cos(toRad(MID_LAT));
const LNG_SPAN = MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng;
const LAT_SPAN = MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat;
const WORLD_H = Math.round(WORLD_W * (LAT_SPAN / (LNG_SPAN * COS_LAT)));

function project(pos: LatLng): { x: number; y: number } {
  const x = ((pos.lng - MAP_BOUNDS.minLng) / LNG_SPAN) * WORLD_W;
  const y = ((MAP_BOUNDS.maxLat - pos.lat) / LAT_SPAN) * WORLD_H;
  return { x, y };
}

function unproject(x: number, y: number): LatLng {
  const lng = MAP_BOUNDS.minLng + (x / WORLD_W) * LNG_SPAN;
  const lat = MAP_BOUNDS.maxLat - (y / WORLD_H) * LAT_SPAN;
  return { lat, lng };
}

// Convert meters into SVG world units
const METERS_PER_LNG = 111320 * COS_LAT;
const UNITS_PER_METER = WORLD_W / (LNG_SPAN * METERS_PER_LNG);

export const CampusMap: React.FC<CampusMapProps> = ({
  buses,
  userLocation,
  selectedBusId,
  selectedStopId,
  onSelectBus,
  onSelectStop,
  onMoveUser,
  onClearSelection,
  placeUserMode,
  onExitPlaceUserMode,
  darkMode,
  nowMs,
  recenterSignal,
  zoomDeltaSignal,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1.08);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0 });

  const [hoveredStop, setHoveredStop] = useState<string | null>(null);

  // Recenter cleanly on user / campus center
  useEffect(() => {
    if (recenterSignal === 0) return;
    setPan({ x: 0, y: 0 });
    setZoom(1.12);
  }, [recenterSignal]);

  useEffect(() => {
    if (zoomDeltaSignal.seq === 0) return;
    setZoom((z) => Math.max(0.85, Math.min(3.2, Number((z + zoomDeltaSignal.delta).toFixed(2)))));
  }, [zoomDeltaSignal]);

  const viewBox = useMemo(() => {
    const w = WORLD_W / zoom;
    const h = WORLD_H / zoom;
    const cx = WORLD_W / 2 - pan.x;
    const cy = WORLD_H / 2 - pan.y;
    return `${cx - w / 2} ${cy - h / 2} ${w} ${h}`;
  }, [pan, zoom]);

  const clientToWorld = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } | null => {
      const svg = svgRef.current;
      if (!svg) return null;
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const ctm = svg.getScreenCTM();
      if (!ctm) return null;
      const world = pt.matrixTransform(ctm.inverse());
      return { x: world.x, y: world.y };
    },
    []
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;

    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const scaleX = (WORLD_W / zoom) / Math.max(1, rect.width);
    const scaleY = (WORLD_H / zoom) / Math.max(1, rect.height);
    // Keep uniform aspect mapping
    const scale = Math.max(scaleX, scaleY);

    setPan({
      x: Math.max(-WORLD_W * 0.48, Math.min(WORLD_W * 0.48, dragRef.current.origPanX + dx * scale)),
      y: Math.max(-WORLD_H * 0.48, Math.min(WORLD_H * 0.48, dragRef.current.origPanY + dy * scale)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release failure
    }

    if (!wasMoved) {
      if (placeUserMode) {
        const world = clientToWorld(e.clientX, e.clientY);
        if (world) {
          onMoveUser(unproject(world.x, world.y));
          onExitPlaceUserMode();
        }
      } else {
        onClearSelection();
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.85, Math.min(3.4, z * factor)));
  };

  const userPt = useMemo(() => project(userLocation), [userLocation]);
  const onPathRadiusUnits = ON_PATH_THRESHOLD_M * UNITS_PER_METER;

  const visibleBuses = useMemo(
    () => buses.filter((b) => b.onShift && nowMs - b.lastSeen <= REMOVE_AFTER_MS),
    [buses, nowMs]
  );

  const selectedBus = useMemo(
    () => visibleBuses.find((b) => b.id === selectedBusId) || null,
    [visibleBuses, selectedBusId]
  );

  // Subtle custom map palette inspired by minimal Google Maps JSON style
  const colors = darkMode
    ? {
        land: '#0B1220',
        grid: 'rgba(148, 163, 184, 0.055)',
        park: '#10222A',
        parkStroke: 'rgba(16, 185, 129, 0.14)',
        roadCasing: '#070C17',
        roadPrimary: '#243247',
        roadSecondary: '#1B273A',
        roadCenter: 'rgba(148, 163, 184, 0.16)',
        label: 'rgba(148, 163, 184, 0.45)',
      }
    : {
        land: '#F1F5F9',
        grid: 'rgba(15, 23, 42, 0.045)',
        park: '#E1EFE6',
        parkStroke: 'rgba(16, 185, 129, 0.18)',
        roadCasing: '#DCE3EC',
        roadPrimary: '#FFFFFF',
        roadSecondary: '#F8FAFC',
        roadCenter: 'rgba(148, 163, 184, 0.32)',
        label: 'rgba(71, 85, 105, 0.56)',
      };

  return (
    <div
      className={`relative h-full w-full overflow-hidden select-none transition-colors duration-300 ${
        darkMode ? 'bg-[#0B1220]' : 'bg-[#F1F5F9]'
      } ${placeUserMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
    >
      <svg
        ref={svgRef}
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        role="img"
        aria-label="Obafemi Awolowo University live campus bus map"
      >
        <defs>
          <pattern
            id="oau-map-grid"
            width="60"
            height="60"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 60 0 L 0 0 0 60"
              fill="none"
              stroke={colors.grid}
              strokeWidth="1"
            />
          </pattern>
          <filter id="oau-pin-shadow" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#0B1F4B" floodOpacity={darkMode ? 0.5 : 0.22} />
          </filter>
          <radialGradient id="oau-user-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Base canvas */}
        <rect x={-400} y={-400} width={WORLD_W + 800} height={WORLD_H + 800} fill={colors.land} />
        <rect x={-400} y={-400} width={WORLD_W + 800} height={WORLD_H + 800} fill="url(#oau-map-grid)" />

        {/* Subtle muted campus greenery zones */}
        {CAMPUS_ZONES.map((zone) => {
          const p = project({ lat: zone.lat, lng: zone.lng });
          const rx = (zone.rx / LNG_SPAN) * WORLD_W;
          const ry = (zone.ry / LAT_SPAN) * WORLD_H;
          return (
            <ellipse
              key={zone.label}
              cx={p.x}
              cy={p.y}
              rx={rx}
              ry={ry}
              fill={colors.park}
              stroke={colors.parkStroke}
              strokeWidth={1}
            />
          );
        })}

        {/* Campus road network — casings */}
        <g strokeLinecap="round" strokeLinejoin="round">
          {CAMPUS_EDGES.map(([a, b, kind]) => {
            const p1 = project(CAMPUS_NODES[a]);
            const p2 = project(CAMPUS_NODES[b]);
            return (
              <line
                key={`case-${a}-${b}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={colors.roadCasing}
                strokeWidth={kind === 'primary' ? 14 : 10}
              />
            );
          })}
          {/* Campus road fills */}
          {CAMPUS_EDGES.map(([a, b, kind]) => {
            const p1 = project(CAMPUS_NODES[a]);
            const p2 = project(CAMPUS_NODES[b]);
            return (
              <line
                key={`fill-${a}-${b}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={kind === 'primary' ? colors.roadPrimary : colors.roadSecondary}
                strokeWidth={kind === 'primary' ? 10.5 : 7}
              />
            );
          })}
          {/* Faint dashed centerline on primary campus avenues */}
          {CAMPUS_EDGES.filter(([, , k]) => k === 'primary').map(([a, b]) => {
            const p1 = project(CAMPUS_NODES[a]);
            const p2 = project(CAMPUS_NODES[b]);
            return (
              <line
                key={`mid-${a}-${b}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={colors.roadCenter}
                strokeWidth={0.9}
                strokeDasharray="6 7"
              />
            );
          })}
        </g>

        {/* Minimal landmark typography */}
        <g pointerEvents="none">
          {CAMPUS_LABELS.map((lbl) => {
            const p = project({ lat: lbl.lat, lng: lbl.lng });
            return (
              <text
                key={lbl.text}
                x={p.x}
                y={p.y}
                textAnchor="middle"
                fill={colors.label}
                fontSize={10.5}
                fontWeight={500}
                style={{ fontFamily: 'var(--font-sans)', letterSpacing: '0.02em' }}
              >
                {lbl.text}
              </text>
            );
          })}
        </g>

        {/* Subtle fading recent trail for selected bus (last 30 points) */}
        {selectedBus && selectedBus.trail.length > 1 && (
          <g pointerEvents="none">
            {selectedBus.trail.slice(1).map((pt, i) => {
              const prev = project(selectedBus.trail[i]);
              const curr = project(pt);
              const progress = (i + 1) / selectedBus.trail.length;
              const isStale = nowMs - selectedBus.lastSeen > STALE_AFTER_MS;
              return (
                <line
                  key={`trail-${i}`}
                  x1={prev.x}
                  y1={prev.y}
                  x2={curr.x}
                  y2={curr.y}
                  stroke={isStale ? '#94A3B8' : '#F5A623'}
                  strokeWidth={2.5 + progress * 3.5}
                  strokeLinecap="round"
                  opacity={0.14 + progress * 0.8}
                />
              );
            })}
            {/* Highlight small breadcrumbs along the trail */}
            {selectedBus.trail
              .filter((_, i) => i % 4 === 0 && i < selectedBus.trail.length - 1)
              .map((pt, i) => {
                const p = project(pt);
                return (
                  <circle
                    key={`crumb-${i}`}
                    cx={p.x}
                    cy={p.y}
                    r={2.2}
                    fill={darkMode ? '#0F172A' : '#FFFFFF'}
                    stroke="#F5A623"
                    strokeWidth={1.2}
                    opacity={0.75}
                  />
                );
              })}
          </g>
        )}

        {/* User 80m on-path detection radius & blue dot */}
        <g pointerEvents="none" transform={`translate(${userPt.x}, ${userPt.y})`}>
          <circle
            r={onPathRadiusUnits}
            fill="rgba(37, 99, 235, 0.08)"
            stroke="rgba(37, 99, 235, 0.35)"
            strokeWidth={1}
            strokeDasharray="4 4"
          />
          <circle r={18} fill="url(#oau-user-glow)" />
          <circle
            r={7.5}
            fill="#2563EB"
            stroke="#FFFFFF"
            strokeWidth={2.5}
            filter="url(#oau-pin-shadow)"
          />
        </g>

        {/* The 9 Fixed Bus Stops (A–I) */}
        {OAU_STOPS.map((stop) => {
          const p = project(stop);
          const isSelected = stop.id === selectedStopId;
          const isHovered = stop.id === hoveredStop;
          const scale = isSelected ? 1.24 : isHovered ? 1.12 : 1;

          return (
            <g
              key={stop.id}
              transform={`translate(${p.x}, ${p.y})`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStop(stop.id);
              }}
              onMouseEnter={() => setHoveredStop(stop.id)}
              onMouseLeave={() => setHoveredStop(null)}
              className="cursor-pointer"
              role="button"
              aria-label={`Stop ${stop.id}: ${stop.name}`}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectStop(stop.id);
                }
              }}
            >
              <g
                style={{
                  transform: `scale(${scale})`,
                  transition: 'transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
              >
                {/* Invisible generous hit target */}
                <circle r={22} fill="transparent" />
                {isSelected && (
                  <circle
                    r={18}
                    fill="none"
                    stroke="#F5A623"
                    strokeWidth={2.6}
                    opacity={0.9}
                  />
                )}
                <circle
                  r={12.5}
                  fill={isSelected ? '#F5A623' : darkMode ? '#1E293B' : '#FFFFFF'}
                  stroke={isSelected ? '#0B1F4B' : darkMode ? '#F5A623' : '#0B1F4B'}
                  strokeWidth={2.2}
                  filter="url(#oau-pin-shadow)"
                />
                <text
                  y={4}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={700}
                  fill={isSelected ? '#0B1F4B' : darkMode ? '#F8FAFC' : '#0B1F4B'}
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {stop.id}
                </text>
              </g>
              {/* Stop name tag visible on selection, hover, or zoomed in */}
              {(isSelected || isHovered || zoom >= 1.55) && (
                <g transform="translate(0, -23)" pointerEvents="none">
                  <rect
                    x={-Math.max(36, stop.shortName.length * 3.3 + 10)}
                    y={-11}
                    width={Math.max(72, stop.shortName.length * 6.6 + 20)}
                    height={19}
                    rx={6}
                    fill={darkMode ? '#0F172A' : '#FFFFFF'}
                    stroke={isSelected ? '#F5A623' : darkMode ? '#334155' : '#E2E8F0'}
                    strokeWidth={1}
                  />
                  <text
                    y={2}
                    textAnchor="middle"
                    fontSize={9.5}
                    fontWeight={600}
                    fill={darkMode ? '#F8FAFC' : '#0B1F4B'}
                    style={{ fontFamily: 'var(--font-sans)' }}
                  >
                    {stop.shortName}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Active & signal-lost Bus Markers */}
        {visibleBuses.map((bus) => {
          const p = project({ lat: bus.lat, lng: bus.lng });
          const isStale = nowMs - bus.lastSeen > STALE_AFTER_MS;
          const isSelected = bus.id === selectedBusId;

          const bodyColor = isStale
            ? '#94A3B8'
            : isSelected
            ? '#F5A623'
            : '#0B1F4B';
          const textColor = isSelected ? '#0B1F4B' : '#FFFFFF';
          const strokeColor = isSelected ? '#0B1F4B' : darkMode ? '#F8FAFC' : '#FFFFFF';

          return (
            <g
              key={bus.id}
              transform={`translate(${p.x}, ${p.y})`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onSelectBus(bus.id);
              }}
              className="cursor-pointer"
              role="button"
              aria-label={`Bus ${bus.vehicleNo}${isStale ? ' (signal lost)' : ''}`}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectBus(bus.id);
                }
              }}
            >
              {/* Generous tap area */}
              <circle r={22} fill="transparent" />

              {/* Subtle live pulsing halo strictly for active broadcasting buses */}
              {!isStale && (
                <circle
                  r={isSelected ? 19 : 14}
                  fill={isSelected ? '#F5A623' : '#10B981'}
                  opacity={0.28}
                  className="live-halo"
                />
              )}

              {/* Heading cone / pointer rotated by smoothed GPS heading */}
              <g
                transform={`rotate(${bus.heading})`}
                style={{
                  transition: 'transform 160ms linear',
                }}
              >
                <polygon
                  points="0,-19 -6,-9 6,-9"
                  fill={isStale ? '#94A3B8' : isSelected ? '#F5A623' : '#10B981'}
                  stroke={strokeColor}
                  strokeWidth={1.1}
                  strokeLinejoin="round"
                />
                {/* Shuttle bus capsule body */}
                <rect
                  x={-11}
                  y={-11}
                  width={22}
                  height={22}
                  rx={7}
                  fill={bodyColor}
                  stroke={strokeColor}
                  strokeWidth={1.8}
                  filter="url(#oau-pin-shadow)"
                />
              </g>

              {/* Upright short bus number */}
              <text
                y={3.5}
                textAnchor="middle"
                fontSize={8.5}
                fontWeight={700}
                fill={textColor}
                style={{ fontFamily: 'var(--font-mono)' }}
                pointerEvents="none"
              >
                {bus.vehicleNo.replace('OAU-', '')}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Contextual banner when moving passenger blue dot */}
      {placeUserMode && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-30 -translate-x-1/2 animate-banner-in">
          <div className="flex items-center gap-2 rounded-full bg-[#0B1F4B] px-4 py-2 text-xs font-medium text-white shadow-lg">
            <span>Tap anywhere on campus to place your location</span>
            <button
              type="button"
              onClick={onExitPlaceUserMode}
              className="pointer-events-auto ml-1 rounded-full bg-white/15 px-2 py-0.5 text-[11px] hover:bg-white/25 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
