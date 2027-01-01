export type RickshawDriverStyle = 'classic_blue' | 'red_lungi' | 'gamcha_green' | 'stylish_cap';
export type RickshawDecorStyle = 'simple' | 'floral' | 'royal_plate' | 'led_festoon';
export type RickshawHandleStyle = 'standard' | 'chrome_curve' | 'golden_bell' | 'sport_mirror';
export type RickshawBatteryType = '4batt' | '5batt' | 'lithium';

export interface RickshawCustomState {
  cash: number;
  totalEarnings: number;
  tier: 1 | 2 | 3 | 4;
  ownedTiers: number[];
  driverStyle: RickshawDriverStyle;
  ownedDrivers: RickshawDriverStyle[];
  decorStyle: RickshawDecorStyle;
  ownedDecor: RickshawDecorStyle[];
  handleStyle: RickshawHandleStyle;
  ownedHandles: RickshawHandleStyle[];
  batteryType: RickshawBatteryType;
  ownedBatteries: RickshawBatteryType[];
  frameColor: string;
  ownedFrameColors: string[];
  hoodColor: string;
  ownedHoodColors: string[];
  artStyle: 'classic' | 'royal' | 'green_gold' | 'pink_flower';
  health: number;
  tiersVersion?: number;
}

export const RICKSHAW_TIERS: Array<{
  tier: 1 | 2 | 3 | 4;
  name: string;
  subtitle: string;
  price: number;
  maxSpeedKmh: number;
  batteryCapLabel: string;
  batteryFactor: number;
}> = [
  {
    tier: 1,
    name: 'ক্লাসিক ৩ডি রিকশা',
    subtitle: 'সবার জন্য ফ্রি ডিফল্ট ৩ডি রিকশা, স্পোক চাকা ও প্যাডেল',
    price: 0,
    maxSpeedKmh: 52,
    batteryCapLabel: '১২০%',
    batteryFactor: 1.2,
  },
  {
    tier: 2,
    name: 'রিয়েলিস্টিক দেশি রিকশা (৩ডি)',
    subtitle: 'তিরপল হুড, কাঠের পাদানি ও নিখুঁত পিবআর ৩ডি রিকশা',
    price: 100000,
    maxSpeedKmh: 65,
    batteryCapLabel: '১৫৫%',
    batteryFactor: 1.55,
  },
  {
    tier: 3,
    name: 'ঢাকাইয়া আর্ট রিকশা (৩ডি)',
    subtitle: 'খাঁটি বাংলা নকশা, বাহারি হুড ও স্পোক চাকা ৩ডি রিকশা',
    price: 180000,
    maxSpeedKmh: 76,
    batteryCapLabel: '১৯০%',
    batteryFactor: 1.9,
  },
  {
    tier: 4,
    name: 'ঐতিহ্যবাহী দেশি রিকশা (৩ডি)',
    subtitle: 'শাপলা-ময়ূর আঁকা হুড, ফুলের মালা ও সর্বোচ্চ গতির ৩ডি রিকশা',
    price: 250000,
    maxSpeedKmh: 90,
    batteryCapLabel: '২৫০%',
    batteryFactor: 2.5,
  },
];

export const DRIVER_OPTIONS: Array<{
  id: RickshawDriverStyle;
  name: string;
  subtitle: string;
  price: number;
}> = [
  { id: 'classic_blue', name: 'সাদা গেঞ্জি ও নীল চেক লুঙ্গি', subtitle: 'ঐতিহ্যবাহী সাধারণ চালক সাজ', price: 0 },
  { id: 'red_lungi', name: 'সাদা গেঞ্জি ও লাল চেক লুঙ্গি', subtitle: 'উজ্জ্বল লাল-সাদা চেক লুঙ্গি', price: 300 },
  { id: 'gamcha_green', name: 'কাঁধে গামছা ও সবুজ লুঙ্গি', subtitle: 'সাদা গেঞ্জির ওপর দেশি গামছা', price: 600 },
  { id: 'stylish_cap', name: 'টুপি ও বাহারি গামছা', subtitle: 'সাদা গেঞ্জি, মাথায় টুপি ও চেক লুঙ্গি', price: 1200 },
];

export const DECOR_OPTIONS: Array<{
  id: RickshawDecorStyle;
  name: string;
  subtitle: string;
  price: number;
}> = [
  { id: 'simple', name: 'সাধারণ সাজ', subtitle: 'হালকা হুড ও সাধারণ প্লেট', price: 0 },
  { id: 'floral', name: 'ফুলের হুড ও ঝালর', subtitle: 'ভাজ হওয়া ফুলেল হুড ও দুই পাশে ঝালর', price: 400 },
  { id: 'royal_plate', name: 'বাহারি আর্ট ও ঘন ঝালর', subtitle: 'রঙিন পেছনের প্লেট ও ঝালর মালা', price: 900 },
  { id: 'led_festoon', name: 'LED ও সোনার কারুকাজ', subtitle: 'হুড ও বডিতে উজ্জ্বল LED আলোকসজ্জা', price: 1800 },
];

