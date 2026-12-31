import type {
  BridgeDef,
  BusCompanyId,
  BusTierSpec,
  DhakaRouteId,
  InteriorThemeId,
  JamZoneDef,
  LandmarkDef,
  OverbridgeDef,
  PlayerSaveState,
  PumpDef,
  RouteBranch,
  SideRoadDef,
  SteeringCoverId,
  StopDef,
  UniformType,
  Vec2,
  WashDef,
  WheelColorId,
} from './types';

export const TOTAL_CORRIDOR_KM = 40.0;
export const SHARED_END_KM = 32.0; // Asad Gate fork at ~32 km, Dhaka branches run 32..40 km
export const CORRIDOR_SCALE = 4.2; // 4.2x longer highway (~25,150 units -> ~20-25 min full drive!)
export const WORLD_SCALE_PER_KM = 115 * CORRIDOR_SCALE;
export const SHARED_UNITS_PER_KM = 161 * CORRIDOR_SCALE; // true arc-length density along shared corridor
export const BRANCH_UNITS_PER_KM = 105 * CORRIDOR_SCALE; // true arc-length density along Dhaka branches
export const LANE_OFFSET = 5.52; // 1.2x widened left/right lane offset within each carriageway
export const CARRIAGEWAY_OFFSET = 11.28; // 1.2x widened center of outbound (-right) vs return (+right) carriageway
export const ROAD_HALF_WIDTH = 21.6; // 1.2x widened 4-lane divided highway tarmac (total 43.2m)
export const SIDE_ROAD_WIDTH_SCALE = 1.2; // Scale all connecting side-road widths 1.2x

export const BUS_TIERS: BusTierSpec[] = [
  {
    tier: 1,
    name: 'D.LINK Custom DLBS (ফ্রি)',
    subtitle: 'টিয়ার ১ · কাস্টম 3D মডেল (ডিফল্ট ফ্রি)',
    price: 0,
    maxSpeedKmh: 98,
    accel: 15.0,
    brakeForce: 23,
    tankCapacity: 100,
    initialDirt: 0,
    initialHealth: 100,
    seatCapacity: 42,
    conditionLabel: 'কাস্টম 3D বডি · ডিফল্ট ফ্রি',
  },
  {
    tier: 2,
    name: 'D.LINK Ecoline DLBS (টিয়ার ২)',
    subtitle: 'টিয়ার ২ · কাস্টম 3D ইকোলাইন কোচ · হাই-টর্ক',
    price: 250000,
    maxSpeedKmh: 112,
    accel: 17.5,
    brakeForce: 26,
    tankCapacity: 125,
    initialDirt: 0.08,
    initialHealth: 100,
    seatCapacity: 46,
    conditionLabel: 'কাস্টম 3D ইকোলাইন · শক্তিশালী পিকআপ',
  },
  {
    tier: 3,
    name: 'D.LINK Super (দ্রুত)',
    subtitle: 'টিয়ার ৩ · হাইওয়ে এক্সপ্রেস ডিজেল/CNG',
    price: 650000,
    maxSpeedKmh: 126,
    accel: 20.0,
    brakeForce: 29,
    tankCapacity: 150,
    initialDirt: 0.02,
    initialHealth: 100,
    seatCapacity: 50,
    conditionLabel: 'লাক্সারি বডি · হাই-স্পিড গিয়ার',
  },
  {
    tier: 4,
    name: 'D.LINK Royal (নতুন)',
    subtitle: 'টিয়ার ৪ · প্রিমিয়াম ফ্ল্যাগশিপ কোচ',
    price: 1250000,
    maxSpeedKmh: 140,
    accel: 22.8,
    brakeForce: 33,
    tankCapacity: 180,
    initialDirt: 0,
    initialHealth: 100,
    seatCapacity: 54,
    conditionLabel: 'ব্র্যান্ড নিউ · সর্বোচ্চ পারফরম্যান্স',
  },
];

export const WHEEL_COLOR_OPTIONS: Array<{ id: WheelColorId; label: string; hex: string; swatch: string }> = [
  { id: 'silver', label: 'সিলভার', hex: '#e2e8f0', swatch: 'bg-slate-200' },
  { id: 'black', label: 'কালো', hex: '#1e293b', swatch: 'bg-slate-900' },
  { id: 'gold', label: 'সোনালি', hex: '#facc15', swatch: 'bg-amber-400' },
  { id: 'red', label: 'লাল', hex: '#ef4444', swatch: 'bg-red-500' },
  { id: 'blue', label: 'নীল', hex: '#3b82f6', swatch: 'bg-blue-500' },
  { id: 'emerald', label: 'সবুজ', hex: '#10b981', swatch: 'bg-emerald-500' },
  { id: 'orange', label: 'কমলা', hex: '#f97316', swatch: 'bg-orange-500' },
  { id: 'purple', label: 'বেগুনি', hex: '#a855f7', swatch: 'bg-purple-500' },
];

export const INTERIOR_THEME_OPTIONS: Array<{ id: InteriorThemeId; label: string; dashHex: number; seatHex: number; swatch: string }> = [
  { id: 'classic', label: 'ক্লাসিক', dashHex: 0x1c2430, seatHex: 0x991b1b, swatch: 'bg-slate-700' },
  { id: 'blue', label: 'রয়্যাল নীল', dashHex: 0x1e3a8a, seatHex: 0x1d4ed8, swatch: 'bg-blue-700' },
  { id: 'crimson', label: 'লাল', dashHex: 0x7f1d1d, seatHex: 0xdc2626, swatch: 'bg-red-600' },
  { id: 'emerald', label: 'সবুজ', dashHex: 0x064e3b, seatHex: 0x059669, swatch: 'bg-emerald-600' },
  { id: 'amber', label: 'সোনালি', dashHex: 0x78350f, seatHex: 0xd97706, swatch: 'bg-amber-500' },
  { id: 'purple', label: 'বেগুনি', dashHex: 0x4c1d95, seatHex: 0x7c3aed, swatch: 'bg-purple-600' },
  { id: 'tan', label: 'বাদামি', dashHex: 0x5c3a21, seatHex: 0xb47b48, swatch: 'bg-amber-700' },
  { id: 'ivory', label: 'সাদা-ক্রিম', dashHex: 0x475569, seatHex: 0xe2e8f0, swatch: 'bg-slate-100' },
];

export const STEERING_COVER_OPTIONS: Array<{ id: SteeringCoverId; label: string; hex: number; css: string; swatch: string }> = [
  { id: 'black', label: 'কালো', hex: 0x111827, css: '#181c22', swatch: 'bg-slate-900' },
  { id: 'red', label: 'লাল', hex: 0xdc2626, css: '#b91c1c', swatch: 'bg-red-600' },
  { id: 'blue', label: 'নীল', hex: 0x2563eb, css: '#1d4ed8', swatch: 'bg-blue-600' },
  { id: 'gold', label: 'সোনালি', hex: 0xeab308, css: '#b45309', swatch: 'bg-amber-400' },
  { id: 'green', label: 'সবুজ', hex: 0x10b981, css: '#047857', swatch: 'bg-emerald-500' },
  { id: 'orange', label: 'কমলা', hex: 0xf97316, css: '#c2410c', swatch: 'bg-orange-500' },
  { id: 'purple', label: 'বেগুনি', hex: 0x9333ea, css: '#6d28d9', swatch: 'bg-purple-600' },
  { id: 'white', label: 'সাদা', hex: 0xf1f5f9, css: '#e2e8f0', swatch: 'bg-slate-100' },
];

export const ROUTE_LABELS: Record<DhakaRouteId, { title: string; subtitle: string; timeTag: string }> = {
  bijoy_sarani: {
    title: 'Lake Rd · Bijoy Sarani · Mouchak',
    subtitle: 'বিজয় সরণি → তেজগাঁও → মগবাজার → মৌচাক → রাজারবাগ → গুলিস্তান',
    timeTag: '1 hr 38 min',
  },
  farmgate_shahbagh: {
    title: 'Manik Mia · Farmgate · Shahbagh',
    subtitle: 'মানিক মিয়া → ফার্মগেট → কারওয়ান বাজার → বাংলামোটর → শাহবাগ → পল্টন → গুলিস্তান',
    timeTag: '1 hr 48 min',
  },
  minto_kakrail: {
    title: 'Minto Rd · Kakrail · High Court',
    subtitle: 'ফার্মগেট → বাংলামোটর → মিন্টো রোড → কাকরাইল → হাইকোর্ট → বঙ্গবাজার → গুলিস্তান',
    timeTag: '1 hr 56 min',
  },
};

export const CHECKPOINT_STOP_IDS = [
  'dhulivita',
  'islampur',
  'nabinagar',
  'savar_bazar',
  'hemayetpur',
  'gabtoli',
  'asad_gate',
  'gulistan',
];

/**
 * Curved control waypoints modeled faithfully after Videos 1–12:
 * West (Dhulivita) → East/SE (Nabinagar Y-bend, Savar bend, Karnatali/Bank Town S-bend,
 * Hemayetpur curve, Aminbazar bend, Gabtoli → Technical → Mirpur Rd south-east curve → Asad Gate).
 * Coordinates use world units (scale ~115 units per km).
 */
const scalePt = (p: Vec2): Vec2 => ({ x: p.x * CORRIDOR_SCALE, z: p.z * CORRIDOR_SCALE });

