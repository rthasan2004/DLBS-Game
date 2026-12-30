export interface TownPoint {
  x: number;
  z: number;
}

export interface TownRoad {
  id: string;
  name: string;
  width: number; // full drivable asphalt width (meters)
  kind: 'highway' | 'main' | 'sub';
  points: TownPoint[];
  hasCurb?: boolean;
  hasFootpath?: boolean;
  hasWires?: boolean;
}

export type TownLandmarkKind =
  | 'mosque'
  | 'panchpir_complex'
  | 'temple'
  | 'school'
  | 'college'
  | 'madrasa'
  | 'hospital'
  | 'market'
  | 'shop'
  | 'bank'
  | 'govt'
  | 'police'
  | 'restaurant'
  | 'apartment'
  | 'park'
  | 'monument'
  | 'cemetery'
  | 'charging';

export interface TownLandmark {
  id: string;
  name: string;
  kind: TownLandmarkKind;
  x: number;
  z: number;
  w?: number;
  d?: number;
  h?: number;
  rotY?: number;
  color?: string;
  hasCourtyard?: boolean;
}

export interface TownWaterbody {
  id: string;
  name: string;
  kind: 'river' | 'lake' | 'pond';
  points: TownPoint[];
}

export interface TownStop {
  id: string;
  name: string;
  x: number;
  z: number;
  hint?: string;
}

export type WallArtKind = 'no_urinate' | 'jiner_badsha' | 'tantrik' | 'july_2024_a' | 'july_2024_b' | 'july_2024_c';

export interface WallArtSpot {
  id: string;
  kind: WallArtKind;
  x: number;
  z: number;
  rotY: number;
  width: number;
}

export const TOWN_BOUNDS = { minX: -660, maxX: 700, minZ: -640, maxZ: 700 };

// Traced from the map image: values are image pixels, converted to game units.
const P = (s: string): TownPoint[] =>
  s.split(' ').map((q) => {
    const [px, py] = q.split(',').map(Number);
    return { x: Math.round((px - 975) * 0.65), z: Math.round((py - 1080) * 0.65) };
  });

