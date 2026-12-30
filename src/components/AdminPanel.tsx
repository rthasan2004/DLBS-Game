import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Lock,
  LogOut,
  Megaphone,
  Pencil,
  Plus,
  Save,
  Shield,
  Trash2,
  Trophy,
  Tv,
} from 'lucide-react';
import {
  AdSettings,
  AdSlotConfig,
  AppDownloadSettings,
  CATEGORY_LABELS,
  Channel,
  LiveMatch,
} from '../types/sports';
import { AddChannelModal } from './AddChannelModal';
import { MatchScoreModal } from './MatchScoreModal';

interface AdminPanelProps {
  adminToken: string | null;
  onSetAdminToken: (token: string | null) => void;
  channels: Channel[];
  matches: LiveMatch[];
  appSettings: AppDownloadSettings;
  adSettings: AdSettings;
  onRefreshPublicState: () => Promise<void>;
}

type AdminSection = 'matches' | 'channels' | 'download' | 'ads';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  adminToken,
  onSetAdminToken,
  channels,
  matches,
  appSettings,
  adSettings,
  onRefreshPublicState,
}) => {
  const [needsSetup, setNeedsSetup] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [section, setSection] = useState<AdminSection>('matches');
  const [toast, setToast] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modals inside Admin
  const [isChannelModalOpen, setIsChannelModalOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null);
  const [isMatchModalOpen, setIsMatchModalOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState<LiveMatch | null>(null);

  // Download Settings Form State
  const [dlForm, setDlForm] = useState<AppDownloadSettings>(appSettings);
  // Adsterra Settings Form State
  const [adForm, setAdForm] = useState<AdSettings>(adSettings);

  useEffect(() => {
    setDlForm(appSettings);
  }, [appSettings]);

  useEffect(() => {
    setAdForm(adSettings);
  }, [adSettings]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data: { needsSetup?: boolean }) => {
        if (!cancelled) {
          setNeedsSetup(Boolean(data.needsSetup));
          setStatusLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setStatusLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [adminToken]);

  const showSuccess = (msg: string) => {
    setActionError(null);
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const authHeaders = (): Record<string, string> => ({
    'Content-Type': 'application/json',
    ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
  });

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (needsSetup) {
      if (password.length < 6) {
        setAuthError('কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।');
        return;
      }
      if (password !== confirmPassword) {
        setAuthError('দুটি পাসওয়ার্ড মেলেনি।');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'লগইন ব্যর্থ হয়েছে।');
      } else {
        onSetAdminToken(data.token);
        setPassword('');
        setConfirmPassword('');
        setNeedsSetup(false);
      }
    } catch {
      setAuthError('সার্ভারের সাথে সংযোগ করা যায়নি।');
    } finally {
      setAuthSubmitting(false);
    }
  };

  // Channel CRUD
  const handleAddChannelServer = async (ch: Channel) => {
    try {
      const res = await fetch('/api/admin/channels', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(ch),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed');
      await onRefreshPublicState();
      showSuccess('নতুন চ্যানেল সবার জন্য লাইভ হয়েছে।');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'চ্যানেল যোগ করা যায়নি।');
    }
  };

  const handleImportChannelsServer = async (list: Channel[]) => {
    try {
      const res = await fetch('/api/admin/channels', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ channels: list }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed');
      await onRefreshPublicState();
      showSuccess(`${list.length} টি চ্যানেল সার্ভারে যুক্ত হয়েছে।`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'ইমপোর্ট ব্যর্থ হয়েছে।');
    }
  };

  const handleUpdateChannelServer = async (ch: Channel) => {
    try {
      const res = await fetch(`/api/admin/channels/${encodeURIComponent(ch.id)}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(ch),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed');
      await onRefreshPublicState();
      showSuccess('চ্যানেলের তথ্য আপডেট হয়েছে।');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'আপডেট করা যায়নি।');
    }
  };

  const handleDeleteChannelServer = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/channels/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Delete failed');
      await onRefreshPublicState();
      showSuccess('চ্যানেল মুছে ফেলা হয়েছে।');
    } catch {
      setActionError('চ্যানেল মুছে ফেলা যায়নি।');
    }
  };

  // Match CRUD
  const handleSaveMatchServer = async (match: LiveMatch) => {
    try {
      const res = await fetch('/api/admin/matches', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(match),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed');
      await onRefreshPublicState();
      showSuccess('খেলার স্কোর সবার জন্য আপডেট হয়েছে।');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'ম্যাচ আপডেট করা যায়নি।');
    }
  };

  const handleDeleteMatchServer = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/matches/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Failed');
      await onRefreshPublicState();
      showSuccess('ম্যাচ সরানো হয়েছে।');
    } catch {
      setActionError('ম্যাচ সরানো যায়নি।');
    }
  };

  // Download Settings Save
  const handleSaveDownloadSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(dlForm),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed');
      await onRefreshPublicState();
      showSuccess('ডাউনলোড সাইটের সেটিংস সংরক্ষিত হয়েছে।');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'সেটিংস সেভ করা যায়নি।');
    }
  };

  // Adsterra Settings Save
  const handleSaveAdSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/ads', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(adForm),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed');
      await onRefreshPublicState();
      showSuccess('Adsterra অ্যাড সেটিংস লাইভ হয়েছে।');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'অ্যাড সেটিংস সেভ করা যায়নি।');
    }
  };

  const updateSlot = (
    slotKey: 'playerBanner' | 'matchesBanner' | 'downloadBanner',
    patch: Partial<AdSlotConfig>
  ) => {
    setAdForm((prev) => ({
      ...prev,
      [slotKey]: { ...prev[slotKey], ...patch },
    }));
  };

  if (statusLoading) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-[#121826] p-8 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-emerald-400" />
        <p className="mt-3 text-xs text-slate-400">অ্যাডমিন প্যানেল যাচাই হচ্ছে...</p>
      </div>
    );
  }

  // Unauthenticated View (First-run Setup or Login)
  if (!adminToken) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-[#121826] p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">
              {needsSetup ? 'অ্যাডমিন পাসওয়ার্ড সেটআপ' : 'অ্যাডমিন প্যানেল লগইন'}
            </h1>
            <p className="text-xs text-slate-400">
              {needsSetup
                ? 'প্রথমবার অ্যাডমিন প্যানেল সুরক্ষিত করতে আপনার পাসওয়ার্ড সেট করুন।'
                : 'খেলা, চ্যানেল, ডাউনলোড লিংক ও Adsterra আপডেট করতে লগইন করুন।'}
            </p>
          </div>
        </div>

        <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
          {authError && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-xs text-red-300">
              {authError}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">
              {needsSetup ? 'নতুন অ্যাডমিন পাসওয়ার্ড' : 'অ্যাডমিন পাসওয়ার্ড'}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="কমপক্ষে ৬ অক্ষর"
              required
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {needsSetup && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                পাসওয়ার্ড নিশ্চিত করুন
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="পুনরায় পাসওয়ার্ড লিখুন"
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={authSubmitting}
            className="min-h-[44px] w-full rounded-lg bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
          >
            {authSubmitting
              ? 'যাচাই হচ্ছে...'
              : needsSetup
              ? 'পাসওয়ার্ড সেট ও প্রবেশ করুন'
              : 'অ্যাডমিন প্যানেলে প্রবেশ করুন'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#121826] p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white sm:text-xl">KhelaLive অ্যাডমিন কন্ট্রোল</h1>
            <p className="text-xs text-slate-400">
              এখান থেকে করা সব পরিবর্তন সরাসরি ওয়েবসাইট ও অ্যাপে সবার জন্য আপডেট হবে
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSetAdminToken(null)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
        >
          <LogOut className="h-4 w-4" />
          লগআউট
        </button>
      </div>

      {/* Feedback Alerts */}
      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {actionError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {actionError}
        </div>
      )}

      {/* Admin Sub-Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'matches', label: 'খেলার আপডেট ও স্কোর', icon: Trophy },
            { id: 'channels', label: 'চ্যানেল ও স্ট্রিম', icon: Tv },
            { id: 'download', label: 'ডাউনলোড সাইট সেটিংস', icon: Download },
            { id: 'ads', label: 'Adsterra অ্যাড লিংক', icon: Megaphone },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-emerald-500 text-slate-950'
                  : 'border border-slate-800 bg-[#121826] text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION 1: LIVE MATCHES */}
      {section === 'matches' && (
        <div className="space-y-4 rounded-xl border border-slate-800 bg-[#121826] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">লাইভ ম্যাচ ও স্কোর আপডেট</h2>
              <p className="text-xs text-slate-400">
                চলমান খেলার স্কোর, ওভার/মিনিট এবং স্ট্যাটাস এখান থেকে আপডেট করুন
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingMatch(null);
                setIsMatchModalOpen(true);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              নতুন ম্যাচ যোগ
            </button>
          </div>

          {matches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
              কোনো কাস্টম ম্যাচ যোগ করা হয়নি। "নতুন ম্যাচ যোগ" বাটনে ক্লিক করুন।
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {matches.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-300 font-medium">
                      {m.league} · <span className="font-mono-tabular text-amber-300">{m.clock}</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMatch(m);
                          setIsMatchModalOpen(true);
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMatchServer(m.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-500/15 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm font-bold text-white">
                    <span>
                      {m.homeTeam} ({m.homeShort})
                    </span>
                    <span className="font-mono-tabular text-emerald-400">{m.homeScore}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm font-bold text-white">
                    <span>
                      {m.awayTeam} ({m.awayShort})
                    </span>
                    <span className="font-mono-tabular text-emerald-400">{m.awayScore}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: CHANNELS */}
      {section === 'channels' && (
        <div className="space-y-4 rounded-xl border border-slate-800 bg-[#121826] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">লাইভ স্ট্রিম চ্যানেলসমূহ</h2>
              <p className="text-xs text-slate-400">
                মোট {channels.length} টি চ্যানেল সক্রিয় — HLS (.m3u8), YouTube Live বা M3U প্লেলিস্ট যোগ করুন
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingChannel(null);
                setIsChannelModalOpen(true);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              চ্যানেল / M3U যোগ
            </button>
          </div>

          <div className="space-y-2.5">
            {channels.map((ch) => (
              <div
                key={ch.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={ch.poster}
                    alt={ch.name}
                    referrerPolicy="no-referrer"
                    className="h-12 w-20 shrink-0 rounded-lg object-cover bg-slate-800"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{ch.name}</p>
                    <p className="truncate text-xs text-slate-400">
                      {CATEGORY_LABELS[ch.category]} · {ch.language} · {ch.servers.length} টি সার্ভার
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingChannel(ch);
                      setIsChannelModalOpen(true);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    সম্পাদনা
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteChannelServer(ch.id)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    মুছুন
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 3: DOWNLOAD SITE SETTINGS */}
      {section === 'download' && (
        <form
          onSubmit={handleSaveDownloadSettings}
          className="space-y-5 rounded-xl border border-slate-800 bg-[#121826] p-5"
        >
          <div>
            <h2 className="text-base font-bold text-white">অ্যাপ ডাউনলোড সাইট সেটিংস</h2>
            <p className="text-xs text-slate-400">
              ডাউনলোড পেজে সবাই কোন APK ফাইল বা ভার্সন দেখতে পাবে তা এখান থেকে নিয়ন্ত্রণ করুন
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">অ্যাপের নাম</label>
              <input
                type="text"
                value={dlForm.appName}
                onChange={(e) => setDlForm({ ...dlForm, appName: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">ভার্সন</label>
              <input
                type="text"
                value={dlForm.version}
                onChange={(e) => setDlForm({ ...dlForm, version: e.target.value })}
                placeholder="v2.0.0"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 font-mono-tabular text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">ফাইলের সাইজ</label>
              <input
                type="text"
                value={dlForm.fileSize}
                onChange={(e) => setDlForm({ ...dlForm, fileSize: e.target.value })}
                placeholder="12.4 MB"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 font-mono-tabular text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">
              সরাসরি Android APK ডাউনলোড লিংক (Mediafire / Google Drive / GitHub Release)
            </label>
            <input
              type="url"
              value={dlForm.apkDownloadUrl}
              onChange={(e) => setDlForm({ ...dlForm, apkDownloadUrl: e.target.value })}
              placeholder="https://example.com/khelalive-v2.apk (ফাঁকা রাখলে ব্রাউজার PWA ইনস্টল বাটন দেখাবে)"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">হিরো হেডলাইন</label>
            <input
              type="text"
              value={dlForm.heroHeadline}
              onChange={(e) => setDlForm({ ...dlForm, heroHeadline: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">হিরো বিবরণ</label>
            <textarea
              rows={2}
              value={dlForm.heroSubheadline}
              onChange={(e) => setDlForm({ ...dlForm, heroSubheadline: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 p-3 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">ঘোষণা বার্তা (Banner)</label>
              <input
                type="text"
                value={dlForm.announcement}
                onChange={(e) => setDlForm({ ...dlForm, announcement: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">রিলিজ নোটস</label>
              <input
                type="text"
                value={dlForm.releaseNotes}
                onChange={(e) => setDlForm({ ...dlForm, releaseNotes: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-800">
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Save className="h-4 w-4" />
              ডাউনলোড সাইট আপডেট করুন
            </button>
          </div>
        </form>
      )}

      {/* SECTION 4: ADSTERRA ADS SETTINGS */}
      {section === 'ads' && (
        <form
          onSubmit={handleSaveAdSettings}
          className="space-y-6 rounded-xl border border-slate-800 bg-[#121826] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-white">Adsterra অ্যাড ও লিংক ম্যানেজার</h2>
              <p className="text-xs text-slate-400">
                আপনার Adsterra Direct Link, ব্যানার ইমেজ অথবা Adsterra Banner Key (invoke.js) বসান
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white">
              <input
                type="checkbox"
                checked={adForm.enabled}
                onChange={(e) => setAdForm({ ...adForm, enabled: e.target.checked })}
                className="h-4 w-4 accent-emerald-500"
              />
              <span>সকল অ্যাড সক্রিয়</span>
            </label>
          </div>

          {/* Global Adsterra Direct Link */}
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
            <h3 className="text-sm font-semibold text-amber-300">
              গ্লোবাল Adsterra Direct Link / Smartlink
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Direct Link URL (https://...)
                </label>
                <input
                  type="url"
                  value={adForm.directLinkUrl}
                  onChange={(e) => setAdForm({ ...adForm, directLinkUrl: e.target.value })}
                  placeholder="https://www.highcpmgate.com/..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">বাটন / লিংকের লেখা</label>
                <input
                  type="text"
                  value={adForm.directLinkLabel}
                  onChange={(e) => setAdForm({ ...adForm, directLinkLabel: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 3 Placement Slots */}
          {(
            [
              { key: 'playerBanner', title: 'স্লট ১: ভিডিও প্লেয়ারের নিচে' },
              { key: 'matchesBanner', title: 'স্লট ২: ম্যাচ সূচি পেজে' },
              { key: 'downloadBanner', title: 'স্লট ৩: ডাউনলোড সাইটে' },
            ] as const
          ).map(({ key, title }) => {
            const slot = adForm[key];
            return (
              <div
                key={key}
                className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">{title}</h3>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={slot.enabled}
                      onChange={(e) => updateSlot(key, { enabled: e.target.checked })}
                      className="h-4 w-4 accent-emerald-500"
                    />
                    <span>এই স্লট চালু</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="block text-xs text-slate-400">অ্যাডের ধরন</label>
                    <select
                      value={slot.mode}
                      onChange={(e) =>
                        updateSlot(key, {
                          mode: e.target.value as AdSlotConfig['mode'],
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="direct_link">Adsterra Direct Link বাটন</option>
                      <option value="banner_script">Adsterra Banner Key + invoke.js</option>
                      <option value="custom_image">ব্যানার ছবি + ক্লিক লিংক</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-slate-400">স্লটের টাইটেল</label>
                    <input
                      type="text"
                      value={slot.label}
                      onChange={(e) => updateSlot(key, { label: e.target.value })}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                {slot.mode === 'direct_link' && (
                  <div className="space-y-1">
                    <label className="block text-xs text-slate-400">
                      এই স্লটের Adsterra Direct Link (ফাঁকা রাখলে গ্লোবাল Direct Link ব্যবহার হবে)
                    </label>
                    <input
                      type="url"
                      value={slot.clickUrl}
                      onChange={(e) => updateSlot(key, { clickUrl: e.target.value })}
                      placeholder="https://..."
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                )}

                {slot.mode === 'custom_image' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="block text-xs text-slate-400">ব্যানার ইমেজ URL</label>
                      <input
                        type="url"
                        value={slot.imageUrl}
                        onChange={(e) => updateSlot(key, { imageUrl: e.target.value })}
                        placeholder="https://.../banner.png"
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs text-slate-400">টার্গেট Adsterra লিংক</label>
                      <input
                        type="url"
                        value={slot.clickUrl}
                        onChange={(e) => updateSlot(key, { clickUrl: e.target.value })}
                        placeholder="https://..."
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {slot.mode === 'banner_script' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <div className="space-y-1 sm:col-span-2">
                      <label className="block text-xs text-slate-400">
                        Adsterra invoke.js URL
                      </label>
                      <input
                        type="url"
                        value={slot.scriptSrc}
                        onChange={(e) => updateSlot(key, { scriptSrc: e.target.value })}
                        placeholder="https://www.highperformanceformat.com/.../invoke.js"
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs text-slate-400">Ad Key (atOptions)</label>
                      <input
                        type="text"
                        value={slot.scriptKey}
                        onChange={(e) => updateSlot(key, { scriptKey: e.target.value })}
                        placeholder="a1b2c3d4e5f6..."
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="block text-xs text-slate-400">প্রস্থ</label>
                        <input
                          type="number"
                          value={slot.width}
                          onChange={(e) =>
                            updateSlot(key, { width: Number(e.target.value) || 320 })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 font-mono-tabular text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs text-slate-400">উচ্চতা</label>
                        <input
                          type="number"
                          value={slot.height}
                          onChange={(e) =>
                            updateSlot(key, { height: Number(e.target.value) || 50 })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 font-mono-tabular text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          <div className="flex justify-end border-t border-slate-800 pt-3">
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Save className="h-4 w-4" />
              Adsterra সেটিংস সংরক্ষণ করুন
            </button>
          </div>
        </form>
      )}

      <AddChannelModal
        key={editingChannel ? `admin-edit-${editingChannel.id}` : 'admin-add-channel'}
        isOpen={isChannelModalOpen}
        onClose={() => {
          setIsChannelModalOpen(false);
          setEditingChannel(null);
        }}
        onAddChannel={handleAddChannelServer}
        onImportChannels={handleImportChannelsServer}
        editingChannel={editingChannel}
        onUpdateChannel={handleUpdateChannelServer}
      />

      <MatchScoreModal
        key={editingMatch ? `admin-edit-match-${editingMatch.id}` : 'admin-new-match'}
        isOpen={isMatchModalOpen}
        onClose={() => {
          setIsMatchModalOpen(false);
          setEditingMatch(null);
        }}
        onSaveMatch={handleSaveMatchServer}
        editingMatch={editingMatch}
      />
    </div>
  );
};
