import React from 'react';
import { ShieldAlert } from 'lucide-react';
import type { PoliceCase } from '../game/types';

interface ImpoundModalProps {
  cases: PoliceCase[];
  cash: number;
  onPayBail: () => void;
}

export const ImpoundModal: React.FC<ImpoundModalProps> = ({ cases, cash, onPayBail }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4">
      <div className="w-full max-w-md bg-[#161013] border border-red-500/50 rounded-xl p-5 shadow-2xl text-slate-100">
        <div className="flex items-center gap-2.5 text-red-400 font-bold text-xl">
          <ShieldAlert className="w-6 h-6" />
          <span>বাস আটক! (১০/১০ মামলা)</span>
        </div>
        <p className="text-sm text-slate-300 mt-1.5">
          পরপর ১০টি ট্রাফিক মামলা হওয়ায় পুলিশ আপনার D.LINK বাস আটক করেছে। ছাড়াতে জামিন পরিশোধ করুন।
        </p>

        <div className="mt-4 space-y-2 max-h-48 overflow-y-auto bsbd-scroll">
          {cases.map((c, idx) => (
            <div key={c.id} className="rounded-lg bg-red-950/40 border border-red-500/20 px-3 py-2 text-xs flex justify-between items-center">
              <div>
                <p className="font-semibold text-red-200">{idx + 1}. {c.reason}</p>
                <p className="text-slate-400">{c.location} · {c.timeText}</p>
              </div>
              <span className="font-mono-tabular text-red-300 font-bold">-৳{c.fine}</span>
            </div>
          ))}
        </div>

        <button
          onClick={onPayBail}
          className="mt-5 w-full py-3 rounded-lg bg-red-600 hover:bg-red-500 font-bold text-sm transition"
        >
          {cash >= 5000 ? 'জামিন পরিশোধ করুন (৳৫,০০০)' : 'সর্বস্ব দিয়ে ছাড়া নিন'}
        </button>
      </div>
    </div>
  );
};