export const TOWN_ROADS: TownRoad[] = [
  { id: 'n5_highway', name: 'ঢাকা–আরিচা হাইওয়ে (N5)', width: 26, kind: 'highway', hasCurb: true, hasFootpath: true, hasWires: true,
    points: P('300,1815 314,1815 1045,1791 1350,1760 1500,1710 1935,1518 1990,1498') },
  { id: 'r315_main', name: 'মওনা–ঢুলিভিটা / ধামরাই বাজার রোড (R315)', width: 17, kind: 'main', hasCurb: true, hasFootpath: true, hasWires: true,
    points: P('164,150 181,234 211,403 245,622 246,698 263,824 249,883 251,950 295,1210 321,1383 308,1518 293,1643 314,1815') },
  { id: 'girls_school_rd', name: 'গার্লস স্কুল রোড', width: 17, kind: 'main', hasCurb: true, hasFootpath: true, hasWires: true,
    points: P('245,622 379,607 489,562 556,553 750,599 843,595 950,558') },
  { id: 'kumrail_ohab_corridor', name: 'ওহাব টাওয়ার–কুমড়াইল সড়ক', width: 17, kind: 'main', hasCurb: true, hasFootpath: true, hasWires: true,
    points: P('950,558 1115,542 1280,480 1323,473 1340,532 1388,572 1453,731 1527,835 1601,874 1735,922') },
  { id: 'islampur_rd_main', name: 'ইসলামপুর রোড', width: 17, kind: 'main', hasCurb: true, hasFootpath: true, hasWires: true,
    points: P('704,867 1137,913 1219,922 1644,935 1731,922 1735,922') },
  { id: 'islampur_madrasah_rd', name: 'ইসলামপুর হাসপাতাল রোড', width: 17, kind: 'main', hasCurb: true, hasFootpath: true, hasWires: true,
    points: P('1735,922 1783,1000 1885,1220 1935,1518') },
  { id: 'islampur_madrasah_south', name: 'ইসলামপুর মাদ্রাসা রোড', width: 17, kind: 'main', hasCurb: true, hasFootpath: true, hasWires: true,
    points: P('1935,1518 1922,1635 1931,1711 1971,1735 1988,1751 1992,1786 1996,1829 1998,1873 1998,1913 1987,2065') },
  { id: 'madrasah_goli_1', name: 'মাদ্রাসা রোড গলি ১', width: 10, kind: 'sub',
    points: P('1922,1635 1855,1639') },
  { id: 'madrasah_goli_2', name: 'মাদ্রাসা রোড গলি ২', width: 10, kind: 'sub',
    points: P('1931,1711 1910,1709 1871,1688 1869,1660') },
  { id: 'madrasah_goli_3', name: 'মাদ্রাসা রোড গলি ৩', width: 10, kind: 'sub',
    points: P('1910,1709 1912,1789 1871,1808') },
  { id: 'madrasah_goli_4', name: 'মাদ্রাসা রোড গলি ৪', width: 10, kind: 'sub',
    points: P('1912,1789 1992,1786') },
  { id: 'madrasah_goli_5', name: 'মাদ্রাসা রোড গলি ৫', width: 10, kind: 'sub',
    points: P('1971,1735 1975,1694') },
  { id: 'madrasah_goli_6', name: 'মাদ্রাসা রোড গলি ৬', width: 10, kind: 'sub',
    points: P('1988,1751 2049,1746') },
  { id: 'madrasah_goli_7', name: 'মাদ্রাসা রোড গলি ৭', width: 10, kind: 'sub',
    points: P('1996,1833 1953,1835') },
  { id: 'madrasah_goli_8', name: 'মাদ্রাসা রোড গলি ৮', width: 10, kind: 'sub',
    points: P('1998,1873 2049,1873') },
  { id: 'madrasah_goli_9', name: 'মাদ্রাসা রোড গলি ৯', width: 10, kind: 'sub',
    points: P('1998,1913 1998,1929 2033,1928 2049,1902') },
  { id: 'hardinge_borat_nagar', name: 'হার্ডিঞ্জ স্কুল / বরাত নগর রোড', width: 17, kind: 'main', hasCurb: true, hasFootpath: true, hasWires: true,
    points: P('563,218 556,445 556,553 561,673 599,808 628,1150') },
  { id: 'college_rd', name: 'কলেজ রোড', width: 17, kind: 'main', hasCurb: true, hasFootpath: true, hasWires: true,
    points: P('746,674 691,710 685,836 704,867 725,1030 711,1089 741,1123 835,1110 1000,1625 1045,1791') },
  { id: 'pathantola_girls_link', name: 'ঢিপরপাড়া রোড', width: 10, kind: 'sub',
    points: P('750,599 717,601 729,681 746,674') },
  { id: 'pathantola_east_branch', name: 'পাঠানটোলা রোড', width: 17, kind: 'main', hasCurb: true, hasFootpath: true, hasWires: true,
    points: P('746,674 995,668') },
  { id: 'pathantola_west_branch', name: 'পাঠানটোলা লুপ', width: 10, kind: 'sub',
    points: P('746,674 763,740 992,790 992,840') },
  { id: 'pathantula_cross', name: 'পাঠানটুলা লিংক রোড', width: 10, kind: 'sub',
    points: P('992,840 1137,818') },
  { id: 'pathantola_mid', name: 'পাঠানটোলা মাঝের রোড', width: 10, kind: 'sub',
    points: P('950,558 963,670 992,790') },
  { id: 'pathantola_talha', name: 'পাঠানটোলা পূর্ব রোড', width: 10, kind: 'sub',
    points: P('1089,542 1137,818 1137,913') },
  { id: 'mullabari_rd', name: 'মোল্লাবাড়ী রোড', width: 10, kind: 'sub',
    points: P('392,175 392,249 422,408 455,546 489,562 470,700 500,880') },
  { id: 'upazila_parishad_loop', name: 'উপজেলা পরিষদ রোড', width: 10, kind: 'sub',
    points: P('211,403 261,400 363,423 422,408 540,392 556,445') },
  { id: 'north_kayetpara_lane', name: 'কায়েতপাড়া মন্দির রোড', width: 10, kind: 'sub',
    points: P('181,234 392,249') },
  { id: 'moloyghat_lane', name: 'মলয়ঘাট রোড', width: 10, kind: 'sub',
    points: P('691,577 695,521 725,496 721,420') },
  { id: 'sultana_rd', name: 'সুলতানা স্টোর রোড', width: 10, kind: 'sub',
    points: P('950,240 989,358 1015,462 1071,480 1115,542') },
  { id: 'north_bazar_rd', name: 'কায়াকিয়াপাড়া রোড', width: 17, kind: 'main', hasCurb: true, hasFootpath: true, hasWires: true,
    points: P('1186,172 1245,419 1280,480') },
  { id: 'kumrail_palpara_loop', name: 'কুমড়াইল পালপাড়া রোড', width: 10, kind: 'sub',
    points: P('1388,572 1627,540 1687,532') },
  { id: 'kumrail_north', name: 'পালপাড়া উত্তর গলি', width: 10, kind: 'sub',
    points: P('1627,540 1575,367 1505,324 1479,280') },
  { id: 'morning_dew_rd', name: 'মর্নিং ডিউ রোড', width: 10, kind: 'sub',
    points: P('1622,810 1601,874') },
  { id: 'halima_rd', name: 'হালিমা রোড', width: 10, kind: 'sub',
    points: P('1644,935 1650,960 1790,940') },
  { id: 'lokman_hossain_rd', name: 'লোকমান হোসেন রোড', width: 10, kind: 'sub',
    points: P('1735,922 1744,926 1861,887') },
  { id: 'amanullah_rd', name: 'আমানুল্লাহ রোড', width: 10, kind: 'sub',
    points: P('1783,1000 1930,965') },
  { id: 'kaliagar_rd', name: 'কালিয়াগর রোড', width: 17, kind: 'main', hasCurb: true, hasFootpath: true, hasWires: true,
    points: P('1219,922 1325,1200 1400,1640 1500,1710') },
  { id: 'jis_west_perimeter', name: 'জেআইএস লেক পশ্চিম রোড', width: 10, kind: 'sub',
    points: P('628,1150 589,1167 624,1253 628,1357 685,1392 732,1591 780,1669 832,1695 1000,1625') },
  { id: 'lake_north', name: 'লেক উত্তর রোড', width: 10, kind: 'sub',
    points: P('589,1167 741,1123') },
  { id: 'swopnopuri_connector', name: 'রয়্যাল লন্ড্রি রোড', width: 10, kind: 'sub',
    points: P('308,1518 511,1513 501,1375') },
  { id: 'ln2_sultan_nogor', name: 'লেন ২ / সুলতান নগর রোড', width: 10, kind: 'sub',
    points: P('1000,1625 1150,1540') },
  { id: 'nazma_tower_loop', name: 'নাজমা টাওয়ার গলি', width: 10, kind: 'sub',
    points: P('45,575 62,682 140,705 246,698') },
  { id: 'lakuriapara_west', name: 'লাকুড়িয়াপাড়া রোড', width: 10, kind: 'sub',
    points: P('249,883 20,1050') },
  { id: 'vrati_connector', name: 'ভ্রাতৃদ্বয় ভিলা গলি', width: 10, kind: 'sub',
    points: P('251,950 350,1050 460,1078') },
  { id: 'goli_1', name: 'ধামরাই গলি 1', width: 10, kind: 'sub',
    points: P('211,403 278,394') },
  { id: 'goli_2', name: 'ধামরাই গলি 2', width: 10, kind: 'sub',
    points: P('278,394 291,319') },
  { id: 'goli_3', name: 'ধামরাই গলি 3', width: 10, kind: 'sub',
    points: P('299,306 379,314') },
  { id: 'goli_4', name: 'ধামরাই গলি 4', width: 10, kind: 'sub',
    points: P('253,365 211,373') },
  { id: 'goli_5', name: 'ধামরাই গলি 5', width: 10, kind: 'sub',
    points: P('266,475 228,483') },
  { id: 'goli_6', name: 'ধামরাই গলি 6', width: 10, kind: 'sub',
    points: P('354,542 422,538 455,529') },
  { id: 'goli_7', name: 'ধামরাই গলি 7', width: 10, kind: 'sub',
    points: P('358,416 354,542') },
  { id: 'goli_8', name: 'ধামরাই গলি 8', width: 10, kind: 'sub',
    points: P('409,458 417,538') },
  { id: 'goli_9', name: 'ধামরাই গলি 9', width: 10, kind: 'sub',
    points: P('459,445 556,441') },
  { id: 'goli_10', name: 'ধামরাই গলি 10', width: 10, kind: 'sub',
    points: P('459,500 556,504') },
  { id: 'goli_11', name: 'ধামরাই গলি 11', width: 10, kind: 'sub',
    points: P('556,470 603,475') },
  { id: 'goli_12', name: 'ধামরাই গলি 12', width: 10, kind: 'sub',
    points: P('556,327 523,327') },
  { id: 'goli_13', name: 'ধামরাই গলি 13', width: 10, kind: 'sub',
    points: P('160,487 236,479') },
  { id: 'goli_14', name: 'ধামরাই গলি 14', width: 10, kind: 'sub',
    points: P('55,580 240,605') },
  { id: 'goli_15', name: 'ধামরাই গলি 15', width: 10, kind: 'sub',
    points: P('38,588 0,580') },
  { id: 'goli_16', name: 'ধামরাই গলি 16', width: 10, kind: 'sub',
    points: P('76,690 152,715') },
  { id: 'goli_17', name: 'ধামরাই গলি 17', width: 10, kind: 'sub',
    points: P('0,757 59,808 152,875') },
  { id: 'goli_18', name: 'ধামরাই গলি 18', width: 10, kind: 'sub',
    points: P('169,732 228,867') },
  { id: 'goli_19', name: 'ধামরাই গলি 19', width: 10, kind: 'sub',
    points: P('118,774 34,833 25,875') },
  { id: 'goli_20', name: 'ধামরাই গলি 20', width: 10, kind: 'sub',
    points: P('278,673 379,664') },
  { id: 'goli_21', name: 'ধামরাই গলি 21', width: 10, kind: 'sub',
    points: P('384,681 459,673') },
  { id: 'goli_22', name: 'ধামরাই গলি 22', width: 10, kind: 'sub',
    points: P('459,690 556,685') },
  { id: 'goli_23', name: 'ধামরাই গলি 23', width: 10, kind: 'sub',
    points: P('459,723 379,740') },
  { id: 'goli_24', name: 'ধামরাই গলি 24', width: 10, kind: 'sub',
    points: P('531,824 607,803') },
  { id: 'goli_25', name: 'ধামরাই গলি 25', width: 10, kind: 'sub',
    points: P('540,867 700,833') },
  { id: 'goli_26', name: 'ধামরাই গলি 26', width: 10, kind: 'sub',
    points: P('464,875 590,875') },
  { id: 'goli_27', name: 'ধামরাই গলি 27', width: 10, kind: 'sub',
    points: P('788,512 792,403 843,394') },
  { id: 'goli_28', name: 'ধামরাই গলি 28', width: 10, kind: 'sub',
    points: P('851,588 851,673') },
  { id: 'goli_29', name: 'ধামরাই গলি 29', width: 10, kind: 'sub',
    points: P('725,428 784,437') },
  { id: 'goli_30', name: 'ধামরাই গলি 30', width: 10, kind: 'sub',
    points: P('759,690 759,740') },
  { id: 'goli_31', name: 'ধামরাই গলি 31', width: 10, kind: 'sub',
    points: P('985,358 1028,350') },
  { id: 'goli_32', name: 'ধামরাই গলি 32', width: 10, kind: 'sub',
    points: P('998,471 1071,480') },
  { id: 'goli_33', name: 'ধামরাই গলি 33', width: 10, kind: 'sub',
    points: P('1002,475 1002,558') },
  { id: 'goli_34', name: 'ধামরাই গলি 34', width: 10, kind: 'sub',
    points: P('1115,237 1202,263') },
  { id: 'goli_35', name: 'ধামরাই গলি 35', width: 10, kind: 'sub',
    points: P('1124,241 1119,271') },
  { id: 'goli_36', name: 'ধামরাই গলি 36', width: 10, kind: 'sub',
    points: P('1228,271 1314,263') },
  { id: 'goli_37', name: 'ধামরাই গলি 37', width: 10, kind: 'sub',
    points: P('1314,263 1340,324') },
  { id: 'goli_38', name: 'ধামরাই গলি 38', width: 10, kind: 'sub',
    points: P('1301,193 1314,263') },
  { id: 'goli_39', name: 'ধামরাই গলি 39', width: 10, kind: 'sub',
    points: P('1089,610 1037,705') },
  { id: 'goli_40', name: 'ধামরাই গলি 40', width: 10, kind: 'sub',
    points: P('1115,542 1158,644') },
  { id: 'goli_41', name: 'ধামরাই গলি 41', width: 10, kind: 'sub',
    points: P('1236,618 1314,575 1358,636') },
  { id: 'goli_42', name: 'ধামরাই গলি 42', width: 10, kind: 'sub',
    points: P('1271,714 1384,757 1453,731') },
  { id: 'goli_43', name: 'ধামরাই গলি 43', width: 10, kind: 'sub',
    points: P('1444,423 1444,553') },
  { id: 'goli_44', name: 'ধামরাই গলি 44', width: 10, kind: 'sub',
    points: P('1549,553 1588,458') },
  { id: 'goli_45', name: 'ধামরাই গলি 45', width: 10, kind: 'sub',
    points: P('1510,553 1505,601 1549,636') },
  { id: 'goli_46', name: 'ধামরাই গলি 46', width: 10, kind: 'sub',
    points: P('1527,601 1531,705') },
  { id: 'goli_47', name: 'ধামরাই গলি 47', width: 10, kind: 'sub',
    points: P('1401,749 1401,801 1470,801') },
  { id: 'goli_48', name: 'ধামরাই গলি 48', width: 10, kind: 'sub',
    points: P('1332,740 1401,749') },
  { id: 'goli_49', name: 'ধামরাই গলি 49', width: 10, kind: 'sub',
    points: P('1644,688 1722,679 1718,605') },
  { id: 'goli_50', name: 'ধামরাই গলি 50', width: 10, kind: 'sub',
    points: P('1748,679 1757,757') },
  { id: 'goli_51', name: 'ধামরাই গলি 51', width: 10, kind: 'sub',
    points: P('1627,775 1731,757') },
  { id: 'goli_52', name: 'ধামরাই গলি 52', width: 10, kind: 'sub',
    points: P('1549,835 1549,896') },
  { id: 'goli_53', name: 'ধামরাই গলি 53', width: 10, kind: 'sub',
    points: P('0,1167 156,1011') },
  { id: 'goli_54', name: 'ধামরাই গলি 54', width: 10, kind: 'sub',
    points: P('286,1214 347,1201 390,1149') },
  { id: 'goli_55', name: 'ধামরাই গলি 55', width: 10, kind: 'sub',
    points: P('312,1284 364,1275') },
  { id: 'goli_56', name: 'ধামরাই গলি 56', width: 10, kind: 'sub',
    points: P('381,1305 468,1295') },
  { id: 'goli_57', name: 'ধামরাই গলি 57', width: 10, kind: 'sub',
    points: P('377,1396 381,1461 321,1463') },
  { id: 'goli_58', name: 'ধামরাই গলি 58', width: 10, kind: 'sub',
    points: P('342,1466 342,1518') },
  { id: 'goli_59', name: 'ধামরাই গলি 59', width: 10, kind: 'sub',
    points: P('420,1461 416,1513') },
  { id: 'goli_60', name: 'ধামরাই গলি 60', width: 10, kind: 'sub',
    points: P('503,1470 572,1461 568,1440') },
  { id: 'goli_61', name: 'ধামরাই গলি 61', width: 10, kind: 'sub',
    points: P('576,1470 589,1600 737,1565') },
  { id: 'goli_62', name: 'ধামরাই গলি 62', width: 10, kind: 'sub',
    points: P('555,1284 628,1292') },
  { id: 'goli_63', name: 'ধামরাই গলি 63', width: 10, kind: 'sub',
    points: P('403,1067 485,1063') },
  { id: 'goli_64', name: 'ধামরাই গলি 64', width: 10, kind: 'sub',
    points: P('394,1102 468,1102') },
  { id: 'goli_65', name: 'ধামরাই গলি 65', width: 10, kind: 'sub',
    points: P('537,1080 676,1037') },
  { id: 'goli_66', name: 'ধামরাই গলি 66', width: 10, kind: 'sub',
    points: P('555,1110 693,1063') },
  { id: 'goli_67', name: 'ধামরাই গলি 67', width: 10, kind: 'sub',
    points: P('598,950 607,1037') },
  { id: 'goli_68', name: 'ধামরাই গলি 68', width: 10, kind: 'sub',
    points: P('737,1136 780,1123') },
  { id: 'goli_69', name: 'ধামরাই গলি 69', width: 10, kind: 'sub',
    points: P('858,1054 953,1002') },
  { id: 'goli_70', name: 'ধামরাই গলি 70', width: 10, kind: 'sub',
    points: P('1035,1003 1035,1128') },
  { id: 'goli_71', name: 'ধামরাই গলি 71', width: 10, kind: 'sub',
    points: P('1035,1088 1097,1092') },
  { id: 'goli_72', name: 'ধামরাই গলি 72', width: 10, kind: 'sub',
    points: P('1173,1110 1279,1097') },
  { id: 'goli_73', name: 'ধামরাই গলি 73', width: 10, kind: 'sub',
    points: P('950,1342 1030,1324') },
  { id: 'goli_74', name: 'ধামরাই গলি 74', width: 10, kind: 'sub',
    points: P('950,1426 1057,1400') },
  { id: 'goli_75', name: 'ধামরাই গলি 75', width: 10, kind: 'sub',
    points: P('959,1493 1115,1475') },
  { id: 'goli_76', name: 'ধামরাই গলি 76', width: 10, kind: 'sub',
    points: P('1057,1395 1110,1395') },
  { id: 'goli_77', name: 'ধামরাই গলি 77', width: 10, kind: 'sub',
    points: P('1124,1707 1199,1698') },
  { id: 'goli_78', name: 'ধামরাই গলি 78', width: 10, kind: 'sub',
    points: P('1124,1707 1128,1778') },
  { id: 'goli_79', name: 'ধামরাই গলি 79', width: 10, kind: 'sub',
    points: P('1199,1698 1190,1600') },
  { id: 'goli_80', name: 'ধামরাই গলি 80', width: 10, kind: 'sub',
    points: P('1333,1235 1395,1230') },
  { id: 'goli_81', name: 'ধামরাই গলি 81', width: 10, kind: 'sub',
    points: P('1351,1342 1413,1333') },
  { id: 'goli_82', name: 'ধামরাই গলি 82', width: 10, kind: 'sub',
    points: P('1640,1266 1689,1262 1716,1346') },
  { id: 'goli_83', name: 'ধামরাই গলি 83', width: 10, kind: 'sub',
    points: P('1640,1266 1676,1377') },
  { id: 'goli_84', name: 'ধামরাই গলি 84', width: 10, kind: 'sub',
    points: P('1742,1293 1907,1279') },
  { id: 'goli_85', name: 'ধামরাই গলি 85', width: 10, kind: 'sub',
    points: P('1831,1386 1920,1377') },
  { id: 'goli_86', name: 'ধামরাই গলি 86', width: 10, kind: 'sub',
    points: P('1760,1217 1867,1208') },
];

