import React, { useState } from 'react';
import { Trophy, X } from 'lucide-react';
import { CATEGORY_LABELS, LiveMatch, SportCategory } from '../types/sports';

interface MatchScoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveMatch: (match: LiveMatch) => void;
  editingMatch?: LiveMatch | null;
}

export const MatchScoreModal: React.FC<MatchScoreModalProps> = ({
  isOpen,
  onClose,
  onSaveMatch,
  editingMatch,
}) => {
  const [league, setLeague] = useState(editingMatch?.league || 'ক্লাব টুর্নামেন্ট / লাইভ ম্যাচ');
  const [sport, setSport] = useState<SportCategory>(editingMatch?.sport || 'cricket');
  const [homeTeam, setHomeTeam] = useState(editingMatch?.homeTeam || '');
  const [homeShort, setHomeShort] = useState(editingMatch?.homeShort || '');
  const [homeScore, setHomeScore] = useState(editingMatch?.homeScore || '0/0');
  const [awayTeam, setAwayTeam] = useState(editingMatch?.awayTeam || '');
  const [awayShort, setAwayShort] = useState(editingMatch?.awayShort || '');
  const [awayScore, setAwayScore] = useState(editingMatch?.awayScore || '0/0');
  const [clock, setClock] = useState(editingMatch?.clock || 'ওভার ১২.৪');
  const [status, setStatus] = useState<LiveMatch['status']>(editingMatch?.status || 'live');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!homeTeam.trim() || !awayTeam.trim()) return;

    const hShort = (homeShort.trim() || homeTeam.trim().slice(0, 3)).toUpperCase();
    const aShort = (awayShort.trim() || awayTeam.trim().slice(0, 3)).toUpperCase();

    onSaveMatch({
      id: editingMatch?.id || `custom-match-${Date.now()}`,
      league: league.trim() || 'লাইভ টুর্নামেন্ট',
      sport,
      homeTeam: homeTeam.trim(),
      homeShort: hShort,
      homeScore: homeScore.trim() || '0',
      awayTeam: awayTeam.trim(),
      awayShort: aShort,
      awayScore: awayScore.trim() || '0',
      status,
      clock: clock.trim() || 'LIVE',
      isCustom: true,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#121826] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white">
              {editingMatch ? 'স্কোরবোর্ড আপডেট করুন' : 'নতুন লাইভ স্কোরবোর্ড তৈরি'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">টুর্নামেন্ট / লিগের নাম</label>
              <input
                type="text"
                value={league}
                onChange={(e) => setLeague(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">খেলার ধরন</label>
              <select
                value={sport}
                onChange={(e) => setSport(e.target.value as SportCategory)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="cricket">{CATEGORY_LABELS.cricket}</option>
                <option value="football">{CATEGORY_LABELS.football}</option>
                <option value="indoor">{CATEGORY_LABELS.indoor}</option>
                <option value="sports">{CATEGORY_LABELS.sports}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-1">
              <label className="block text-xs font-medium text-slate-300">দল ১ নাম</label>
              <input
                type="text"
                value={homeTeam}
                onChange={(e) => setHomeTeam(e.target.value)}
                placeholder="বাংলাদেশ"
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">সংক্ষিপ্ত কোড</label>
              <input
                type="text"
                maxLength={5}
                value={homeShort}
                onChange={(e) => setHomeShort(e.target.value)}
                placeholder="BAN"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm uppercase text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">স্কোর</label>
              <input
                type="text"
                value={homeScore}
                onChange={(e) => setHomeScore(e.target.value)}
                placeholder="164/4"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono-tabular text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-1">
              <label className="block text-xs font-medium text-slate-300">দল ২ নাম</label>
              <input
                type="text"
                value={awayTeam}
                onChange={(e) => setAwayTeam(e.target.value)}
                placeholder="শ্রীলঙ্কা"
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">সংক্ষিপ্ত কোড</label>
              <input
                type="text"
                maxLength={5}
                value={awayShort}
                onChange={(e) => setAwayShort(e.target.value)}
                placeholder="SL"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm uppercase text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">স্কোর</label>
              <input
                type="text"
                value={awayScore}
                onChange={(e) => setAwayScore(e.target.value)}
                placeholder="142/8"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono-tabular text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">ম্যাচ সময় / ওভার</label>
              <input
                type="text"
                value={clock}
                onChange={(e) => setClock(e.target.value)}
                placeholder="যেমন: ৭৪' বা ১৮.২ ওভার"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 font-mono-tabular text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">অবস্থা</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as LiveMatch['status'])}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="live">চলমান (Live)</option>
                <option value="upcoming">আসন্ন (Upcoming)</option>
                <option value="finished">সমাপ্ত (Finished)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              বাতিল
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-emerald-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              স্কোরবোর্ড সংরক্ষণ করুন
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
