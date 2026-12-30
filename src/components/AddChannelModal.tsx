import React, { useState } from 'react';
import { FileUp, Link2, Plus, Tv, X } from 'lucide-react';
import { CATEGORY_LABELS, Channel, SportCategory } from '../types/sports';
import { POSTER_ASSETS, detectStreamType, parseM3U } from '../utils/streamUtils';

interface AddChannelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddChannel: (channel: Channel) => void;
  onImportChannels: (channels: Channel[]) => void;
  editingChannel?: Channel | null;
  onUpdateChannel?: (channel: Channel) => void;
}

const STREAM_TYPE_LABELS = {
  hls: 'HLS (.m3u8)',
  youtube: 'YouTube Live / ভিডিও',
  mp4: 'ডিরেক্ট MP4 / WebM',
  iframe: 'ওয়েব এম্বেড (Iframe)',
};

export const AddChannelModal: React.FC<AddChannelModalProps> = ({
  isOpen,
  onClose,
  onAddChannel,
  onImportChannels,
  editingChannel,
  onUpdateChannel,
}) => {
  const [mode, setMode] = useState<'single' | 'm3u'>('single');

  const [name, setName] = useState(editingChannel?.name || '');
  const [category, setCategory] = useState<SportCategory>(editingChannel?.category || 'cricket');
  const [language, setLanguage] = useState(editingChannel?.language || 'বাংলা / HD');
  const [primaryUrl, setPrimaryUrl] = useState(editingChannel?.servers[0]?.url || '');
  const [backupUrl, setBackupUrl] = useState(editingChannel?.servers[1]?.url || '');
  const [poster, setPoster] = useState(editingChannel?.poster || POSTER_ASSETS.cricket);
  const [formError, setFormError] = useState<string | null>(null);

  // M3U State
  const [m3uUrl, setM3uUrl] = useState('');
  const [m3uRaw, setM3uRaw] = useState('');
  const [m3uLoading, setM3uLoading] = useState(false);
  const [m3uError, setM3uError] = useState<string | null>(null);
  const [previewChannels, setPreviewChannels] = useState<Channel[]>([]);

  if (!isOpen) return null;

  const detectedType = primaryUrl.trim() ? detectStreamType(primaryUrl) : null;

  const handleSingleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = name.trim();
    const cleanPrimary = primaryUrl.trim();
    const cleanBackup = backupUrl.trim();

    if (!cleanName) {
      setFormError('অনুগ্রহ করে চ্যানেলের নাম লিখুন।');
      return;
    }
    if (!cleanPrimary || (!cleanPrimary.startsWith('http://') && !cleanPrimary.startsWith('https://'))) {
      setFormError('সঠিক স্ট্রিম লিংক দিন (http:// বা https:// দিয়ে শুরু)।');
      return;
    }

    const servers = [
      {
        id: editingChannel?.servers[0]?.id || `srv-${Date.now()}-1`,
        label: 'সার্ভার ১ (প্রধান)',
        url: cleanPrimary,
        type: detectStreamType(cleanPrimary),
      },
    ];

    if (cleanBackup && (cleanBackup.startsWith('http://') || cleanBackup.startsWith('https://'))) {
      servers.push({
        id: editingChannel?.servers[1]?.id || `srv-${Date.now()}-2`,
        label: 'সার্ভার ২ (ব্যাকআপ)',
        url: cleanBackup,
        type: detectStreamType(cleanBackup),
      });
    }

    const channelObj: Channel = {
      id: editingChannel?.id || `ch-${Date.now()}`,
      name: cleanName,
      category,
      language: language.trim() || 'HD ফিড',
      poster: poster.trim() || POSTER_ASSETS[category],
      servers,
      isFavorite: editingChannel?.isFavorite ?? false,
      isDemo: false,
      description: 'কাস্টম যুক্ত করা লাইভ স্পোর্টস চ্যানেল।',
    };

    if (editingChannel && onUpdateChannel) {
      onUpdateChannel(channelObj);
    } else {
      onAddChannel(channelObj);
    }
    onClose();
  };

  const handleParseText = (text: string) => {
    setM3uRaw(text);
    setM3uError(null);
    const parsed = parseM3U(text);
    setPreviewChannels(parsed);
    if (text.trim() && parsed.length === 0) {
      setM3uError('কোনো বৈধ স্ট্রিম লিংক পাওয়া যায়নি। #EXTINF ফরম্যাট চেক করুন।');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      handleParseText(content);
    };
    reader.readAsText(file);
  };

  const handleFetchM3uUrl = async () => {
    const target = m3uUrl.trim();
    if (!target) return;
    setM3uLoading(true);
    setM3uError(null);
    try {
      const res = await fetch(target);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      handleParseText(text);
    } catch {
      setM3uError(
        'লিংক থেকে প্লেলিস্ট লোড করা যায়নি (CORS সীমাবদ্ধতা থাকতে পারে)। ফাইল ডাউনলোড করে আপলোড বা টেক্সট পেস্ট করুন।'
      );
    } finally {
      setM3uLoading(false);
    }
  };

  const handleConfirmImport = () => {
    if (previewChannels.length === 0) return;
    onImportChannels(previewChannels);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-800 bg-[#121826] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <h2 className="text-lg font-semibold text-white">
            {editingChannel ? 'চ্যানেল সম্পাদনা করুন' : 'লাইভ চ্যানেল ও স্ট্রিম যোগ করুন'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        {!editingChannel && (
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setMode('single')}
              className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'single'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              একটি চ্যানেল যোগ
            </button>
            <button
              type="button"
              onClick={() => setMode('m3u')}
              className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'm3u'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              M3U প্লেলিস্ট ইমপোর্ট
            </button>
          </div>
        )}

        {mode === 'single' ? (
          <form onSubmit={handleSingleSubmit} className="mt-5 space-y-4">
            {formError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-xs text-red-300">
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                চ্যানেল বা ম্যাচের নাম
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="যেমন: টি-স্পোর্টস লাইভ / বাংলাদেশ বনাম ভারত"
                className="w-full rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">খেলার ধরন</label>
                <select
                  value={category}
                  onChange={(e) => {
                    const cat = e.target.value as SportCategory;
                    setCategory(cat);
                    setPoster(POSTER_ASSETS[cat]);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="cricket">{CATEGORY_LABELS.cricket}</option>
                  <option value="football">{CATEGORY_LABELS.football}</option>
                  <option value="indoor">{CATEGORY_LABELS.indoor}</option>
                  <option value="sports">{CATEGORY_LABELS.sports}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">ভাষা / কোয়ালিটি</label>
                <input
                  type="text"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  placeholder="যেমন: বাংলা / 1080p"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-300">
                  প্রধান স্ট্রিম লিংক (.m3u8, YouTube Live, MP4)
                </label>
                {detectedType && (
                  <span className="text-[11px] font-medium text-emerald-400">
                    শনাক্ত হয়েছে: {STREAM_TYPE_LABELS[detectedType]}
                  </span>
                )}
              </div>
              <input
                type="url"
                value={primaryUrl}
                onChange={(e) => setPrimaryUrl(e.target.value)}
                placeholder="https://example.com/live/stream.m3u8 অথবা YouTube লিংক"
                className="w-full rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                ব্যাকআপ সার্ভার লিংক (ঐচ্ছিক)
              </label>
              <input
                type="url"
                value={backupUrl}
                onChange={(e) => setBackupUrl(e.target.value)}
                placeholder="https://backup.example.com/stream.m3u8"
                className="w-full rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-300">থাম্বনেইল বেছে নিন</label>
              <div className="grid grid-cols-4 gap-2">
                {(['cricket', 'football', 'sports', 'indoor'] as SportCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setPoster(POSTER_ASSETS[cat])}
                    className={`overflow-hidden rounded-lg border transition-all ${
                      poster === POSTER_ASSETS[cat]
                        ? 'border-emerald-400 ring-2 ring-emerald-500/40'
                        : 'border-slate-700 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={POSTER_ASSETS[cat]}
                      alt={CATEGORY_LABELS[cat]}
                      referrerPolicy="no-referrer"
                      className="aspect-video w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
              >
                <Plus className="h-4 w-4" />
                {editingChannel ? 'সংরক্ষণ করুন' : 'চ্যানেল যোগ করুন'}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                M3U / M3U8 প্লেলিস্ট লিংক থেকে লোড করুন
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={m3uUrl}
                  onChange={(e) => setM3uUrl(e.target.value)}
                  placeholder="https://example.com/sports.m3u"
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleFetchM3uUrl}
                  disabled={m3uLoading}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {m3uLoading ? 'লোড হচ্ছে...' : 'লোড করুন'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-4">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-slate-200">অথবা .m3u / .m3u8 ফাইল আপলোড করুন</p>
                <p className="text-[11px] text-slate-400">আপনার ডিভাইস থেকে সরাসরি প্লেলিস্ট ফাইল সিলেক্ট করুন</p>
              </div>
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-700 whitespace-nowrap shrink-0">
                <FileUp className="h-4 w-4 text-emerald-400" />
                <span>ফাইল বাছাই</span>
                <input
                  type="file"
                  accept=".m3u,.m3u8,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                অথবা M3U কোড সরাসরি পেস্ট করুন
              </label>
              <textarea
                rows={4}
                value={m3uRaw}
                onChange={(e) => handleParseText(e.target.value)}
                placeholder={'#EXTM3U\n#EXTINF:-1 group-title="Cricket",My Sports Channel\nhttps://example.com/live.m3u8'}
                className="w-full rounded-lg border border-slate-700 bg-slate-900/90 p-3 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {m3uError && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                {m3uError}
              </div>
            )}

            {previewChannels.length > 0 && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                    <Tv className="h-4 w-4" />
                    <span>মোট {previewChannels.length} টি চ্যানেল পাওয়া গেছে</span>
                  </div>
                </div>
                <div className="mt-2 max-h-28 space-y-1 overflow-y-auto text-[11px] text-slate-300">
                  {previewChannels.slice(0, 8).map((c) => (
                    <div key={c.id} className="truncate">
                      • {c.name}
                    </div>
                  ))}
                  {previewChannels.length > 8 && (
                    <div className="text-slate-400">...এবং আরও {previewChannels.length - 8} টি</div>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={previewChannels.length === 0}
                onClick={handleConfirmImport}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
                প্লেলিস্ট ইমপোর্ট করুন
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