// All rivers, lakes, and ponds aligned cleanly beside the new road network
export const TOWN_WATERBODIES: TownWaterbody[] = [
  {
    id: 'dhaleshwari_river',
    name: 'ধলেশ্বরী নদী',
    kind: 'river',
    points: [
      { x: 640, z: -630 },
      { x: 700, z: -630 },
      { x: 700, z: 680 },
      { x: 682, z: 680 },
      { x: 682, z: 260 },
      { x: 650, z: -40 },
      { x: 620, z: -340 },
    ],
  },
  {
    id: 'jis_lake',
    name: 'জেআইএস লেক (JIS Lake)',
    kind: 'lake',
    points: [
      { x: -188, z: 122 },
      { x: -95, z: 118 },
      { x: -62, z: 215 },
      { x: -42, z: 315 },
      { x: -115, z: 365 },
      { x: -162, z: 255 },
    ],
  },
  {
    id: 'dakhinpara_lake',
    name: 'দক্ষিণপাড়া লেক',
    kind: 'lake',
    points: [
      { x: 118, z: 115 },
      { x: 204, z: 125 },
      { x: 212, z: 235 },
      { x: 190, z: 325 },
      { x: 125, z: 295 },
      { x: 112, z: 195 },
    ],
  },
  {
    id: 'swopnopuri_lake',
    name: 'স্বপ্নপুরী / ধানসিঁড়ি লেক',
    kind: 'lake',
    points: [
      { x: -392, z: 315 },
      { x: -292, z: 315 },
      { x: -278, z: 405 },
      { x: -325, z: 438 },
      { x: -398, z: 418 },
    ],
  },
  {
    id: 'fekon_bibi_lake',
    name: 'ফেকন বিবি / মলয়ঘাট দীর্ঘ লেক',
    kind: 'lake',
    points: [
      { x: -180, z: -515 },
      { x: -130, z: -515 },
      { x: -130, z: -385 },
      { x: -180, z: -385 },
    ],
  },
  {
    id: 'pouroshova_pond',
    name: 'পৌরসভা পূর্ব পুকুর',
    kind: 'pond',
    points: [
      { x: -142, z: -92 },
      { x: -92, z: -92 },
      { x: -92, z: -48 },
      { x: -142, z: -48 },
    ],
  },
  {
    id: 'upazila_pond',
    name: 'উপজেলা পরিষদ পুকুর',
    kind: 'pond',
    points: [
      { x: -452, z: -415 },
      { x: -416, z: -415 },
      { x: -416, z: -378 },
      { x: -452, z: -378 },
    ],
  },
  {
    id: 'islampur_pond_north',
    name: 'ইসলামপুর পুকুর (উত্তর)',
    kind: 'pond',
    points: [
      { x: 315, z: 120 },
      { x: 405, z: 120 },
      { x: 405, z: 210 },
      { x: 315, z: 210 },
    ],
  },
  {
    id: 'islampur_pond_south',
    name: 'ইসলামপুর পুকুর (দক্ষিণ)',
    kind: 'pond',
    points: [
      { x: 345, z: 260 },
      { x: 438, z: 260 },
      { x: 438, z: 340 },
      { x: 345, z: 340 },
    ],
  },
];

