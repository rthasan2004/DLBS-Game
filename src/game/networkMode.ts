import type { PlayNetworkMode } from './types';

const PLAY_MODE_STORAGE_KEY = 'dlbs_play_network_mode_v1';

export interface OnlineLeaderboardEntry {
  id: string;
  driverName: string;
  mode: 'bus' | 'rickshaw';
  earnings: number;
  trips: number;
  isLive: boolean;
}

export interface OnlineServerInfo {
  onlinePlayers: number;
  busPlayers: number;
  rickshawPlayers: number;
  leaderboard: OnlineLeaderboardEntry[];
}

export const MODE_BENEFITS: Record<
  PlayNetworkMode,
  {
    title: string;
    badge: string;
    subtitle: string;
    perks: string[];
  }
> = {
  offline: {
    title: 'অফলাইন সোলো মোড',
    badge: 'সাশ্রয়ী · ইন্টারনেট ছাড়া',
    subtitle: 'শূন্য ডেটা খরচে ফোনের সেভ করা ক্যাশ থেকে আরামদায়ক ড্রাইভিং',
    perks: [
      'ইন্টারনেট ছাড়াই যেকোনো সময় সম্পূর্ণ গেম খেলা যায়',
      'রিকশার ব্যাটারি ও বাসের গ্যাস ২৫% কম খরচ হয়',
      'কালা রাজু ও ভাড়া নিয়ে যাত্রী পালানোর ঝুঁকি ৫০% কম',
      'অফলাইন ডিভাইস বাংলা ভয়েস — কোনো বাফারিং ছাড়াই',
    ],
  },
  online: {
    title: 'অনলাইন লাইভ মোড',
    badge: '+৩০% বোনাস · লাইভ কনভয়',
    subtitle: 'লাইভ মাল্টিপ্লেয়ার, রিয়েল-টাইম ঢাকা ট্রাফিক ও বাড়তি আয়',
    perks: [
      'বাস ও রিকশার প্রতিটি ট্রিপে +৩০% অতিরিক্ত ভাড়া বোনাস',
      'একই রাস্তায় অন্য প্লেয়ারদের বাস ও রিকশা + হর্ন/বেল লাইভ দেখা যায়',
      'লাইভ ঢাকা ট্রাফিক আপডেট ও Gemini AI বাংলা হেল্পার ভয়েস',
      'লাইভ অনলাইন ড্রাইভার লিডারবোর্ড ও র‍্যাঙ্ক স্কোর',
    ],
  },
};

export function loadPlayNetworkMode(): PlayNetworkMode {
  try {
    const raw = localStorage.getItem(PLAY_MODE_STORAGE_KEY);
    if (raw === 'offline' || raw === 'online') {
      if (raw === 'online' && typeof navigator !== 'undefined' && !navigator.onLine) {
        return 'offline';
      }
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'online';
}

export function persistPlayNetworkMode(mode: PlayNetworkMode): void {
  try {
    localStorage.setItem(PLAY_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}
