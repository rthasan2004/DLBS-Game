import React, { useState } from 'react';
import { Heart, Pencil, Trash2, Tv } from 'lucide-react';
import { CATEGORY_LABELS, Channel } from '../types/sports';

interface ChannelCardProps {
  channel: Channel;
  isActive: boolean;
  onSelect: (channel: Channel) => void;
  onToggleFavorite: (channelId: string) => void;
  onEdit?: (channel: Channel) => void;
  onDelete?: (channelId: string) => void;
}

export const ChannelCard: React.FC<ChannelCardProps> = ({
  channel,
  isActive,
  onSelect,
  onToggleFavorite,
  onEdit,
  onDelete,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <div
      className={`group flex items-center gap-3 rounded-xl border p-2.5 transition-colors ${
        isActive
          ? 'border-emerald-500/60 bg-emerald-500/10'
          : 'border-slate-800/80 bg-[#121826] hover:border-slate-700 hover:bg-slate-800/40'
      }`}
    >
      {/* Thumbnail with fallback */}
      <button
        type="button"
        onClick={() => onSelect(channel)}
        className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-slate-900 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        {!imgError && channel.poster ? (
          <img
            src={channel.poster}
            alt={channel.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-slate-500">
            <Tv className="h-5 w-5" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
      </button>

      {/* Info */}
      <button
        type="button"
        onClick={() => onSelect(channel)}
        className="min-w-0 flex-1 text-left focus-visible:outline-none"
      >
        <p
          className={`truncate text-sm font-semibold ${
            isActive ? 'text-emerald-300' : 'text-slate-100'
          }`}
        >
          {channel.name}
        </p>
        <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
          <span className="truncate">{CATEGORY_LABELS[channel.category]}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{channel.language}</span>
        </div>
        <div className="mt-0.5 text-[11px] text-slate-500">
          {channel.servers.length} টি সার্ভার
          {channel.isDemo ? ' · ডেমো ফিড' : ''}
        </div>
      </button>

      {/* Actions */}
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={() => onToggleFavorite(channel.id)}
          aria-label="ফেভারিট"
          title={channel.isFavorite ? 'ফেভারিট থেকে সরান' : 'ফেভারিটে যোগ করুন'}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
        >
          <Heart
            className={`h-4 w-4 ${
              channel.isFavorite ? 'fill-rose-500 text-rose-500' : ''
            }`}
          />
        </button>

        {onEdit && (
          <button
            type="button"
            onClick={() => onEdit(channel)}
            aria-label="সম্পাদনা"
            title="সম্পাদনা"
            className="hidden h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white group-hover:flex"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}

        {onDelete && (
          <button
            type="button"
            onClick={() => onDelete(channel.id)}
            aria-label="মুছুন"
            title="চ্যানেল মুছুন"
            className="hidden h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-500/15 hover:text-red-400 group-hover:flex"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
