import React, { useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  CloudFog,
  CloudRain,
  DoorClosed,
  DoorOpen,
  Droplets,
  Fuel,
  Home,
  Lightbulb,
  Mic,
  Moon,
  Music,
  Pause,
  Play,
  Power,
  RotateCcw,
  Settings2,
  ShieldAlert,
  SkipForward,
  Sun,
  Sunset,
  Upload,
  Users,
  Volume2,
  Wind,
} from 'lucide-react';
import { ROUTE_LABELS } from '../game/data';
import type { AutoGear, DhakaRouteId, HudSnapshot, IndicatorState, SteeringCoverId, WeatherPreset } from '../game/types';
import { Minimap } from './Minimap';
import { SteeringWheel } from './SteeringWheel';

interface GameHUDProps {
  hud: HudSnapshot;
  steeringCover: SteeringCoverId;
  onSteer: (v: number) => void;
  onThrottle: (on: boolean) => void;
  onBrake: (on: boolean) => void;
  onHandbrakeToggle: () => void;
  onAutoGear: (g: AutoGear) => void;
  onManualShift: (delta: number) => void;
  onToggleEngine: () => void;
  onToggleDoors: () => void;
  onCycleHeadlights: () => void;
  onCycleWipers: () => void;
  onIndicator: (ind: IndicatorState) => void;
  onCycleCamera: () => void;
  onHonk: (air: boolean) => void;
  onToggleRadio: () => void;
  onNextTrack: () => void;
  onUploadMp3: (file: File) => void;
  onChooseRoute: (routeId: DhakaRouteId) => void;
  onOpenPump: () => void;
  onWashBus: () => void;
  onTogglePause: () => void;
  onOpenGarage: () => void;
  onBackToMenu: () => void;
  onWeatherChange: (p: WeatherPreset) => void;
  onToggleNetworkMode?: () => void;
  onOpenConductorAudio?: () => void;
}

const WEATHER_OPTIONS: Array<{ id: WeatherPreset; label: string; icon: React.ReactNode }> = [
  { id: 'live', label: 'লাইভ', icon: <Clock className="w-4 h-4 text-[#dce84f]" /> },
  { id: 'day', label: 'দিন', icon: <Sun className="w-4 h-4 text-amber-300" /> },
  { id: 'dawn_fog', label: 'কুয়াশা', icon: <CloudFog className="w-4 h-4 text-slate-300" /> },
  { id: 'overcast', label: 'মেঘলা', icon: <Cloud className="w-4 h-4 text-sky-200" /> },
  { id: 'sunset', label: 'সন্ধ্যা', icon: <Sunset className="w-4 h-4 text-orange-400" /> },
  { id: 'night', label: 'রাত', icon: <Moon className="w-4 h-4 text-indigo-300" /> },
  { id: 'rain', label: 'বৃষ্টি', icon: <CloudRain className="w-4 h-4 text-sky-400" /> },
];

