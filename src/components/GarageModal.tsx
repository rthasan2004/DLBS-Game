import React, { useRef, useState } from 'react';
import { toLandscapeDragDelta } from './OrientationGuard';
import {
  Bus,
  Check,
  Droplets,
  Fuel,
  Gauge,
  Lightbulb,
  Move3d,
  Palette,
  Sparkles,
  Tag,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import {
  BUS_TIERS,
  INTERIOR_THEME_OPTIONS,
  STEERING_COVER_OPTIONS,
  WHEEL_COLOR_OPTIONS,
} from '../game/data';
import type { HornUpgrade, PlayerSaveState } from '../game/types';

export type GarageFocus = 'overview' | 'front' | 'side' | 'wheels' | 'interior';
type GarageTab = 'bus' | 'name' | 'sticker' | 'horn' | 'body' | 'interior' | 'service';

interface GarageModalProps {
  save: PlayerSaveState;
  onUpdate: (next: PlayerSaveState) => void;
  onPreviewTier?: (tier: 1 | 2 | 3 | 4 | null) => void;
  onFocusChange: (focus: GarageFocus) => void;
  onOrbit: (dYaw: number, dPitch: number) => void;
  onPreviewHorn: (kind: HornUpgrade) => void;
  onFlashLights: () => void;
  onClose: () => void;
}

const TABS: Array<{ id: GarageTab; label: string; icon: React.ReactNode; focus: GarageFocus }> = [
  { id: 'bus', label: 'বাস', icon: <Bus className="w-4 h-4" />, focus: 'overview' },
  { id: 'name', label: 'নাম/প্লেট', icon: <Tag className="w-4 h-4" />, focus: 'front' },
  { id: 'sticker', label: 'স্টিকার', icon: <Sparkles className="w-4 h-4" />, focus: 'side' },
  { id: 'horn', label: 'হর্ন/লাইট', icon: <Volume2 className="w-4 h-4" />, focus: 'front' },
  { id: 'body', label: 'বাম্পার/চাকা', icon: <Palette className="w-4 h-4" />, focus: 'wheels' },
  { id: 'interior', label: 'ভেতর', icon: <Gauge className="w-4 h-4" />, focus: 'interior' },
  { id: 'service', label: 'সার্ভিস', icon: <Wrench className="w-4 h-4" />, focus: 'overview' },
];

export const GarageModal: React.FC<GarageModalProps> = ({
  save,
  onUpdate,
  onPreviewTier,
  onFocusChange,
  onOrbit,
  onPreviewHorn,
  onFlashLights,
  onClose,
}) => {
  const [tab, setTab] = useState<GarageTab>('bus');
  const [busName, setBusName] = useState(save.customBusName);
  const [previewTier, setPreviewTier] = useState<1 | 2 | 3 | 4>(save.activeTier);
  const draggingRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
  const activeSpec = BUS_TIERS.find((t) => t.tier === previewTier) || BUS_TIERS[0];

  const selectTab = (next: GarageTab, focus: GarageFocus) => {
    setTab(next);
    onFocusChange(focus);
  };

  const selectOrPreviewTier = (tier: 1 | 2 | 3 | 4, price: number) => {
    setPreviewTier(tier);
    onPreviewTier?.(tier);
    const owned = price === 0 || save.ownedTiers.includes(tier);
    if (owned) {
      onUpdate({ ...save, activeTier: tier });
    }
  };

  const buyPreviewTier = (tier: 1 | 2 | 3 | 4, price: number) => {
    if (save.cash < price) return;
    const spec = BUS_TIERS.find((t) => t.tier === tier)!;
    onUpdate({
      ...save,
      cash: save.cash - price,
      ownedTiers: Array.from(new Set([...save.ownedTiers, tier])),
      activeTier: tier,
      health: spec.initialHealth,
      mudLevel: spec.initialDirt,
      fuel: spec.tankCapacity,
    });
    setPreviewTier(tier);
    onPreviewTier?.(null);
  };

  const applyUpgrade = (patch: Partial<PlayerSaveState>, cost: number) => {
    if (save.cash < cost) return;
    onUpdate({ ...save, ...patch, cash: save.cash - cost });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = { active: true, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current.active) return;
    const [dx, dy] = toLandscapeDragDelta(
      e.clientX - draggingRef.current.x,
      e.clientY - draggingRef.current.y,
    );
    draggingRef.current.x = e.clientX;
    draggingRef.current.y = e.clientY;
    onOrbit(-dx * 0.0085, dy * 0.0055);
  };

  const handlePointerUp = () => {
    draggingRef.current.active = false;
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between pointer-events-none select-none">
      {/* Full transparent interactive 3D orbit canvas layer behind bottom dock */}
      <div
        className="absolute inset-0 pointer-events-auto cursor-grab active:cursor-grabbing touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      />

      {/* Slim top showroom bar (leaves 3D bus wide open!) */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-3 pt-3 sm:px-5 sm:pt-4 pointer-events-none">
        <div className="pointer-events-auto bg-[#0b1215]/90 border border-[#c5d03b]/40 rounded-lg px-3 py-1.5 shadow-lg">
          <div className="flex items-center gap-2">
            <h2 className="text-sm sm:text-base font-black text-[#dce84f]">গ্যারেজ শোরুম</h2>
            <span className="text-[11px] text-slate-300 font-mono-tabular">৳{save.cash.toLocaleString()}</span>
          </div>
          <p className="text-[10px] text-slate-400">{activeSpec.name} · বডি {Math.round(save.health)}% · কাদা {Math.round(save.mudLevel * 100)}%</p>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 bg-[#0b1215]/82 border border-white/15 rounded-lg px-2.5 py-1 text-[11px] text-slate-200">
          <Move3d className="w-3.5 h-3.5 text-[#dce84f]" />
          <span>টেনে ৩৬০° ঘোরান</span>
        </div>

        <button
          onClick={onClose}
          className="pointer-events-auto flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#c5d03b] hover:bg-[#d6e24a] text-slate-950 font-black text-xs shadow-lg transition"
          aria-label="Close garage"
        >
          <Check className="w-4 h-4" />
          <span>সম্পন্ন</span>
          <X className="w-3.5 h-3.5 opacity-60" />
        </button>
      </div>

      {/* Bottom compact BSBD-style customization dock */}
      <div className="relative z-10 pointer-events-auto bg-[#0b1215]/92 border-t border-[#c5d03b]/30 px-2.5 py-2.5 sm:px-4 sm:py-3 shadow-2xl">
        {/* Active tab options strip */}
        <div className="mb-2.5 max-w-4xl mx-auto">
          {tab === 'bus' && (
            <div className="space-y-2">
              <div className="flex gap-2 overflow-x-auto pb-1 bsbd-scroll">
                {BUS_TIERS.map((t) => {
                  const owned = t.price === 0 || save.ownedTiers.includes(t.tier);
                  const active = save.activeTier === t.tier;
                  const previewing = previewTier === t.tier;
                  return (
                    <button
                      key={t.tier}
                      onClick={() => selectOrPreviewTier(t.tier, t.price)}
                      className={`shrink-0 min-w-[152px] text-left rounded-lg border px-2.5 py-2 transition ${
                        active
                          ? 'bg-[#212b16] border-[#c5d03b] text-white'
                          : previewing
                            ? 'bg-[#1c2b35] border-sky-400 text-white'
                            : 'bg-[#152026] border-white/10 text-slate-200 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold truncate">{t.name.replace('D.LINK ', '')}</span>
                        <span className={`text-[10px] font-mono-tabular ${previewing && !owned ? 'text-sky-300' : 'text-[#dce84f]'}`}>
                          {active
                            ? 'চালু'
                            : owned
                              ? 'ফ্রি/আছে'
                              : previewing
                                ? 'প্রিভিউ'
                                : t.price >= 1000000
                                  ? `৳${(t.price / 100000).toFixed(1)}L`
                                  : `৳${(t.price / 1000).toFixed(0)}k`}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {t.price === 0 ? 'ডিফল্ট ফ্রি · ' : `৳${t.price.toLocaleString()} · `}
                        {t.maxSpeedKmh} কিমি/ঘ · {t.seatCapacity} সিট
                      </p>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const previewSpec = BUS_TIERS.find((t) => t.tier === previewTier);
                if (!previewSpec) return null;
                const isOwned = previewSpec.price === 0 || save.ownedTiers.includes(previewSpec.tier);
                if (isOwned) return null;
                const canAfford = save.cash >= previewSpec.price;
                return (
                  <div className="flex items-center justify-between gap-2 bg-[#122028] border border-sky-400/40 rounded-lg px-3 py-1.5 text-xs">
                    <div className="min-w-0">
                      <span className="font-bold text-sky-300">৩ডি প্রিভিউ: {previewSpec.name}</span>
                      <span className="text-[11px] text-slate-300 ml-2">
                        {canAfford
                          ? `মূল্য ৳${previewSpec.price.toLocaleString()}`
                          : `আরও ৳${(previewSpec.price - save.cash).toLocaleString()} প্রয়োজন`}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => buyPreviewTier(previewSpec.tier, previewSpec.price)}
                      className="shrink-0 px-3 py-1 rounded-md bg-[#c5d03b] hover:bg-[#d8e44c] disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-black text-xs transition"
                    >
                      {canAfford ? `কিনুন · ৳${previewSpec.price.toLocaleString()}` : 'টাকা কম'}
                    </button>
                  </div>
                );
              })()}
            </div>
          )}

          {tab === 'name' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 flex-1 min-w-[180px]">
                <input
                  value={busName}
                  onChange={(e) => setBusName(e.target.value.slice(0, 18))}
                  placeholder="D.LINK"
                  className="flex-1 bg-[#162329] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#c5d03b]"
                />
                <button
                  onClick={() => onUpdate({ ...save, customBusName: busName.trim() || 'D.LINK' })}
                  className="px-3 py-1.5 rounded-lg bg-[#c5d03b] text-slate-950 text-xs font-black"
                >
                  বসান
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                {(['গুলিস্তান', 'ধামরাই সার্ভিস'] as const).map((pl) => (
                  <button
                    key={pl}
                    onClick={() => onUpdate({ ...save, platePrimary: pl })}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition ${
                      save.platePrimary === pl
                        ? 'bg-[#5b21b6] border-white text-white'
                        : 'bg-[#162329] border-white/15 text-slate-300'
                    }`}
                  >
                    {pl}
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'sticker' && (
            <div className="grid grid-cols-3 gap-2">
              {([
                ['classic', 'ক্লাসিক D.LINK'],
                ['royal', 'রয়্যাল গোল্ড'],
                ['sport', 'স্পোর্ট রেসিং'],
              ] as const).map(([pack, label]) => (
                <button
                  key={pack}
                  onClick={() => onUpdate({ ...save, stickerPack: pack })}
                  className={`py-2 px-2 rounded-lg border text-xs font-bold transition ${
                    save.stickerPack === pack
                      ? 'bg-[#212b16] border-[#c5d03b] text-[#dce84f]'
                      : 'bg-[#162329] border-white/10 text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {tab === 'horn' && (
            <div className="flex flex-wrap items-center gap-2">
              {([
                ['standard', 'সাধারণ', 0],
                ['hydraulic', 'হাইড্রোলিক', 2500],
                ['musical', 'মিউজিক্যাল', 5000],
              ] as Array<[HornUpgrade, string, number]>).map(([id, lbl, cost]) => {
                const ownedOrActive = save.hornUpgrade === id;
                return (
                  <button
                    key={id}
                    onClick={() => {
                      onPreviewHorn(id);
                      if (!ownedOrActive && save.cash >= cost) applyUpgrade({ hornUpgrade: id }, cost);
                    }}
                    className={`flex-1 min-w-[92px] py-2 px-2 rounded-lg border text-xs font-bold transition ${
                      ownedOrActive
                        ? 'bg-[#5b21b6] border-white text-white'
                        : 'bg-[#162329] border-white/15 text-slate-200'
                    }`}
                  >
                    {lbl} {cost > 0 && !ownedOrActive ? `৳${cost}` : ''}
                  </button>
                );
              })}
              <button
                onClick={() => {
                  onFlashLights();
                  if (save.headlightUpgrade < 2 && save.cash >= 2000) applyUpgrade({ headlightUpgrade: 2 }, 2000);
                }}
                className="py-2 px-3 rounded-lg bg-amber-600/90 hover:bg-amber-500 text-slate-950 text-xs font-black flex items-center gap-1"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>{save.headlightUpgrade === 2 ? 'লাইট টেস্ট' : 'LED (৳2000)'}</span>
              </button>
            </div>
          )}

          {tab === 'body' && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 bsbd-scroll">
                <span className="text-[10px] text-slate-400 font-bold shrink-0">চাকার রঙ:</span>
                {WHEEL_COLOR_OPTIONS.map((w) => {
                  const active = (save.wheelColor || 'silver') === w.id;
                  return (
                    <button
                      key={w.id}
                      onClick={() => onUpdate({ ...save, wheelColor: w.id })}
                      className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition ${
                        active ? 'border-[#c5d03b] bg-[#212b16] text-white' : 'border-white/15 bg-[#162329] text-slate-300'
                      }`}
                    >
                      <span className={`w-3 h-3 rounded-full border border-white/40 ${w.swatch}`} />
                      <span>{w.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onUpdate({ ...save, bumperUpgrade: 1 })}
                  className={`py-1.5 px-2 rounded-lg border text-xs font-bold ${
                    save.bumperUpgrade === 1 ? 'bg-[#212b16] border-[#c5d03b] text-[#dce84f]' : 'bg-[#162329] border-white/15 text-slate-200'
                  }`}
                >
                  সাধারণ বাম্পার
                </button>
                <button
                  disabled={save.bumperUpgrade !== 2 && save.cash < 3000}
                  onClick={() => (save.bumperUpgrade === 2 ? undefined : applyUpgrade({ bumperUpgrade: 2 }, 3000))}
                  className={`py-1.5 px-2 rounded-lg border text-xs font-bold disabled:opacity-50 ${
                    save.bumperUpgrade === 2 ? 'bg-[#212b16] border-[#c5d03b] text-[#dce84f]' : 'bg-[#162329] border-white/15 text-slate-200'
                  }`}
                >
                  {save.bumperUpgrade === 2 ? 'ক্রোম বুল-বার ✓' : 'বুল-বার ৳3000'}
                </button>
              </div>
            </div>
          )}

          {tab === 'interior' && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 bsbd-scroll">
                <span className="text-[10px] text-slate-400 font-bold shrink-0">ভেতরের রঙ:</span>
                {INTERIOR_THEME_OPTIONS.map((th) => (
                  <button
                    key={th.id}
                    onClick={() => onUpdate({ ...save, interiorTheme: th.id })}
                    className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold ${
                      save.interiorTheme === th.id ? 'border-[#c5d03b] bg-[#212b16] text-white' : 'border-white/15 bg-[#162329] text-slate-300'
                    }`}
                  >
                    <span className={`w-3 h-3 rounded-full border border-white/40 ${th.swatch}`} />
                    <span>{th.label}</span>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 bsbd-scroll">
                <span className="text-[10px] text-slate-400 font-bold shrink-0">স্টিয়ারিং:</span>
                {STEERING_COVER_OPTIONS.map((sc) => (
                  <button
                    key={sc.id}
                    onClick={() => onUpdate({ ...save, steeringCover: sc.id })}
                    className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold ${
                      save.steeringCover === sc.id ? 'border-[#c5d03b] bg-[#212b16] text-white' : 'border-white/15 bg-[#162329] text-slate-300'
                    }`}
                  >
                    <span className={`w-3 h-3 rounded-full border border-white/40 ${sc.swatch}`} />
                    <span>{sc.label}</span>
                  </button>
                ))}
                <button
                  onClick={() => onUpdate({ ...save, steeringMode: save.steeringMode === 'wheel' ? 'buttons' : 'wheel' })}
                  className="shrink-0 ml-auto px-2.5 py-1.5 rounded-lg bg-[#162329] border border-white/15 text-xs font-bold text-slate-200"
                >
                  {save.steeringMode === 'wheel' ? 'হুইল' : 'বাটন'}
                </button>
                <button
                  onClick={() => onUpdate({ ...save, gearMode: save.gearMode === 'auto' ? 'manual' : 'auto' })}
                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#162329] border border-white/15 text-xs font-bold text-slate-200"
                >
                  {save.gearMode === 'auto' ? 'অটো D/N/R' : 'ম্যানুয়াল'}
                </button>
              </div>
            </div>
          )}

          {tab === 'service' && (
            <div className="grid grid-cols-3 gap-2">
              <button
                disabled={save.health >= 100 || save.cash < 500}
                onClick={() => applyUpgrade({ health: 100 }, 500)}
                className="py-2 rounded-lg bg-amber-700 hover:bg-amber-600 disabled:bg-slate-800 disabled:text-slate-500 text-xs font-bold text-white flex items-center justify-center gap-1.5"
              >
                <Wrench className="w-3.5 h-3.5" /> মেরামত ৳500
              </button>
              <button
                disabled={save.mudLevel < 0.05 || save.cash < 200}
                onClick={() => applyUpgrade({ mudLevel: 0 }, 200)}
                className="py-2 rounded-lg bg-sky-700 hover:bg-sky-600 disabled:bg-slate-800 disabled:text-slate-500 text-xs font-bold text-white flex items-center justify-center gap-1.5"
              >
                <Droplets className="w-3.5 h-3.5" /> ওয়াশ ৳200
              </button>
              <button
                disabled={save.fuel >= activeSpec.tankCapacity || save.cash < 600}
                onClick={() => applyUpgrade({ fuel: activeSpec.tankCapacity }, 600)}
                className="py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-800 disabled:text-slate-500 text-xs font-bold text-white flex items-center justify-center gap-1.5"
              >
                <Fuel className="w-3.5 h-3.5" /> ফুল তেল ৳600
              </button>
            </div>
          )}
        </div>

        {/* Bottom Icon Tab Bar */}
        <div className="flex items-center justify-between gap-1 max-w-4xl mx-auto overflow-x-auto bsbd-scroll">
          {TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => selectTab(item.id, item.focus)}
                className={`flex-1 min-w-[60px] flex flex-col items-center gap-0.5 py-1.5 px-2 rounded-lg text-[10px] font-bold transition ${
                  active ? 'bg-[#c5d03b] text-slate-950' : 'bg-[#152026] text-slate-300 hover:bg-[#1e2e36]'
                }`}
              >
                {item.icon}
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
