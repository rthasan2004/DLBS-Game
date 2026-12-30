export const DHAMRAI_BREAKING_NEWS: string[] = [
  'কালা রাজুকে খুঁজছে পুরো ধামরাই, সবাই পকেট সামলান',
  'ভাঙা ম্যানহোলে গাছের ডাল, পৌরবাসী বলছে "বন বিভাগ এসে গেছে"',
  'বৃষ্টিতে রাস্তা পুকুর, রিকশার বদলে নৌকা চাওয়ার দাবি',
  'স্পিড ব্রেকারে লাফিয়ে যাত্রী বললেন, "বিমানে চড়ার শখ মিটল"',
  'চায়ের দোকানে ক্রিকেট তর্ক, তিন ঘণ্টা পরও ফলাফল নেই',
  'লোডশেডিংয়ে চার্জ বন্ধ, রিকশাওয়ালাদের দীর্ঘশ্বাস',
  'রথমেলায় জিলাপির লাইন হাইওয়ে পর্যন্ত',
  'ভাড়া ১০ টাকা কমাতে ২০ মিনিট দরাদরি, বিশ্বরেকর্ডের আবেদন',
];

export type DialogueCategory = 'pickup' | 'riding' | 'bump' | 'raju' | 'rain' | 'dropoff';

const DIALOGUE_LINES: Record<DialogueCategory, string[]> = {
  pickup: [
    'ও মামা, যাবেন?',
    'বেশি চাইয়েন না!',
    'চল্লেন তাড়াতাড়ি!',
  ],
  riding: [
    'একটু তাড়াতাড়ি মামা',
  ],
  bump: [],
  raju: [
    'ও মামা, রাজু! টান দেন!',
  ],
  rain: [
    'হুড তুলেন, ভিজলাম!',
  ],
  dropoff: [
    'এই নেন ভাড়া',
  ],
};

let lastDialogueLine = '';

export function pickPassengerDialogue(category: DialogueCategory): string {
  const pool = DIALOGUE_LINES[category];
  if (!pool || pool.length === 0) return '';
  if (pool.length === 1) {
    lastDialogueLine = pool[0];
    return pool[0];
  }
  const filtered = pool.filter((line) => line !== lastDialogueLine);
  const pick = filtered[Math.floor(Math.random() * filtered.length)] || pool[0];
  lastDialogueLine = pick;
  return pick;
}

export interface DailyGoalItem {
  id: 'trips' | 'earnings' | 'action';
  title: string;
  target: number;
  progress: number;
  reward: number;
  claimed: boolean;
}

export interface DailyGoalState {
  dateKey: string;
  trips: number;
  earnings: number;
  actions: number;
  claimed: Record<'trips' | 'earnings' | 'action', boolean>;
}

const DAILY_GOALS_STORAGE_KEY = 'dlbs_rickshaw_daily_goals_v1';

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadDailyGoalState(): DailyGoalState {
  const key = todayKey();
  const empty: DailyGoalState = {
    dateKey: key,
    trips: 0,
    earnings: 0,
    actions: 0,
    claimed: { trips: false, earnings: false, action: false },
  };
  try {
    const raw = localStorage.getItem(DAILY_GOALS_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<DailyGoalState>;
    if (parsed.dateKey !== key) return empty;
    return {
      dateKey: key,
      trips: Math.max(0, Number(parsed.trips) || 0),
      earnings: Math.max(0, Number(parsed.earnings) || 0),
      actions: Math.max(0, Number(parsed.actions) || 0),
      claimed: {
        trips: Boolean(parsed.claimed?.trips),
        earnings: Boolean(parsed.claimed?.earnings),
        action: Boolean(parsed.claimed?.action),
      },
    };
  } catch {
    return empty;
  }
}

export function persistDailyGoalState(st: DailyGoalState): void {
  try {
    localStorage.setItem(DAILY_GOALS_STORAGE_KEY, JSON.stringify(st));
  } catch {
    // ignore storage quota errors
  }
}

export function getDailyGoalItems(st: DailyGoalState): DailyGoalItem[] {
  return [
    {
      id: 'trips',
      title: '৩টি ট্রিপ সম্পন্ন করুন',
      target: 3,
      progress: Math.min(3, st.trips),
      reward: 200,
      claimed: st.claimed.trips,
    },
    {
      id: 'earnings',
      title: '৳৩০০ আয় করুন',
      target: 300,
      progress: Math.min(300, Math.round(st.earnings)),
      reward: 150,
      claimed: st.claimed.earnings,
    },
    {
      id: 'action',
      title: '১টি উদ্ধার বা ধাওয়া সম্পন্ন',
      target: 1,
      progress: Math.min(1, st.actions),
      reward: 250,
      claimed: st.claimed.action,
    },
  ];
}