export const SHARED_WAYPOINTS: Vec2[] = (
  [
    { x: 0, z: 0 }, // 0 km - Dhulivita Bus Stop
    { x: 130, z: 58 }, // 1.0 km - Dhamrai Thana Stand bend
    { x: 268, z: -28 }, // 2.3 km - Chayanica / Monno Ceramics S-curve
    { x: 420, z: 96 }, // 3.4 km - Islampur Bridge curve
    { x: 590, z: 165 }, // 4.8 km - Nayarhat Bazar sweeping bend
    { x: 775, z: 42 }, // 6.3 km - NITER / Kohinur Gate curve
    { x: 965, z: 145 }, // 7.8 km - Beltola sweeping bend
    { x: 1145, z: 265 }, // 9.2 km - Baishmile / Gono Univ curve
    { x: 1320, z: 162 }, // 10.6 km - Ansar Camp / Niribili S-bend
    { x: 1500, z: 295 }, // 12.6 km - Smritishoudho sweeping approach
    { x: 1665, z: 435 }, // 13.6 km - Nabinagar Y-junction loop
    { x: 1835, z: 405 }, // 15.0 km - Savar Cantonment / Padatik Gate curve
    { x: 1995, z: 585 }, // 16.5 km - Bishmile JU Lake S-bend
    { x: 2135, z: 765 }, // 17.8 km - C&B / Dairy Farm curve
    { x: 2295, z: 855 }, // 19.0 km - BPATC Gate / Radio Colony bend
    { x: 2415, z: 1055 }, // 20.8 km - Shimultola / Savar Bazar
    { x: 2455, z: 1245 }, // 22.4 km - Pakiza / Savar Thana Stand
    { x: 2585, z: 1405 }, // 23.8 km - Genda / Ulail curve
    { x: 2715, z: 1475 }, // 25.0 km - Karnatali & Bank Town Bridge S-curve
    { x: 2885, z: 1645 }, // 26.2 km - Fulbaria / Lalon CNG
    { x: 3065, z: 1615 }, // 27.4 km - Hemayetpur R504 bend
    { x: 3255, z: 1735 }, // 28.4 km - Jadurchor Bridge & Boliarpur
    { x: 3425, z: 1825 }, // 29.5 km - Aminbazar Warehouse & Bridge curve
    { x: 3535, z: 1985 }, // 30.2 km - Gabtoli Bus Terminal bend
    { x: 3630, z: 2135 }, // 30.8 km - Technical Bus Stand curve onto Mirpur Rd
    { x: 3615, z: 2315 }, // 31.4 km - Kallyanpur / Shyamoli Square S-curve
    { x: 3670, z: 2475 }, // 32.0 km - Asad Gate 3-way fork
  ] as Vec2[]
).map(scalePt);

const ASAD_GATE = SHARED_WAYPOINTS[SHARED_WAYPOINTS.length - 1];
export const GULISTAN_PT: Vec2 = scalePt({ x: 4235, z: 3115 });

// Route 1: Lake Rd → Crescent Lake → Bijoy Sarani → Tejgaon → Mouchak → Malibagh → Rajarbagh → Gulistan
export const BRANCH_BIJOY_WAYPOINTS: Vec2[] = [
  ASAD_GATE,
  ...(
    [
      { x: 3775, z: 2445 }, // Lake Road turn at Ganabhaban
      { x: 3925, z: 2465 }, // Crescent Lake & Parliament Lake
      { x: 4085, z: 2525 }, // Bijoy Sarani Mor (RED jam)
      { x: 4225, z: 2610 }, // Tejgaon / Dhaka Elevated Expy
      { x: 4325, z: 2740 }, // Love Rd / Dhaka Polytechnic
      { x: 4365, z: 2890 }, // Mouchak Moghbazar Flyover
      { x: 4345, z: 3035 }, // Malibagh / Rajarbagh Signal
      { x: 4295, z: 3115 }, // Fokirapol / Baitul Mukarram / Stadium
    ] as Vec2[]
  ).map(scalePt),
  GULISTAN_PT,
];

// Route 2: Manik Mia Ave → Farmgate → Karwan Bazar → Banglamotor → Shahbagh → Paltan → Gulistan
export const BRANCH_FARMGATE_WAYPOINTS: Vec2[] = [
  ASAD_GATE,
  ...(
    [
      { x: 3755, z: 2560 }, // Aarong Lalmatia / Manik Mia Ave
      { x: 3865, z: 2630 }, // Khamar Bari Goal Chottor
      { x: 3945, z: 2725 }, // Farmgate Metro & Overbridge
      { x: 4000, z: 2835 }, // Karwan Bazar / SAARC Fountain
      { x: 4050, z: 2925 }, // Banglamotor (RED jam)
      { x: 4095, z: 3010 }, // Shahbagh Metro
      { x: 4160, z: 3065 }, // Motsho Bhaban / Ramna Park
      { x: 4215, z: 3080 }, // Paltan / Secretariat / Baitul Mukarram
    ] as Vec2[]
  ).map(scalePt),
  GULISTAN_PT,
];

// Route 3: Farmgate → Banglamotor → Minto Rd → Hare Rd → Kakrail → High Court → Bango Bazar → Gulistan
export const BRANCH_MINTO_WAYPOINTS: Vec2[] = [
  ASAD_GATE,
  ...(
    [
      { x: 3730, z: 2595 }, // Manik Mia lower bend
      { x: 3830, z: 2700 }, // Farmgate / Indira Rd
      { x: 3915, z: 2825 }, // Karwan Bazar West
      { x: 3985, z: 2935 }, // Banglamotor InterContinental
      { x: 4065, z: 2955 }, // Minto Rd → State Guest House Jamuna
      { x: 4135, z: 2990 }, // Hare Rd / Kakrail Mashjid
      { x: 4140, z: 3085 }, // Supreme Court / Kadam Foara
      { x: 4165, z: 3175 }, // College Rd / Bango Bazar
      { x: 4220, z: 3170 }, // Dhaka Trade Center / Gulistan Rd
    ] as Vec2[]
  ).map(scalePt),
  GULISTAN_PT,
];

export const BRANCH_WAYPOINTS: Record<DhakaRouteId, Vec2[]> = {
  bijoy_sarani: BRANCH_BIJOY_WAYPOINTS,
  farmgate_shahbagh: BRANCH_FARMGATE_WAYPOINTS,
  minto_kakrail: BRANCH_MINTO_WAYPOINTS,
};

