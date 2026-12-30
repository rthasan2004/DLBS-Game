import React, { useEffect, useState } from 'react';
import { Droplets, Fuel, ShieldAlert, X } from 'lucide-react';
import type { PumpDef } from '../game/types';

interface PumpModalProps {
  pump: PumpDef;
  cash: number;
  fuel: number;
  fuelCapacity: number;
  passengers: number;
  mudLevel: number;
  onRefuel: (fuelType: 'CNG' | 'LPG' | 'ডিজেল', liters: number, cost: number) => boolean;
  onWash: (price: number) => boolean;
  onClose: () => void;
}

const RATE_PER_UNIT: Record<'CNG' | 'LPG' | 'ডিজেল', number> = {
  CNG: 43,
  LPG: 62,
  ডিজেল: 109,
};

export const PumpModal: React.FC<PumpModalProps> = ({
  pump,
  cash,
  fuel,
  fuelCapacity,
  passengers,
  mudLevel,
  onRefuel,
  onWash,
  onClose,
}) => {
  const [selectedType, setSelectedType] = useState<'CNG' | 'LPG' | 'ডিজেল'>(pump.fuelTypes[0]);
  const [amount, setAmount] = useState(20);
  const [filling, setFilling] = useState(false);
  const [meterPct, setMeterPct] = useState(0);

  const missing = Math.max(0, fuelCapacity - fuel);
  const actualUnits = Math.min(amount, missing);
  const cost = Math.round(actualUnits * RATE_PER_UNIT[selectedType]);

  useEffect(() => {
    if (!filling) return;
    const id = window.setInterval(() => {
      setMeterPct((prev) => {
        if (prev >= 100) {
          clearInterval(id);
          setFilling(false);
          onRefuel(selectedType, actualUnits, cost);
          return 0;
        }
        return prev + 10;
      });
    }, 90);
    return () => clearInterval(id);
  }, [filling, selectedType, actualUnits, cost, onRefuel]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md bg-[#0e171b] border border-emerald-500/35 rounded-xl p-5 shadow-2xl text-slate-100">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-lg">
              <Fuel className="w-5 h-5" />
              <span>{pump.name}</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">ব্যালেন্স: ৳{cash.toLocaleString()} · ফুয়েল: {fuel}/{fuelCapacity}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {selectedType === 'CNG' && passengers > 0 && (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-amber-500/15 border border-amber-400/40 px-3 py-2 text-xs text-amber-200">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>বাসে {passengers} জন যাত্রী আছেন — CNG নেয়ার আগে যাত্রীদের নিরাপত্তার জন্য গেট খোলা রাখুন!</span>
          </div>
        )}

        <div className="mt-4">
          <p className="text-xs text-slate-300 mb-2">জ্বালানি বেছে নিন</p>
          <div className="grid grid-cols-3 gap-2">
            {pump.fuelTypes.map((ft) => (
              <button
                key={ft}
                onClick={() => setSelectedType(ft)}
                className={`py-2 px-2 rounded-lg border text-sm font-semibold transition ${
                  selectedType === ft
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-[#162329] border-white/10 text-slate-300 hover:bg-[#1e3038]'
                }`}
              >
                {ft} (৳{RATE_PER_UNIT[ft]})
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <div className="flex justify-between text-xs text-slate-300 mb-1">
            <span>পরিমাণ: {actualUnits.toFixed(0)} ইউনিট</span>
            <span className="font-mono-tabular font-bold text-amber-300">মোট: ৳{cost}</span>
          </div>
          <input
            type="range"
            min={5}
            max={Math.max(5, missing)}
            step={5}
            value={Math.min(amount, Math.max(5, missing))}
            onChange={(e) => setAmount(Number(e.target.value))}
            disabled={filling || missing <= 0}
            className="w-full accent-emerald-500"
          />
        </div>

        {filling && (
          <div className="mt-3">
            <div className="w-full h-3 bg-slate-800 rounded overflow-hidden">
              <div className="h-full bg-emerald-400 transition-all" style={{ width: `${meterPct}%` }} />
            </div>
            <p className="text-xs text-center text-emerald-300 mt-1 font-mono-tabular">মিটার চলছে... {meterPct}%</p>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2">
          <button
            disabled={filling || actualUnits <= 0 || cash < cost}
            onClick={() => setFilling(true)}
            className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 font-bold text-sm transition"
          >
            {missing <= 0 ? 'ট্যাংক ফুল আছে' : filling ? 'ভরা হচ্ছে...' : `টাকা দিয়ে ${selectedType} নিন (৳${cost})`}
          </button>

          {pump.hasWash && (
            <button
              disabled={filling || mudLevel < 5 || cash < 200}
              onClick={() => onWash(200)}
              className="w-full py-2.5 rounded-lg bg-sky-700 hover:bg-sky-600 disabled:bg-slate-800 disabled:text-slate-500 font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <Droplets className="w-4 h-4" />
              <span>বাস ওয়াশ করুন (কাদা {mudLevel}% · ৳২০০)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
