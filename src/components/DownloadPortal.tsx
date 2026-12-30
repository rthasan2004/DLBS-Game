import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Play,
  ShieldCheck,
  Smartphone,
  Tv,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { AdSettings, AppDownloadSettings, Channel, LiveMatch } from '../types/sports';
import { AdSlot } from './AdSlot';

interface DownloadPortalProps {
  appSettings: AppDownloadSettings;
  adSettings: AdSettings;
  channels: Channel[];
  matches: LiveMatch[];
  onWatchLive: (channel?: Channel) => void;
}

export const DownloadPortal: React.FC<DownloadPortalProps> = ({
  appSettings,
  adSettings,
  channels,
  matches,
  onWatchLive,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showManualGuide, setShowManualGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  const hasApk =
    Boolean(appSettings.apkDownloadUrl) &&
    (appSettings.apkDownloadUrl.startsWith('http://') ||
      appSettings.apkDownloadUrl.startsWith('https://'));

  const liveMatches = matches.filter((m) => m.status === 'live').slice(0, 2);

  const handleCopyAppLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/#download`);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-12">
      {/* Announcement Strip (if set by Admin) */}
      {appSettings.announcement && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-center text-xs font-medium text-emerald-200 sm:text-sm">
          {appSettings.announcement}
        </div>
      )}

      {/* Hero Split Section */}
      <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-6 rounded-2xl border border-slate-800 bg-[#121826] p-6 sm:p-8 lg:col-span-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="font-semibold text-emerald-400">{appSettings.appName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{appSettings.version}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{appSettings.fileSize}</span>
              <span aria-hidden="true">·</span>
              <span>Android ও Web অ্যাপ</span>
            </div>

            <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
              {appSettings.heroHeadline}
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              {appSettings.heroSubheadline}
            </p>
          </div>

          {/* Primary Download & Install Actions */}
          <div className="space-y-4 pt-2">
            <div className="flex flex-wrap items-center gap-3">
              {hasApk ? (
                <a
                  href={appSettings.apkDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0"
                >
                  <Download className="h-5 w-5" />
                  <span>অ্যাপ ডাউনলোড ({appSettings.version})</span>
                </a>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0"
                >
                  <Download className="h-5 w-5" />
                  <span>মোবাইলে ইনস্টল করুন</span>
                </button>
              ) : isInIframe ? (
                <a
                  href="/#download"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="h-5 w-5" />
                  <span>নতুন ট্যাবে খুলে ইনস্টল করুন</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => (isIOS ? setShowIOSGuide(true) : setShowManualGuide(true))}
                  className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0"
                >
                  <Smartphone className="h-5 w-5" />
                  <span>অ্যাপ ইনস্টল করুন</span>
                </button>
              )}

              {/* Secondary PWA Install button when APK is primary */}
              {hasApk && isInstallable && (
                <button
                  type="button"
                  onClick={install}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Smartphone className="h-4 w-4 text-emerald-400" />
                  <span>ওয়েব অ্যাপ ইনস্টল</span>
                </button>
              )}

              {!hasApk && (
                <button
                  type="button"
                  onClick={() => (isIOS ? setShowIOSGuide(true) : setShowManualGuide(true))}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Download className="h-4 w-4 text-emerald-400" />
                  <span>APK / ইনস্টল গাইড</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onWatchLive()}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4 text-emerald-400" />
                <span>ওয়েবে লাইভ দেখুন</span>
              </button>
            </div>

            {isInstalled && (
              <div className="flex items-center gap-2 text-xs text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <span>অ্যাপটি আপনার ডিভাইসে ইনস্টল করা আছে।</span>
              </div>
            )}

            {appSettings.releaseNotes && (
              <p className="text-xs leading-relaxed text-slate-400">
                সর্বশেষ আপডেট: {appSettings.releaseNotes}
              </p>
            )}
          </div>
        </div>

        {/* Hero Visual Preview Card */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#121826] lg:col-span-5">
          <img
            src="/src/assets/images/cricket_stadium_night_1795595579749.jpg"
            alt="KhelaLive Broadcast Stadium"
            referrerPolicy="no-referrer"
            className="h-64 w-full object-cover lg:h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/40 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs text-emerald-300 font-medium">
              <Tv className="h-4 w-4" />
              <span>সরাসরি সম্প্রচার · {channels.length} টি সক্রিয় চ্যানেল</span>
            </div>
            {liveMatches.length > 0 ? (
              <div className="space-y-2">
                {liveMatches.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/80 px-3.5 py-2.5 backdrop-blur-md"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white">
                        {m.homeTeam} বনাম {m.awayTeam}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {m.league} · {m.clock}
                      </p>
                    </div>
                    <span className="font-mono-tabular shrink-0 text-sm font-bold text-emerald-400">
                      {m.homeScore} - {m.awayScore}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm font-medium text-slate-200">
                ক্রিকেট, ফুটবল ও ইনডোর খেলার সব লাইভ চ্যানেল এক অ্যাপে।
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Adsterra Download Page Banner Slot */}
      <AdSlot
        globalEnabled={adSettings.enabled}
        directLinkUrl={adSettings.directLinkUrl}
        slot={adSettings.downloadBanner}
      />

      {/* Adsterra Global Direct Link CTA (if configured) */}
      {adSettings.enabled &&
        adSettings.directLinkUrl &&
        (adSettings.directLinkUrl.startsWith('http://') ||
          adSettings.directLinkUrl.startsWith('https://')) && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#121826] px-5 py-4">
            <div className="space-y-0.5">
              <span className="text-[11px] text-amber-300/80">স্পন্সরড লিংক</span>
              <p className="text-sm font-semibold text-white">{adSettings.directLinkLabel}</p>
            </div>
            <a
              href={adSettings.directLinkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0"
            >
              <span>ওপেন করুন</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

      {/* Editorial Capabilities Section */}
      <section className="space-y-5">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-white sm:text-2xl">
            কেন সবাই {appSettings.appName} ব্যবহার করে
          </h2>
          <p className="text-xs text-slate-400 sm:text-sm">
            মোবাইল ও ডেস্কটপ উভয় ডিভাইসেই দ্রুত লোডিং এবং সহজ নেভিগেশন
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-[#121826] p-5 space-y-2">
            <span className="font-mono-tabular text-xs font-semibold text-emerald-400">01.</span>
            <h3 className="text-base font-bold text-white">মাল্টি-সার্ভার HD স্ট্রিমিং</h3>
            <p className="text-xs leading-relaxed text-slate-400">
              একটি সার্ভার ধীর হলে সাথে সাথেই ব্যাকআপ সার্ভারে সুইচ করা যায় এবং নেটওয়ার্ক অনুযায়ী ভিডিও কোয়ালিটি নিয়ন্ত্রণ করা যায়।
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#121826] p-5 space-y-2">
            <span className="font-mono-tabular text-xs font-semibold text-emerald-400">02.</span>
            <h3 className="text-base font-bold text-white">তাৎক্ষণিক ম্যাচ ও স্কোর আপডেট</h3>
            <p className="text-xs leading-relaxed text-slate-400">
              অ্যাডমিন প্যানেল থেকে যুক্ত করা লাইভ ম্যাচের স্কোর ও আন্তর্জাতিক খেলার আপডেট সরাসরি ভিডিও প্লেয়ারে পিন করে দেখা যায়।
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#121826] p-5 space-y-2">
            <span className="font-mono-tabular text-xs font-semibold text-emerald-400">03.</span>
            <h3 className="text-base font-bold text-white">নিরাপদ APK ও PWA ইনস্টল</h3>
            <p className="text-xs leading-relaxed text-slate-400">
              সরাসরি Android APK ডাউনলোড কিংবা এক ট্যাপে মোবাইল হোমস্ক্রিনে ওয়েব অ্যাপ হিসেবে ইনস্টল করে ব্যবহার করা যায়।
            </p>
          </div>
        </div>
      </section>

      {/* Channels Quick Launch Strip */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">চলমান চ্যানেলসমূহ</h2>
          <button
            type="button"
            onClick={() => onWatchLive()}
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
          >
            সব চ্যানেল দেখুন
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {channels.slice(0, 3).map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => onWatchLive(ch)}
              className="group overflow-hidden rounded-xl border border-slate-800 bg-[#121826] text-left transition-colors hover:border-emerald-500/50"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                <img
                  src={ch.poster}
                  alt={ch.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute right-3 bottom-3 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-slate-950 shadow-lg">
                  <Play className="h-4 w-4 fill-current" />
                </div>
              </div>
              <div className="p-4">
                <p className="truncate text-sm font-bold text-white">{ch.name}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {ch.language} · {ch.servers.length} টি সার্ভার
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80 pt-6 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <span>{appSettings.appName} — অফিসিয়াল স্পোর্টস ওয়েব ও অ্যাপ পোর্টাল</span>
        </div>
        <span>ভার্সন {appSettings.version}</span>
      </footer>

      {/* iOS Safari Install Guide Modal */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-[#121826] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">iPhone / iPad এ ইনস্টল করুন</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="space-y-2 text-xs leading-relaxed text-slate-300">
              <li>১. Safari ব্রাউজারের নিচের <strong>Share</strong> বাটনে ট্যাপ করুন।</li>
              <li>২. নিচে স্ক্রল করে <strong>Add to Home Screen</strong> নির্বাচন করুন।</li>
              <li>৩. ওপরের <strong>Add</strong> চাপলেই অ্যাপটি হোমস্ক্রিনে যুক্ত হবে।</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="min-h-[40px] w-full rounded-lg bg-emerald-500 py-2 text-xs font-semibold text-slate-950"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}

      {/* Manual Browser / APK Guide Modal */}
      {showManualGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#121826] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">অ্যাপ নামানো ও ইনস্টল করার নিয়ম</h3>
              <button
                type="button"
                onClick={() => setShowManualGuide(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs leading-relaxed text-slate-300">
              <p>
                <strong>১. মোবাইলে সরাসরি ইনস্টল (PWA):</strong> প্রিভিউ উইন্ডোর ভেতর থেকে অ্যাপ ইনস্টল হয় না। নিচের বাটন দিয়ে সরাসরি নতুন ট্যাবে (অথবা ফোনের Chrome ব্রাউজারে) খুলুন এবং মেনু (⋮) থেকে <strong>Install App / Add to Home screen</strong> চাপুন।
              </p>
              <p>
                <strong>২. সরাসরি APK ফাইল ডাউনলোড দিতে চাইলে:</strong> <strong>অ্যাডমিন প্যানেল → ডাউনলোড সাইট সেটিংস</strong>-এ আপনার তৈরি করা <code>.apk</code> ফাইলের লিংক বসিয়ে সেভ করলে এখানে সরাসরি ডাউনলোড বাটন চালু হয়ে যাবে।
              </p>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href="/#download"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                নতুন ট্যাবে খুলুন
              </a>
              <button
                type="button"
                onClick={handleCopyAppLink}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedUrl ? 'কপি হয়েছে' : 'লিংক কপি'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
