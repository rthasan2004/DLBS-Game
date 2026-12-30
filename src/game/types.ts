export type DhakaRouteId = 'bijoy_sarani' | 'farmgate_shahbagh' | 'minto_kakrail';
export type TripDirection = 'outbound' | 'return';
export type GearMode = 'auto' | 'manual';
export type AutoGear = 'D' | 'N' | 'R';
export type SteeringMode = 'wheel' | 'buttons';
export type CameraMode = 'chase' | 'cockpit' | 'side';
export type WeatherPreset = 'live' | 'dawn_fog' | 'day' | 'overcast' | 'sunset' | 'night' | 'rain';
export type HornUpgrade = 'standard' | 'hydraulic' | 'musical';
export type IndicatorState = 'none' | 'left' | 'right' | 'hazard';
export type WheelColorId = 'silver' | 'black' | 'gold' | 'red' | 'blue' | 'emerald' | 'orange' | 'purple';
export type InteriorThemeId = 'classic' | 'blue' | 'crimson' | 'emerald' | 'amber' | 'purple' | 'tan' | 'ivory';
export type SteeringCoverId = 'black' | 'red' | 'blue' | 'gold' | 'green' | 'orange' | 'purple' | 'white';

export type BusCompanyId =
  | 'dlink'
  | 'rajdhani'
  | 'sb_link'
  | 'thikana'
  | 'sebalink'
  | 'selfie'
  | 'moumita'
  | 'savar'
  | 'boishakhi'
  | 'shefali'
  | 'labbaik'
  | 'hanif'
  | 'royal'
  | 'sonar_tori'
  | 'nabil'
  | 'shyamoli'
  | 'lal_sobuj'
  | 'nabila'
  | 'nadim'
  | 'green_line';

export type VehicleKind =
  | 'bus'
  | 'auto'
  | 'leguna'
  | 'mini_highway'
  | 'motorcycle'
  | 'car'
  | 'hiace'
  | 'mini_truck'
  | 'truck';

export type UniformType =
  | 'dhamrai_college_boy'
  | 'dhamrai_college_girl'
  | 'hardinge_boy'
  | 'hardinge_girl'
  | 'afaz_boy'
  | 'afaz_girl'
  | 'madrasa'
  | 'mirza_golam'
  | 'nabinagar_student'
  | 'savar_student'
  | 'civilian_lungi'
  | 'civilian_panjabi'
  | 'civilian_shirt'
  | 'civilian_saree'
  | 'civilian_salwar'
  | 'civilian_burqa'
  | 'hawker';

export type LandmarkKind =
  | 'mosque'
  | 'madrasa'
  | 'hospital'
  | 'school'
  | 'market'
  | 'factory'
  | 'cng'
  | 'wash'
  | 'shop_row'
  | 'restaurant'
  | 'tower'
  | 'apartment'
  | 'monument'
  | 'park'
  | 'pond'
  | 'lake'
  | 'depot'
  | 'stadium'
  | 'police'
  | 'bank'
  | 'showroom'
  | 'nursery'
  | 'army_gate'
  | 'metro_station'
  | 'govt'
  | 'fountain';

export type RouteBranch = 'shared' | DhakaRouteId;

export interface Vec2 {
  x: number;
  z: number;
}

export interface StopDef {
  id: string;
  name: string;
  shortName: string;
  calloutName: string;
  km: number;
  branch: RouteBranch;
  side: 'left' | 'right' | 'both';
  isMajor: boolean;
  hasStudent?: UniformType[];
  passengerDemand: number;
  pos?: Vec2;
}

export interface LandmarkDef {
  id: string;
  name: string;
  kind: LandmarkKind;
  branch: RouteBranch;
  km: number;
  side: 'left' | 'right' | 'center';
  color?: string;
  scale?: number;
}

export interface BridgeDef {
  id: string;
  name: string;
  branch: RouteBranch;
  kmStart: number;
  kmEnd: number;
  height: number;
  hasRoundRamp?: boolean;
  isLake?: boolean;
}

export interface OverbridgeDef {
  id: string;
  name: string;
  branch: RouteBranch;
  km: number;
  style: 'foot' | 'traffic' | 'flyover' | 'elevated' | 'metro';
  lengthKm?: number;
}

export interface PumpDef {
  id: string;
  name: string;
  branch: RouteBranch;
  km: number;
  side: 'left' | 'right';
  fuelTypes: ('CNG' | 'LPG' | 'ডিজেল')[];
  hasWash?: boolean;
}

export interface WashDef {
  id: string;
  name: string;
  branch: RouteBranch;
  km: number;
  side: 'left' | 'right';
  price: number;
}