// All 51 unique bus stops (32 shared + 7 Route 1 + 7 Route 2 + 4 Route 3 + 1 Gulistan Bus Stop)
export const ALL_STOPS: StopDef[] = [
  // Shared corridor: Dhulivita → Asad Gate (32 stops)
  {
    id: 'dhulivita',
    name: 'Dhulivita Bus Stop',
    shortName: 'Dhulivita',
    calloutName: 'ঢুলিভিটা',
    km: 0.0,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    hasStudent: ['afaz_boy', 'afaz_girl'],
    passengerDemand: 10,
  },
  {
    id: 'dhamrai_thana',
    name: 'ধামরাই থানা স্ট্যান্ড',
    shortName: 'ধামরাই থানা',
    calloutName: 'ধামরাই থানা স্ট্যান্ড',
    km: 1.0,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    hasStudent: [
      'dhamrai_college_boy',
      'dhamrai_college_girl',
      'hardinge_boy',
      'hardinge_girl',
      'afaz_boy',
      'afaz_girl',
    ],
    passengerDemand: 11,
  },
  {
    id: 'islampur',
    name: 'Islampur Bus Stop',
    shortName: 'Islampur',
    calloutName: 'ইসলামপুর',
    km: 2.9,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    hasStudent: ['madrasa'],
    passengerDemand: 9,
  },
  {
    id: 'nayarhat',
    name: 'Nayarhat Bazar',
    shortName: 'Nayarhat',
    calloutName: 'নয়ারহাট',
    km: 4.5,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    passengerDemand: 7,
  },
  {
    id: 'kohinur_niter',
    name: 'Kohinur Gate Bus Stop (NITER)',
    shortName: 'NITER',
    calloutName: 'কোহিনুর গেইট',
    km: 6.1,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 5,
  },
  {
    id: 'beltola',
    name: 'Beltola bus stand',
    shortName: 'Beltola',
    calloutName: 'বেলতলা',
    km: 7.4,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 5,
  },
  {
    id: 'baishmile',
    name: 'বাইশমাইল বাসস্ট্যান্ড',
    shortName: 'বাইশমাইল',
    calloutName: 'বাইশমাইল',
    km: 8.8,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    hasStudent: ['mirza_golam'],
    passengerDemand: 9,
  },
  {
    id: 'ansar_camp',
    name: 'Ansar Camp',
    shortName: 'Ansar Camp',
    calloutName: 'আনসার ক্যাম্প',
    km: 10.0,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 4,
  },
  {
    id: 'niribili',
    name: 'নিরিবিলি বাসস্ট্যান্ড',
    shortName: 'নিরিবিলি',
    calloutName: 'নিরিবিলি',
    km: 11.2,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 5,
  },
  {
    id: 'smritishoudho',
    name: "National Martyrs' Monument",
    shortName: 'স্মৃতিসৌধ',
    calloutName: 'স্মৃতিসৌধ',
    km: 12.6,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    passengerDemand: 7,
  },
  {
    id: 'nabinagar',
    name: 'Nabinagar Bus Stand',
    shortName: 'Nabinagar',
    calloutName: 'নবীনগর',
    km: 13.6,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    hasStudent: ['nabinagar_student'],
    passengerDemand: 12,
  },
  {
    id: 'padatik_gate',
    name: 'পদাতিক গেইট',
    shortName: 'পদাতিক গেইট',
    calloutName: 'পদাতিক গেইট',
    km: 14.9,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    passengerDemand: 6,
  },
  {
    id: 'bishmile_ju',
    name: 'বিশমাইল বাস স্টেশন (JU)',
    shortName: 'বিশমাইল',
    calloutName: 'বিশমাইল',
    km: 16.3,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    passengerDemand: 8,
  },
  {
    id: 'cb_stop',
    name: 'C&B Stop',
    shortName: 'C&B',
    calloutName: 'সি এন্ড বি',
    km: 17.6,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 5,
  },
  {
    id: 'bpatc_gate',
    name: 'BPATC Gate',
    shortName: 'BPATC Gate',
    calloutName: 'বিপিএটিসি',
    km: 18.7,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 4,
  },
  {
    id: 'radio_colony',
    name: 'Radio Colony',
    shortName: 'Radio Colony',
    calloutName: 'রেডিও কলোনি',
    km: 19.6,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 6,
  },
  {
    id: 'shimultola',
    name: 'Shimultola Bus Stop',
    shortName: 'Shimultola',
    calloutName: 'শিমুলতলা',
    km: 20.5,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 6,
  },
  {
    id: 'savar_bazar',
    name: 'Savar Bus Stand',
    shortName: 'Savar',
    calloutName: 'সাভার',
    km: 21.3,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    hasStudent: ['savar_student'],
    passengerDemand: 12,
  },
  {
    id: 'savar_notun_bazar',
    name: 'সাভার নতুন বাজার বাসস্ট্যান্ড',
    shortName: 'Pakiza',
    calloutName: 'পাকিজা',
    km: 22.1,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 5,
  },
  {
    id: 'savar_thana',
    name: 'Savar Thana Stand',
    shortName: 'Savar Thana',
    calloutName: 'সাভার থানা স্ট্যান্ড',
    km: 22.8,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 6,
  },
  {
    id: 'genda',
    name: 'Genda Bazar',
    shortName: 'Genda',
    calloutName: 'গেন্ডা',
    km: 23.6,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 6,
  },
  {
    id: 'ulail',
    name: 'Ulail',
    shortName: 'Ulail',
    calloutName: 'উলাইল',
    km: 24.4,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 4,
  },
  {
    id: 'fulbaria_savar',
    name: 'ফুলবাড়িয়া বাসস্ট্যান্ড',
    shortName: 'ফুলবাড়িয়া',
    calloutName: 'ফুলবাড়িয়া',
    km: 25.3,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    passengerDemand: 6,
  },
  {
    id: 'hemayetpur',
    name: 'Hemayetpur Bus Stand',
    shortName: 'Hemayetpur',
    calloutName: 'হেমায়েতপুর',
    km: 26.4,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    passengerDemand: 10,
  },
  {
    id: 'jadurchor',
    name: 'জাদুরচর',
    shortName: 'জাদুরচর',
    calloutName: 'জাদুরচর',
    km: 27.4,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 4,
  },
  {
    id: 'boliarpur',
    name: 'Boliarpur Bus Stand',
    shortName: 'Boliarpur',
    calloutName: 'বলিয়ারপুর',
    km: 28.2,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 5,
  },
  {
    id: 'aminbazar',
    name: 'Aminbazar',
    shortName: 'Aminbazar',
    calloutName: 'আমিনবাজার',
    km: 29.2,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    passengerDemand: 8,
  },
  {
    id: 'gabtoli',
    name: 'Gabtoli Bus Stand',
    shortName: 'Gabtoli',
    calloutName: 'গাবতলী',
    km: 30.0,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    passengerDemand: 12,
  },
  {
    id: 'technical',
    name: 'Technical Bus Stand',
    shortName: 'Technical',
    calloutName: 'টেকনিক্যাল',
    km: 30.6,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    passengerDemand: 8,
  },
  {
    id: 'kallyanpur',
    name: 'Kallyanpur',
    shortName: 'Kallyanpur',
    calloutName: 'কল্যাণপুর',
    km: 31.1,
    branch: 'shared',
    side: 'both',
    isMajor: false,
    passengerDemand: 6,
  },
  {
    id: 'shyamoli',
    name: 'Shyamoli Square',
    shortName: 'Shyamoli',
    calloutName: 'শ্যামলী',
    km: 31.5,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    passengerDemand: 8,
  },
  {
    id: 'asad_gate',
    name: 'Asad Gate',
    shortName: 'Asad Gate',
    calloutName: 'আসাদ গেট',
    km: 32.0,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    passengerDemand: 9,
  },

  // Route 1 unique (7 stops)
  {
    id: 'bijoy_sarani',
    name: 'Bijoy Sarani Mor',
    shortName: 'Bijoy Sarani',
    calloutName: 'বিজয় সরণি',
    km: 33.7,
    branch: 'bijoy_sarani',
    side: 'both',
    isMajor: true,
    passengerDemand: 8,
  },
  {
    id: 'tejgaon',
    name: 'Tejgaon (Dhaka Polytechnic)',
    shortName: 'Tejgaon',
    calloutName: 'তেজগাঁও',
    km: 34.9,
    branch: 'bijoy_sarani',
    side: 'both',
    isMajor: false,
    passengerDemand: 6,
  },
  {
    id: 'moghbazar',
    name: 'Moghbazar',
    shortName: 'Moghbazar',
    calloutName: 'মগবাজার',
    km: 36.1,
    branch: 'bijoy_sarani',
    side: 'both',
    isMajor: true,
    passengerDemand: 8,
  },
  {
    id: 'mouchak',
    name: 'Mouchak Market',
    shortName: 'Mouchak',
    calloutName: 'মৌচাক',
    km: 36.9,
    branch: 'bijoy_sarani',
    side: 'both',
    isMajor: false,
    passengerDemand: 7,
  },
  {
    id: 'malibagh',
    name: 'Malibagh',
    shortName: 'Malibagh',
    calloutName: 'মালিবাগ',
    km: 37.6,
    branch: 'bijoy_sarani',
    side: 'both',
    isMajor: false,
    passengerDemand: 6,
  },
  {
    id: 'rajarbagh',
    name: 'Rajarbagh Signal',
    shortName: 'Rajarbagh',
    calloutName: 'রাজারবাগ',
    km: 38.4,
    branch: 'bijoy_sarani',
    side: 'both',
    isMajor: false,
    passengerDemand: 6,
  },
  {
    id: 'fokirapol',
    name: 'Fokirapol',
    shortName: 'Fokirapol',
    calloutName: 'ফকিরাপুল',
    km: 39.2,
    branch: 'bijoy_sarani',
    side: 'both',
    isMajor: true,
    passengerDemand: 7,
  },

  // Route 2 unique (7 stops)
  {
    id: 'khamar_bari',
    name: 'Khamar Bari Goal Chottor',
    shortName: 'Khamar Bari',
    calloutName: 'খামারবাড়ি',
    km: 33.1,
    branch: 'farmgate_shahbagh',
    side: 'both',
    isMajor: false,
    passengerDemand: 6,
  },
  {
    id: 'farmgate',
    name: 'Farmgate',
    shortName: 'Farmgate',
    calloutName: 'ফার্মগেট',
    km: 34.1,
    branch: 'farmgate_shahbagh',
    side: 'both',
    isMajor: true,
    passengerDemand: 12,
  },
  {
    id: 'karwan_bazar',
    name: 'Karwan Bazar',
    shortName: 'Karwan Bazar',
    calloutName: 'কারওয়ান বাজার',
    km: 35.1,
    branch: 'farmgate_shahbagh',
    side: 'both',
    isMajor: true,
    passengerDemand: 9,
  },
  {
    id: 'banglamotor',
    name: 'Banglamotor',
    shortName: 'Banglamotor',
    calloutName: 'বাংলামোটর',
    km: 36.1,
    branch: 'farmgate_shahbagh',
    side: 'both',
    isMajor: true,
    passengerDemand: 7,
  },
  {
    id: 'shahbagh',
    name: 'Shahbagh',
    shortName: 'Shahbagh',
    calloutName: 'শাহবাগ',
    km: 37.2,
    branch: 'farmgate_shahbagh',
    side: 'both',
    isMajor: true,
    passengerDemand: 10,
  },
  {
    id: 'motsho_bhaban',
    name: 'Motsho Bhaban',
    shortName: 'Motsho Bhaban',
    calloutName: 'মৎস্য ভবন',
    km: 38.2,
    branch: 'farmgate_shahbagh',
    side: 'both',
    isMajor: false,
    passengerDemand: 6,
  },
  {
    id: 'paltan',
    name: 'Paltan (Baitul Mukarram)',
    shortName: 'Paltan',
    calloutName: 'পল্টন',
    km: 39.2,
    branch: 'farmgate_shahbagh',
    side: 'both',
    isMajor: true,
    passengerDemand: 9,
  },

  // Route 3 unique (4 stops)
  {
    id: 'kakrail',
    name: 'Kakrail',
    shortName: 'Kakrail',
    calloutName: 'কাকরাইল',
    km: 36.5,
    branch: 'minto_kakrail',
    side: 'both',
    isMajor: true,
    passengerDemand: 7,
  },
  {
    id: 'high_court',
    name: 'High Court (Kadam Foara)',
    shortName: 'High Court',
    calloutName: 'হাইকোর্ট',
    km: 37.5,
    branch: 'minto_kakrail',
    side: 'both',
    isMajor: true,
    passengerDemand: 6,
  },
  {
    id: 'bango_bazar',
    name: 'Bango Bazar',
    shortName: 'Bango Bazar',
    calloutName: 'বঙ্গবাজার',
    km: 38.4,
    branch: 'minto_kakrail',
    side: 'both',
    isMajor: true,
    passengerDemand: 8,
  },
  {
    id: 'dhaka_trade_center',
    name: 'Dhaka Trade Center (Fulbaria)',
    shortName: 'Fulbaria',
    calloutName: 'ফুলবাড়িয়া ট্রেড সেন্টার',
    km: 39.3,
    branch: 'minto_kakrail',
    side: 'both',
    isMajor: false,
    passengerDemand: 7,
  },

  // Common destination stop (1 stop => total unique = 32 + 7 + 7 + 4 + 1 = 51!)
  {
    id: 'gulistan',
    name: 'Gulistan Bus Stop',
    shortName: 'Gulistan',
    calloutName: 'গুলিস্তান',
    km: TOTAL_CORRIDOR_KM,
    branch: 'shared',
    side: 'both',
    isMajor: true,
    passengerDemand: 14,
  },
];

// All 7 corridor bridges with proper river piers, girders & arch railings
export const BRIDGES: BridgeDef[] = [
  { id: 'islampur_bridge', name: 'ইসলামপুর বংশী নদী সেতু', branch: 'shared', kmStart: 3.25, kmEnd: 3.95, height: 5.2 },
  { id: 'karnatali_bridge', name: 'কর্ণতলী সেতু', branch: 'shared', kmStart: 24.5, kmEnd: 25.0, height: 4.8, hasRoundRamp: true },
  { id: 'bank_town_bridge', name: 'ব্যাংক টাউন সেতু', branch: 'shared', kmStart: 25.05, kmEnd: 25.35, height: 4.0 },
  { id: 'jadurchor_bridge', name: 'জাদুরচর সেতু', branch: 'shared', kmStart: 27.18, kmEnd: 27.54, height: 3.8 },
  { id: 'belapur_bridge', name: 'বেলাপুর ব্রিজ', branch: 'shared', kmStart: 28.42, kmEnd: 28.68, height: 3.0 },
  { id: 'aminbazar_bridge', name: 'আমিনবাজার সেতু (তুরাগ নদী)', branch: 'shared', kmStart: 29.4, kmEnd: 29.92, height: 5.6 },
  { id: 'crescent_lake_bridge', name: 'ক্রিসেন্ট লেক ব্রিজ', branch: 'bijoy_sarani', kmStart: 32.82, kmEnd: 33.18, height: 2.8, isLake: true },
];

export interface TrafficSignalDef {
  id: string;
  name: string;
  branch: RouteBranch;
  km: number;
  offsetSec: number;
}

