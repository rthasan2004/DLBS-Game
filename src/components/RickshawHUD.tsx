import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BatteryCharging,
  Bell,
  Camera,
  Check,
  Clock,
  Cloud,
  CloudFog,
  CloudRain,
  Compass,
  Flame,
  Home,
  Lightbulb,
  MapPin,
  Moon,
  Sun,
  Sunset,
  Trophy,
  Truck,
  Users,
} from 'lucide-react';
import { TOWN_BOUNDS, TOWN_LANDMARKS, TOWN_ROADS, TOWN_WATERBODIES } from '../game/dhamraiData';
import { DHAMRAI_BREAKING_NEWS } from '../game/rickshawEvents';
import type { RickshawHudSnapshot, RickshawWeatherPreset } from '../game/rickshawEngine';

interface RickshawHUDProps {
  hud: RickshawHudSnapshot;
  onSteer: (v: number) => void;
  onThrottle: (on: boolean) => void;
  onBrake: (on: boolean) => void;
  onBoost: (on: boolean) => void;
  onCancelTow: () => void;
  onBell: () => void;
  onCycleCamera: () => void;
  onToggleLights: () => void;
  onSelectWeather: (preset: RickshawWeatherPreset) => void;
  onSelectAutoWeather: () => void;
  onChargePole: () => void;
  onOpenGarage: () => void;
  onBackToMenu: () => void;
  onToggleNetworkMode?: () => void;
}

const WEATHER_OPTIONS: Array<{ id: RickshawWeatherPreset; label: string; icon: React.ReactNode }> = [
  { id: 'morning', label: 'সকাল', icon: <Sun className="w-4 h-4 text-amber-200" /> },
  { id: 'day', label: 'দুপুর', icon: <Sun className="w-4 h-4 text-amber-300" /> },
  { id: 'sunset', label: 'সোনালি', icon: <Sunset className="w-4 h-4 text-orange-300" /> },
  { id: 'night', label: 'রাত', icon: <Moon className="w-4 h-4 text-indigo-300" /> },
  { id: 'dawn_fog', label: 'কুয়াশা', icon: <CloudFog className="w-4 h-4 text-slate-300" /> },
  { id: 'overcast', label: 'মেঘলা', icon: <Cloud className="w-4 h-4 text-sky-200" /> },
  { id: 'rain', label: 'বৃষ্টি', icon: <CloudRain className="w-4 h-4 text-sky-400" /> },
];

