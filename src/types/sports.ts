export type SportCategory = 'cricket' | 'football' | 'indoor' | 'sports';

export type StreamType = 'hls' | 'youtube' | 'mp4' | 'iframe';

export interface StreamServer {
  id: string;
  label: string;
  url: string;
  type: StreamType;
}

export interface Channel {
  id: string;
  name: string;
  category: SportCategory;
  language: string;
  poster: string;
  servers: StreamServer[];
  isFavorite?: boolean;
  isDemo?: boolean;
  description?: string;
}

export interface LiveMatch {
  id: string;
  league: string;
  sport: SportCategory;
  homeTeam: string;
  homeShort: string;
  homeScore: string;
  homeLogo?: string;
  awayTeam: string;
  awayShort: string;
  awayScore: string;
  awayLogo?: string;
  status: 'live' | 'upcoming' | 'finished';
  clock: string;
  venue?: string;
  isCustom?: boolean;
}

export interface AppDownloadSettings {
  appName: string;
  version: string;
  fileSize: string;
  apkDownloadUrl: string;
  releaseNotes: string;
  announcement: string;
  heroHeadline: string;
  heroSubheadline: string;
}

export interface AdSlotConfig {
  enabled: boolean;
  mode: 'direct_link' | 'banner_script' | 'custom_image';
  label: string;
  clickUrl: string;
  imageUrl: string;
  scriptKey: string;
  scriptSrc: string;
  width: number;
  height: number;
}

export interface AdSettings {
  enabled: boolean;
  directLinkUrl: string;
  directLinkLabel: string;
  playerBanner: AdSlotConfig;
  matchesBanner: AdSlotConfig;
  downloadBanner: AdSlotConfig;
}

export interface PublicAppState {
  channels: Channel[];
  matches: LiveMatch[];
  appSettings: AppDownloadSettings;
  adSettings: AdSettings;
}

export type ActiveTab = 'download' | 'live' | 'matches' | 'favorites' | 'playlist' | 'admin';

export const CATEGORY_LABELS: Record<SportCategory | 'all', string> = {
  all: 'সব চ্যানেল',
  cricket: 'ক্রিকেট',
  football: 'ফুটবল',
  indoor: 'ইনডোর ও কোর্ট',
  sports: 'অন্যান্য স্পোর্টস',
};