// Major Dhaka & N5 intersections with working 3-light signal + traffic police box!
export const TRAFFIC_SIGNALS: TrafficSignalDef[] = [
  { id: 'sig_dhamrai', name: 'ধামরাই থানা মোড়', branch: 'shared', km: 1.05, offsetSec: 0 },
  { id: 'sig_nabinagar', name: 'নবীনগর মোড়', branch: 'shared', km: 13.62, offsetSec: 7 },
  { id: 'sig_savar', name: 'সাভার বাসস্ট্যান্ড', branch: 'shared', km: 21.32, offsetSec: 14 },
  { id: 'sig_hemayetpur', name: 'হেমায়েতপুর R504', branch: 'shared', km: 26.42, offsetSec: 4 },
  { id: 'sig_gabtoli', name: 'গাবতলী / টেকনিক্যাল', branch: 'shared', km: 30.15, offsetSec: 11 },
  { id: 'sig_asad_gate', name: 'আসাদ গেট মোড়', branch: 'shared', km: 31.92, offsetSec: 18 },
  { id: 'sig_bijoy', name: 'বিজয় সরণি সিগন্যাল', branch: 'bijoy_sarani', km: 33.72, offsetSec: 3 },
  { id: 'sig_farmgate', name: 'ফার্মগেট সিগন্যাল', branch: 'farmgate_shahbagh', km: 34.12, offsetSec: 9 },
  { id: 'sig_banglamotor', name: 'বাংলামোটর সিগন্যাল', branch: 'farmgate_shahbagh', km: 36.12, offsetSec: 15 },
  { id: 'sig_kakrail', name: 'কাকরাইল সিগন্যাল', branch: 'minto_kakrail', km: 36.52, offsetSec: 6 },
  { id: 'sig_gulistan', name: 'গুলিস্তান জিরো পয়েন্ট', branch: 'shared', km: 39.55, offsetSec: 12 },
];

// Foot overbridges, traffic overbridges, flyovers, elevated expressway, metro viaducts
export const OVERBRIDGES: OverbridgeDef[] = [
  { id: 'ob_dhulivita', name: 'Dhulivita Foot Over Bridge', branch: 'shared', km: 0.15, style: 'foot' },
  { id: 'ob_smritishoudho', name: 'স্মৃতিসৌধ ফুট ওভারব্রিজ', branch: 'shared', km: 12.85, style: 'foot' },
  { id: 'ob_nabinagar_fly', name: 'R505 Nabinagar Flyover', branch: 'shared', km: 13.5, style: 'flyover', lengthKm: 0.5 },
  { id: 'ob_nabinagar', name: 'নবীনগর ফুট ওভারব্রিজ', branch: 'shared', km: 13.9, style: 'foot' },
  { id: 'ob_bishmail', name: 'Bishmail Foot Overbridge', branch: 'shared', km: 16.55, style: 'foot' },
  { id: 'ob_ju_traffic', name: 'Traffic Overbridge', branch: 'shared', km: 16.85, style: 'traffic' },
  { id: 'ob_cb', name: 'C&B Overbridge', branch: 'shared', km: 17.8, style: 'foot' },
  { id: 'ob_radio', name: 'Radio Colony Overbridge', branch: 'shared', km: 19.75, style: 'foot' },
  { id: 'ob_shimultola', name: 'Shimultola Over Bridge', branch: 'shared', km: 20.68, style: 'foot' },
  { id: 'ob_srabon', name: 'Shahid Srabon Gazi Foot Over Bridge', branch: 'shared', km: 21.12, style: 'foot' },
  { id: 'ob_savar', name: 'Savar Over Bridge', branch: 'shared', km: 21.48, style: 'foot' },
  { id: 'ob_genda', name: 'Genda Bazar Over Bridge', branch: 'shared', km: 23.8, style: 'foot' },
  { id: 'ob_hemayetpur1', name: 'Hemayetpur Foot Over Bridge', branch: 'shared', km: 26.25, style: 'foot' },
  { id: 'ob_hemayetpur2', name: 'Hemayetpur Over Bridge', branch: 'shared', km: 26.62, style: 'foot' },
  { id: 'ob_aminbazar', name: 'Amin Bazar Over Bridge', branch: 'shared', km: 29.18, style: 'foot' },
  { id: 'ob_elevated', name: 'Dhaka Elevated Expy', branch: 'bijoy_sarani', km: 34.4, style: 'elevated', lengthKm: 0.4 },
  { id: 'ob_wakunder', name: 'Wakunder Flyover', branch: 'bijoy_sarani', km: 34.85, style: 'flyover', lengthKm: 0.55 },
  { id: 'ob_mouchak', name: 'Mouchak Moghbazar Flyover', branch: 'bijoy_sarani', km: 36.2, style: 'flyover', lengthKm: 1.4 },
  { id: 'ob_farmgate_metro', name: 'Farmgate Metro Rail', branch: 'farmgate_shahbagh', km: 34.1, style: 'metro', lengthKm: 3.1 },
  { id: 'ob_farmgate_fob', name: 'Farmgate Foot Over Bridge', branch: 'farmgate_shahbagh', km: 34.25, style: 'foot' },
  { id: 'ob_mosjid_ob', name: 'Mosjid over Bridge', branch: 'farmgate_shahbagh', km: 34.9, style: 'foot' },
  { id: 'ob_motsho', name: 'Motsho Bhaban Foot Over Bridge', branch: 'farmgate_shahbagh', km: 38.35, style: 'foot' },
];

// All CNG / LPG / Diesel filling stations observed in Videos 1–12
export const PUMPS: PumpDef[] = [
  { id: 'p_nan', name: 'NAN CNG Refueling Station', branch: 'shared', km: 0.55, side: 'left', fuelTypes: ['CNG'] },
  { id: 'p_f2f', name: 'F2F CNG Filling Station', branch: 'shared', km: 1.85, side: 'left', fuelTypes: ['CNG', 'ডিজেল'] },
  { id: 'p_khanik', name: 'Khanik Filling Station', branch: 'shared', km: 6.25, side: 'right', fuelTypes: ['CNG', 'ডিজেল'] },
  { id: 'p_bashundhara', name: 'Bashundhara CNG Station', branch: 'shared', km: 7.95, side: 'right', fuelTypes: ['CNG', 'LPG'], hasWash: true },
  { id: 'p_nabinagar', name: 'Nabinagar CNG Refueling & Filling', branch: 'shared', km: 13.4, side: 'left', fuelTypes: ['CNG', 'ডিজেল'], hasWash: true },
  { id: 'p_sahara', name: 'Sahara CNG & Filling Station', branch: 'shared', km: 19.45, side: 'right', fuelTypes: ['CNG', 'ডিজেল'], hasWash: true },
  { id: 'p_afzal', name: 'Afzal Brothers Filling Station', branch: 'shared', km: 22.95, side: 'left', fuelTypes: ['CNG', 'ডিজেল'] },
  { id: 'p_energy_plus', name: 'Energy Plus Ltd. CNG & LPG', branch: 'shared', km: 23.35, side: 'left', fuelTypes: ['CNG', 'LPG'] },
  { id: 'p_taholi', name: 'Taholi Filling Station', branch: 'shared', km: 23.65, side: 'right', fuelTypes: ['ডিজেল'] },
  { id: 'p_savar_cng', name: 'Savar CNG Filling Station', branch: 'shared', km: 23.95, side: 'left', fuelTypes: ['CNG'] },
  { id: 'p_syamoli', name: 'Syamoli filling station', branch: 'shared', km: 25.18, side: 'left', fuelTypes: ['CNG', 'ডিজেল'] },
  { id: 'p_lalon', name: 'Lalon CNG & Filling Station', branch: 'shared', km: 25.75, side: 'right', fuelTypes: ['CNG', 'ডিজেল'], hasWash: true },
  { id: 'p_mollah', name: 'Mollah CNG & Filling Station', branch: 'shared', km: 26.2, side: 'left', fuelTypes: ['CNG', 'ডিজেল'] },
  { id: 'p_nasim', name: 'M/S Nasim Filling Station', branch: 'shared', km: 26.95, side: 'right', fuelTypes: ['ডিজেল'] },
  { id: 'p_kofiluddin', name: 'Kofiluddin Filling Station', branch: 'shared', km: 27.3, side: 'right', fuelTypes: ['CNG', 'ডিজেল'] },
  { id: 'p_sn_cng', name: 'SN CNG and LPG Filling Station', branch: 'shared', km: 28.55, side: 'left', fuelTypes: ['CNG', 'LPG'] },
  { id: 'p_bondhon', name: 'Bondhon Filling Station', branch: 'shared', km: 28.85, side: 'left', fuelTypes: ['ডিজেল'] },
  { id: 'p_cvi', name: 'Cvi Refueling Station', branch: 'shared', km: 28.98, side: 'left', fuelTypes: ['CNG'] },
  { id: 'p_momtaz', name: 'Momtaz Filling Station', branch: 'shared', km: 29.15, side: 'left', fuelTypes: ['CNG', 'ডিজেল'] },
  { id: 'p_hk', name: 'HK Filling Station & service center', branch: 'shared', km: 29.28, side: 'right', fuelTypes: ['CNG', 'ডিজেল'], hasWash: true },
  { id: 'p_chistia', name: 'Chistia Filling Station', branch: 'shared', km: 29.42, side: 'right', fuelTypes: ['CNG'] },
  { id: 'p_noor', name: 'Noor Diesel Pump', branch: 'shared', km: 29.92, side: 'left', fuelTypes: ['ডিজেল'] },
  { id: 'p_jamuna', name: 'JamuNa CNG & LPG Station', branch: 'shared', km: 30.35, side: 'right', fuelTypes: ['CNG', 'LPG'] },
  { id: 'p_shahnaz', name: 'Shahnaz Filling Station', branch: 'shared', km: 30.48, side: 'right', fuelTypes: ['CNG', 'ডিজেল'] },
  { id: 'p_allinone', name: 'All in One CNG Filling Station', branch: 'bijoy_sarani', km: 35.4, side: 'left', fuelTypes: ['CNG'] },
  { id: 'p_aku', name: 'Aku CNG Filling Station', branch: 'bijoy_sarani', km: 35.8, side: 'right', fuelTypes: ['CNG'] },
  { id: 'p_kalerbagh', name: 'Kalerbagh Service Station', branch: 'bijoy_sarani', km: 37.9, side: 'right', fuelTypes: ['ডিজেল'], hasWash: true },
  { id: 'p_meghna', name: 'Meghna Model Service Center', branch: 'farmgate_shahbagh', km: 36.65, side: 'right', fuelTypes: ['ডিজেল'], hasWash: true },
];

// Dedicated Car Wash / Bus Wash points
export const WASH_POINTS: WashDef[] = [
  { id: 'w_ar_auto', name: 'AR অটো মোবাইল সার্ভিসিং', branch: 'shared', km: 25.95, side: 'left', price: 200 },
  { id: 'w_kala_bazar', name: 'কালা বাজার Car wash', branch: 'shared', km: 26.08, side: 'left', price: 200 },
  { id: 'w_dhulivita_garage', name: 'Dhulivita বাস ওয়াশ ও সার্ভিস', branch: 'shared', km: 0.35, side: 'left', price: 180 },
  { id: 'w_savar_wash', name: 'Garir Garage & Wash', branch: 'shared', km: 19.35, side: 'right', price: 220 },
  { id: 'w_amin_wash', name: 'Shaifee Servicing & Wash', branch: 'shared', km: 29.08, side: 'right', price: 220 },
  { id: 'w_gulistan_wash', name: 'Fulbaria বাস ওয়াশ পয়েন্ট', branch: 'shared', km: 39.82, side: 'left', price: 250 },
];

