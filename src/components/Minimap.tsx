import React, { useMemo } from 'react';
import { BRANCH_WAYPOINTS, SHARED_WAYPOINTS } from '../game/data';
import type { DhakaRouteId, Vec2 } from '../game/types';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerHeading: number;
  routeId: DhakaRouteId;
  remoteDots: Array<{ x: number; z: number; name: string }>;
  jamAhead: boolean;
  liveTraffic?: boolean;
}

function toPath(pts: Vec2[], mapX: (x: number) => number, mapZ: (z: number) => number): string {
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.x).toFixed(1)} ${mapZ(p.z).toFixed(1)}`).join(' ');
}

export const Minimap: React.FC<MinimapProps> = ({
  playerX,
  playerZ,
  playerHeading,
  routeId,
  remoteDots,
  jamAhead,
  liveTraffic,
}) => {
  const w = 132;
  const h = 94;
  const pad = 10;

  const { sharedPath, bPaths, mapX, mapZ } = useMemo(() => {
    const allPts = [
      ...SHARED_WAYPOINTS,
      ...BRANCH_WAYPOINTS.bijoy_sarani,
      ...BRANCH_WAYPOINTS.farmgate_shahbagh,
      ...BRANCH_WAYPOINTS.minto_kakrail,
    ];
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of allPts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const sx = (w - pad * 2) / Math.max(1, maxX - minX);
    const sz = (h - pad * 2) / Math.max(1, maxZ - minZ);
    const scale = Math.min(sx, sz);
    const ox = (w - (maxX - minX) * scale) * 0.5;
    const oz = (h - (maxZ - minZ) * scale) * 0.5;
    const mx = (x: number) => ox + (x - minX) * scale;
    const mz = (z: number) => oz + (z - minZ) * scale;

    return {
      sharedPath: toPath(SHARED_WAYPOINTS, mx, mz),
      bPaths: {
        bijoy_sarani: toPath(BRANCH_WAYPOINTS.bijoy_sarani, mx, mz),
        farmgate_shahbagh: toPath(BRANCH_WAYPOINTS.farmgate_shahbagh, mx, mz),
        minto_kakrail: toPath(BRANCH_WAYPOINTS.minto_kakrail, mx, mz),
      },
      mapX: mx,
      mapZ: mz,
    };
  }, []);

  const px = mapX(playerX);
  const pz = mapZ(playerZ);
  const headingDeg = (-playerHeading * 180) / Math.PI + 180;

  return (
    <div className="bg-[#0b1215]/88 border border-white/15 rounded-lg p-1.5 shadow-lg">
      <div className="flex items-center justify-between text-[10px] text-slate-300 px-1 pb-1 font-semibold">
        <span>রুট ম্যাপ{liveTraffic ? ' · লাইভ' : ''}</span>
        <span className={jamAhead ? 'text-amber-400' : 'text-emerald-400'}>{jamAhead ? 'সামনে জ্যাম' : 'ক্লিয়ার'}</span>
      </div>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="block rounded bg-[#0f1720]">
        <path d={sharedPath} fill="none" stroke="#64748b" strokeWidth="3.2" strokeLinecap="round" />
        <path
          d={bPaths.bijoy_sarani}
          fill="none"
          stroke={routeId === 'bijoy_sarani' ? '#38bdf8' : '#475569'}
          strokeWidth={routeId === 'bijoy_sarani' ? 2.6 : 1.6}
        />
        <path
          d={bPaths.farmgate_shahbagh}
          fill="none"
          stroke={routeId === 'farmgate_shahbagh' ? '#facc15' : '#475569'}
          strokeWidth={routeId === 'farmgate_shahbagh' ? 2.6 : 1.6}
        />
        <path
          d={bPaths.minto_kakrail}
          fill="none"
          stroke={routeId === 'minto_kakrail' ? '#a855f7' : '#475569'}
          strokeWidth={routeId === 'minto_kakrail' ? 2.6 : 1.6}
        />

        {/* Remote multiplayer players */}
        {remoteDots.map((d, i) => (
          <circle key={i} cx={mapX(d.x)} cy={mapZ(d.z)} r="2.8" fill="#c084fc" stroke="#ffffff" strokeWidth="0.7" />
        ))}

        {/* Player D.LINK triangle marker */}
        <g transform={`translate(${px}, ${pz}) rotate(${headingDeg})`}>
          <polygon points="0,-5 3.6,4 0,2 -3.6,4" fill="#c5d03b" stroke="#111827" strokeWidth="0.9" />
        </g>
      </svg>
    </div>
  );
};