// Key landmarks aligned beside the new TOWN_ROADS network
export const TOWN_LANDMARKS: TownLandmark[] = [
  {
    id: 'panchpir_complex',
    name: 'পাঁচ পীর মসজিদ, মাদ্রাসা ও মাজার',
    kind: 'panchpir_complex',
    x: 42,
    z: -310,
    w: 24,
    d: 24,
    h: 10,
    hasCourtyard: true,
    color: '#e8e2cc',
  },
  { id: 'ohab_tower', name: 'OHAB TOWER (ওহাব টাওয়ার)', kind: 'apartment', x: 108, z: -374, w: 18, d: 16, h: 24, color: '#d8ccb8' },
  { id: 'shaheed_mor', name: 'শহীদ বীর মুক্তিযোদ্ধা মোড়', kind: 'monument', x: -16, z: -362, w: 10, d: 10, h: 7 },
  { id: 'dewan_bari', name: 'দেওয়ান বাড়ি', kind: 'apartment', x: 152, z: -398, w: 15, d: 14, h: 10, color: '#e5ddd0' },
  { id: 'success_plaza', name: 'Success Plaza', kind: 'market', x: 204, z: -412, w: 18, d: 14, h: 14, color: '#d9c5a3' },
  { id: 'mim_electronics', name: 'Mim Electronics & Hardwares', kind: 'shop', x: 288, z: -318, w: 14, d: 10, h: 9, color: '#bae6fd' },
  { id: 'tech_multiverse', name: 'Tech Multiverse', kind: 'shop', x: 355, z: -182, w: 14, d: 10, h: 10, color: '#cbd5e1' },
  { id: 'kumrail_cemetery', name: 'কুমড়াইল জান্নাতুল বাকী কবরস্থান', kind: 'cemetery', x: 315, z: -125, w: 24, d: 18, h: 2 },
  { id: 'ambagan_johir', name: 'আমবাগান জহির', kind: 'shop', x: 472, z: -126, w: 14, d: 10, h: 9, color: '#fef08a' },
  { id: 'govt_food_store', name: 'Government Food Store', kind: 'govt', x: 522, z: -116, w: 18, d: 14, h: 11, color: '#e2e8f0' },
  { id: 'rohan_cottage', name: 'Rohan Cottage', kind: 'apartment', x: 445, z: -325, w: 14, d: 12, h: 11, color: '#f1f5f9' },
  { id: 'kumrail_school', name: 'Kumrail Govt Primary School', kind: 'school', x: 328, z: -368, w: 20, d: 14, h: 9, color: '#fef3c7' },
  { id: 'kagjiapara_mosque', name: 'কাগজিয়াপাড়া দারুল জান্নাত মসজিদ', kind: 'mosque', x: 34, z: -485, w: 16, d: 14, h: 10 },
  { id: 'fekon_bibi_mosque', name: 'Fekon Bibi Jame Mosque', kind: 'mosque', x: -85, z: -385, w: 16, d: 14, h: 10 },
  { id: 'anisur_playground', name: 'আনিসুর রহমান খেলার মাঠ', kind: 'park', x: -55, z: -475, w: 32, d: 24, h: 1 },

  // Pathantola / Pouroshova / Girls School / Boro Bazar Temple / Bazar
  { id: 'siam_sifat_tower', name: 'Siam Sifat Tower', kind: 'apartment', x: -115, z: -292, w: 15, d: 13, h: 22, color: '#d4dbe4' },
  { id: 'dhamrai_pouroshova', name: 'ধামরাই পৌরসভা', kind: 'govt', x: -170, z: -290, w: 24, d: 16, h: 12, color: '#f8fafc' },
  { id: 'math_6', name: '৬ নং মাঠ', kind: 'park', x: -92, z: -348, w: 26, d: 20, h: 1 },
  { id: 'animal_hospital', name: 'উপজেলা প্রাণিসম্পদ হাসপাতাল', kind: 'hospital', x: -65, z: -358, w: 16, d: 12, h: 9 },
  { id: 'tazkiyatul_madrasha', name: 'তাজকিয়াতুল উম্মাহ বালিকা মাদ্রাসা', kind: 'madrasa', x: -202, z: -362, w: 18, d: 12, h: 9 },
  { id: 'dhamrai_girls_school', name: 'ধামরাই গার্লস হাই স্কুল', kind: 'school', x: -152, z: -342, w: 24, d: 15, h: 10, color: '#fde68a' },
  { id: 'moloyghat_mosque', name: 'মলয়ঘাট জামে মসজিদ', kind: 'mosque', x: -216, z: -428, w: 16, d: 14, h: 10 },
  { id: 'boro_bazar_temple', name: 'ধামরাই বড় বাজার মন্দির', kind: 'temple', x: -294, z: -366, w: 18, d: 15, h: 12 },
  { id: 'dhamrai_bazar', name: 'ধামরাই বাজার', kind: 'market', x: -498, z: -115, w: 26, d: 22, h: 11, color: '#f59e0b' },
  { id: 'bazar_boro_masjid', name: 'ধামরাই বাজার বড় মসজিদ', kind: 'mosque', x: -496, z: -155, w: 18, d: 14, h: 11 },
  { id: 'rasha_pharma', name: 'Rasha Pharma', kind: 'shop', x: -446, z: -120, w: 12, d: 10, h: 8, color: '#fee2e2' },
  { id: 'flavours', name: 'Flavours / Hungry Station / Tasty Treat', kind: 'restaurant', x: -450, z: -245, w: 14, d: 24, h: 9, color: '#fed7aa' },
  { id: 'dutch_bangla_ft', name: 'Dutch-Bangla Fast Track', kind: 'bank', x: -446, z: -65, w: 12, d: 10, h: 9, color: '#dbeafe' },
  { id: 'ac_land', name: 'AC LAND OFFICE DHAMRAI', kind: 'govt', x: -494, z: -32, w: 18, d: 14, h: 10, color: '#e2e8f0' },
  { id: 'walton_plaza', name: 'Walton Plaza Dhamrai', kind: 'shop', x: -430, z: 32, w: 16, d: 12, h: 12, color: '#bfdbfe' },
  { id: 'janata_bank', name: 'Janata Bank', kind: 'bank', x: -468, z: 95, w: 15, d: 12, h: 11, color: '#e0f2fe' },
  { id: 'habib_diagnostic', name: 'Habib Diagnostic Center', kind: 'hospital', x: -412, z: 142, w: 16, d: 12, h: 11 },
  { id: 'sundarban_courier', name: 'Sundarban Courier Service', kind: 'shop', x: -452, z: 198, w: 14, d: 10, h: 8, color: '#fef08a' },
  { id: 'suzuki_motors', name: 'Suzuki Lucky Motors', kind: 'shop', x: -406, z: 255, w: 16, d: 12, h: 9, color: '#dbeafe' },
  { id: 'momtaz_hospital', name: 'মমতাজ হাসপাতাল', kind: 'hospital', x: -466, z: 345, w: 18, d: 14, h: 12 },
  { id: 'lakuria_masjid', name: 'লাকুড়িয়াপাড়া জামে মসজিদ', kind: 'mosque', x: -375, z: -18, w: 14, d: 12, h: 10 },
  { id: 'lakuria_madrasa', name: 'লাকুড়িয়াপাড়া মাদ্রাসা', kind: 'madrasa', x: -585, z: -48, w: 16, d: 12, h: 9 },

  // Upazila Parishad & North Temples
  { id: 'upazila_parishad', name: 'ধামরাই উপজেলা পরিষদ', kind: 'govt', x: -402, z: -455, w: 22, d: 16, h: 11, color: '#f1f5f9' },
  { id: 'shiva_temple', name: 'শ্রী শ্রী শিব মন্দির', kind: 'temple', x: -332, z: -458, w: 14, d: 12, h: 11 },
  { id: 'btcl_office', name: 'BTCL Office Dhamrai', kind: 'govt', x: -294, z: -488, w: 16, d: 12, h: 10, color: '#e2e8f0' },
  { id: 'islamnagar_mosque', name: 'ইসলামনগর বায়তুন নূর মসজিদ', kind: 'mosque', x: -292, z: -535, w: 16, d: 14, h: 10 },
  { id: 'kayetpara_kali', name: 'কায়েতপাড়া কালী মন্দির', kind: 'temple', x: -435, z: -555, w: 16, d: 14, h: 12 },

  // Hardinge / College Rd / Islampur Rd / N5
  { id: 'hardinge_college', name: 'ধামরাই সরকারি হার্ডিঞ্জ স্কুল ও কলেজ', kind: 'college', x: -202, z: -120, w: 26, d: 18, h: 13, color: '#fed7aa' },
  { id: 'barnamala_school', name: 'বর্ণমালা হাই স্কুল', kind: 'school', x: -92, z: -152, w: 18, d: 12, h: 9, color: '#fef3c7' },
  { id: 'pathantola_shahi', name: 'পাঠানটোলা শাহী মসজিদ', kind: 'mosque', x: 104, z: -85, w: 18, d: 14, h: 11 },
  { id: 'dhamrai_thana', name: 'ধামরাই থানা (Police Station)', kind: 'police', x: -198, z: -65, w: 20, d: 14, h: 10 },
  { id: 'cinema_hall_mor', name: 'সিমা হল মোড়', kind: 'market', x: -145, z: -62, w: 16, d: 12, h: 10, color: '#f5d0fe' },
  { id: 'model_town_mosque', name: 'ধামরাই মডেল টাউন মসজিদ', kind: 'mosque', x: -142, z: -10, w: 16, d: 14, h: 11 },
  { id: 'freedom_chottor', name: 'স্বাধীনতা চত্বর', kind: 'monument', x: -92, z: 45, w: 12, d: 12, h: 9 },
  { id: 'dhamrai_govt_college', name: 'ধামরাই সরকারি কলেজ', kind: 'college', x: -45, z: 58, w: 24, d: 18, h: 14, color: '#e2e8f0' },
  { id: 'college_mosque', name: 'ধামরাই কলেজ মসজিদ', kind: 'mosque', x: -42, z: 115, w: 14, d: 12, h: 10 },
  { id: 'sanchita_school', name: 'সঞ্চিতা আইডিয়াল স্কুল', kind: 'school', x: -6, z: 175, w: 18, d: 12, h: 9 },
  { id: 'star_mess_12', name: '12 Star Mess / Battery Goly', kind: 'apartment', x: 16, z: 278, w: 15, d: 12, h: 14, color: '#fbcfe8' },
  { id: 'barat_center', name: 'BARAT CENTER (বরাত সেন্টার)', kind: 'market', x: 75, z: 440, w: 22, d: 16, h: 16, color: '#bfdbfe' },
  { id: 'brac_office', name: 'BRAC Office', kind: 'govt', x: 125, z: 325, w: 18, d: 14, h: 12, color: '#fbcfe8' },
  { id: 'amin_model_mosque', name: 'আমিন মডেল টাউন জামে মসজিদ', kind: 'mosque', x: -248, z: 102, w: 14, d: 12, h: 10 },
  { id: 'buro_bd', name: 'BURO Bangladesh', kind: 'bank', x: 228, z: -2, w: 16, d: 12, h: 10, color: '#dbeafe' },
  { id: 'baitul_mamur', name: 'বায়তুল মামুর জামে মসজিদ', kind: 'mosque', x: 256, z: 82, w: 16, d: 13, h: 11 },
  { id: 'polytechnic', name: 'ধামরাই পলিটেকনিক ইনস্টিটিউট', kind: 'college', x: 242, z: 350, w: 28, d: 18, h: 14, color: '#e2e8f0' },
  { id: 'upazila_health_east', name: 'উপজেলা স্বাস্থ্য কমপ্লেক্স (ইসলামপুর)', kind: 'hospital', x: 595, z: 28, w: 24, d: 16, h: 13 },
  { id: 'upazila_health_mosque', name: 'স্বাস্থ্য কমপ্লেক্স মসজিদ', kind: 'mosque', x: 545, z: 28, w: 15, d: 12, h: 10 },
  { id: 'seba_medical', name: 'Seba Medical Centre', kind: 'hospital', x: 572, z: 135, w: 16, d: 12, h: 11 },
  { id: 'city1_hospital', name: 'City-1 Hospital', kind: 'hospital', x: 635, z: 185, w: 16, d: 12, h: 11 },
  { id: 'afra_pet', name: 'AFRA Pet Care', kind: 'shop', x: 645, z: 250, w: 12, d: 10, h: 8, color: '#fecaca' },
  { id: 'monno_restaurant', name: 'মুন্নু হাইওয়ে রেস্টুরেন্ট', kind: 'restaurant', x: 358, z: 378, w: 20, d: 14, h: 10, color: '#fed7aa' },
  { id: 'chayanica_hospital', name: 'চয়নিকা হাসপাতাল', kind: 'hospital', x: 595, z: 318, w: 18, d: 14, h: 12 },
  { id: 'nn_cng', name: 'N&N CNG স্টেশন', kind: 'shop', x: -205, z: 446, w: 18, d: 12, h: 7, color: '#bbf7d0' },

  // 14 Battery Charging Stations — aligned beside new road hubs!
  { id: 'chg_dhulivita', name: 'ঢুলিভিটা চার্জিং গ্যারেজ (N5)', kind: 'charging', x: -412, z: 448, w: 12, d: 9, h: 6 },
  { id: 'chg_momtaz', name: 'মমতাজ হাসপাতাল চার্জিং (R315)', kind: 'charging', x: -412, z: 325, w: 11, d: 8, h: 6 },
  { id: 'chg_bazar', name: 'ধামরাই বাজার চার্জিং পয়েন্ট', kind: 'charging', x: -446, z: -158, w: 12, d: 9, h: 6 },
  { id: 'chg_upazila', name: 'উপজেলা পরিষদ চার্জিং (উত্তর)', kind: 'charging', x: -472, z: -420, w: 11, d: 8, h: 6 },
  { id: 'chg_boro_temple', name: 'বড় বাজার মন্দির চার্জিং', kind: 'charging', x: -252, z: -315, w: 11, d: 8, h: 6 },
  { id: 'chg_girls_school', name: 'গার্লস স্কুল রোড চার্জিং', kind: 'charging', x: -168, z: -302, w: 11, d: 8, h: 6 },
  { id: 'chg_pouroshova', name: 'পৌরসভা / পাঠানটোলা চার্জিং', kind: 'charging', x: -62, z: -290, w: 11, d: 8, h: 6 },
  { id: 'chg_panchpir', name: 'পাঁচ পীর মসজিদ চার্জিং স্টেশন', kind: 'charging', x: 52, z: -365, w: 12, d: 9, h: 6 },
  { id: 'chg_hardinge', name: 'হার্ডিঞ্জ স্কুল রোড চার্জিং', kind: 'charging', x: -258, z: -95, w: 11, d: 8, h: 6 },
  { id: 'chg_college', name: 'কলেজ রোড চার্জিং গ্যারেজ', kind: 'charging', x: -35, z: 148, w: 12, d: 9, h: 6 },
  { id: 'chg_barat_n5', name: 'বরাত সেন্টার চার্জিং (N5)', kind: 'charging', x: 78, z: 436, w: 11, d: 8, h: 6 },
  { id: 'chg_kaliagar', name: 'কালিয়াগর / পলিটেকনিক চার্জিং', kind: 'charging', x: 252, z: 205, w: 11, d: 8, h: 6 },
  { id: 'chg_kumrail', name: 'কুমড়াইল আমবাগান চার্জিং পয়েন্ট', kind: 'charging', x: 465, z: -78, w: 12, d: 9, h: 6 },
  { id: 'chg_islampur', name: 'ইসলামপুর হাসপাতাল চার্জিং গ্যারেজ', kind: 'charging', x: 575, z: 85, w: 12, d: 9, h: 6 },
];