// Connecting side roads branching off the main corridor
export const SIDE_ROADS: SideRoadDef[] = [
  { id: 'sr_college', name: 'College Rd', branch: 'shared', km: 1.15, side: 'left', width: 10 },
  { id: 'sr_salauddin', name: 'Salauddin Mahmud Rd', branch: 'shared', km: 1.45, side: 'right', width: 9 },
  { id: 'sr_kaliagar', name: 'Kaliagar Rd', branch: 'shared', km: 2.0, side: 'left', width: 10 },
  { id: 'sr_harirampur', name: 'Dhamrai–Harirampur Rd', branch: 'shared', km: 2.35, side: 'right', width: 12 },
  { id: 'sr_mojibur', name: 'Mojibur Rahman Rd', branch: 'shared', km: 11.1, side: 'left', width: 9 },
  { id: 'sr_r505', name: 'R505 (বাইপাইল-আশুলিয়া)', branch: 'shared', km: 13.55, side: 'left', width: 16, angleOffset: -0.35 },
  { id: 'sr_gokulnagar', name: 'Gokulnagar Road', branch: 'shared', km: 16.05, side: 'right', width: 10 },
  { id: 'sr_crp', name: 'CRP Rd', branch: 'shared', km: 20.25, side: 'left', width: 10 },
  { id: 'sr_sharanika', name: 'Sharanika Rd', branch: 'shared', km: 20.4, side: 'right', width: 9 },
  { id: 'sr_rajashon', name: 'Rajashon Rd', branch: 'shared', km: 21.6, side: 'left', width: 10 },
  { id: 'sr_thana', name: 'Thana Rd', branch: 'shared', km: 22.9, side: 'right', width: 10 },
  { id: 'sr_pourosova', name: 'Pourosova Rd', branch: 'shared', km: 23.5, side: 'right', width: 10 },
  { id: 'sr_banktown', name: 'Bank Town Rd', branch: 'shared', km: 24.98, side: 'right', width: 11 },
  { id: 'sr_r504', name: 'R504 (সিংগাইর রোড)', branch: 'shared', km: 26.45, side: 'right', width: 15, angleOffset: 0.3 },
  { id: 'sr_boliarpur', name: 'Boliarpur Rd', branch: 'shared', km: 28.25, side: 'left', width: 9 },
  { id: 'sr_z5069', name: 'Z5069 (ভাকুর্তা রোড)', branch: 'shared', km: 29.05, side: 'right', width: 12 },
  { id: 'sr_sadarghat', name: 'Sadarghat - Gabtoli Rd', branch: 'shared', km: 29.88, side: 'both', width: 14 },
  { id: 'sr_hbri', name: 'HBRI Rd', branch: 'shared', km: 30.65, side: 'left', width: 10 },
  { id: 'sr_ring', name: 'Ring Rd', branch: 'shared', km: 31.48, side: 'right', width: 13 },
  { id: 'sr_humayun', name: 'Humayun Rd', branch: 'shared', km: 31.72, side: 'right', width: 9 },
  { id: 'sr_aurangajeb', name: 'Aurangajeb Rd', branch: 'shared', km: 31.95, side: 'right', width: 9 },
  { id: 'sr_tejkunipara', name: 'Tejkunipara Rd', branch: 'bijoy_sarani', km: 34.0, side: 'both', width: 10 },
  { id: 'sr_love', name: 'Love Rd', branch: 'bijoy_sarani', km: 34.95, side: 'left', width: 11 },
  { id: 'sr_dit', name: 'DIT Rd', branch: 'bijoy_sarani', km: 37.55, side: 'both', width: 13 },
  { id: 'sr_shantinagar', name: 'Shantinagar Rd', branch: 'bijoy_sarani', km: 38.7, side: 'right', width: 11 },
  { id: 'sr_indira', name: 'Indira Rd', branch: 'farmgate_shahbagh', km: 34.0, side: 'right', width: 10 },
  { id: 'sr_green', name: 'Green Rd', branch: 'farmgate_shahbagh', km: 34.35, side: 'right', width: 10 },
  { id: 'sr_link', name: 'Link Rd / Eskaton', branch: 'farmgate_shahbagh', km: 36.15, side: 'both', width: 12 },
  { id: 'sr_bailey', name: 'Bailey Rd', branch: 'minto_kakrail', km: 36.2, side: 'left', width: 11 },
  { id: 'sr_north_south', name: 'North South Rd', branch: 'minto_kakrail', km: 39.4, side: 'right', width: 13 },
  // Extra connecting side avenues for a richer road network
  { id: 'sr_kalamatia', name: 'কালামপুর লিংক রোড', branch: 'shared', km: 0.48, side: 'right', width: 12 },
  { id: 'sr_nayarhat_link', name: 'নয়ারহাট বাজার রোড', branch: 'shared', km: 4.55, side: 'both', width: 11 },
  { id: 'sr_ashulia_extra', name: 'বাইপাইল বাইপাস লিংক', branch: 'shared', km: 13.78, side: 'left', width: 14, angleOffset: 0.25 },
  { id: 'sr_ju_main', name: 'জাহাঙ্গীরনগর বিশ্ববিদ্যালয় রোড', branch: 'shared', km: 16.4, side: 'left', width: 13 },
  { id: 'sr_savar_bypass', name: 'সাভার ক্যান্টনমেন্ট লিংক', branch: 'shared', km: 18.85, side: 'both', width: 12 },
  { id: 'sr_genda_cross', name: 'গেন্ডা ক্রস রোড', branch: 'shared', km: 23.8, side: 'both', width: 11 },
  { id: 'sr_mirpur_1', name: 'মিরপুর ১ লিংক রোড', branch: 'shared', km: 30.85, side: 'left', width: 14 },
  { id: 'sr_dhanmondi27', name: 'ধানমন্ডি ২৭ রোড', branch: 'shared', km: 31.85, side: 'right', width: 13 },
  { id: 'sr_gulistan_east', name: 'মতিঝিল – শাপলা চত্বর রোড', branch: 'shared', km: 39.68, side: 'left', width: 14 },
  { id: 'sr_gulistan_west', name: 'সদরঘাট – ফুলবাড়িয়া রোড', branch: 'shared', km: 39.75, side: 'right', width: 14 },
];

// Real traffic jam zones observed from Google Maps orange/red lines
export const JAM_ZONES: JamZoneDef[] = [
  { id: 'j_nabinagar', name: 'Nabinagar Junction', branch: 'shared', kmStart: 13.3, kmEnd: 13.9, severity: 'heavy' },
  { id: 'j_hemayetpur', name: 'Hemayetpur R504', branch: 'shared', kmStart: 26.2, kmEnd: 26.65, severity: 'medium' },
  { id: 'j_technical', name: 'Technical / Mirpur Rd', branch: 'shared', kmStart: 30.3, kmEnd: 30.8, severity: 'medium' },
  { id: 'j_asad', name: 'Suhrawardy / Asad Gate', branch: 'shared', kmStart: 31.6, kmEnd: 32.1, severity: 'medium' },
  { id: 'j_bijoy', name: 'Bijoy Sarani Mor', branch: 'bijoy_sarani', kmStart: 33.4, kmEnd: 34.15, severity: 'heavy' },
  { id: 'j_mouchak', name: 'Moghbazar / Mouchak', branch: 'bijoy_sarani', kmStart: 36.0, kmEnd: 37.1, severity: 'medium' },
  { id: 'j_banglamotor', name: 'Banglamotor', branch: 'farmgate_shahbagh', kmStart: 35.8, kmEnd: 36.4, severity: 'heavy' },
  { id: 'j_kakrail', name: 'Kakrail / High Court', branch: 'minto_kakrail', kmStart: 36.3, kmEnd: 37.7, severity: 'heavy' },
  { id: 'j_gulistan', name: 'Gulistan SAARC Foara Mor', branch: 'shared', kmStart: 39.35, kmEnd: 40.0, severity: 'heavy' },
];