export const HANDLE_OPTIONS: Array<{
  id: RickshawHandleStyle;
  name: string;
  subtitle: string;
  price: number;
}> = [
  { id: 'standard', name: 'সাধারণ হ্যান্ডেল', subtitle: 'মজবুত লোহার হ্যান্ডেল ও ঘণ্টা', price: 0 },
  { id: 'chrome_curve', name: 'বাঁকানো ক্রোম হ্যান্ডেল', subtitle: 'আরামদায়ক বাঁকানো ক্রোম বার', price: 350 },
  { id: 'golden_bell', name: 'গোল্ডেন হ্যান্ডেল ও ডাবল বেল', subtitle: 'সোনালি বার ও পিতলের জোড়া ঘণ্টা', price: 800 },
  { id: 'sport_mirror', name: 'ডুয়াল মিরর হ্যান্ডেল', subtitle: 'দুই পাশে সাইড মিরর ও গ্রিপ', price: 1400 },
];

export const BATTERY_PARTS: Array<{
  id: RickshawBatteryType;
  name: string;
  subtitle: string;
  price: number;
  batteryFactor: number;
  chargeSpeedFactor: number;
}> = [
  { id: '4batt', name: '৪ ব্যাটারি', subtitle: 'সাধারণ', price: 0, batteryFactor: 1.0, chargeSpeedFactor: 1.0 },
  { id: '5batt', name: '৫ ব্যাটারি', subtitle: 'চার্জ ২৫% বেশি', price: 1500, batteryFactor: 1.25, chargeSpeedFactor: 1.0 },
  { id: 'lithium', name: 'লিথিয়াম', subtitle: 'চার্জ ৫০% বেশি, চার্জ হতে অর্ধেক সময়', price: 8000, batteryFactor: 1.5, chargeSpeedFactor: 2.0 },
];

export const FRAME_COLORS = [
  { hex: '#0ea5e9', label: 'নীল', price: 0 },
  { hex: '#475569', label: 'ধূসর', price: 0 },
  { hex: '#16a34a', label: 'সবুজ', price: 60 },
  { hex: '#dc2626', label: 'লাল', price: 60 },
  { hex: '#eab308', label: 'সোনালি', price: 80 },
  { hex: '#9333ea', label: 'বেগুনি', price: 80 },
  { hex: '#f97316', label: 'কমলা', price: 90 },
  { hex: '#ec4899', label: 'গোলাপি', price: 100 },
  { hex: '#0d9488', label: 'ফিরোজা', price: 100 },
  { hex: '#1d4ed8', label: 'নেভি', price: 120 },
  { hex: '#881337', label: 'মেরুন', price: 120 },
  { hex: '#18181b', label: 'রুপালি কালো', price: 150 },
];

export const HOOD_COLORS = [
  { hex: '#e11d48', label: 'গোলাপি লাল', price: 0 },
  { hex: '#15803d', label: 'গাঢ় সবুজ', price: 80 },
  { hex: '#1d4ed8', label: 'রয়েল নীল', price: 80 },
  { hex: '#d97706', label: 'কমলা', price: 80 },
  { hex: '#7e22ce', label: 'বেগুনি', price: 80 },
  { hex: '#dc2626', label: 'টকটকে লাল', price: 90 },
  { hex: '#eab308', label: 'হলুদ', price: 90 },
  { hex: '#0891b2', label: 'ফিরোজা', price: 100 },
  { hex: '#db2777', label: 'ম্যাজেন্টা', price: 100 },
  { hex: '#4d7c0f', label: 'জলপাই', price: 110 },
  { hex: '#7c2d12', label: 'খয়েরি', price: 110 },
  { hex: '#0284c7', label: 'আকাশী', price: 120 },
];

const STORAGE_KEY = 'dlbs_rickshaw_garage_v1';