// Named passenger pickup & drop-off stops aligned cleanly along the new TOWN_ROADS
export const TOWN_STOPS: TownStop[] = [
  { id: 'ts_dhulivita', name: 'ঢুলিভিটা ফুটওভার ব্রিজ', x: -430, z: 472 },
  { id: 'ts_momtaz', name: 'মমতাজ হাসপাতাল', x: -438, z: 310 },
  { id: 'ts_walton', name: 'ওয়ালটন প্লাজা', x: -454, z: 28 },
  { id: 'ts_ac_land', name: 'এসি ল্যান্ড অফিস', x: -467, z: -34 },
  { id: 'ts_bazar', name: 'ধামরাই বাজার', x: -472, z: -128 },
  { id: 'ts_tasty_treat', name: 'টেস্টি ট্রিট মোড়', x: -474, z: -248 },
  { id: 'ts_upazila', name: 'উপজেলা পরিষদ', x: -398, z: -427 },
  { id: 'ts_boro_temple', name: 'ধামরাই বড় বাজার মন্দির', x: -272, z: -343 },
  { id: 'ts_girls_school', name: 'ধামরাই গার্লস হাই স্কুল', x: -146, z: -313 },
  { id: 'ts_pouroshova', name: 'ধামরাই পৌরসভা', x: -149, z: -264 },
  { id: 'ts_6no_math', name: '৬ নং মাঠ / প্রাণিসম্পদ হাসপাতাল', x: -86, z: -315 },
  { id: 'ts_shaheed_mor', name: 'শহীদ বীর মুক্তিযোদ্ধা মোড়', x: -16, z: -339 },
  { id: 'ts_panchpir', name: 'পাঁচ পীর মসজিদ, মাদ্রাসা ও মাজার', x: 38, z: -341 },
  { id: 'ts_ohab', name: 'ওহাব টাওয়ার', x: 91, z: -350 },
  { id: 'ts_success', name: 'সাকসেস প্লাজা (কুমড়াইল)', x: 198, z: -390 },
  { id: 'ts_mim', name: 'মিম ইলেকট্রনিক্স', x: 268, z: -330 },
  { id: 'ts_kumrail_school', name: 'কুমড়াইল প্রাইমারি স্কুল', x: 322, z: -344 },
  { id: 'ts_ambagan', name: 'আমবাগান জহির মোড়', x: 494, z: -103 },
  { id: 'ts_health_east', name: 'ইসলামপুর উপজেলা হাসপাতাল', x: 569, z: 33 },
  { id: 'ts_city1', name: 'সিটি-১ হাসপাতাল', x: 601, z: 143 },
  { id: 'ts_chayanica', name: 'চয়নিকা হাসপাতাল (N5)', x: 624, z: 285 },
  { id: 'ts_monno', name: 'মুন্নু হাইওয়ে রেস্টুরেন্ট', x: 341, z: 410 },
  { id: 'ts_polytechnic', name: 'ধামরাই পলিটেকনিক', x: 270, z: 312 },
  { id: 'ts_pathantola_shahi', name: 'পাঠানটোলা শাহী মসজিদ', x: 105, z: -109 },
  { id: 'ts_hardinge', name: 'হার্ডিঞ্জ সরকারি স্কুল ও কলেজ', x: -176, z: -138 },
  { id: 'ts_thana', name: 'ধামরাই থানা / সিমা হল মোড়', x: -168, z: -84 },
  { id: 'ts_govt_college', name: 'ধামরাই সরকারি কলেজ', x: -91, z: 20 },
  { id: 'ts_barat_center', name: 'বরাত সেন্টার (কলেজ রোড N5)', x: 46, z: 462 },
  { id: 'ts_battery_goly', name: 'ব্যাটারি গলি', x: -10, z: 286 },
  { id: 'ts_amin_mosque', name: 'আমিন মডেল টাউন মসজিদ', x: -228, z: 112 },
  { id: 'ts_lakuria', name: 'লাকুড়িয়াপাড়া মাদ্রাসা', x: -569, z: -62 },
];