// Comprehensive authentic landmarks from Videos 1–12 (exact English/Bengali names preserved!)
export const LANDMARKS: LandmarkDef[] = [
  // Video 1: Dhulivita → Islampur → Nayarhat
  { id: 'l_solarx', name: 'SolarX BD', kind: 'shop_row', branch: 'shared', km: 0.08, side: 'left' },
  { id: 'l_anis_tea', name: 'Anis Tea Point', kind: 'restaurant', branch: 'shared', km: 0.16, side: 'left' },
  { id: 'l_tamim', name: 'TAMIM TYRE & BATTERY SHOP', kind: 'shop_row', branch: 'shared', km: 0.25, side: 'left' },
  { id: 'l_royal_dhamrai', name: 'The Royal Dhamrai Restaurant', kind: 'restaurant', branch: 'shared', km: 0.38, side: 'left' },
  { id: 'l_acme5', name: 'Gate No. 5, The ACME Laboratories', kind: 'factory', branch: 'shared', km: 0.22, side: 'right', color: '#e5e7eb', scale: 1.45 },
  { id: 'l_acme4', name: 'ACME Laboratories LTD (Gate 4)', kind: 'factory', branch: 'shared', km: 0.65, side: 'right', color: '#d6d9df', scale: 1.5 },
  { id: 'l_acme_pond1', name: 'ACME Pond', kind: 'pond', branch: 'shared', km: 0.85, side: 'right' },
  { id: 'l_swopnopuri', name: 'Swopnopuri Model Town', kind: 'apartment', branch: 'shared', km: 0.98, side: 'left' },
  { id: 'l_pizza_don', name: 'PIZZA DON Dhamrai', kind: 'restaurant', branch: 'shared', km: 1.08, side: 'left' },
  { id: 'l_dhamrai_city_mkt', name: 'Dhamrai City Market', kind: 'market', branch: 'shared', km: 1.12, side: 'right' },
  { id: 'l_daksinpara', name: 'Daksinpara Jame Mosque', kind: 'mosque', branch: 'shared', km: 1.25, side: 'left' },
  { id: 'l_brac', name: 'BRAC Office', kind: 'bank', branch: 'shared', km: 1.45, side: 'left' },
  { id: 'l_dhamrai_poly', name: 'Dhamrai Polytechnic', kind: 'school', branch: 'shared', km: 1.62, side: 'left' },
  { id: 'l_shahin_school', name: 'Shahin Academic School', kind: 'school', branch: 'shared', km: 1.68, side: 'right' },
  { id: 'l_molla_motors', name: 'MOLLA MOTORS', kind: 'showroom', branch: 'shared', km: 1.88, side: 'right' },
  { id: 'l_monno', name: 'মন্নো সিরামিক্স', kind: 'factory', branch: 'shared', km: 2.38, side: 'left', color: '#c4a98e', scale: 1.55 },
  { id: 'l_chayanica', name: 'চয়নিকা হসপিটাল', kind: 'hospital', branch: 'shared', km: 2.52, side: 'right', color: '#f3f4f6', scale: 1.2 },
  { id: 'l_duntex', name: 'DUNTEX KIDS ZONE & GYM', kind: 'factory', branch: 'shared', km: 2.68, side: 'right', color: '#9f2a22' },
  { id: 'l_islampur_mosque', name: 'Islampur Jame Mosque', kind: 'mosque', branch: 'shared', km: 2.86, side: 'left' },
  { id: 'l_islampur_bazar', name: 'ইসলামপুর বাজার', kind: 'market', branch: 'shared', km: 3.05, side: 'left' },
  { id: 'l_shwapno_isl', name: 'Shwapno Islampur', kind: 'market', branch: 'shared', km: 2.88, side: 'right' },
  { id: 'l_bata_isl', name: 'Bata Shoe Company', kind: 'showroom', branch: 'shared', km: 2.98, side: 'right' },
  { id: 'l_urban_school', name: 'Urban School And College', kind: 'school', branch: 'shared', km: 3.08, side: 'right' },
  { id: 'l_isl_madrasa', name: 'Jamia Islamia Hafizul Ulum Madrasaha', kind: 'madrasa', branch: 'shared', km: 3.22, side: 'right' },
  { id: 'l_nayarhat_bazar', name: 'Nayarhat Bazar', kind: 'market', branch: 'shared', km: 4.45, side: 'left' },
  { id: 'l_indira_park', name: 'Indira Park', kind: 'park', branch: 'shared', km: 4.65, side: 'left' },
  { id: 'l_nayarhat_school', name: 'Nayarhat Gonobidyapith High School', kind: 'school', branch: 'shared', km: 4.62, side: 'right' },

  // Video 2: NITER → Beltola → Baishmile → RAB Office
  { id: 'l_niter', name: 'Central Field, NITER', kind: 'park', branch: 'shared', km: 5.95, side: 'left' },
  { id: 'l_kohinur_mosque', name: 'Kohinur Gate Bus Stop Masjid', kind: 'mosque', branch: 'shared', km: 6.12, side: 'left' },
  { id: 'l_sterling', name: 'Sterling Denims & Laundry Ltd', kind: 'factory', branch: 'shared', km: 6.65, side: 'right', color: '#8da2b5', scale: 1.45 },
  { id: 'l_salam_motors', name: 'SALAM MOTORS', kind: 'showroom', branch: 'shared', km: 7.35, side: 'right' },
  { id: 'l_kazi_farms', name: 'Kazi Farms Limited', kind: 'factory', branch: 'shared', km: 7.55, side: 'right', color: '#e9d8a6' },
  { id: 'l_east_west', name: 'East West Suiting Mills Ltd', kind: 'factory', branch: 'shared', km: 7.9, side: 'left', color: '#cbd5e1', scale: 1.35 },
  { id: 'l_gonoshasthaya', name: 'Gonoshasthaya Medical College', kind: 'hospital', branch: 'shared', km: 8.35, side: 'left', scale: 1.4 },
  { id: 'l_berger', name: 'Berger Paints Bangladesh Ltd', kind: 'factory', branch: 'shared', km: 8.5, side: 'right', color: '#2563eb' },
  { id: 'l_gono_gate', name: 'Gono Bishwabidyalay Gate', kind: 'school', branch: 'shared', km: 8.85, side: 'left' },
  { id: 'l_mirji_mosque', name: 'মির্জী গোলাম হাফিজ কলেজ জামে মসজিদ', kind: 'mosque', branch: 'shared', km: 9.0, side: 'right' },
  { id: 'l_rab_office', name: 'Nobinagar, Savar, RAB office', kind: 'police', branch: 'shared', km: 9.45, side: 'right' },

  // Video 3–6: Ansar Camp → Niribili → Monument → Nabinagar
  { id: 'l_ansar', name: 'Rahenara Ansar camp', kind: 'army_gate', branch: 'shared', km: 10.05, side: 'left' },
  { id: 'l_ansar_pond', name: 'Ansar Pond', kind: 'pond', branch: 'shared', km: 10.22, side: 'left' },
  { id: 'l_niribili_rest', name: 'Niribili Restaurant & Party Center', kind: 'restaurant', branch: 'shared', km: 10.95, side: 'right' },
  { id: 'l_niribili_great', name: 'This Great: NIRIBILI', kind: 'shop_row', branch: 'shared', km: 11.25, side: 'left' },
  { id: 'l_savar_dohs', name: 'SAVAR DOHS', kind: 'apartment', branch: 'shared', km: 11.9, side: 'left', scale: 1.3 },
  { id: 'l_sena_public', name: 'Sena Public School and College', kind: 'school', branch: 'shared', km: 12.25, side: 'left' },
  { id: 'l_sb_counter', name: 'এস বি লিংক কাউন্টার', kind: 'depot', branch: 'shared', km: 12.05, side: 'right' },
  { id: 'l_monument', name: "National Martyrs' Monument", kind: 'monument', branch: 'shared', km: 12.6, side: 'right', scale: 2.0 },
  { id: 'l_monument_mosque', name: "National Martyrs' Memorial Jame Mosque", kind: 'mosque', branch: 'shared', km: 12.78, side: 'right' },
  { id: 'l_memorial_garden', name: 'National Memorial Garden', kind: 'park', branch: 'shared', km: 13.15, side: 'right' },
  { id: 'l_proyas', name: 'প্রয়াস ফুড ভিলেজ', kind: 'restaurant', branch: 'shared', km: 13.32, side: 'left' },
  { id: 'l_nabinagar_pb', name: 'Nabinagar Traffic Police Box', kind: 'police', branch: 'shared', km: 13.48, side: 'left' },
  { id: 'l_sena_mall', name: 'SENA Shopping Complex', kind: 'market', branch: 'shared', km: 13.78, side: 'left', scale: 1.35 },
  { id: 'l_green_garden', name: 'Hotel Green Garden', kind: 'tower', branch: 'shared', km: 13.75, side: 'right' },

  // Video 6–8: Savar Cantonment (পদাতিক গেইট!) → Bishmile JU → C&B → BPATC → Radio Colony → Shimultola
  { id: 'l_padatik', name: 'পদাতিক গেইট', kind: 'army_gate', branch: 'shared', km: 14.9, side: 'left', scale: 1.45 },
  { id: 'l_savar_golf', name: 'Savar Golf Club', kind: 'park', branch: 'shared', km: 14.7, side: 'right' },
  { id: 'l_cantonment_school', name: 'Savar Cantonment Public School', kind: 'school', branch: 'shared', km: 15.15, side: 'left' },
  { id: 'l_71_mosque', name: '71 Mechanized Brigade Mosque', kind: 'mosque', branch: 'shared', km: 15.32, side: 'left' },
  { id: 'l_sena_shooting', name: 'Savar Sena Shooting Club', kind: 'govt', branch: 'shared', km: 15.38, side: 'right' },
  { id: 'l_plant_nursery', name: 'Plant Nursery', kind: 'nursery', branch: 'shared', km: 15.72, side: 'center' },
  { id: 'l_cmp', name: 'CMP Centre and School', kind: 'army_gate', branch: 'shared', km: 15.78, side: 'right' },
  { id: 'l_ju_lake', name: 'Bishmail Lake / JU Lake 3', kind: 'lake', branch: 'shared', km: 16.3, side: 'left' },
  { id: 'l_20mills', name: '20 mills Jame mosque', kind: 'mosque', branch: 'shared', km: 16.5, side: 'right' },
  { id: 'l_mmh_gate', name: 'Mir Mosharraf Hossain Hall Gate', kind: 'school', branch: 'shared', km: 17.05, side: 'left' },
  { id: 'l_dairy_farm', name: 'Dairy Farm savar', kind: 'park', branch: 'shared', km: 17.35, side: 'left' },
  { id: 'l_cb_masjid', name: 'C&B Masjid', kind: 'mosque', branch: 'shared', km: 17.65, side: 'right' },
  { id: 'l_bpatc_aud', name: 'BPATC Auditorium', kind: 'govt', branch: 'shared', km: 18.45, side: 'left', scale: 1.3 },
  { id: 'l_bpatc_gate', name: 'BPATC Gate', kind: 'army_gate', branch: 'shared', km: 18.7, side: 'left' },
  { id: 'l_zoo', name: 'অরুণালয়/সাভার মিনি চিড়িয়াখানা', kind: 'park', branch: 'shared', km: 18.92, side: 'right' },
  { id: 'l_mp_checkpoint', name: 'মিলিটারি ফার্ম এমপি চেকপয়েন্ট', kind: 'police', branch: 'shared', km: 19.1, side: 'right' },
  { id: 'l_radio_school', name: 'Radio Colony Model School', kind: 'school', branch: 'shared', km: 19.55, side: 'left' },
  { id: 'l_ibn_sina', name: 'Ibn Sina Hospital Savar', kind: 'hospital', branch: 'shared', km: 19.8, side: 'right' },
  { id: 'l_al_muslim', name: 'AL-Muslim Garments', kind: 'factory', branch: 'shared', km: 19.25, side: 'left', scale: 1.4 },
  { id: 'l_enam_dental', name: 'এনাম মেডিকেল ডেন্টাল হাসপাতাল', kind: 'hospital', branch: 'shared', km: 19.35, side: 'left' },
  { id: 'l_bike_valley', name: 'BIKE VALLEY / TVS / YAMAHA', kind: 'showroom', branch: 'shared', km: 20.05, side: 'left' },
  { id: 'l_kfc_savar', name: 'KFC Savar', kind: 'restaurant', branch: 'shared', km: 20.55, side: 'left' },
  { id: 'l_savar_city', name: 'Savar City Center', kind: 'tower', branch: 'shared', km: 20.62, side: 'right', scale: 1.35 },

  // Video 8–9: Savar Bazar → Pakiza → Genda → Ulail → Fulbaria
  { id: 'l_infinity', name: 'Infinity Mega Mall', kind: 'market', branch: 'shared', km: 21.18, side: 'left', scale: 1.3 },
  { id: 'l_razzak_savar', name: 'Razzak Plaza', kind: 'tower', branch: 'shared', km: 21.35, side: 'right' },
  { id: 'l_shwapno_savar', name: 'Shwapno Super Shop Savar', kind: 'market', branch: 'shared', km: 21.48, side: 'left' },
  { id: 'l_savar_mosque', name: 'Savar Bus stand Jame Mosque', kind: 'mosque', branch: 'shared', km: 21.55, side: 'right' },
  { id: 'l_pakiza', name: 'Pakiza Dyeing & Printing Industries', kind: 'factory', branch: 'shared', km: 22.12, side: 'left', color: '#64748b', scale: 1.5 },
  { id: 'l_partex', name: 'Partex Furniture', kind: 'showroom', branch: 'shared', km: 22.35, side: 'right' },
  { id: 'l_savar_municipality', name: 'Savar Municipality', kind: 'govt', branch: 'shared', km: 23.45, side: 'right' },
  { id: 'l_fire_service', name: 'Fire Service & Civil Defence Savar', kind: 'police', branch: 'shared', km: 23.75, side: 'left' },
  { id: 'l_upazila', name: 'Upazila Complex', kind: 'govt', branch: 'shared', km: 23.85, side: 'right' },
  { id: 'l_fashion_knit', name: 'Fashion Knit Garments', kind: 'factory', branch: 'shared', km: 24.3, side: 'left', scale: 1.35 },
  { id: 'l_gq', name: 'GQ Industries', kind: 'factory', branch: 'shared', km: 24.42, side: 'right' },
  { id: 'l_bank_town', name: 'Bank Town Ansar Camp', kind: 'army_gate', branch: 'shared', km: 25.0, side: 'right' },
  { id: 'l_krishi_mkt', name: 'Savar Krishi Market-2', kind: 'market', branch: 'shared', km: 25.4, side: 'left' },

  // Video 10–11: Hemayetpur → Jadurchor → Boliarpur → Aminbazar
  { id: 'l_shaptak', name: 'Shaptak Grihayan', kind: 'apartment', branch: 'shared', km: 25.85, side: 'left' },
  { id: 'l_kacchi_hem', name: 'Kacchi Bhai Hemayetpur', kind: 'restaurant', branch: 'shared', km: 26.32, side: 'left' },
  { id: 'l_hem_school', name: 'Hemayetpur High School', kind: 'school', branch: 'shared', km: 26.45, side: 'left' },
  { id: 'l_walton_hem', name: 'Walton Plaza Hemayetpur', kind: 'showroom', branch: 'shared', km: 26.42, side: 'right' },
  { id: 'l_hem_bazar', name: 'Hemayetpur Bazar', kind: 'market', branch: 'shared', km: 26.55, side: 'right' },
  { id: 'l_zamzam', name: 'ZAMZAM NOOR International School', kind: 'school', branch: 'shared', km: 27.15, side: 'left' },
  { id: 'l_marsh_amin', name: 'Aminbazar Wetland', kind: 'lake', branch: 'shared', km: 28.75, side: 'right' },
  { id: 'l_global_wh', name: 'Global Brand Warehouse Aminbazar', kind: 'factory', branch: 'shared', km: 29.02, side: 'left', scale: 1.45 },
  { id: 'l_bangla_bosoti', name: 'Bangla Bosoti', kind: 'apartment', branch: 'shared', km: 29.04, side: 'right' },
  { id: 'l_mufid', name: 'Mirpur Mufid-E-Am College', kind: 'school', branch: 'shared', km: 29.22, side: 'left' },

  // Video 11–12: Gabtoli → Technical → Kallyanpur → Shyamoli → Asad Gate
  { id: 'l_zamila_mosque', name: 'Morhuma Zamila Khatun Jame Masjid', kind: 'mosque', branch: 'shared', km: 29.9, side: 'left' },
  { id: 'l_hanif_term', name: 'Hanif Enterprise (Main Terminal)', kind: 'depot', branch: 'shared', km: 29.98, side: 'left', scale: 1.35 },
  { id: 'l_brtc_gabtoli', name: 'BRTC Gabtoli Bus Depot', kind: 'depot', branch: 'shared', km: 29.95, side: 'right', scale: 1.45 },
  { id: 'l_gorur_hat', name: 'Gorur Hat Purbo Gate', kind: 'market', branch: 'shared', km: 30.08, side: 'right' },
  { id: 'l_gabtoli_std', name: 'Gabtoli Bus Stand', kind: 'depot', branch: 'shared', km: 30.18, side: 'right' },
  { id: 'l_hbri', name: 'HBRI', kind: 'govt', branch: 'shared', km: 30.62, side: 'left' },
  { id: 'l_korea_tech', name: 'Bangladesh - Korea Technical', kind: 'school', branch: 'shared', km: 30.64, side: 'right' },
  { id: 'l_shyamoli_sq', name: 'Shyamoli Square', kind: 'tower', branch: 'shared', km: 31.48, side: 'right', scale: 1.45 },
  { id: 'l_shyamoli_cinema', name: 'Shyamoli Cinema Hall', kind: 'market', branch: 'shared', km: 31.58, side: 'right' },
  { id: 'l_suhrawardy', name: 'Suhrawardy Medical Playground', kind: 'park', branch: 'shared', km: 31.78, side: 'left' },
  { id: 'l_nicvd', name: 'NICVD', kind: 'hospital', branch: 'shared', km: 31.88, side: 'left', scale: 1.35 },

  // Route 1: Bijoy Sarani → Mouchak → Rajarbagh → Gulistan
  { id: 'l_ganabhaban_pb', name: 'Ganabhaban Police Box', kind: 'police', branch: 'bijoy_sarani', km: 32.25, side: 'right' },
  { id: 'l_july_museum', name: 'July Mass Uprising Memorial Museum', kind: 'govt', branch: 'bijoy_sarani', km: 32.35, side: 'left' },
  { id: 'l_crescent_lake', name: 'Crescent Lake', kind: 'lake', branch: 'bijoy_sarani', km: 32.9, side: 'left' },
  { id: 'l_parl_lake', name: 'Parliament Lake (South)', kind: 'lake', branch: 'bijoy_sarani', km: 32.95, side: 'right' },
  { id: 'l_military_mus', name: 'Bangladesh Military Museum', kind: 'govt', branch: 'bijoy_sarani', km: 33.28, side: 'right' },
  { id: 'l_novo', name: 'Novo Theatre, Dhaka', kind: 'tower', branch: 'bijoy_sarani', km: 33.42, side: 'right' },
  { id: 'l_aero_sculpt', name: 'Aeroplane Sculpture', kind: 'fountain', branch: 'bijoy_sarani', km: 33.6, side: 'right' },
  { id: 'l_poly_dhaka', name: 'Dhaka Polytechnic Institute', kind: 'school', branch: 'bijoy_sarani', km: 35.15, side: 'left', scale: 1.35 },
  { id: 'l_ch24', name: 'Channel 24', kind: 'tower', branch: 'bijoy_sarani', km: 35.65, side: 'right' },
  { id: 'l_kfc_mogh', name: 'KFC Moghbazar', kind: 'restaurant', branch: 'bijoy_sarani', km: 36.25, side: 'left' },
  { id: 'l_aarong_mogh', name: 'Aarong Moghbazar', kind: 'showroom', branch: 'bijoy_sarani', km: 36.48, side: 'right' },
  { id: 'l_mouchak_mkt', name: 'Mouchak Market', kind: 'market', branch: 'bijoy_sarani', km: 36.95, side: 'right', scale: 1.35 },
  { id: 'l_police_mus', name: 'Liberation War Museum of Police', kind: 'police', branch: 'bijoy_sarani', km: 38.28, side: 'right' },
  { id: 'l_bsc_tower', name: 'BSC Tower', kind: 'tower', branch: 'bijoy_sarani', km: 39.25, side: 'left', scale: 1.55 },
  { id: 'l_baitul_1', name: 'Baitul Mukarram National Mosque', kind: 'mosque', branch: 'bijoy_sarani', km: 39.55, side: 'right', scale: 1.65 },
  { id: 'l_stadium_1', name: 'Bangabandhu National Stadium', kind: 'stadium', branch: 'bijoy_sarani', km: 39.65, side: 'right', scale: 1.5 },

  // Route 2: Manik Mia Ave → Farmgate → Shahbagh → Paltan → Gulistan
  { id: 'l_aarong_lal', name: 'Aarong Lalmatia', kind: 'showroom', branch: 'farmgate_shahbagh', km: 32.5, side: 'right' },
  { id: 'l_songsod', name: 'জাতীয় সংসদ ভবন', kind: 'govt', branch: 'farmgate_shahbagh', km: 32.92, side: 'left', scale: 2.35 },
  { id: 'l_farmgate_metro', name: 'Farmgate Metro Station', kind: 'metro_station', branch: 'farmgate_shahbagh', km: 34.15, side: 'left', scale: 1.4 },
  { id: 'l_bashundhara_city', name: 'Bashundhara City', kind: 'tower', branch: 'farmgate_shahbagh', km: 35.15, side: 'right', scale: 1.75 },
  { id: 'l_saarc', name: 'SAARC Fountain', kind: 'fountain', branch: 'farmgate_shahbagh', km: 35.42, side: 'center' },
  { id: 'l_intercont', name: 'InterContinental Dhaka', kind: 'tower', branch: 'farmgate_shahbagh', km: 36.75, side: 'left', scale: 1.55 },
  { id: 'l_shishu_park', name: 'Dhaka Shishu Park', kind: 'park', branch: 'farmgate_shahbagh', km: 37.65, side: 'right' },
  { id: 'l_ramna_park', name: 'Ramna Park', kind: 'park', branch: 'farmgate_shahbagh', km: 37.95, side: 'left' },
  { id: 'l_secretariat', name: 'Bangladesh Secretariat Metro', kind: 'metro_station', branch: 'farmgate_shahbagh', km: 38.9, side: 'right' },
  { id: 'l_baitul_2', name: 'Baitul Mukarram National Mosque', kind: 'mosque', branch: 'farmgate_shahbagh', km: 39.45, side: 'right', scale: 1.6 },

  // Route 3: Minto Rd → Hare Rd → Kakrail → High Court → Bango Bazar → Gulistan
  { id: 'l_uap', name: 'University of Asia Pacific (UAP)', kind: 'school', branch: 'minto_kakrail', km: 34.35, side: 'right' },
  { id: 'l_jamuna_gh', name: 'State Guest House Jamuna', kind: 'govt', branch: 'minto_kakrail', km: 35.95, side: 'left' },
  { id: 'l_kakrail_mosque', name: 'Kakrail Mashjid', kind: 'mosque', branch: 'minto_kakrail', km: 36.55, side: 'right', scale: 1.3 },
  { id: 'l_im_lang', name: 'International Mother Language Inst.', kind: 'govt', branch: 'minto_kakrail', km: 36.85, side: 'left' },
  { id: 'l_supreme_court', name: 'Supreme Court of Bangladesh', kind: 'govt', branch: 'minto_kakrail', km: 37.38, side: 'right', scale: 1.55 },
  { id: 'l_kadam_foara', name: 'Kadam Foara', kind: 'fountain', branch: 'minto_kakrail', km: 37.6, side: 'center' },
  { id: 'l_bango_bazar', name: 'Bango Bazar', kind: 'market', branch: 'minto_kakrail', km: 38.45, side: 'left', scale: 1.3 },
  { id: 'l_city_plaza', name: 'City Plaza Market', kind: 'market', branch: 'minto_kakrail', km: 38.9, side: 'right' },
  { id: 'l_dscc', name: 'Dhaka South City Corporation', kind: 'govt', branch: 'minto_kakrail', km: 39.2, side: 'left' },

  // Common Gulistan Finish
  { id: 'l_gulistan_complex', name: 'Gulistan Shopping Complex', kind: 'market', branch: 'shared', km: 39.88, side: 'left', scale: 1.4 },
  { id: 'l_hockey_stadium', name: 'Maulana Bhashani Hockey Stadium', kind: 'stadium', branch: 'shared', km: 39.85, side: 'right', scale: 1.35 },
  { id: 'l_gulistan_foara', name: 'Gulistan SAARC Foara Mor', kind: 'fountain', branch: 'shared', km: 39.96, side: 'center' },
];