export const RickshawHUD: React.FC<RickshawHUDProps> = ({
  hud,
  onSteer,
  onThrottle,
  onBrake,
  onBoost,
  onCancelTow,
  onBell,
  onCycleCamera,
  onToggleLights,
  onSelectWeather,
  onSelectAutoWeather,
  onChargePole,
  onOpenGarage,
  onBackToMenu,
  onToggleNetworkMode,
}) => {
  const miniRef = useRef<HTMLCanvasElement>(null);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [mapFullView, setMapFullView] = useState(false);
  const activeWeather = WEATHER_OPTIONS.find((w) => w.id === hud.weatherPreset) || WEATHER_OPTIONS[0];
  const goalsDoneCount = hud.dailyGoals.filter((g) => g.claimed || g.progress >= g.target).length;
  const tickerLine = DHAMRAI_BREAKING_NEWS.join('   ◆   ');

  // Minimap: supports heading-up rotating GPS follow (default) OR full TOWN_BOUNDS overview on tap!
  useEffect(() => {
    const c = miniRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const W = c.width;
    const H = c.height;
    ctx.fillStyle = '#0c1c14';
    ctx.fillRect(0, 0, W, H);

    const boundsW = TOWN_BOUNDS.maxX - TOWN_BOUNDS.minX;
    const boundsH = TOWN_BOUNDS.maxZ - TOWN_BOUNDS.minZ;
    const boundsCx = (TOWN_BOUNDS.minX + TOWN_BOUNDS.maxX) * 0.5;
    const boundsCz = (TOWN_BOUNDS.minZ + TOWN_BOUNDS.maxZ) * 0.5;
    const gpsScale = Math.max(0.22, 310 / Math.max(boundsW, boundsH));
    const fullScale = Math.min((W - 10) / boundsW, (H - 10) / boundsH);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 8);
    ctx.clip();

    if (mapFullView) {
      ctx.translate(W * 0.5, H * 0.5);
      ctx.scale(fullScale, fullScale);
      ctx.translate(-boundsCx, -boundsCz);
    } else {
      // Rotate world around centered player rickshaw so heading faces UP on screen!
      ctx.translate(W * 0.5, H * 0.58);
      ctx.rotate(hud.playerHeading - Math.PI);
      ctx.scale(gpsScale, gpsScale);
      ctx.translate(-hud.playerX, -hud.playerZ);
    }

    // TOWN_BOUNDS border frame
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
    ctx.lineWidth = mapFullView ? 12 : 6;
    ctx.strokeRect(TOWN_BOUNDS.minX, TOWN_BOUNDS.minZ, boundsW, boundsH);

    // Waterbodies
    ctx.fillStyle = '#0284c7';
    for (const wb of TOWN_WATERBODIES) {
      ctx.beginPath();
      wb.points.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.z);
        else ctx.lineTo(p.x, p.z);
      });
      ctx.closePath();
      ctx.fill();
    }

    // All roads & sub-roads
    for (const r of TOWN_ROADS) {
      ctx.strokeStyle = r.kind === 'highway' ? '#facc15' : r.kind === 'main' ? '#e2e8f0' : '#64748b';
      ctx.lineWidth = r.kind === 'highway' ? 16 : r.kind === 'main' ? 11 : 6.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      r.points.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.z);
        else ctx.lineTo(p.x, p.z);
      });
      ctx.stroke();
    }

    // Charging garages & pole charging points (crisp cyan circles with lightning symbol)
    const drawChargerPin = (cx: number, cz: number, r: number) => {
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(cx, cz, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ecfeff';
      ctx.lineWidth = mapFullView ? 4 : 2.5;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.12, cz - r * 0.6);
      ctx.lineTo(cx - r * 0.42, cz + r * 0.08);
      ctx.lineTo(cx + r * 0.02, cz + r * 0.08);
      ctx.lineTo(cx - r * 0.14, cz + r * 0.62);
      ctx.lineTo(cx + r * 0.44, cz - r * 0.08);
      ctx.lineTo(cx - r * 0.02, cz - r * 0.08);
      ctx.closePath();
      ctx.fill();
    };
    const chgR = mapFullView ? 22 : 14;
    for (const lm of TOWN_LANDMARKS) {
      if (lm.kind === 'charging') drawChargerPin(lm.x, lm.z, chgR * 1.2);
    }
    for (const cp of hud.chargingPoles) {
      drawChargerPin(cp.x, cp.z, chgR);
    }

    // Broken-down towable vehicles (amber diamonds)
    for (const tv of hud.towSpots) {
      const r = mapFullView ? 18 : 11;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(tv.x, tv.z - r);
      ctx.lineTo(tv.x + r, tv.z);
      ctx.lineTo(tv.x, tv.z + r);
      ctx.lineTo(tv.x - r, tv.z);
      ctx.closePath();
      ctx.fill();
    }

    // Live traffic dots (Auto/CNG, Motorbike)
    for (const td of hud.trafficDots) {
      if (td.kind === 'cng') {
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(td.x, td.z, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (td.kind === 'motorbike') {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(td.x, td.z, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Waiting passengers — SMALL BRIGHT RED DOTS with crisp white border!
    for (const wp of hud.waitingPoints) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(wp.x, wp.z, mapFullView ? 20 : 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = mapFullView ? 6 : 3.5;
      ctx.stroke();
    }

    // Active towing destination beacon
    if (hud.towing) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = mapFullView ? 10 : 6;
      ctx.setLineDash([16, 12]);
      ctx.beginPath();
      ctx.moveTo(hud.playerX, hud.playerZ);
      ctx.lineTo(hud.towing.destX, hud.towing.destZ);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Active drop-off destination (bright gold/green beacon + dashed guide line)
    if (hud.carrying) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = mapFullView ? 10 : 6;
      ctx.setLineDash([16, 12]);
      ctx.beginPath();
      ctx.moveTo(hud.playerX, hud.playerZ);
      ctx.lineTo(hud.carrying.destX, hud.carrying.destZ);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(hud.carrying.destX, hud.carrying.destZ, mapFullView ? 26 : 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = mapFullView ? 8 : 6;
      ctx.stroke();
    }

    // Kala Raju & fleeing passenger chase pins (with live directional heading arrow!)
    if (hud.kalaRaju) {
      const rDot = mapFullView ? 28 : 19;
      ctx.save();
      ctx.translate(hud.kalaRaju.x, hud.kalaRaju.z);
      // Red dot with glowing ring
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, rDot, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = mapFullView ? 7 : 4.5;
      ctx.stroke();

      // Forward direction arrow showing where Kala Raju is going
      const dirX = Math.sin(hud.kalaRaju.heading);
      const dirZ = Math.cos(hud.kalaRaju.heading);
      const tipDist = rDot * 2.15;
      const baseDist = rDot * 1.1;
      const sideW = rDot * 0.72;
      const perpX = -dirZ;
      const perpZ = dirX;
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = mapFullView ? 4 : 2.5;
      ctx.beginPath();
      ctx.moveTo(dirX * tipDist, dirZ * tipDist);
      ctx.lineTo(dirX * baseDist + perpX * sideW, dirZ * baseDist + perpZ * sideW);
      ctx.lineTo(dirX * baseDist - perpX * sideW, dirZ * baseDist - perpZ * sideW);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (hud.fleeingPassenger) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(hud.fleeingPassenger.x, hud.fleeingPassenger.z, mapFullView ? 24 : 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 5;
      ctx.stroke();
    }

    // Online multiplayer rickshaw drivers (bright cyan dots)
    for (const rd of hud.remoteDots) {
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(rd.x, rd.z, mapFullView ? 22 : 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = mapFullView ? 6 : 3.5;
      ctx.stroke();
    }

    ctx.restore();

    // Edge-clamped red tracker dot + direction arrow when Kala Raju goes off the zoomed GPS minimap!
    if (hud.kalaRaju && !mapFullView) {
      const dx = hud.kalaRaju.x - hud.playerX;
      const dz = hud.kalaRaju.z - hud.playerZ;
      const rot = hud.playerHeading - Math.PI;
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      const sx = W * 0.5 + (dx * cosR - dz * sinR) * gpsScale;
      const sy = H * 0.58 + (dx * sinR + dz * cosR) * gpsScale;
      const padEdge = 8;
      if (sx < padEdge || sx > W - padEdge || sy < padEdge || sy > H - padEdge) {
        const cx = Math.max(padEdge, Math.min(W - padEdge, sx));
        const cy = Math.max(padEdge, Math.min(H - padEdge, sy));
        const ang = Math.atan2(sy - H * 0.58, sx - W * 0.5);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.rotate(ang);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(4.5, -3.5);
        ctx.lineTo(4.5, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Player rickshaw arrow (fixed pointing UP in GPS mode, or positioned & rotated in full overview)
    ctx.save();
    if (mapFullView) {
      const px = W * 0.5 + (hud.playerX - boundsCx) * fullScale;
      const pz = H * 0.5 + (hud.playerZ - boundsCz) * fullScale;
      ctx.translate(px, pz);
      ctx.rotate(Math.PI - hud.playerHeading);
    } else {
      ctx.translate(W * 0.5, H * 0.58);
    }
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(-5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [hud, mapFullView]);

  const battColor = hud.batteryPct > 45 ? 'bg-emerald-500' : hud.batteryPct > 20 ? 'bg-amber-400' : 'bg-red-500';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4 pb-10 sm:pb-11">
      {/* Subtle red impact flash overlay */}
      <div
        className={`fixed inset-0 pointer-events-none transition-opacity duration-200 bg-red-600/30 ${
          hud.redFlash ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Comic "ঠাস!" slap graphic burst when Kala Raju slaps the driver */}
      {hud.slapBurst && (
        <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center">
          <div className="relative -rotate-12 px-8 py-4 rounded-3xl bg-yellow-400 border-[6px] border-red-700 shadow-[0_10px_0_#7f1d1d]">
            <span className="text-5xl sm:text-7xl font-black text-red-700 tracking-tight drop-shadow-[0_3px_0_#fef9c3]">
              ঠাস!
            </span>
          </div>
        </div>
      )}

      {/* Center Action Alerts: Reverse, Wrong Way, Kala Raju, Fleeing Passenger, Crowd Chase, Pothole Escape */}
      <div className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 pointer-events-none max-w-[92vw]">
        {hud.kalaRaju && (
          <div className="px-4 py-2 rounded-xl bg-red-900/95 border border-yellow-300 text-white font-black text-xs sm:text-sm shadow-2xl flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-yellow-300 shrink-0" />
            <span>
              {hud.kalaRaju.phase === 'overtaking'
                ? `পেছনে মোটরসাইকেলে কালা রাজু! (${hud.kalaRaju.distM} মি.)`
                : hud.kalaRaju.phase === 'blocking'
                  ? `সামনে রাস্তা আটকেছে কালা রাজু! (${hud.kalaRaju.distM} মি.)`
                  : hud.kalaRaju.phase === 'slapping'
                    ? `কালা রাজু পাশে এসেছে! সাবধান (${hud.kalaRaju.distM} মি.)`
                    : hud.kalaRaju.phase === 'knocked'
                      ? 'কালা রাজুর বাইক ভেঙেছেন! টাকা ফেরত'
                      : `কালা রাজু ৳${hud.kalaRaju.stolenAmount} নিয়ে পালাচ্ছে · ধাক্কা দিয়ে ধরুন (${hud.kalaRaju.distM} মি. · ${hud.kalaRaju.timeLeft} সে.)`}
            </span>
          </div>
        )}

        {hud.fleeingPassenger && (
          <div className="px-4 py-2 rounded-xl bg-amber-700/95 border border-yellow-200 text-white font-black text-xs sm:text-sm shadow-2xl flex items-center gap-2">
            <Users className="w-4 h-4 text-yellow-200 shrink-0" />
            <span>
              পালানো যাত্রী (৳{hud.fleeingPassenger.fare}) · {hud.fleeingPassenger.distM} মি. · {hud.fleeingPassenger.timeLeft} সে.
            </span>
          </div>
        )}

        {hud.crowdChase && (
          <div className="px-4 py-1.5 rounded-xl bg-orange-800/95 border border-orange-300 text-white font-black text-xs sm:text-sm shadow-2xl">
            লোকজন তাড়া করছে ({hud.crowdChase.count} জন · {hud.crowdChase.nearestDistM} মি.) — পালাও!
          </div>
        )}

        {hud.wrecked && (
          <div className="px-4 py-1.5 rounded-xl bg-red-950/95 border border-red-400 text-red-100 font-black text-xs sm:text-sm shadow-2xl flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>গাড়ি ভেঙে চুরমার! (বডি {hud.health}% · গ্যারেজে মেরামত করুন)</span>
          </div>
        )}

        {hud.wrongWay && (
          <div className="px-3.5 py-1.5 rounded-xl bg-red-800/95 border border-amber-300 text-amber-100 font-black text-xs sm:text-sm shadow-xl flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
            <span>উল্টো পথ! জরিমানা ১.৫×</span>
          </div>
        )}

        {hud.reverseWarning && !hud.stuckInPothole && (
          <div className="px-4 py-1.5 rounded-xl bg-red-700/95 border border-amber-300 text-white font-black text-xs sm:text-sm shadow-2xl">
            ⚠ ব্যাক দিন!
          </div>
        )}

        {hud.stuckInPothole && (
          <div className="px-4 py-2 rounded-xl bg-[#0b1215]/95 border border-amber-400 text-white font-black text-xs sm:text-sm shadow-2xl min-w-[220px]">
            <div className="text-amber-300 mb-1 text-center">গর্তে আটকে গেছে! বাম-ডান চেপে তুলুন ({hud.potholeProgress}%)</div>
            <div className="w-full h-2.5 bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-100"
                style={{ width: `${hud.potholeProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Passenger 3-second floating speech bubble positioned above the rickshaw */}
      {hud.passengerBubble && (
        <div className="fixed bottom-[43%] sm:bottom-[41%] left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="relative bg-white text-slate-950 font-black text-xs sm:text-sm px-3.5 py-1.5 rounded-xl shadow-2xl border border-slate-300 whitespace-nowrap max-w-[85vw] truncate">
            {hud.passengerBubble}
            <div className="w-2.5 h-2.5 bg-white border-r border-b border-slate-300 rotate-45 absolute -bottom-1.5 left-1/2 -translate-x-1/2" />
          </div>
        </div>
      )}

      {/* Top Bar: Cash / Mission / Daily Goals / Battery % / Minimap */}
      <div className="relative z-10 flex items-start justify-between gap-2 pointer-events-auto">
        <div className="flex flex-col gap-1.5 max-w-[62%]">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onBackToMenu}
              className="px-2.5 py-1.5 rounded-lg bg-[#0b1215]/90 border border-white/20 text-white text-xs font-bold flex items-center gap-1 hover:bg-[#1e293b]"
            >
              <Home className="w-3.5 h-3.5 text-[#dce84f]" />
              <span>মেনু</span>
            </button>
            <button
              type="button"
              onClick={onOpenGarage}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500/95 hover:bg-amber-400 text-slate-950 text-xs font-black"
            >
              গ্যারেজ
            </button>
            <button
              type="button"
              onClick={() => setGoalsOpen((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg bg-[#0b1215]/90 border border-emerald-400/50 text-emerald-300 text-xs font-bold flex items-center gap-1 hover:bg-[#122620]"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span className="tabular-nums">লক্ষ্য {goalsDoneCount}/3</span>
            </button>
            <div className="px-2 py-1.5 rounded-lg bg-[#0b1215]/90 border border-[#dce84f]/45 text-[#dce84f] font-black text-[11px] sm:text-xs font-mono-tabular">
              মূল আয় ৳{hud.cash.toLocaleString()}
            </div>
            <div className="px-2 py-1.5 rounded-lg bg-[#0b1215]/90 border border-cyan-400/50 text-cyan-300 font-black text-[11px] sm:text-xs font-mono-tabular">
              আজকের আয় ৳{hud.todayCash.toLocaleString()}
            </div>
            {hud.health < 100 && (
              <div
                className={`px-2 py-1.5 rounded-lg border text-[11px] sm:text-xs font-black font-mono-tabular ${
                  hud.wrecked
                    ? 'bg-red-950/90 border-red-400/70 text-red-200'
                    : 'bg-[#0b1215]/90 border-amber-400/50 text-amber-300'
                }`}
              >
                বডি {hud.health}%
              </div>
            )}
            <div className="px-2.5 py-1.5 rounded-lg bg-[#0b1215]/90 border border-white/15 text-white text-xs font-bold flex items-center gap-1.5">
              <BatteryCharging className={`w-3.5 h-3.5 ${hud.charging ? 'text-cyan-300' : 'text-emerald-400'}`} />
              <span className="font-mono-tabular">
                {hud.charging ? `চার্জ হচ্ছে ${hud.batteryPct}%` : `চার্জ ${hud.batteryPct}%`}
              </span>
              <div className="w-12 h-2 bg-white/15 rounded-full overflow-hidden hidden sm:block">
                <div className={`h-full ${hud.charging ? 'bg-cyan-400' : battColor}`} style={{ width: `${hud.batteryPct}%` }} />
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleNetworkMode}
              className={`px-2 py-1.5 rounded-lg border text-[10px] sm:text-xs font-black ${
                hud.networkMode === 'online'
                  ? 'bg-emerald-950/90 border-emerald-400/60 text-emerald-300'
                  : 'bg-amber-950/90 border-amber-400/60 text-amber-200'
              }`}
            >
              {hud.networkMode === 'online' ? `অনলাইন ${hud.onlinePlayers} · +৩০%` : 'অফলাইন · ২৫% সাশ্রয়'}
            </button>
          </div>

          {goalsOpen && (
            <div className="bg-[#0b1215]/95 border border-emerald-400/45 rounded-xl p-2.5 text-white text-xs shadow-2xl space-y-1.5 max-w-[280px]">
              <div className="font-black text-emerald-300">দিনের লক্ষ্য ও বোনাস</div>
              {hud.dailyGoals.map((g) => (
                <div key={g.id} className="flex items-center justify-between gap-2 text-[11px] border-t border-white/10 pt-1.5">
                  <div className="min-w-0">
                    <div className="font-bold flex items-center gap-1 truncate">
                      {g.claimed && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                      <span className="truncate">{g.title}</span>
                    </div>
                    <div className="text-slate-300 tabular-nums">
                      অগ্রগতি: {g.progress}/{g.target}
                    </div>
                  </div>
                  <span className={`font-black tabular-nums shrink-0 ${g.claimed ? 'text-emerald-400' : 'text-[#fde047]'}`}>
                    {g.claimed ? 'পাওয়া গেছে' : `+৳${g.reward}`}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Current road & active mission banner */}
          <div className="bg-[#0b1215]/88 border border-white/15 rounded-xl px-3 py-1.5 text-white text-[11px] sm:text-xs font-bold flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
            <span className="truncate">{hud.currentRoadName}</span>
          </div>

          {hud.isRain && (
            <div className="bg-[#0c2740]/92 border border-sky-400/65 rounded-xl px-3 py-1 text-sky-100 text-[11px] sm:text-xs font-bold flex items-center gap-1.5 w-fit">
              <CloudRain className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span>বৃষ্টির দিন · রাস্তা পিছলা · ভাড়া ২×</span>
            </div>
          )}

          {hud.towing && (
            <div className="bg-amber-950/92 border border-amber-400 rounded-xl px-3 py-1.5 text-white text-xs font-bold shadow-lg flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Truck className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="truncate">
                  টোয়িং → {hud.towing.targetName} ({hud.towing.distM} মি.) · ৳১০০
                </span>
              </div>
              <button
                type="button"
                onClick={onCancelTow}
                className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[10px] font-bold shrink-0"
              >
                ছেড়ে দিন
              </button>
            </div>
          )}

          {hud.carrying ? (
            <div className="bg-[#7f1d1d]/92 border border-[#facc15] rounded-xl px-3 py-2 text-white text-xs font-bold shadow-lg flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#facc15] shrink-0" />
              <div>
                <div className="text-[#fef08a]">গন্তব্য: {hud.carrying.destName}</div>
                <div className="text-[11px] opacity-90">
                  যাত্রী: {hud.carrying.count} জন · দূরত্ব: {hud.carrying.distM} মি. · ভাড়া: ৳{hud.carrying.fare}
                </div>
              </div>
            </div>
          ) : hud.nearestWaiting ? (
            <div className="bg-[#14532d]/90 border border-emerald-400/70 rounded-xl px-3 py-1.5 text-white text-xs font-bold flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>
                সবচেয়ে কাছের যাত্রী: {hud.nearestWaiting.name} ({hud.nearestWaiting.distM} মি.)
              </span>
            </div>
          ) : null}

          {hud.nearChargingPoint && (
            <div className="bg-[#0b1215]/95 border border-cyan-400/70 rounded-xl px-3 py-2 text-white text-xs font-bold shadow-xl flex flex-wrap items-center justify-between gap-2 pointer-events-auto">
              <div className="flex items-center gap-1.5">
                <BatteryCharging className="w-4 h-4 text-cyan-300 shrink-0" />
                <span className="text-cyan-100">{hud.nearChargingPoint.name}</span>
              </div>
              {hud.charging ? (
                <span className="px-3 py-1 rounded-lg bg-cyan-500/20 border border-cyan-300/60 text-cyan-200 font-black whitespace-nowrap font-mono-tabular animate-pulse">
                  ⚡ চার্জ হচ্ছে ({hud.batteryPct}%)…
                </span>
              ) : hud.batteryPct >= 99 ? (
                <span className="text-emerald-300 font-bold whitespace-nowrap">ব্যাটারি ১০০% পূর্ণ</span>
              ) : !hud.canChargeHere ? (
                <span className="text-amber-300 font-bold whitespace-nowrap font-mono-tabular">
                  চার্জ দিতে রিকশা থামান (৳{hud.nearChargingPoint.price})
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onChargePole}
                  className={`px-3 py-1.5 rounded-lg font-black text-xs whitespace-nowrap transition font-mono-tabular ${
                    hud.cash >= hud.nearChargingPoint.price
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md'
                      : 'bg-red-900/80 border border-red-400/60 text-red-200'
                  }`}
                >
                  {hud.cash >= hud.nearChargingPoint.price
                    ? '⚡ ৫০৳ দিয়ে চার্জ'
                    : 'টাকা কম · ৫০৳ দিয়ে চার্জ'}
                </button>
              )}
            </div>
          )}

          {hud.lowBatteryAlert && !hud.nearChargingPoint && (
            <div className="bg-red-950/92 border border-red-400/80 rounded-xl px-3 py-1.5 text-red-100 text-[11px] sm:text-xs font-bold shadow-lg flex items-center gap-1.5">
              <BatteryCharging className="w-4 h-4 text-amber-300 shrink-0 animate-pulse" />
              <span>
                {hud.lowBatteryAlert.pct <= 0
                  ? `চার্জ ০% — পায়ে ধীরগতিতে চলছে · কাছের চার্জ: ${hud.lowBatteryAlert.nearestName} (${hud.lowBatteryAlert.distM} মি.)`
                  : `ব্যাটারি কম (${hud.lowBatteryAlert.pct}%)! কাছের চার্জ: ${hud.lowBatteryAlert.nearestName} (${hud.lowBatteryAlert.distM} মি.)`}
              </span>
            </div>
          )}

          {hud.toastText && (
            <div className="bg-[#0b1215]/95 border border-[#facc15] rounded-lg px-3 py-1.5 text-[#fef08a] text-xs font-bold shadow-xl">
              {hud.toastText}
            </div>
          )}
        </div>

        {/* Top Right: Live Dhamrai Minimap + Quick Jump */}
        <div className="flex flex-col items-end gap-1.5">
          <button
            type="button"
            onClick={() => setMapFullView((v) => !v)}
            title="পুরো ধামরাই ম্যাপ / GPS জুম"
            className="relative bg-[#0b1215]/90 border border-white/25 rounded-xl p-1 shadow-xl text-left"
          >
            <canvas ref={miniRef} width={132} height={112} className="rounded-lg block w-[112px] h-[95px] sm:w-[138px] sm:h-[116px]" />
            <span className="absolute bottom-1.5 right-2 text-[9px] font-bold text-[#fef08a]/90 bg-[#0b1215]/75 px-1 rounded">
              {mapFullView ? 'GPS' : 'ম্যাপ'}
            </span>
          </button>
          <div className="relative flex flex-wrap justify-end items-center gap-1 max-w-[190px] sm:max-w-none">
            <button
              type="button"
              onClick={onCycleCamera}
              className="px-2 py-1 rounded-lg bg-[#0b1215]/90 border border-white/20 text-sky-300 text-[11px] font-bold flex items-center gap-1"
              title="ক্যামেরা পরিবর্তন (C)"
            >
              <Camera className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">ক্যামেরা</span>
            </button>
            <button
              type="button"
              onClick={() => setWeatherOpen((v) => !v)}
              className="px-2 py-1 rounded-lg bg-[#0b1215]/90 border border-white/20 text-white text-[11px] font-bold flex items-center gap-1"
              title="ওয়েদার মোড"
            >
              {activeWeather.icon}
              <span>{hud.weatherAutoMode ? `অটো·${activeWeather.label}` : activeWeather.label}</span>
            </button>
            {weatherOpen && (
              <div className="absolute top-full right-0 mt-1.5 z-40 bg-[#0e171b] border border-[#c5d03b]/40 rounded-xl p-2 shadow-2xl w-[224px] space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectAutoWeather();
                    setWeatherOpen(false);
                  }}
                  className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border text-[11px] font-bold transition ${
                    hud.weatherAutoMode
                      ? 'bg-[#212b16] border-[#c5d03b] text-[#dce84f]'
                      : 'bg-[#162329] border-white/15 text-slate-200 hover:bg-[#1f3139]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>অটো (সময়ের সাথে)</span>
                </button>
                <div className="grid grid-cols-3 gap-1.5">
                  {WEATHER_OPTIONS.map((opt) => {
                    const selected = !hud.weatherAutoMode && hud.weatherPreset === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onSelectWeather(opt.id);
                          setWeatherOpen(false);
                        }}
                        className={`flex items-center justify-center gap-1 py-2 px-1 rounded-lg border text-[10px] font-bold transition ${
                          opt.id === 'rain' ? 'col-span-3 flex-row' : 'flex-col'
                        } ${
                          selected
                            ? 'bg-[#212b16] border-[#c5d03b] text-[#dce84f]'
                            : 'bg-[#162329] border-white/10 text-slate-200 hover:bg-[#1f3139]'
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={onToggleLights}
              className={`px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 ${
                hud.headlightsOn ? 'bg-amber-400 text-slate-950 border-amber-200' : 'bg-[#0b1215]/90 text-white border-white/20'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>লাইট</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Controls: Left/Right Steer + Speedometer + Bell + Brake/Go */}
      <div className="flex items-end justify-between gap-2 pointer-events-auto">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => onSteer(-1)}
            onPointerUp={() => onSteer(0)}
            onPointerLeave={() => onSteer(0)}
            onPointerCancel={() => onSteer(0)}
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#0b1215]/88 active:bg-[#dce84f] active:text-slate-950 border-2 border-white/25 text-white flex items-center justify-center shadow-xl select-none touch-none"
          >
            <ArrowLeft className="w-8 h-8" />
          </button>
          <button
            type="button"
            onPointerDown={() => onSteer(1)}
            onPointerUp={() => onSteer(0)}
            onPointerLeave={() => onSteer(0)}
            onPointerCancel={() => onSteer(0)}
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#0b1215]/88 active:bg-[#dce84f] active:text-slate-950 border-2 border-white/25 text-white flex items-center justify-center shadow-xl select-none touch-none"
          >
            <ArrowRight className="w-8 h-8" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={onBell}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg"
          >
            <Bell className="w-4 h-4" />
            <span>বেল</span>
          </button>
          <div className="px-3.5 py-1.5 rounded-xl bg-[#0b1215]/90 border border-white/20 text-white text-center font-mono-tabular">
            <div className="text-xl sm:text-2xl font-black leading-none text-[#dce84f]">{hud.speedKmh}</div>
            <div className="text-[10px] opacity-80">কিমি/ঘ. · ট্রিপ {hud.tripsCompleted}</div>
          </div>
        </div>

        <div className="flex items-end gap-2">
          <div className="flex flex-col items-end gap-1.5">
            <button
              type="button"
              onPointerDown={() => onBoost(true)}
              onPointerUp={() => onBoost(false)}
              onPointerLeave={() => onBoost(false)}
              onPointerCancel={() => onBoost(false)}
              className={`px-3.5 py-2.5 rounded-xl border-2 text-xs sm:text-sm font-black flex items-center gap-1 shadow-xl select-none touch-none transition-colors ${
                hud.boostActive
                  ? 'bg-amber-400 border-white text-slate-950'
                  : 'bg-orange-600/95 border-amber-300 text-white active:bg-amber-400 active:text-slate-950'
              }`}
            >
              <Flame className="w-4 h-4" />
              <span>টান</span>
            </button>
            <button
              type="button"
              onPointerDown={() => onBrake(true)}
              onPointerUp={() => onBrake(false)}
              onPointerLeave={() => onBrake(false)}
              onPointerCancel={() => onBrake(false)}
              className="w-16 h-14 sm:w-20 sm:h-16 rounded-2xl bg-red-600/90 active:bg-red-400 border-2 border-white/30 text-white font-black text-[11px] sm:text-xs shadow-xl select-none touch-none"
            >
              ব্রেক / পিছে
            </button>
          </div>
          <button
            type="button"
            onPointerDown={() => onThrottle(true)}
            onPointerUp={() => onThrottle(false)}
            onPointerLeave={() => onThrottle(false)}
            onPointerCancel={() => onThrottle(false)}
            className="w-18 h-20 sm:w-24 sm:h-24 rounded-2xl bg-emerald-600/92 active:bg-emerald-400 border-2 border-[#fde047] text-white font-black text-sm sm:text-base shadow-xl select-none touch-none px-3"
          >
            চলো
          </button>
        </div>
      </div>

      {/* Bottom TV-style Breaking News Ticker — pinned cleanly beneath controls */}
      <div className="fixed bottom-0 left-0 right-0 h-7 sm:h-8 z-30 bg-[#0b1215]/96 border-t border-white/15 flex items-center overflow-hidden pointer-events-none">
        <div className="h-full px-2.5 sm:px-3.5 bg-red-700 text-white text-[11px] sm:text-xs font-black flex items-center shrink-0 whitespace-nowrap border-r border-white/20">
          ব্রেকিং নিউজ
        </div>
        <div className="flex-1 overflow-hidden relative h-full flex items-center">
          <div className="dlbs-ticker-track text-[11px] sm:text-xs font-bold text-[#fef9c3] whitespace-nowrap">
            <span className="pr-10">{tickerLine} &nbsp;&nbsp;◆&nbsp;&nbsp;</span>
            <span className="pr-10" aria-hidden="true">{tickerLine} &nbsp;&nbsp;◆&nbsp;&nbsp;</span>
          </div>
        </div>
      </div>
    </div>
  );
};