// Authentic Bangladeshi boundary-wall writings, posters & tasteful 2024 July–August Independence Graffiti!
export const WALL_ART_SPOTS: WallArtSpot[] = [
  { id: 'wa_1', kind: 'no_urinate', x: -454, z: -120, rotY: -Math.PI / 2, width: 8.5 },
  { id: 'wa_2', kind: 'jiner_badsha', x: -446, z: -20, rotY: -Math.PI / 2, width: 7.5 },
  { id: 'wa_3', kind: 'july_2024_a', x: -340, z: -312, rotY: 0, width: 10.5 },
  { id: 'wa_4', kind: 'tantrik', x: -210, z: -316, rotY: 0, width: 7.5 },
  { id: 'wa_5', kind: 'july_2024_b', x: -110, z: -298, rotY: 0, width: 10.5 },
  { id: 'wa_6', kind: 'no_urinate', x: 18, z: -326, rotY: 0, width: 8 },
  { id: 'wa_7', kind: 'july_2024_c', x: 115, z: -332, rotY: -Math.PI / 2, width: 9.5 },
  { id: 'wa_8', kind: 'jiner_badsha', x: 245, z: -345, rotY: -0.65, width: 7.5 },
  { id: 'wa_9', kind: 'no_urinate', x: 405, z: -112, rotY: Math.PI, width: 8.5 },
  { id: 'wa_10', kind: 'july_2024_a', x: 552, z: -15, rotY: -Math.PI / 2, width: 10 },
  { id: 'wa_11', kind: 'tantrik', x: -154, z: -110, rotY: Math.PI / 2, width: 7.5 },
  { id: 'wa_12', kind: 'july_2024_b', x: -55, z: 120, rotY: -Math.PI / 2, width: 10.5 },
  { id: 'wa_13', kind: 'july_2024_c', x: 5, z: 300, rotY: -Math.PI / 2, width: 10 },
  { id: 'wa_14', kind: 'jiner_badsha', x: 130, z: -116, rotY: Math.PI, width: 7.5 },
  { id: 'wa_15', kind: 'no_urinate', x: 215, z: 45, rotY: -Math.PI / 2, width: 8 },
  { id: 'wa_16', kind: 'tantrik', x: -418, z: 345, rotY: -Math.PI / 2, width: 7.5 },
];