export interface SideRoadDef {
  id: string;
  name: string;
  branch: RouteBranch;
  km: number;
  side: 'left' | 'right' | 'both';
  angleOffset?: number;
  width?: number;
}

export interface JamZoneDef {
  id: string;
  name: string;
  branch: RouteBranch;
  kmStart: number;
  kmEnd: number;
  severity: 'medium' | 'heavy';
}

export interface BusTierSpec {
  tier: 1 | 2 | 3 | 4;
  name: string;
  subtitle: string;
  price: number;
  maxSpeedKmh: number;
  accel: number;
  brakeForce: number;
  tankCapacity: number;
  initialDirt: number;
  initialHealth: number;
  seatCapacity: number;
  conditionLabel: string;
}

export interface PoliceCase {
  id: string;
  reason: string;
  fine: number;
  location: string;
  timeText: string;
}

export interface PlayerSaveState {
  cash: number;
  ownedTiers: number[];
  activeTier: 1 | 2 | 3 | 4;
  customBusName: string;
  hornUpgrade: HornUpgrade;
  headlightUpgrade: 1 | 2;
  bumperUpgrade: 1 | 2;
  wheelCoverUpgrade: 1 | 2;
  wheelColor?: WheelColorId;
  interiorTheme: InteriorThemeId;
  steeringCover: SteeringCoverId;
  stickerPack: 'classic' | 'royal' | 'sport';
  steeringMode: SteeringMode;
  gearMode: GearMode;
  weatherPreset: WeatherPreset;
  health: number;
  fuel: number;
  mudLevel: number;
  cases: PoliceCase[];
  impounded: boolean;
  totalTrips: number;
  totalEarnings: number;
  totalPassengers: number;
  platePrimary: 'গুলিস্তান' | 'ধামরাই সার্ভিস';
}

export interface BoardedPassenger {
  id: string;
  destStopId: string;
  destStopName: string;
  fare: number;
  uniform: UniformType;
  announcedDrop: boolean;
}

export type PlayNetworkMode = 'offline' | 'online';

export interface RemotePlayerState {
  id: string;
  mode?: 'bus' | 'rickshaw';
  busName: string;
  tier: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  direction: TripDirection;
  routeId: string;
  indicator: IndicatorState;
  headlights: boolean;
  mudLevel: number;
  plateText: string;
  frameColor?: string;
  hoodColor?: string;
  earnings?: number;
  trips?: number;
  updatedAt: number;
}

export interface HudSnapshot {
  started: boolean;
  paused: boolean;
  speedKmh: number;
  rpm: number;
  autoGear: AutoGear;
  manualGear: number; // -1=R, 0=N, 1..5
  gearMode: GearMode;
  steeringMode: SteeringMode;
  steeringAngle: number; // -1..1
  engineOn: boolean;
  doorsOpen: boolean;
  headlightsMode: 0 | 1 | 2;
  wiperMode: 0 | 1 | 2;
  indicator: IndicatorState;
  cameraMode: CameraMode;
  handbrake: boolean;
  direction: TripDirection;
  routeId: DhakaRouteId;
  activeBranch: RouteBranch;
  currentKm: number;
  totalTripKm: number;
  remainingTripKm: number;
  nextStopName: string;
  nextStopCallout: string;
  nextStopDistM: number;
  atStopId: string | null;
  atStopName: string | null;
  waitingAtStop: number;
  passengers: number;
  seatCapacity: number;
  fareEarnedTrip: number;
  cash: number;
  fuel: number;
  fuelCapacity: number;
  health: number;
  mudLevel: number;
  casesCount: number;
  impounded: boolean;
  cases: PoliceCase[];
  bstTimeText: string;
  weatherLabel: string;
  weatherPreset: WeatherPreset;
  isRaining: boolean;
  studentsActive: boolean;
  helperText: string;
  nearPump: PumpDef | null;
  nearWash: WashDef | null;
  showRouteFork: boolean;
  canUturnAtGulistan: boolean;
  completedLeg: null | {
    direction: TripDirection;
    passengers: number;
    fare: number;
    fines: number;
    distanceKm: number;
  };
  onlinePlayers: number;
  wsConnected: boolean;
  networkMode: PlayNetworkMode;
  radioOn: boolean;
  radioTrackName: string;
  alertText: string;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  remoteMiniDots: Array<{ x: number; z: number; name: string }>;
  jamAhead: boolean;
  liveTrafficSource?: 'live' | 'fallback';
  plateText: string;
  activeSignal?: { name: string; color: 'red' | 'yellow' | 'green'; distM: number } | null;
}

export interface ControlInputState {
  steer: number; // -1 left, +1 right
  throttle: boolean;
  brake: boolean;
  handbrake: boolean;
}