// Segment-specific bus company spawns (Nabinagar 13km+ prominently features ALL 12 named operators!)
export function pickBusCompanyForKm(km: number): BusCompanyId {
  // Keep occasional fellow D.LINK buses visible
  if (Math.random() < 0.1) return 'dlink';

  const highwayCoaches: BusCompanyId[] = [
    'hanif',
    'royal',
    'green_line',
    'nabil',
    'nabila',
    'nadim',
    'shyamoli',
    'savar',
    'rajdhani',
    'moumita',
    'thikana',
    'labbaik',
  ];

  // From Nabinagar onward (12km+), strongly showcase all 12 requested companies!
  if (km >= 12 || Math.random() < 0.55) {
    return highwayCoaches[Math.floor(Math.random() * highwayCoaches.length)];
  }

  const localPool: BusCompanyId[] = ['sb_link', 'selfie', 'sebalink', 'shefali', 'savar', 'moumita', 'thikana'];
  return localPool[Math.floor(Math.random() * localPool.length)];
}

export const BUS_DISPLAY_NAMES: Record<BusCompanyId, string> = {
  dlink: 'D.LINK',
  rajdhani: 'রাজধানী সুপার সার্ভিস',
  sb_link: 'ঢাকা এস.বি লিংক লিঃ',
  thikana: 'ঠিকানা এক্সপ্রেস',
  sebalink: 'সেবালিং',
  selfie: 'সেলফী পরিবহন লিঃ',
  moumita: 'মৌমিতা ট্রান্সপোর্ট লিঃ',
  savar: 'সাভার পরিবহন লিঃ',
  boishakhi: 'বৈশাখী পরিবহন',
  shefali: 'শেফালী পরিবহন',
  labbaik: 'লাব্বাইক পরিবহন',
  hanif: 'হানিফ এন্টারপ্রাইজ',
  royal: 'রয়্যাল কোচ',
  sonar_tori: 'সোনার তরী',
  nabil: 'নাবিল পরিবহন',
  shyamoli: 'শ্যামলী পরিবহন',
  lal_sobuj: 'লাল সবুজ',
  nabila: 'নাবিলা পরিবহন',
  nadim: 'নাদিম পরিবহন',
  green_line: 'গ্রীন লাইন পরিবহন',
};