export function loadRickshawCustom(): RickshawCustomState {
  const fallback: RickshawCustomState = {
    cash: 0,
    totalEarnings: 0,
    tier: 1,
    ownedTiers: [1],
    driverStyle: 'classic_blue',
    ownedDrivers: ['classic_blue'],
    decorStyle: 'floral',
    ownedDecor: ['simple', 'floral'],
    handleStyle: 'standard',
    ownedHandles: ['standard'],
    batteryType: '4batt',
    ownedBatteries: ['4batt'],
    frameColor: '#0ea5e9',
    ownedFrameColors: ['#0ea5e9', '#475569'],
    hoodColor: '#e11d48',
    ownedHoodColors: ['#e11d48'],
    artStyle: 'classic',
    health: 100,
    tiersVersion: 2,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<RickshawCustomState>;
    const isRebalanced = p.tiersVersion === 2;
    const tier: 1 | 2 | 3 | 4 = isRebalanced && (p.tier === 2 || p.tier === 3 || p.tier === 4) ? p.tier : 1;
    const ownedTiers =
      isRebalanced && Array.isArray(p.ownedTiers) && p.ownedTiers.length > 0
        ? Array.from(new Set([1, ...p.ownedTiers]))
        : [1];

    const driverStyle: RickshawDriverStyle =
      p.driverStyle === 'red_lungi' || p.driverStyle === 'gamcha_green' || p.driverStyle === 'stylish_cap'
        ? p.driverStyle
        : 'classic_blue';
    const ownedDrivers: RickshawDriverStyle[] =
      Array.isArray(p.ownedDrivers) && p.ownedDrivers.length > 0
        ? (Array.from(new Set(['classic_blue', ...p.ownedDrivers])) as RickshawDriverStyle[])
        : ['classic_blue'];

    const decorStyle: RickshawDecorStyle =
      p.decorStyle === 'simple' || p.decorStyle === 'royal_plate' || p.decorStyle === 'led_festoon'
        ? p.decorStyle
        : 'floral';
    const ownedDecor: RickshawDecorStyle[] =
      Array.isArray(p.ownedDecor) && p.ownedDecor.length > 0
        ? (Array.from(new Set(['simple', 'floral', ...p.ownedDecor])) as RickshawDecorStyle[])
        : ['simple', 'floral'];

    const handleStyle: RickshawHandleStyle =
      p.handleStyle === 'chrome_curve' || p.handleStyle === 'golden_bell' || p.handleStyle === 'sport_mirror'
        ? p.handleStyle
        : 'standard';
    const ownedHandles: RickshawHandleStyle[] =
      Array.isArray(p.ownedHandles) && p.ownedHandles.length > 0
        ? (Array.from(new Set(['standard', ...p.ownedHandles])) as RickshawHandleStyle[])
        : ['standard'];

    const batteryType: RickshawBatteryType =
      p.batteryType === '5batt' || p.batteryType === 'lithium' ? p.batteryType : '4batt';
    const ownedBatteries: RickshawBatteryType[] =
      Array.isArray(p.ownedBatteries) && p.ownedBatteries.length > 0
        ? (Array.from(new Set(['4batt', ...p.ownedBatteries])) as RickshawBatteryType[])
        : ['4batt'];

    const frameColor = typeof p.frameColor === 'string' ? p.frameColor : '#0ea5e9';
    const ownedFrameColors = Array.isArray(p.ownedFrameColors) && p.ownedFrameColors.length > 0
      ? Array.from(new Set(['#0ea5e9', '#475569', frameColor, ...p.ownedFrameColors]))
      : Array.from(new Set(['#0ea5e9', '#475569', frameColor]));

    const hoodColor = typeof p.hoodColor === 'string' ? p.hoodColor : '#e11d48';
    const ownedHoodColors = Array.isArray(p.ownedHoodColors) && p.ownedHoodColors.length > 0
      ? Array.from(new Set(['#e11d48', hoodColor, ...p.ownedHoodColors]))
      : Array.from(new Set(['#e11d48', hoodColor]));

    const cash = typeof p.cash === 'number' && Number.isFinite(p.cash) ? Math.max(0, Math.round(p.cash)) : 0;
    const totalEarnings =
      typeof p.totalEarnings === 'number' && Number.isFinite(p.totalEarnings) ? Math.max(0, Math.round(p.totalEarnings)) : 0;

    return {
      cash,
      totalEarnings,
      tier,
      ownedTiers,
      driverStyle,
      ownedDrivers,
      decorStyle,
      ownedDecor,
      handleStyle,
      ownedHandles,
      batteryType,
      ownedBatteries,
      frameColor,
      ownedFrameColors,
      hoodColor,
      ownedHoodColors,
      artStyle:
        p.artStyle === 'royal' || p.artStyle === 'green_gold' || p.artStyle === 'pink_flower'
          ? p.artStyle
          : 'classic',
      health: typeof p.health === 'number' ? Math.max(20, Math.min(100, p.health)) : 100,
      tiersVersion: 2,
    };
  } catch {
    return fallback;
  }
}

export function persistRickshawCustom(st: RickshawCustomState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  } catch {
    // ignore storage errors
  }
}

export function getBatterySpec(batteryType: RickshawBatteryType) {
  return BATTERY_PARTS.find((b) => b.id === batteryType) || BATTERY_PARTS[0];
}
