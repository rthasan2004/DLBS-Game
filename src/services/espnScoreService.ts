import { LiveMatch, SportCategory } from '../types/sports';

export interface LeagueConfig {
  id: string;
  label: string;
  sport: SportCategory;
  endpoint: string;
}

export const ESPN_LEAGUES: LeagueConfig[] = [
  {
    id: 'eng.1',
    label: 'প্রিমিয়ার লিগ',
    sport: 'football',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard',
  },
  {
    id: 'esp.1',
    label: 'লা লিগা',
    sport: 'football',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/scoreboard',
  },
  {
    id: 'uefa.champions',
    label: 'চ্যাম্পিয়ন্স লিগ',
    sport: 'football',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard',
  },
  {
    id: 'nba',
    label: 'এনবিএ বাস্কেটবল',
    sport: 'indoor',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard',
  },
];

interface EspnCompetitor {
  homeAway?: 'home' | 'away';
  score?: string;
  team?: {
    displayName?: string;
    shortDisplayName?: string;
    abbreviation?: string;
    logo?: string;
  };
}

interface EspnEvent {
  id?: string;
  name?: string;
  date?: string;
  status?: {
    displayClock?: string;
    type?: {
      state?: 'pre' | 'in' | 'post';
      shortDetail?: string;
    };
  };
  competitions?: Array<{
    venue?: {
      fullName?: string;
    };
    competitors?: EspnCompetitor[];
  }>;
}

export async function fetchLeagueMatches(league: LeagueConfig): Promise<LiveMatch[]> {
  const response = await fetch(league.endpoint);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const data = (await response.json()) as { events?: EspnEvent[] };
  const events = data.events || [];

  return events.map((ev, index) => {
    const comp = ev.competitions?.[0];
    const competitors = comp?.competitors || [];
    const home = competitors.find((c) => c.homeAway === 'home') || competitors[0];
    const away = competitors.find((c) => c.homeAway === 'away') || competitors[1];

    const state = ev.status?.type?.state;
    let status: LiveMatch['status'] = 'upcoming';
    if (state === 'in') status = 'live';
    else if (state === 'post') status = 'finished';

    const clockText =
      ev.status?.type?.shortDetail ||
      ev.status?.displayClock ||
      (ev.date
        ? new Date(ev.date).toLocaleTimeString('bn-BD', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : 'সময় নির্ধারিত');

    return {
      id: ev.id || `${league.id}-${index}`,
      league: league.label,
      sport: league.sport,
      homeTeam: home?.team?.shortDisplayName || home?.team?.displayName || 'দল ১',
      homeShort: home?.team?.abbreviation || 'H',
      homeScore: status === 'upcoming' ? '-' : home?.score || '0',
      homeLogo: home?.team?.logo,
      awayTeam: away?.team?.shortDisplayName || away?.team?.displayName || 'দল ২',
      awayShort: away?.team?.abbreviation || 'A',
      awayScore: status === 'upcoming' ? '-' : away?.score || '0',
      awayLogo: away?.team?.logo,
      status,
      clock: clockText,
      venue: comp?.venue?.fullName,
      isCustom: false,
    };
  });
}