function formatDist(m: number): string {
  if (m >= 1000) return `${(m / 1000).toFixed(1)} কিমি`;
  return `${m} মি`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  steeringCover,
  onSteer,
  onThrottle,
  onBrake,
  onHandbrakeToggle,
  onAutoGear,
  onManualShift,
  onToggleEngine,
  onToggleDoors,
  onCycleHeadlights,
  onCycleWipers,
  onIndicator,
  onCycleCamera,
  onHonk,
  onToggleRadio,
  onNextTrack,
  onUploadMp3,
  onChooseRoute,
  onOpenPump,
  onWashBus,
  onTogglePause,
  onOpenGarage,
  onBackToMenu,
  onWeatherChange,
  onToggleNetworkMode,
  onOpenConductorAudio,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [weatherOpen, setWeatherOpen] = useState(false);

  const activeWeather = WEATHER_OPTIONS.find((w) => w.id === hud.weatherPreset) || WEATHER_OPTIONS[0];
  const fuelPct = Math.round((hud.fuel / Math.max(1, hud.fuelCapacity)) * 100);
  const lowFuel = fuelPct <= 30;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-2 sm:p-3.5 select-none">
      {/* TOP BAR — clean non-overlapping mobile & desktop layout */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-2">
        {/* Top-left: Next Stop + Distance + compact stats */}
        <div className="flex flex-col gap-1 pointer-events-auto max-w-[54vw] sm:max-w-xs min-w-0">
          <div className="bg-[#0b1215]/90 border border-white/15 rounded-lg px-2.5 py-1.5 shadow-lg">
            <div className="flex items-center justify-between gap-2 text-[10px] text-[#dce84f] font-semibold">
              <span className="truncate">{hud.direction === 'outbound' ? 'ঢুলিভিটা → গুলিস্তান' : 'গুলিস্তান → ঢুলিভিটা'}</span>
              <span className="font-mono-tabular text-white shrink-0">{hud.remainingTripKm} কিমি</span>
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-0.5">
              <span className="text-xs sm:text-sm font-bold text-white truncate">{hud.nextStopCallout}</span>
              <span className="text-[11px] font-mono-tabular font-bold text-emerald-300 shrink-0">{formatDist(hud.nextStopDistM)}</span>
            </div>
            {hud.atStopName && (
              <p className="text-[10px] text-amber-300 mt-0.5 truncate">
                স্টপেজ: {hud.atStopName} · {hud.waitingAtStop} জন
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 text-[10px] font-semibold">
            <div className="bg-[#0b1215]/90 border border-white/15 rounded px-1.5 py-0.5 font-mono-tabular text-white">
              ৳{hud.cash.toLocaleString()}
            </div>
            <div className="bg-[#0b1215]/90 border border-white/15 rounded px-1.5 py-0.5 flex items-center gap-1 text-slate-200">
              <Users className="w-2.5 h-2.5 text-sky-400" />
              <span>{hud.passengers}/{hud.seatCapacity}</span>
            </div>
            {lowFuel && (
              <div className="bg-red-950/92 border border-red-400/70 rounded px-1.5 py-0.5 flex items-center gap-1 text-red-200">
                <Fuel className="w-2.5 h-2.5" />
                <span>{fuelPct}%</span>
              </div>
            )}
            <button
              type="button"
              onClick={onToggleNetworkMode}
              className={`md:hidden rounded px-1.5 py-0.5 border text-[10px] font-bold ${
                hud.networkMode === 'online'
                  ? 'bg-emerald-950/90 border-emerald-400/50 text-emerald-300'
                  : 'bg-amber-950/90 border-amber-400/50 text-amber-300'
              }`}
            >
              {hud.networkMode === 'online' ? `অনলাইন ${hud.onlinePlayers}·+৩০%` : 'অফলাইন·সাশ্রয়'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
            <div className="bg-[#0b1215]/82 border border-white/15 rounded px-1.5 py-0.5 flex items-baseline gap-1">
              <span className="text-sm sm:text-base font-black font-mono-tabular text-[#dce84f] leading-none">{hud.speedKmh}</span>
              <span className="text-[9px] text-slate-300">কিমি/ঘ</span>
            </div>
            <div className="bg-[#0b1215]/82 border border-white/15 rounded px-1.5 py-0.5 font-mono-tabular">
              <span className="text-slate-400">জ্বা </span>
              <span className={lowFuel ? 'text-red-400' : 'text-emerald-300'}>{fuelPct}%</span>
            </div>
            <div className="bg-[#0b1215]/82 border border-white/15 rounded px-1.5 py-0.5 font-mono-tabular">
              <span className="text-slate-400">বডি </span>
              <span className={hud.health < 40 ? 'text-red-400' : 'text-amber-300'}>{hud.health}%</span>
            </div>
            <div className="bg-[#0b1215]/82 border border-white/15 rounded px-1.5 py-0.5 font-mono-tabular">
              <span className="text-slate-400">কাদা </span>
              <span className="text-orange-300">{hud.mudLevel}%</span>
            </div>
          </div>
        </div>

        {/* Top-center: Time/Weather pill on desktop */}
        <div className="hidden md:flex flex-col items-center gap-1 pointer-events-auto">
          <div className="bg-[#0b1215]/88 border border-white/15 rounded-lg px-3 py-1 flex items-center gap-3 text-[11px] text-slate-200">
            <span className="font-mono-tabular text-white font-semibold">{hud.bstTimeText}</span>
            <span>{hud.weatherLabel}</span>
            <button
              type="button"
              onClick={onToggleNetworkMode}
              className={`font-bold px-2 py-0.5 rounded border text-[10px] ${
                hud.networkMode === 'online'
                  ? 'bg-emerald-950/80 border-emerald-400/50 text-emerald-300'
                  : 'bg-amber-950/80 border-amber-400/50 text-amber-300'
              }`}
            >
              {hud.networkMode === 'online' ? `অনলাইন ${hud.onlinePlayers} · +৩০%` : 'অফলাইন · ২৫% সাশ্রয়'}
            </button>
          </div>
          {hud.studentsActive && (
            <div className="bg-sky-900/90 border border-sky-400/40 rounded px-2 py-0.5 text-[10px] font-semibold text-sky-100">
              স্কুল/কলেজ/মাদ্রাসার সময়
            </div>
          )}
        </div>

        {/* Top-right: Dark Icon Weather Picker + Camera + Garage + Pause + Minimap */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto shrink-0">
          <div className="relative flex items-center gap-1">
            <button
              type="button"
              onClick={() => setWeatherOpen((v) => !v)}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#0b1215]/90 border border-white/15 text-[10px] font-bold text-white hover:bg-slate-800"
              aria-label="Weather"
            >
              {activeWeather.icon}
              <span className="hidden sm:inline">{activeWeather.label}</span>
            </button>

            {weatherOpen && (
              <div className="absolute right-0 top-full mt-1.5 z-40 bg-[#0e171b] border border-[#c5d03b]/40 rounded-xl p-2 shadow-2xl grid grid-cols-4 sm:grid-cols-4 gap-1.5 w-[228px]">
                {WEATHER_OPTIONS.map((opt) => {
                  const selected = hud.weatherPreset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onWeatherChange(opt.id);
                        setWeatherOpen(false);
                      }}
                      className={`flex flex-col items-center gap-1 py-2 px-1 rounded-lg border text-[10px] font-bold transition ${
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
            )}

            <button onClick={onCycleCamera} className="p-1.5 sm:p-2 rounded-lg bg-[#0b1215]/90 border border-white/15 text-white hover:bg-slate-800" title="ক্যামেরা">
              <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            {onOpenConductorAudio && (
              <button onClick={onOpenConductorAudio} className="p-1.5 sm:p-2 rounded-lg bg-[#0b1215]/90 border border-white/15 text-purple-300 hover:bg-slate-800" title="কন্ডাক্টর অডিও">
                <Mic className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onBackToMenu}
              className="px-2 py-1.5 rounded-lg bg-[#0b1215]/90 border border-white/20 text-white text-[10px] sm:text-xs font-bold flex items-center gap-1 hover:bg-[#1e293b]"
              title="মেনু / গ্যারেজ"
            >
              <Home className="w-3.5 h-3.5 text-[#dce84f]" />
              <span>মেনু</span>
            </button>
            <button onClick={onOpenGarage} className="p-1.5 sm:p-2 rounded-lg bg-[#0b1215]/90 border border-white/15 text-[#dce84f] hover:bg-slate-800" title="গ্যারেজ">
              <Settings2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button onClick={onTogglePause} className="p-1.5 sm:p-2 rounded-lg bg-[#0b1215]/90 border border-white/15 text-white hover:bg-slate-800" title="বিরতি">
              {hud.paused ? <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>
          </div>
          <div className="scale-[0.82] sm:scale-100 origin-top-right">
            <Minimap
              playerX={hud.playerX}
              playerZ={hud.playerZ}
              playerHeading={hud.playerHeading}
              routeId={hud.routeId}
              remoteDots={hud.remoteMiniDots}
              jamAhead={hud.jamAhead}
              liveTraffic={hud.networkMode === 'online' && hud.liveTrafficSource === 'live'}
            />
          </div>
        </div>
      </div>

      {/* HIGHER COMPACT HELPER SUBTITLE & LIVE TRAFFIC SIGNAL INDICATOR (clear of top pills!) */}
      <div className="fixed top-[104px] sm:top-[70px] left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1 pointer-events-none max-w-[82vw] sm:max-w-md">
        {hud.activeSignal && (
          <div className="bg-[#0b1215]/92 border border-white/20 rounded-md px-2.5 py-1 flex items-center gap-2 text-[11px] font-bold text-white shadow-lg">
            <span className="flex items-center gap-1">
              <span className={`w-2.5 h-2.5 rounded-full ${hud.activeSignal.color === 'red' ? 'bg-red-500 shadow-[0_0_8px_#ef4444]' : 'bg-red-950'}`} />
              <span className={`w-2.5 h-2.5 rounded-full ${hud.activeSignal.color === 'yellow' ? 'bg-amber-400 shadow-[0_0_8px_#fbbf24]' : 'bg-amber-950'}`} />
              <span className={`w-2.5 h-2.5 rounded-full ${hud.activeSignal.color === 'green' ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-emerald-950'}`} />
            </span>
            <span className="truncate">{hud.activeSignal.name}</span>
            <span className="font-mono-tabular text-slate-300 shrink-0">{hud.activeSignal.distM} মি</span>
          </div>
        )}
        {hud.helperText && (
          <div className="bg-[#5b21b6]/92 border border-[#fde047] rounded-md px-2.5 py-1 shadow-lg text-white text-[11px] sm:text-xs font-bold text-center leading-tight">
            {hud.helperText}
          </div>
        )}
        {hud.alertText && (
          <div className="bg-red-900/92 border border-red-400/60 rounded-md px-2.5 py-1 text-white text-[11px] font-bold shadow-lg text-center leading-tight">
            {hud.alertText}
          </div>
        )}
      </div>

      {/* CENTER CONTEXT PROMPTS (only when needed: U-turn, Route Fork, Pump/Wash) */}
      <div className="flex flex-col items-center gap-2 my-auto pointer-events-none">
        {hud.canUturnAtGulistan && hud.direction === 'outbound' && (
          <div className="bg-[#5b21b6]/95 border border-white rounded-lg px-4 py-2 text-center text-white shadow-xl">
            <div className="flex items-center justify-center gap-2 font-bold text-xs sm:text-sm">
              <RotateCcw className="w-4 h-4 text-[#fde047]" />
              <span>গুলিস্তান মোড়! ডান পাশ ঘুরে ঢুলিভিটা ফিরুন</span>
            </div>
          </div>
        )}

        {hud.showRouteFork && (
          <div className="pointer-events-auto bg-[#0b1215]/95 border border-[#c5d03b] rounded-xl p-3 max-w-lg w-full shadow-2xl">
            <p className="text-xs text-[#dce84f] font-bold text-center mb-2">আসাদ গেট মোড় — কোন রাস্তায় গুলিস্তান যাবেন?</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(['bijoy_sarani', 'farmgate_shahbagh', 'minto_kakrail'] as DhakaRouteId[]).map((rid) => (
                <button
                  key={rid}
                  onClick={() => onChooseRoute(rid)}
                  className="bg-[#162329] hover:bg-[#5b21b6] border border-white/15 rounded-lg p-2 text-left transition"
                >
                  <p className="text-xs font-bold text-white">{ROUTE_LABELS[rid].title}</p>
                  <p className="text-[10px] text-slate-300 mt-0.5">{ROUTE_LABELS[rid].timeTag}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 pointer-events-auto">
          {hud.nearPump && (
            <button
              onClick={onOpenPump}
              className="bg-emerald-700 hover:bg-emerald-600 border border-emerald-300 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-bold text-white flex items-center gap-2 shadow-xl"
            >
              <Fuel className="w-4 h-4" />
              <span>{hud.nearPump.name} — জ্বালানি নিন</span>
            </button>
          )}
          {hud.nearWash && (
            <button
              onClick={onWashBus}
              className="bg-sky-700 hover:bg-sky-600 border border-sky-300 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-bold text-white flex items-center gap-2 shadow-xl"
            >
              <Droplets className="w-4 h-4" />
              <span>{hud.nearWash.name} — ওয়াশ (৳{hud.nearWash.price})</span>
            </button>
          )}
        </div>
      </div>

      {/* BOTTOM COCKPIT CONTROLS (NO manual helper button — helper is 100% auto!) */}
      <div className="flex items-end justify-between gap-2 pointer-events-auto">
        {/* Left: Steering Wheel OR L/R buttons + Radio */}
        <div className="flex flex-col items-start gap-2">
          <div className="flex items-center gap-1">
            <button
              onClick={onToggleRadio}
              className={`px-2 py-1 rounded border text-[10px] font-bold flex items-center gap-1 ${
                hud.radioOn ? 'bg-purple-700 border-purple-300 text-white' : 'bg-[#0b1215]/88 border-white/15 text-slate-300'
              }`}
            >
              <Music className="w-3 h-3" />
              <span>রেডিও</span>
            </button>
            <button onClick={onNextTrack} className="p-1 rounded bg-[#0b1215]/88 border border-white/15 text-slate-200" title="পরের গান">
              <SkipForward className="w-3 h-3" />
            </button>
            <button onClick={() => fileRef.current?.click()} className="p-1 rounded bg-[#0b1215]/88 border border-white/15 text-slate-200" title="MP3 আপলোড">
              <Upload className="w-3 h-3" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadMp3(f);
              }}
            />
          </div>

          {hud.steeringMode === 'wheel' ? (
            <SteeringWheel value={hud.steeringAngle} coverColor={steeringCover} onChange={onSteer} />
          ) : (
            <div className="flex gap-2">
              <button
                onPointerDown={() => onSteer(-1)}
                onPointerUp={() => onSteer(0)}
                onPointerLeave={() => onSteer(0)}
                className="w-16 h-16 rounded-xl bg-[#0b1215]/88 border border-white/25 text-white flex items-center justify-center active:bg-[#c5d03b] active:text-slate-950"
              >
                <ChevronLeft className="w-8 h-8" />
              </button>
              <button
                onPointerDown={() => onSteer(1)}
                onPointerUp={() => onSteer(0)}
                onPointerLeave={() => onSteer(0)}
                className="w-16 h-16 rounded-xl bg-[#0b1215]/88 border border-white/25 text-white flex items-center justify-center active:bg-[#c5d03b] active:text-slate-950"
              >
                <ChevronRight className="w-8 h-8" />
              </button>
            </div>
          )}
        </div>

        {/* Bottom-edge standalone floating controls — NO giant dark enclosing box covering the bus or road */}
        <div className="flex flex-wrap items-center justify-center gap-1 pb-0.5 max-w-[54vw] sm:max-w-[58vw]">
          <button
            onClick={() => onIndicator('left')}
            className={`px-2 py-1 rounded-md text-[10px] font-bold border shadow-md backdrop-blur-[2px] ${hud.indicator === 'left' ? 'bg-amber-500 text-slate-950 border-amber-300' : 'bg-[#0b1215]/78 text-slate-200 border-white/20'}`}
            title="বাম ইন্ডিকেটর"
          >
            ◀
          </button>
          <button
            onClick={() => onIndicator('hazard')}
            className={`px-2 py-1 rounded-md text-[10px] font-bold border shadow-md backdrop-blur-[2px] ${hud.indicator === 'hazard' ? 'bg-red-600 text-white border-red-300' : 'bg-[#0b1215]/78 text-slate-200 border-white/20'}`}
            title="হ্যাজার্ড"
          >
            <span className="hidden sm:inline">হ্যাজার্ড</span>
            <span className="sm:hidden">▲</span>
          </button>
          <button
            onClick={() => onIndicator('right')}
            className={`px-2 py-1 rounded-md text-[10px] font-bold border shadow-md backdrop-blur-[2px] ${hud.indicator === 'right' ? 'bg-amber-500 text-slate-950 border-amber-300' : 'bg-[#0b1215]/78 text-slate-200 border-white/20'}`}
            title="ডান ইন্ডিকেটর"
          >
            ▶
          </button>
          <button
            onClick={onCycleHeadlights}
            className={`px-2 py-1 rounded-md border text-[10px] font-bold flex items-center gap-1 shadow-md backdrop-blur-[2px] ${hud.headlightsMode === 2 ? 'bg-yellow-300 text-slate-950 border-white shadow-[0_0_10px_#fde047]' : hud.headlightsMode === 1 ? 'bg-amber-500 text-slate-950 border-yellow-200' : 'bg-[#0b1215]/78 text-slate-200 border-white/20'}`}
            title="লাইট"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>{hud.headlightsMode === 2 ? 'হাই' : hud.headlightsMode === 1 ? 'লো' : 'লাইট'}</span>
          </button>
          <button
            onClick={onCycleWipers}
            className={`p-1.5 rounded-md border shadow-md backdrop-blur-[2px] ${hud.wiperMode > 0 ? 'bg-sky-500 text-white border-sky-200' : 'bg-[#0b1215]/78 text-slate-200 border-white/20'}`}
            title="ওয়াইপার"
          >
            {hud.isRaining ? <CloudRain className="w-3.5 h-3.5" /> : <Wind className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={onToggleDoors}
            className={`px-1.5 py-1 rounded-md border text-[10px] font-bold flex items-center gap-1 shadow-md backdrop-blur-[2px] ${hud.doorsOpen ? 'bg-emerald-600 text-white border-emerald-300' : 'bg-[#0b1215]/78 text-slate-200 border-white/20'}`}
            title="গেট"
          >
            {hud.doorsOpen ? <DoorOpen className="w-3.5 h-3.5" /> : <DoorClosed className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{hud.doorsOpen ? 'গেট খোলা' : 'গেট'}</span>
          </button>
          <button
            onClick={onToggleEngine}
            className={`p-1.5 rounded-md border shadow-md backdrop-blur-[2px] ${hud.engineOn ? 'bg-emerald-700/90 text-white border-emerald-400' : 'bg-red-900/90 text-red-200 border-red-400'}`}
            title="ইঞ্জিন"
          >
            <Power className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onHonk(false)}
            className="px-2 py-1 rounded-md bg-[#0b1215]/78 border border-white/20 text-[10px] font-bold text-slate-200 flex items-center gap-1 shadow-md backdrop-blur-[2px]"
          >
            <Volume2 className="w-3 h-3" />
            <span className="hidden sm:inline">হর্ন</span>
          </button>
          <button
            onClick={() => onHonk(true)}
            className="px-2 py-1 rounded-md bg-purple-700/90 border border-purple-400 text-[10px] font-bold text-white shadow-md backdrop-blur-[2px]"
          >
            এয়ার হর্ন
          </button>
        </div>

        {/* Right: Gear Selector + Handbrake + Brake & Gas Pedals */}
        <div className="flex flex-col items-end gap-1.5">

          <div className="flex items-end gap-2">
            {/* Gear shifter (Auto D/N/R or Manual R/N/1-5) */}
            <div className="flex flex-col gap-1 bg-[#0b1215]/88 border border-white/15 rounded-lg p-1">
              {hud.gearMode === 'auto' ? (
                (['D', 'N', 'R'] as AutoGear[]).map((g) => (
                  <button
                    key={g}
                    onClick={() => onAutoGear(g)}
                    className={`w-9 h-7 rounded text-xs font-black transition ${
                      hud.autoGear === g ? 'bg-[#c5d03b] text-slate-950' : 'bg-[#162329] text-slate-300'
                    }`}
                  >
                    {g}
                  </button>
                ))
              ) : (
                <>
                  <button onClick={() => onManualShift(1)} className="w-9 h-7 rounded bg-[#162329] text-white font-bold text-xs">+</button>
                  <div className="w-9 h-7 rounded bg-[#c5d03b] text-slate-950 font-black text-xs flex items-center justify-center">
                    {hud.manualGear === -1 ? 'R' : hud.manualGear === 0 ? 'N' : hud.manualGear}
                  </div>
                  <button onClick={() => onManualShift(-1)} className="w-9 h-7 rounded bg-[#162329] text-white font-bold text-xs">-</button>
                </>
              )}
              <button
                onClick={onHandbrakeToggle}
                className={`w-9 h-7 rounded text-[10px] font-black ${hud.handbrake ? 'bg-red-600 text-white' : 'bg-[#162329] text-slate-400'}`}
              >
                P
              </button>
            </div>

            {/* Brake Pedal */}
            <button
              onPointerDown={() => onBrake(true)}
              onPointerUp={() => onBrake(false)}
              onPointerLeave={() => onBrake(false)}
              onPointerCancel={() => onBrake(false)}
              className="w-14 h-20 rounded-xl bg-gradient-to-b from-red-900 to-red-950 border-2 border-red-400/70 active:scale-95 text-white font-bold text-xs flex flex-col items-center justify-center shadow-lg"
            >
              <span>ব্রেক</span>
            </button>

            {/* Gas Pedal */}
            <button
              onPointerDown={() => onThrottle(true)}
              onPointerUp={() => onThrottle(false)}
              onPointerLeave={() => onThrottle(false)}
              onPointerCancel={() => onThrottle(false)}
              className="w-14 h-28 rounded-xl bg-gradient-to-b from-emerald-700 to-emerald-950 border-2 border-emerald-400/70 active:scale-95 text-white font-bold text-xs flex flex-col items-center justify-center shadow-lg"
            >
              <span>গ্যাস</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
