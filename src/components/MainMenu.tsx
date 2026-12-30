import React, { useState } from 'react';
import { ChevronDown, MapPin, Play, Route, Settings2, Users } from 'lucide-react';
import { ALL_STOPS, CHECKPOINT_STOP_IDS, ROUTE_LABELS } from '../game/data';
import type { DhakaRouteId } from '../game/types';

interface MainMenuProps {
  cash: number;
  onlinePlayers: number;
  busName: string;
  plateText: string;
  onStart: (checkpointStopId: string, routeId: DhakaRouteId) => void;
  onStartRickshaw: () => void;
  onOpenGarage: () => void;
}

const ROUTE_ORDER: DhakaRouteId[] = ['bijoy_sarani', 'farmgate_shahbagh', 'minto_kakrail'];

export const MainMenu: React.FC<MainMenuProps> = ({
  cash,
  onlinePlayers,
  busName,
  plateText,
  onStart,
  onStartRickshaw,
  onOpenGarage,
}) => {
  const [selectedStop, setSelectedStop] = useState('dhulivita');
  const [selectedRoute, setSelectedRoute] = useState<DhakaRouteId>('farmgate_shahbagh');
  const [stopMenuOpen, setStopMenuOpen] = useState(false);

  const checkpoints = ALL_STOPS.filter((s) => CHECKPOINT_STOP_IDS.includes(s.id));
  const currentStop = checkpoints.find((c) => c.id === selectedStop) || checkpoints[0];

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-7 pointer-events-none">
      {/* Top corner subtle info bar leaving the live 3D D.LINK showcase wide open */}
      <div className="flex items-start justify-between gap-3 pointer-events-auto">
        <div>
          <div className="inline-block bg-[#5b21b6] border-2 border-white px-2.5 py-0.5 text-[11px] font-bold text-white rounded-sm mb-1 shadow">
            {plateText} · ধামরাই সার্ভিস
          </div>
          <h1
            className="text-4xl sm:text-6xl font-black tracking-tight text-[#dce84f] leading-none"
            style={{ fontFamily: 'Oxanium, Hind Siliguri, sans-serif', textShadow: '0 4px 18px rgba(0,0,0,0.85)' }}
          >
            DLBS
          </h1>
          <p
            className="text-base sm:text-2xl font-bold text-white mt-0.5"
            style={{ textShadow: '0 2px 12px rgba(0,0,0,0.9)' }}
          >
            ডি লিংক বাস সিমুলেটর
          </p>
        </div>

        <div className="flex flex-col items-end gap-1.5 text-xs font-semibold text-white">
          <div className="bg-[#0b1215]/88 border border-white/15 rounded-lg px-3 py-1.5 font-mono-tabular">
            ৳{cash.toLocaleString()} · {busName}
          </div>
          <div className="bg-[#0b1215]/88 border border-white/15 rounded-lg px-3 py-1 flex items-center gap-1.5 text-emerald-300">
            <Users className="w-3.5 h-3.5" />
            <span>অনলাইন: {onlinePlayers}</span>
          </div>
        </div>
      </div>

      {/* Bottom slim launch strip with custom dark stop picker + 3 Dhaka route buttons */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-end justify-between gap-2.5 pointer-events-auto">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
          {/* Custom dark stop dropdown (no native white Android select modal!) */}
          <div className="relative bg-[#0b1215]/90 border border-white/15 rounded-xl p-2.5 min-w-[220px]">
            <div className="flex items-center gap-1.5 text-[10px] text-slate-300 mb-1 font-semibold">
              <MapPin className="w-3 h-3 text-[#dce84f]" />
              <span>শুরুর স্টপ (৫১টি · ৪০ কিমি)</span>
            </div>
            <button
              type="button"
              onClick={() => setStopMenuOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2 bg-[#152026] hover:bg-[#1c2b33] border border-white/15 rounded-lg px-3 py-2 text-xs font-bold text-white"
            >
              <span className="truncate">{currentStop.calloutName}</span>
              <ChevronDown className={`w-4 h-4 text-[#dce84f] transition ${stopMenuOpen ? 'rotate-180' : ''}`} />
            </button>
            {stopMenuOpen && (
              <div className="absolute bottom-full left-0 right-0 mb-1.5 max-h-52 overflow-y-auto bsbd-scroll bg-[#0e171b] border border-[#c5d03b]/40 rounded-xl p-1.5 shadow-2xl z-40">
                {checkpoints.map((cp) => (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => {
                      setSelectedStop(cp.id);
                      setStopMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between ${
                      cp.id === selectedStop
                        ? 'bg-[#c5d03b] text-slate-950 font-black'
                        : 'text-slate-100 hover:bg-white/10'
                    }`}
                  >
                    <span>{cp.calloutName}</span>
                    <span className="text-[10px] opacity-75 font-mono-tabular">{cp.km} কিমি</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 3 Dhaka City Route Picker */}
          <div className="bg-[#0b1215]/90 border border-white/15 rounded-xl p-2.5">
            <div className="flex items-center gap-1.5 text-[10px] text-slate-300 mb-1 font-semibold">
              <Route className="w-3 h-3 text-[#dce84f]" />
              <span>ঢাকার রুট বেছে নিন (৩টি বাঁকানো পথ)</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {ROUTE_ORDER.map((rid) => {
                const active = selectedRoute === rid;
                const shortLabel =
                  rid === 'bijoy_sarani' ? 'বিজয় সরণি' : rid === 'farmgate_shahbagh' ? 'ফার্মগেট' : 'মিন্টো রোড';
                return (
                  <button
                    key={rid}
                    type="button"
                    onClick={() => setSelectedRoute(rid)}
                    title={ROUTE_LABELS[rid].title}
                    className={`px-2.5 py-2 rounded-lg border text-[11px] font-bold transition whitespace-nowrap ${
                      active
                        ? 'bg-[#5b21b6] border-[#fde047] text-white'
                        : 'bg-[#152026] border-white/10 text-slate-300 hover:bg-[#1f2e36]'
                    }`}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onStartRickshaw}
            className="flex-1 sm:flex-initial px-4 py-3.5 rounded-xl bg-emerald-700/95 hover:bg-emerald-600 border-2 border-[#fde047] text-white font-black text-sm flex items-center justify-center gap-1.5 shadow-xl transition"
          >
            <span>ধামরাই পৌরসভা (রিক্সা)</span>
          </button>
          <button
            onClick={onOpenGarage}
            className="flex-1 sm:flex-initial px-4 py-3.5 rounded-xl bg-[#162329]/95 hover:bg-[#1f3139] border border-white/20 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xl transition"
          >
            <Settings2 className="w-4 h-4 text-[#dce84f]" />
            <span>গ্যারেজ</span>
          </button>
          <button
            onClick={() => onStart(selectedStop, selectedRoute)}
            className="flex-[1.5] sm:flex-initial px-6 py-3.5 rounded-xl bg-[#c5d03b] hover:bg-[#d6e24a] text-slate-950 font-black text-base flex items-center justify-center gap-2 shadow-xl transition"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>বাস ট্রিপ শুরু</span>
          </button>
        </div>
      </div>
    </div>
  );
};
