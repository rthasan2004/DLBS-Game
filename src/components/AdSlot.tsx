import React from 'react';
import { ExternalLink } from 'lucide-react';
import { AdSlotConfig } from '../types/sports';

interface AdSlotProps {
  globalEnabled: boolean;
  directLinkUrl: string;
  slot: AdSlotConfig;
}

function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const AdSlot: React.FC<AdSlotProps> = ({ globalEnabled, directLinkUrl, slot }) => {
  if (!globalEnabled || !slot.enabled) return null;

  const effectiveClickUrl = isSafeHttpUrl(slot.clickUrl)
    ? slot.clickUrl
    : isSafeHttpUrl(directLinkUrl)
    ? directLinkUrl
    : '';

  if (slot.mode === 'banner_script') {
    const safeKey = /^[a-zA-Z0-9_-]{4,64}$/.test(slot.scriptKey) ? slot.scriptKey : '';
    const safeSrc = isSafeHttpUrl(slot.scriptSrc) ? slot.scriptSrc : '';
    if (!safeKey || !safeSrc) return null;

    const escapedSrc = safeSrc.replace(/"/g, '&quot;');
    const srcDoc = `<!doctype html><html><body style="margin:0;padding:0;display:flex;justify-content:center;align-items:center;background:transparent;overflow:hidden;"><script type="text/javascript">atOptions={'key':'${safeKey}','format':'iframe','height':${slot.height},'width':${slot.width},'params':{}};</script><script type="text/javascript" src="${escapedSrc}"></script></body></html>`;

    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800/80 bg-[#121826]/70 p-3">
        <span className="mb-1.5 text-[10px] text-slate-500">বিজ্ঞাপন · Adsterra</span>
        <div className="max-w-full overflow-x-auto">
          <iframe
            title={slot.label || 'Advertisement'}
            srcDoc={srcDoc}
            width={slot.width}
            height={slot.height}
            sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
            className="border-0 bg-transparent"
          />
        </div>
      </div>
    );
  }

  if (slot.mode === 'custom_image' && isSafeHttpUrl(slot.imageUrl) && effectiveClickUrl) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800/80 bg-[#121826]/70 p-3">
        <span className="mb-1.5 text-[10px] text-slate-500">স্পন্সরড · Adsterra</span>
        <a
          href={effectiveClickUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block overflow-hidden rounded-lg transition-opacity hover:opacity-90"
        >
          <img
            src={slot.imageUrl}
            alt={slot.label || 'Sponsored Ad'}
            referrerPolicy="no-referrer"
            className="max-h-28 w-auto object-contain"
          />
        </a>
      </div>
    );
  }

  if (!effectiveClickUrl) return null;

  return (
    <a
      href={effectiveClickUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-between gap-4 rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3 transition-colors hover:border-amber-500/45 hover:bg-amber-500/10"
    >
      <div className="min-w-0 space-y-0.5">
        <span className="block text-[10px] font-medium text-amber-300/80">
          স্পন্সরড লিংক · Adsterra
        </span>
        <p className="truncate text-xs font-semibold text-slate-100 sm:text-sm">
          {slot.label || 'স্পন্সরড অফার দেখুন'}
        </p>
      </div>
      <span className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 whitespace-nowrap">
        <span>ভিজিট করুন</span>
        <ExternalLink className="h-3.5 w-3.5" />
      </span>
    </a>
  );
};
