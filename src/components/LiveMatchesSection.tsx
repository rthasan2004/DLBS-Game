import React, { useEffect, useState } from 'react';
import { Pencil, Pin, Plus, RefreshCw, Trash2, Trophy } from 'lucide-react';
import { ESPN_LEAGUES, fetchLeagueMatches } from '../services/espnScoreService';
import { LiveMatch } from '../types/sports';

interface LiveMatchesSectionProps {
  customMatches: LiveMatch[];
  pinnedMatchId?: string | null;
  onPinMatch: (match: LiveMatch) => void;
  onOpenCreateMatch: () => void;
  onEditCustomMatch: (match: LiveMatch) => void;
  onDeleteCustomMatch: (matchId: string) => void;
  compact?: boolean;
}

export const LiveMatchesSection: React.FC<LiveMatchesSectionProps> = ({
  customMatches,
  pinnedMatchId,
  onPinMatch,
  onOpenCreateMatch,
  onEditCustomMatch,
  onDeleteCustomMatch,
  compact = false,
}) => {
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>(ESPN_LEAGUES[0].id);
  const [matches, setMatches] = useState<LiveMatch[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (selectedLeagueId === 'custom') {
      setMatches([]);
      setLoading(false);
      setError(null);
      return;
    }

    const league = ESPN_LEAGUES.find((l) => l.id === selectedLeagueId);
    if (!league) return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchLeagueMatches(league)
      .then((res) => {
        if (!cancelled) {
          setMatches(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('আন্তর্জাতিক ম্যাচ সূচি লোড করা যায়নি। ইন্টারনেট সংযোগ চেক করুন অথবা কাস্টম স্কোরবোর্ড ব্যবহার করুন।');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLeagueId, refreshTick]);

  const displayedMatches =
    selectedLeagueId === 'custom'
      ? customMatches
      : compact
      ? [...customMatches, ...matches].slice(0, 4)
      : [...customMatches, ...matches];

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">লাইভ স্কোর ও ম্যাচ সূচি</h2>
          <p className="text-xs text-slate-400">
            আন্তর্জাতিক ম্যাচ আপডেট এবং আপনার টুর্নামেন্টের কাস্টম স্কোরবোর্ড
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            আপডেট
          </button>

          <button
            type="button"
            onClick={onOpenCreateMatch}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            স্কোরবোর্ড তৈরি
          </button>
        </div>
      </div>

      {/* League Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {ESPN_LEAGUES.map((lg) => {
          const active = selectedLeagueId === lg.id;
          return (
            <button
              key={lg.id}
              type="button"
              onClick={() => setSelectedLeagueId(lg.id)}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-slate-100 text-slate-950 font-semibold'
                  : 'bg-[#121826] text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white'
              }`}
            >
              {lg.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setSelectedLeagueId('custom')}
          className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            selectedLeagueId === 'custom'
              ? 'bg-slate-100 text-slate-950 font-semibold'
              : 'bg-[#121826] text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white'
          }`}
        >
          কাস্টম স্কোর ({customMatches.length})
        </button>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-xl border border-slate-800 bg-[#121826] p-4"
            />
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="rounded-xl border border-slate-800 bg-[#121826] p-5 text-center">
          <p className="text-xs text-slate-300">{error}</p>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && displayedMatches.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-slate-800 bg-[#121826] p-8 text-center">
          <Trophy className="h-7 w-7 text-slate-500" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-200">এই মুহূর্তে কোনো ম্যাচ পাওয়া যায়নি</p>
            <p className="text-xs text-slate-400">
              অন্য লিগ বেছে নিন অথবা আপনার নিজস্ব লাইভ ম্যাচ স্কোরবোর্ড তৈরি করুন।
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCreateMatch}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            <Plus className="h-3.5 w-3.5" />
            স্কোরবোর্ড যোগ করুন
          </button>
        </div>
      )}

      {/* Matches Grid */}
      {!loading && displayedMatches.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {displayedMatches.map((match) => {
            const isPinned = pinnedMatchId === match.id;
            return (
              <div
                key={match.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors ${
                  isPinned
                    ? 'border-emerald-500/60 bg-emerald-500/10'
                    : 'border-slate-800 bg-[#121826]'
                }`}
              >
                {/* Top metadata row (Zero-Pill clean text) */}
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="truncate font-medium text-slate-300">{match.league}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-mono-tabular ${
                        match.status === 'live' ? 'font-semibold text-red-400' : 'text-slate-400'
                      }`}
                    >
                      {match.status === 'live' ? `LIVE · ${match.clock}` : match.clock}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {match.isCustom && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditCustomMatch(match)}
                          title="সম্পাদনা"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomMatch(match.id)}
                          title="মুছুন"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-red-500/15 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onPinMatch(match)}
                      title="ভিডিও প্লেয়ারে স্কোর দেখান"
                      className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        isPinned
                          ? 'bg-emerald-500 text-slate-950 font-semibold'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                      }`}
                    >
                      <Pin className="h-3 w-3" />
                      {isPinned ? 'পিন করা' : 'প্লেয়ারে দেখান'}
                    </button>
                  </div>
                </div>

                {/* Teams & Tabular Scores */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {match.homeLogo ? (
                        <img
                          src={match.homeLogo}
                          alt={match.homeTeam}
                          referrerPolicy="no-referrer"
                          className="h-6 w-6 shrink-0 object-contain"
                        />
                      ) : (
                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-800 text-[10px] font-bold text-slate-300">
                          {match.homeShort}
                        </div>
                      )}
                      <span className="truncate text-sm font-semibold text-white">
                        {match.homeTeam}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-base font-bold text-white">
                      {match.homeScore}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {match.awayLogo ? (
                        <img
                          src={match.awayLogo}
                          alt={match.awayTeam}
                          referrerPolicy="no-referrer"
                          className="h-6 w-6 shrink-0 object-contain"
                        />
                      ) : (
                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-800 text-[10px] font-bold text-slate-300">
                          {match.awayShort}
                        </div>
                      )}
                      <span className="truncate text-sm font-semibold text-white">
                        {match.awayTeam}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-base font-bold text-white">
                      {match.awayScore}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
