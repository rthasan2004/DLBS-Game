import { Channel, SportCategory, StreamType } from '../types/sports';

export const POSTER_ASSETS: Record<SportCategory, string> = {
  cricket: '/src/assets/images/cricket_stadium_night_1795595579749.jpg',
  football: '/src/assets/images/football_pitch_broadcast_1795595580409.jpg',
  indoor: '/src/assets/images/court_arena_lights_1795595581467.jpg',
  sports: '/src/assets/images/sports_studio_desk_1795595580655.jpg',
};

export function detectStreamType(url: string): StreamType {
  const trimmed = url.trim().toLowerCase();
  if (
    trimmed.includes('youtube.com/') ||
    trimmed.includes('youtu.be/') ||
    trimmed.includes('youtube-nocookie.com/')
  ) {
    return 'youtube';
  }
  if (trimmed.includes('.m3u8') || trimmed.includes('.m3u')) {
    return 'hls';
  }
  if (trimmed.endsWith('.mp4') || trimmed.endsWith('.webm') || trimmed.includes('.mp4?')) {
    return 'mp4';
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    // Default HLS if manifest-like or unknown stream URL, or iframe if obvious web page
    if (trimmed.includes('embed') || trimmed.includes('player.') || trimmed.includes('twitch.tv')) {
      return 'iframe';
    }
    return 'hls';
  }
  return 'hls';
}

export function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.slice(1).split('/')[0] || null;
    }
    if (parsed.searchParams.has('v')) {
      return parsed.searchParams.get('v');
    }
    const pathParts = parsed.pathname.split('/').filter(Boolean);
    const embedIdx = pathParts.findIndex((p) => p === 'embed' || p === 'live' || p === 'shorts');
    if (embedIdx !== -1 && pathParts[embedIdx + 1]) {
      return pathParts[embedIdx + 1];
    }
  } catch {
    const match = url.match(/(?:v=|\/live\/|\/embed\/|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    return match ? match[1] : null;
  }
  return null;
}

function guessCategoryFromText(text: string): SportCategory {
  const lower = text.toLowerCase();
  if (
    lower.includes('cricket') ||
    lower.includes('bpl') ||
    lower.includes('ipl') ||
    lower.includes('willow') ||
    lower.includes('t sports') ||
    lower.includes('tsports') ||
    lower.includes('ক্রিকেট')
  ) {
    return 'cricket';
  }
  if (
    lower.includes('football') ||
    lower.includes('soccer') ||
    lower.includes('fifa') ||
    lower.includes('laliga') ||
    lower.includes('premier') ||
    lower.includes('bein') ||
    lower.includes('ফুটবল')
  ) {
    return 'football';
  }
  if (
    lower.includes('nba') ||
    lower.includes('basketball') ||
    lower.includes('badminton') ||
    lower.includes('tennis') ||
    lower.includes('court')
  ) {
    return 'indoor';
  }
  return 'sports';
}

export function parseM3U(content: string): Channel[] {
  const lines = content.split(/\r?\n/).map((line) => line.trim());
  const channels: Channel[] = [];

  let currentTitle = '';
  let currentLogo = '';
  let currentGroup = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;

    if (line.startsWith('#EXTINF')) {
      const logoMatch = line.match(/tvg-logo="([^"]*)"/i);
      const groupMatch = line.match(/group-title="([^"]*)"/i);
      const commaIdx = line.lastIndexOf(',');
      currentLogo = logoMatch ? logoMatch[1].trim() : '';
      currentGroup = groupMatch ? groupMatch[1].trim() : '';
      currentTitle = commaIdx !== -1 ? line.slice(commaIdx + 1).trim() : 'নতুন চ্যানেল';
    } else if (!line.startsWith('#')) {
      const streamUrl = line;
      if (streamUrl.startsWith('http://') || streamUrl.startsWith('https://')) {
        const category = guessCategoryFromText(`${currentGroup} ${currentTitle}`);
        const streamType = detectStreamType(streamUrl);
        channels.push({
          id: `m3u-${Date.now()}-${channels.length}`,
          name: currentTitle || `স্ট্রীম চ্যানেল ${channels.length + 1}`,
          category,
          language: currentGroup || 'লাইভ ফিড',
          poster: currentLogo || POSTER_ASSETS[category],
          servers: [
            {
              id: `srv-${Date.now()}-${channels.length}`,
              label: 'সার্ভার ১ (M3U)',
              url: streamUrl,
              type: streamType,
            },
          ],
          isFavorite: false,
          isDemo: false,
        });
      }
      currentTitle = '';
      currentLogo = '';
      currentGroup = '';
    }
  }

  return channels;
}

export function exportChannelsToM3U(channels: Channel[]): string {
  const lines = ['#EXTM3U'];
  for (const ch of channels) {
    const primary = ch.servers[0];
    if (!primary) continue;
    lines.push(
      `#EXTINF:-1 tvg-logo="${ch.poster}" group-title="${ch.category}",${ch.name}`
    );
    lines.push(primary.url);
  }
  return lines.join('\n');
}