export function isStudentHours(bstDate: Date): boolean {
  const h = bstDate.getHours();
  const m = bstDate.getMinutes();
  const totalMin = h * 60 + m;
  // Morning 07:00 - 09:00 OR Afternoon 12:30 - 16:00
  return (totalMin >= 7 * 60 && totalMin <= 9 * 60) || (totalMin >= 12 * 60 + 30 && totalMin <= 16 * 60);
}

export function getBstNow(): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = Number(p.value);
  }
  return new Date(map.year || 2026, (map.month || 1) - 1, map.day || 1, (map.hour || 12) % 24, map.minute || 0, map.second || 0);
}

export function formatBstTime(date: Date): string {
  const h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, '0');
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${period} BST`;
}

export function getActiveStopsForRoute(routeId: DhakaRouteId): StopDef[] {
  return ALL_STOPS.filter((s) => s.branch === 'shared' || s.branch === routeId).sort((a, b) => a.km - b.km);
}

export function getUniformPalette(u: UniformType): {
  top: string;
  bottom: string;
  scarf?: string;
  topi?: boolean;
  hijab?: boolean;
  skin: string;
  shoe: string;
  bag?: string;
  isFemale?: boolean;
  isLongDress?: boolean;
} {
  const skins = ['#8d5f3e', '#9c6c49', '#7a4f32', '#ab7a54', '#6e472d'];
  const skin = skins[Math.floor(Math.random() * skins.length)];
  switch (u) {
    case 'dhamrai_college_girl':
      return { top: '#f5f6f8', bottom: '#f1f2f5', scarf: '#1d2d5b', skin, shoe: '#e8e8e8', isFemale: true, isLongDress: true, bag: '#1e293b' };
    case 'dhamrai_college_boy':
      return { top: '#f5f6f8', bottom: '#17191e', skin, shoe: '#1f2329', bag: '#27303f' };
    case 'hardinge_girl':
      return { top: '#1d4ed8', bottom: '#f4f6f9', scarf: '#f8fafc', skin, shoe: '#eceef2', isFemale: true, isLongDress: true, hijab: true };
    case 'hardinge_boy':
      return { top: '#f4f6f9', bottom: '#16181d', skin, shoe: '#eceef2', bag: '#1e3a8a' };
    case 'afaz_girl':
      return { top: '#5ca9e6', bottom: '#f4f6f9', scarf: '#f8fafc', skin, shoe: '#1f2329', isFemale: true, isLongDress: true, hijab: true };
    case 'afaz_boy':
      return { top: '#1e4fa3', bottom: '#15181e', skin, shoe: '#1b1d22', bag: '#1e293b' };
    case 'madrasa':
      return { top: '#f8fafc', bottom: '#f1f5f9', topi: true, skin, shoe: '#3b2f26', isLongDress: true };
    case 'mirza_golam':
      return { top: Math.random() > 0.5 ? '#f5f6f8' : '#7dd3fc', bottom: Math.random() > 0.5 ? '#1c2541' : '#f1f5f9', scarf: '#ffffff', skin, shoe: '#1f2937', bag: '#334155' };
    case 'nabinagar_student':
      return { top: '#e2e8f0', bottom: '#1f2937', skin, shoe: '#18181b', bag: '#0f172a' };
    case 'savar_student':
      return { top: '#bae6fd', bottom: '#1e293b', skin, shoe: '#1f2937', bag: '#334155' };
    case 'civilian_lungi':
      return { top: ['#cbd5e1', '#fef3c7', '#94a3b8', '#dcfce7'][Math.floor(Math.random() * 4)], bottom: ['#1e3a5f', '#7f1d1d', '#14532d', '#4c1d95'][Math.floor(Math.random() * 4)], skin, shoe: '#57534e', bag: '#b45309' };
    case 'civilian_panjabi':
      return { top: ['#f8fafc', '#e0f2fe', '#fef3c7', '#d1fae5'][Math.floor(Math.random() * 4)], bottom: '#f1f5f9', topi: Math.random() > 0.4, skin, shoe: '#3b2f26', isLongDress: true };
    case 'civilian_saree':
      return { top: ['#b91c1c', '#0f766e', '#7e22ce', '#ca8a04'][Math.floor(Math.random() * 4)], bottom: ['#991b1b', '#115e59', '#6b21a8', '#a16207'][Math.floor(Math.random() * 4)], scarf: '#fde68a', skin, shoe: '#451a03', isFemale: true, isLongDress: true };
    case 'civilian_salwar':
      return { top: ['#0369a1', '#be123c', '#047857', '#a21caf'][Math.floor(Math.random() * 4)], bottom: '#f3f4f6', scarf: '#f8fafc', skin, shoe: '#292524', isFemale: true, isLongDress: true, hijab: Math.random() > 0.45 };
    case 'civilian_burqa':
      return { top: '#14151a', bottom: '#101116', scarf: '#1c1d24', skin, shoe: '#1f2328', isFemale: true, isLongDress: true, hijab: true };
    case 'hawker':
      return { top: '#b45309', bottom: '#1e3a5f', skin, shoe: '#44403c', bag: '#ca8a04' };
    default: // civilian_shirt
      return { top: ['#334155', '#e2e8f0', '#0284c7', '#475569', '#0f766e'][Math.floor(Math.random() * 5)], bottom: ['#1e293b', '#27272a', '#374151'][Math.floor(Math.random() * 3)], skin, shoe: '#1c1917', bag: '#475569' };
  }
}

export const SAVE_STORAGE_KEY = 'dlbs_save_v3';

export function getDefaultSaveState(): PlayerSaveState {
  return {
    cash: 12000,
    ownedTiers: [1],
    activeTier: 1,
    customBusName: 'D.LINK',
    hornUpgrade: 'standard',
    headlightUpgrade: 1,
    bumperUpgrade: 1,
    wheelCoverUpgrade: 1,
    wheelColor: 'silver',
    interiorTheme: 'classic',
    steeringCover: 'black',
    stickerPack: 'classic',
    steeringMode: 'wheel',
    gearMode: 'auto',
    weatherPreset: 'live',
    health: 100,
    fuel: 100,
    mudLevel: 0,
    cases: [],
    impounded: false,
    totalTrips: 0,
    totalEarnings: 0,
    totalPassengers: 0,
    platePrimary: 'গুলিস্তান',
  };
}

export function loadSaveState(): PlayerSaveState {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return getDefaultSaveState();
    const parsed = JSON.parse(raw) as Partial<PlayerSaveState>;
    return {
      ...getDefaultSaveState(),
      ...parsed,
      wheelColor: parsed.wheelColor || 'silver',
      ownedTiers: Array.isArray(parsed.ownedTiers) && parsed.ownedTiers.length ? Array.from(new Set([1, ...parsed.ownedTiers])) : [1],
      cases: Array.isArray(parsed.cases) ? parsed.cases : [],
    };
  } catch {
    return getDefaultSaveState();
  }
}

export function persistSaveState(state: PlayerSaveState): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}
