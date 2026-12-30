import React from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import type { TripDirection } from '../game/types';

interface TripSummaryProps {
  leg: {
    direction: TripDirection;
    passengers: number;
    fare: number;
    fines: number;
    distanceKm: number;
  };
  onContinueReturn: () => void;
  onMainMenu: () => void;
}

export const TripSummary: React.FC<TripSummaryProps> = ({ leg, onContinueReturn, onMainMenu }) => {
  const net = leg.fare - leg.fines;
  const isOutbound = leg.direction === 'outbound';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md bg-[#0e171b] border border-[#c5d03b]/45 rounded-xl p-6 shadow-2xl text-slate-100">
        <div className="flex items-center gap-2.5 text-[#dce84f] font-bold text-xl">
          <Trophy className="w-6 h-6" />
          <span>{isOutbound ? 'গুলিস্তান পৌঁছেছেন!' : 'ঢুলিভিটা ফিরে এসেছেন!'}</span>
        </div>
        <p className="text-xs text-slate-400 mt-1">
          {isOutbound
            ? 'বাস্তব বাসের মতোই গাড়ি ঘুরিয়ে ডান পাশের রাস্তা দিয়ে ঢুলিভিটা ফিরতে পারবেন!'
            : 'সফল রাউন্ড-ট্রিপ সম্পন্ন!'}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5 text-sm">
          <div className="rounded-lg bg-[#162329] p-3">
            <p className="text-xs text-slate-400">মোট দূরত্ব</p>
            <p className="font-mono-tabular font-bold text-lg text-white">{leg.distanceKm} কিমি</p>
          </div>
          <div className="rounded-lg bg-[#162329] p-3">
            <p className="text-xs text-slate-400">মোট যাত্রী</p>
            <p className="font-mono-tabular font-bold text-lg text-white">{leg.passengers} জন</p>
          </div>
          <div className="rounded-lg bg-[#162329] p-3">
            <p className="text-xs text-slate-400">ভাড়া আয়</p>
            <p className="font-mono-tabular font-bold text-lg text-emerald-400">+৳{leg.fare}</p>
          </div>
          <div className="rounded-lg bg-[#162329] p-3">
            <p className="text-xs text-slate-400">মামলা/জরিমানা</p>
            <p className="font-mono-tabular font-bold text-lg text-red-400">-৳{leg.fines}</p>
          </div>
        </div>

        <div className="mt-3 rounded-lg bg-[#1e2d24] border border-emerald-500/30 p-3 flex justify-between items-center">
          <span className="text-sm text-emerald-200 font-semibold">নিট আয়</span>
          <span className="font-mono-tabular text-xl font-bold text-emerald-300">৳{net}</span>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          {isOutbound && (
            <button
              onClick={onContinueReturn}
              className="w-full py-3 rounded-lg bg-[#7c3aed] hover:bg-[#6d28d9] font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <RotateCcw className="w-4 h-4" />
              <span>গাড়ি ঘুরিয়ে ডান পাশ দিয়ে ঢুলিভিটা ফিরুন</span>
            </button>
          )}
          <button
            onClick={onMainMenu}
            className="w-full py-2.5 rounded-lg bg-[#1e293b] hover:bg-[#334155] font-semibold text-sm text-slate-200 transition"
          >
            মেইন মেনুতে যান
          </button>
        </div>
      </div>
    </div>
  );
};
