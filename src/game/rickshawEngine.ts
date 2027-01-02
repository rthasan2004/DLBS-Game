import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getWsUrl } from '../utils/backendUrl';
import {
  TOWN_BOUNDS,
  TOWN_LANDMARKS,
  TOWN_ROADS,
  TOWN_STOPS,
  TOWN_WATERBODIES,
  type TownPoint,
  type TownRoad,
  type TownStop,
} from './dhamraiData';
import {
  animateRickshawRig,
  applyRickshawPaint,
  BILLBOARD_SPECS,
  buildAiBicycle,
  buildAngryChaserActor,
  buildBazarStall,
  buildBrokenManhole,
  buildBrokenTowVehicle,
  buildDropoffBeacon,
  buildKalaRajuActor,
  buildKalaRajuMotorbike,
  buildRickshawModel,
  buildTownCar,
  buildTownCng,
  buildTownLandmark,
  buildTownMotorbike,
  buildWaitingGroupMarker,
  buildWalkingPedestrian,
  createBillboardTexture,
  createBrickFootpathTexture,
  createDirectionBoardTexture,
  createGroundShopInteriorPair,
  createLampGroundGlowTexture,
  createPlainAsphaltTexture,
  createRoadAlertSignTexture,
  createShopAwningTexture,
  createShopShelfTexture,
  createSkyDomeTexture,
  createSpeedBreakerTexture,
  createTownRoadTexture,
  createTownSignTexture,
  createTownUpperFacadePair,
  getResolvedCustomRickshawBuildingsGlb,
  posterTexture,
  preloadCustomRickshawBuildingsGlb,
  createYellowBlackCurbTexture,
  createZebraCrosswalkTexture,
  setRickshawPassengers,
  WALL_POSTER_SPECS,
  type BengaliPersona,
  type PedestrianRig,
  type RickshawRig,
  type RoadAlertSignKind,
} from './rickshawModels';
import {
  getDailyGoalItems,
  loadDailyGoalState,
  persistDailyGoalState,
  pickPassengerDialogue,
  type DailyGoalItem,
  type DailyGoalState,
  type DialogueCategory,
} from './rickshawEvents';
import { getBatterySpec } from './rickshawCatalog';
import { preloadCustomBicycleGlbs, preloadCustomCarGlb, preloadRedMotorcycleGlb } from './models';
import { RICKSHAW_TIERS, type RickshawCustomState } from '../components/RickshawGarageModal';
import type { PlayNetworkMode, RemotePlayerState } from './types';

export type RickshawWeatherPreset = 'morning' | 'day' | 'sunset' | 'dawn_fog' | 'overcast' | 'rain' | 'night';
export type RickshawCameraMode = 'chase' | 'cockpit' | 'wide';

export interface RickshawHudSnapshot {
  speedKmh: number;
  batteryPct: number;
  cash: number;
  todayCash: number;
  health: number;
  wrecked: boolean;
  tripsCompleted: number;
  currentRoadName: string;
  nearChargingName: string | null;
  nearChargingPoint: null | { name: string; price: number };
  lowBatteryAlert: null | { pct: number; nearestName: string; distM: number };
  canChargeHere: boolean;
  charging: boolean;
  headlightsOn: boolean;
  cameraMode: RickshawCameraMode;
  weatherPreset: RickshawWeatherPreset;
  weatherLabel: string;
  weatherAutoMode: boolean;
  isRain: boolean;
  carrying: null | {
    destName: string;
    fare: number;
    distM: number;
    destX: number;
    destZ: number;
    count: number;
  };
  nearestWaiting: null | {
    name: string;
    distM: number;
  };
  waitingPoints: Array<{ x: number; z: number }>;
  chargingPoles: Array<{ x: number; z: number }>;
  towSpots: Array<{ x: number; z: number }>;
  trafficDots: Array<{ x: number; z: number; kind: 'rickshaw' | 'bike' | 'car' | 'cng' | 'motorbike' }>;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  toastText: string;
  passengerBubble: string;
  reverseWarning: boolean;
  wrongWay: boolean;
  boostActive: boolean;
  stuckInPothole: boolean;
  potholeProgress: number;
  kalaRaju: null | {
    phase: 'overtaking' | 'blocking' | 'slapping' | 'fleeing' | 'knocked';
    stolenAmount: number;
    distM: number;
    timeLeft: number;
    x: number;
    z: number;
    heading: number;
  };
  slapBurst: boolean;
  fleeingPassenger: null | {
    fare: number;
    distM: number;
    timeLeft: number;
    x: number;
    z: number;
  };
  crowdChase: null | {
    count: number;
    nearestDistM: number;
  };
  towing: null | {
    targetName: string;
    distM: number;
    destX: number;
    destZ: number;
  };
  dailyGoals: DailyGoalItem[];
  redFlash: boolean;
  isNight: boolean;
  networkMode: PlayNetworkMode;
  onlinePlayers: number;
  wsConnected: boolean;
  remoteDots: Array<{ x: number; z: number; name: string }>;
}

interface WaitingSlot {
  stop: TownStop;
  count: number;
  persona?: BengaliPersona;
  mesh: THREE.Group;
}

interface RoadGraphNode {
  id: number;
  x: number;
  z: number;
  edgeIds: number[];
}

interface RoadGraphEdge {
  id: number;
  a: number;
  b: number;
  len: number;
  ux: number;
  uz: number;
  nx: number;
  nz: number;
  road: TownRoad;
  width: number;
}

interface MovingRoadActor {
  kind: 'rickshaw' | 'bike' | 'car' | 'cng' | 'motorbike';
  edgeId: number;
  t: number;
  dir: 1 | -1;
  laneSide: number;
  avoidOffset: number;
  yieldTimer: number;
  waitTimer: number;
  hitCooldown: number;
  speedMs: number;
  baseSpeedMs: number;
  currentSpeedMs: number;
  halfLen: number;
  halfWid: number;
  x: number;
  z: number;
  fx: number;
  fz: number;
  heading: number;
  group: THREE.Group;
  wheels: THREE.Object3D[];
}

type VendorKind = 'veg' | 'fruit' | 'fuchka' | 'chotpoti' | 'jhalmuri' | 'tea';

interface VendorStallInstance {
  x: number;
  z: number;
  yBase: number;
  rotY: number;
  kind: VendorKind;
  seed: number;
  custCount: 1 | 2;
  smashedTimer: number;
  smashDir: number;
}

interface StaticHumanInstance {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  shirtHex: number;
  lowerHex: number;
  skinHex: number;
  fallenTimer: number;
  fallDir: number;
  hitCooldown: number;
}

interface CrossingPedActor {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  t: number;
  dir: 1 | -1;
  waitTimer: number;
  speedMs: number;
  phase: number;
  fallenTimer: number;
  fallDir: number;
  hitCooldown: number;
  scale: number;
  shirtHex: number;
  lowerHex: number;
  skinHex: number;
}

interface WalkingPedActor {
  road: TownRoad;
  segIdx: number;
  t: number;
  dir: 1 | -1;
  side: 1 | -1;
  groupOffset: number;
  speedMs: number;
  phase: number;
  scale: number;
  shirtHex: number;
  lowerHex: number;
  skinHex: number;
}

interface WalkTransition {
  rig: PedestrianRig;
  start: THREE.Vector3;
  end: THREE.Vector3;
  progress: number;
  onDone?: () => void;
}

interface JunctionNode {
  x: number;
  z: number;
  radius: number;
  isMajor: boolean;
}

interface PlacedRect {
  x: number;
  z: number;
  radius: number;
}

interface WeatherConfig {
  label: string;
  skyTop: string;
  skyMid: string;
  skyBot: string;
  fogHex: number;
  fogNear: number;
  fogFar: number;
  hemiSky: number;
  hemiGround: number;
  hemiInt: number;
  sunColor: number;
  sunInt: number;
  exposure: number;
  buildingGlow: number;
  lampGlow: number;
  roadRough: number;
  roadMetal: number;
  autoLights: boolean;
}

const WEATHER_CONFIGS: Record<RickshawWeatherPreset, WeatherConfig> = {
  morning: {
    label: 'সকাল',
    skyTop: '#5b93cf',
    skyMid: '#bfd8ec',
    skyBot: '#f5dfc8',
    fogHex: 0xebd9c6,
    fogNear: 46,
    fogFar: 210,
    hemiSky: 0xfff0dd,
    hemiGround: 0x4f5c43,
    hemiInt: 1.12,
    sunColor: 0xffe4bc,
    sunInt: 1.55,
    exposure: 1.1,
    buildingGlow: 0.25,
    lampGlow: 0.45,
    roadRough: 0.84,
    roadMetal: 0.03,
    autoLights: false,
  },
  sunset: {
    label: 'সোনালি',
    skyTop: '#6d7fa8',
    skyMid: '#ca9a88',
    skyBot: '#e8b392',
    fogHex: 0xe2ad8c,
    fogNear: 36,
    fogFar: 185,
    hemiSky: 0xffdfc4,
    hemiGround: 0x5c4d40,
    hemiInt: 1.05,
    sunColor: 0xffcfa0,
    sunInt: 1.65,
    exposure: 1.12,
    buildingGlow: 0.48,
    lampGlow: 0.85,
    roadRough: 0.82,
    roadMetal: 0.04,
    autoLights: false,
  },
  day: {
    label: 'দুপুর',
    skyTop: '#4c8ed6',
    skyMid: '#b5d6f0',
    skyBot: '#dce8f2',
    fogHex: 0xdbe7f2,
    fogNear: 52,
    fogFar: 235,
    hemiSky: 0xf0f7ff,
    hemiGround: 0x4b5c3e,
    hemiInt: 1.18,
    sunColor: 0xfff5dc,
    sunInt: 1.8,
    exposure: 1.1,
    buildingGlow: 0.14,
    lampGlow: 0.2,
    roadRough: 0.86,
    roadMetal: 0.02,
    autoLights: false,
  },
  dawn_fog: {
    label: 'কুয়াশা',
    skyTop: '#9aaab8',
    skyMid: '#cbd5dd',
    skyBot: '#dbe2e7',
    fogHex: 0xd4dde3,
    fogNear: 18,
    fogFar: 112,
    hemiSky: 0xe2eaef,
    hemiGround: 0x56615a,
    hemiInt: 0.92,
    sunColor: 0xffe8cc,
    sunInt: 0.72,
    exposure: 1.05,
    buildingGlow: 0.65,
    lampGlow: 1.4,
    roadRough: 0.78,
    roadMetal: 0.05,
    autoLights: true,
  },
  overcast: {
    label: 'মেঘলা',
    skyTop: '#6b7987',
    skyMid: '#a0adb8',
    skyBot: '#bdc7d0',
    fogHex: 0xb6c0c9,
    fogNear: 32,
    fogFar: 165,
    hemiSky: 0xd1dbe4,
    hemiGround: 0x47504b,
    hemiInt: 0.95,
    sunColor: 0xdbe4ed,
    sunInt: 0.78,
    exposure: 1.02,
    buildingGlow: 0.42,
    lampGlow: 0.8,
    roadRough: 0.76,
    roadMetal: 0.06,
    autoLights: false,
  },
  rain: {
    label: 'বৃষ্টি',
    skyTop: '#2a3747',
    skyMid: '#4c5c6e',
    skyBot: '#6a798a',
    fogHex: 0x5c6c7d,
    fogNear: 24,
    fogFar: 138,
    hemiSky: 0x9ab0c7,
    hemiGround: 0x333b3f,
    hemiInt: 0.76,
    sunColor: 0xb6cae0,
    sunInt: 0.52,
    exposure: 0.98,
    buildingGlow: 0.95,
    lampGlow: 2.0,
    roadRough: 0.14,
    roadMetal: 0.44,
    autoLights: true,
  },
  night: {
    label: 'রাত',
    skyTop: '#0a1428',
    skyMid: '#132645',
    skyBot: '#213a60',
    fogHex: 0x162844,
    fogNear: 42,
    fogFar: 185,
    hemiSky: 0x4b6a9e,
    hemiGround: 0x263244,
    hemiInt: 1.08,
    sunColor: 0x9db8e8,
    sunInt: 0.72,
    exposure: 1.32,
    buildingGlow: 1.85,
    lampGlow: 3.4,
    roadRough: 0.68,
    roadMetal: 0.1,
    autoLights: true,
  },
};

const SHOP_NAMES: Array<{ title: string; bg: string; fg: string }> = [
  { title: 'মায়ের দোয়া স্টোর', bg: '#1d4ed8', fg: '#ffffff' },
  { title: 'ধামরাই ফটোকপি', bg: '#c2410c', fg: '#fef9c3' },
  { title: 'ভাই ভাই টেলিকম', bg: '#0f766e', fg: '#ffffff' },
  { title: 'নিউ ঢাকা টেইলার্স', bg: '#6d28d9', fg: '#ffffff' },
  { title: 'বিসমিল্লাহ হোটেল', bg: '#15803d', fg: '#fef08a' },
];

const HANGING_ROPE_BANNERS: Array<{ title: string; bg: string; fg: string }> = [
  { title: 'ধামরাই পৌরসভায় স্বাগতম', bg: '#15803d', fg: '#fef08a' },
  { title: 'পরিষ্কার ধামরাই গড়ে তুলি', bg: '#1d4ed8', fg: '#ffffff' },
  { title: 'সাবধানে রিক্সা চালান · জীবন মূল্যবান', bg: '#b91c1c', fg: '#fef08a' },
  { title: 'স্বাধীন বাংলা ২০২৪ · একতা ও শান্তি', bg: '#065f46', fg: '#fde047' },
  { title: 'ধামরাই বাজার · পাইকারি ও খুচরা', bg: '#c2410c', fg: '#ffffff' },
];

const BUILDING_PALETTES: Array<{
  kind: 'cream' | 'brick' | 'blue';
  wall: string;
  trim: string;
  rail: string;
}> = [
  { kind: 'cream', wall: '#f3e7cf', trim: '#e6d3b3', rail: '#475569' },
  { kind: 'brick', wall: '#b84b39', trim: '#efe2d3', rail: '#334155' },
  { kind: 'blue', wall: '#b8d4ea', trim: '#f1f5f9', rail: '#1e3a8a' },
];

const AWNING_COLORS = [0xdc2626, 0x16a34a, 0x2563eb, 0xd97706, 0x0f766e];

interface CustomCityPrefabSpec {
  id: string;
  source: 'ccity' | 'cstreet';
  width: number;
  depth: number;
  height: number;
  isWide?: boolean;
}

const CUSTOM_CITY_PREFABS: CustomCityPrefabSpec[] = [
  { id: 'cc_paramount', source: 'ccity', width: 11.98, depth: 13.8, height: 13.31 },
  { id: 'cc_housing', source: 'ccity', width: 13.2, depth: 13.15, height: 12.41 },
  { id: 'cc_liquor', source: 'ccity', width: 11.64, depth: 12.8, height: 9.8 },
  { id: 'cc_block84', source: 'ccity', width: 11.45, depth: 12.8, height: 8.65 },
  { id: 'cc_pawnshop', source: 'ccity', width: 11.96, depth: 12.5, height: 10.47 },
  { id: 'cc_laundrette', source: 'ccity', width: 11.8, depth: 11.8, height: 5.96 },
  { id: 'cc_clinic', source: 'ccity', width: 22.0, depth: 10.87, height: 11.42, isWide: true },
  { id: 'cc_gunshop', source: 'ccity', width: 21.5, depth: 11.99, height: 10.38, isWide: true },
  { id: 'st_corner_apt', source: 'cstreet', width: 11.8, depth: 12.12, height: 16.5 },
];
const CUSTOM_CCITY_COMPACT = CUSTOM_CITY_PREFABS.filter((p) => p.source === 'ccity' && !p.isWide);
const CUSTOM_CCITY_WIDE = CUSTOM_CITY_PREFABS.filter((p) => p.source === 'ccity' && p.isWide);
const CUSTOM_CSTREET_PREFABS = CUSTOM_CITY_PREFABS.filter((p) => p.source === 'cstreet');

function getStopPersona(stop: TownStop): BengaliPersona | undefined {
  const n = stop.name;
  if (n.includes('মাদ্রাসা') || n.includes('মসজিদ') || n.includes('মাজার')) return 'madrasa';
  if (n.includes('স্কুল') || n.includes('কলেজ') || n.includes('পলিটেকনিক')) return 'student';
  return undefined;
}

export class DhamraiRickshawEngine {
  private container: HTMLElement;
  private driverName: string;
  private custom: RickshawCustomState;
  private onCustomSave: (next: RickshawCustomState) => void;
  private onHud: (snap: RickshawHudSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private rig: RickshawRig;
  private skyMat: THREE.MeshBasicMaterial;
  private roadMaterials: THREE.MeshStandardMaterial[] = [];
  private footpathMat: THREE.MeshStandardMaterial | null = null;
  private posterTextures: THREE.CanvasTexture[] = [];
  private posterMaterials: THREE.MeshBasicMaterial[] = [];
  private billboardTextures: THREE.CanvasTexture[] = [];
  private billboardMaterials: THREE.MeshBasicMaterial[] = [];
  private lampMat!: THREE.MeshStandardMaterial;
  private rainLines: THREE.LineSegments | null = null;
  private rainPositions!: Float32Array;

  // Spawn squarely in the open carriageway on the new ওহাব টাওয়ার–কুমড়াইল সড়ক
  private pos = new THREE.Vector3(14, 0, -336.3);
  private heading = Math.atan2(-54, 2);
  private speed = 0;
  private steer = 0;
  private bankAngle = 0;
  private camPos = new THREE.Vector3(20.9, 4.1, -336.6);
  private camLook = new THREE.Vector3(3.5, 1.5, -335.9);
  private cameraMode: RickshawCameraMode = 'chase';
  private inputs = { throttle: false, brake: false, steer: 0, boost: false };
  private headlightsOn = false;
  private weatherPreset: RickshawWeatherPreset = 'sunset';
  private weatherAutoMode = true;
  private autoClockTimer = 30;
  private autoRainTimer = 600 + Math.random() * 300; // Every 10-15 minutes
  private autoRainDuration = 0;
  private preRainWeather: RickshawWeatherPreset = 'sunset';
  private isAutoRaining = false;
  private batteryPct = 98;
  private tripsCompleted = 0;
  private wheelAngle = 0;
  private crankPhase = 0.55;
  private activePoleCharge = false;
  private poleChargeDuration = 0;
  private wrongWay = false;
  private stuckInPothole = false;
  private potholeProgress = 0;
  private potholeLastSteer = 0;
  private potholeManholeIdx = -1;
  private pedHitCount = 0;
  private pedHitDecayTimer = 0;
  private passengerBubble = '';
  private bubbleTimer = 0;
  private ridingChatTimer = 14;
  private dailyGoals: DailyGoalState = loadDailyGoalState();
  private allStops: TownStop[] = [...TOWN_STOPS];
  private activePassengerPitch = 1.0;
  private activePassengerVoiceIdx = 0;
  private nextVoiceRoundRobin = 0;
  private lowBatteryWarned = false;
  private rajuCooldown = 28;
  private todayCash = 0;
  private wreckedTimer = 0;
  private shopCrashCooldown = 0;
  private wreckSmokeGroup: THREE.Group | null = null;
  private wreckSmokePuffs: THREE.Mesh[] = [];
  private slapBurstTimer = 0;
  private kalaRajuState: null | {
    phase: 'overtaking' | 'blocking' | 'slapping' | 'fleeing' | 'knocked';
    rig: PedestrianRig;
    bike: {
      group: THREE.Group;
      wheels: THREE.Object3D[];
      riderGroup: THREE.Group;
      riderLeftArm: THREE.Object3D;
      riderRightArm: THREE.Object3D;
    };
    x: number;
    z: number;
    bikeX: number;
    bikeZ: number;
    bikeHeading: number;
    graphEdgeId: number;
    graphT: number;
    graphDir: 1 | -1;
    laneOffset: number;
    passSide: 1 | -1;
    slapSide: 1 | -1;
    slapAnimTimer: number;
    fleeAngle: number;
    stolenAmount: number;
    timeLeft: number;
    phaseTimer: number;
  } = null;
  private fleeingPassengerState: null | {
    rig: PedestrianRig;
    x: number;
    z: number;
    fleeAngle: number;
    fare: number;
    timeLeft: number;
  } = null;
  private crowdChasers: Array<{ rig: PedestrianRig; x: number; z: number; speedMs: number; phase: number }> = [];
  private crowdEscapeTimer = 0;
  private brokenVehicles: Array<{
    group: THREE.Group;
    hazardMats: THREE.MeshStandardMaterial[];
    smokeMesh: THREE.Mesh;
    x: number;
    z: number;
    heading: number;
    active: boolean;
  }> = [];
  private towingState: null | {
    vehicleIdx: number;
    destName: string;
    destX: number;
    destZ: number;
    beacon: THREE.Group;
    ropeLine: THREE.Line;
  } = null;

  private waitingSlots: WaitingSlot[] = [];
  private aiVehicles: MovingRoadActor[] = [];
  private pedestrians: WalkingPedActor[] = [];
  private crossers: CrossingPedActor[] = [];
  private vendorStalls: VendorStallInstance[] = [];
  private vendorHumans: StaticHumanInstance[] = [];
  private vendorTagTextures: THREE.CanvasTexture[] = [];
  private vendorTagMaterials: THREE.MeshBasicMaterial[] = [];
  private vendorMeshes: null | {
    wheels: THREE.InstancedMesh;
    frames: THREE.InstancedMesh;
    decks: THREE.InstancedMesh;
    poles: THREE.InstancedMesh;
    canopies: THREE.InstancedMesh;
    goods: THREE.InstancedMesh;
    tagBacks: THREE.InstancedMesh;
    tagFaces: Record<VendorKind, THREE.InstancedMesh>;
  } = null;
  private lastVendorCullX = 99999;
  private lastVendorCullZ = 99999;
  private humanMeshes: null | {
    legs: THREE.InstancedMesh;
    lower: THREE.InstancedMesh;
    torso: THREE.InstancedMesh;
    arms: THREE.InstancedMesh;
    heads: THREE.InstancedMesh;
    hair: THREE.InstancedMesh;
    maxCount: number;
  } = null;
  private transitions: WalkTransition[] = [];
  private buildingGlowMats: THREE.MeshStandardMaterial[] = [];
  private buildingObstacles: Array<{ x: number; z: number; hw: number; hd: number; cos: number; sin: number }> = [];
  private lowRiseBuildings: Array<{ x: number; z: number; bw: number; bd: number; roofY: number; faceRotY: number; segAngle: number; tankSide: 1 | -1; roadId: string }> = [];
  private medianSegments: Array<{ x: number; z: number; hw: number; hl: number; cos: number; sin: number }> = [];
  private pointObstacles: Array<{ x: number; z: number; r: number }> = [];
  private junctions: JunctionNode[] = [];
  private roadNodes: RoadGraphNode[] = [];
  private roadEdges: RoadGraphEdge[] = [];
  private cullables: Array<{ obj: THREE.Object3D; x: number; z: number; maxDistSq: number }> = [];
  private cullTick = 0;

  private lampPositions: Array<{ x: number; y: number; z: number }> = [];
  private lampGroundGlowMat!: THREE.MeshBasicMaterial;
  private lampGroundGlowMesh: THREE.InstancedMesh | null = null;
  private nearbyLampLights: THREE.PointLight[] = [];
  private chargingSpots: Array<{ name: string; x: number; z: number }> = [];
  private speedBreakers: Array<{ x: number; z: number; hw: number; hl: number; cos: number; sin: number }> = [];
  private manholes: Array<{ x: number; z: number; r: number; cooldown: number }> = [];
  private bumpShakeTimer = 0;
  private bumpCooldown = 0;

  private activeMission: null | {
    origin: TownStop;
    dest: TownStop;
    dropSpot: { x: number; z: number };
    fare: number;
    count: number;
    beacon: THREE.Group;
  } = null;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private audioCtx: AudioContext | null = null;
  private motorOsc: OscillatorNode | null = null;
  private motorSubOsc: OscillatorNode | null = null;
  private motorFilter: BiquadFilterNode | null = null;
  private motorGain: GainNode | null = null;
  private reverseWarning = false;
  private redFlashTimer = 0;
  private toastText = 'যাত্রী তুলতে সবুজ "যাত্রী উঠবে" চিহ্নে থামুন!';
  private toastTimer = 4.5;
  private rafId = 0;
  private lastTime = performance.now();
  private hudTimer = 0;
  private elapsed = 0;
  private disposed = false;

  // Online vs Offline mode & Rickshaw multiplayer state
  private networkMode: PlayNetworkMode = 'online';
  private ws: WebSocket | null = null;
  private wsConnected = false;
  private myPlayerId = '';
  private wsSendTimer = 0;
  private wsReconnectTimer = 0;
  private remoteRickshaws = new Map<
    string,
    {
      rig: RickshawRig;
      targetX: number;
      targetZ: number;
      targetHeading: number;
      name: string;
      lastUpdated: number;
    }
  >();

  constructor(
    container: HTMLElement,
    driverName: string,
    initialCustom: RickshawCustomState,
    onHud: (snap: RickshawHudSnapshot) => void,
    onCustomSave: (next: RickshawCustomState) => void,
    networkMode: PlayNetworkMode = 'online',
  ) {
    this.container = container;
    this.driverName = driverName;
    this.custom = { ...initialCustom };
    this.onHud = onHud;
    this.onCustomSave = onCustomSave;
    this.networkMode = networkMode;
    void preloadCustomCarGlb();
    void preloadRedMotorcycleGlb();
    void preloadCustomBicycleGlbs();
    void preloadCustomRickshawBuildingsGlb();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe2ad8c);
    this.scene.fog = new THREE.Fog(0xe2ad8c, 36, 175);

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.9,
      580,
    );

    // Smooth atmospheric sky dome matching horizon haze (fog: false so sky gradient shines cleanly!)
    this.skyMat = new THREE.MeshBasicMaterial({
      map: createSkyDomeTexture('#6d7fa8', '#ca9a88', '#e8b392'),
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 20, 12), this.skyMat);
    this.scene.add(skyDome);

    this.hemiLight = new THREE.HemisphereLight(0xffdfc4, 0x5c4d40, 1.05);
    this.sunLight = new THREE.DirectionalLight(0xffcfa0, 1.6);
    this.sunLight.position.set(160, 175, 110);
    this.sunLight.castShadow = false;
    this.scene.add(this.hemiLight, this.sunLight, this.sunLight.target);

    this.buildJunctions();
    this.buildRoadGraph();
    this.buildWorld();
    this.buildRoadSignboards();
    this.buildRainSystem();

    // Only 3 pooled real PointLights for the closest street lamps at night (zero mobile lag!)
    for (let i = 0; i < 3; i++) {
      const pl = new THREE.PointLight(0xffd27d, 0, 28, 1.55);
      this.scene.add(pl);
      this.nearbyLampLights.push(pl);
    }

    this.rig = buildRickshawModel(this.custom.frameColor, this.custom.hoodColor, {
      isPlayer: true,
      tier: this.custom.tier,
      driverStyle: this.custom.driverStyle,
      decorStyle: this.custom.decorStyle,
      handleStyle: this.custom.handleStyle,
      batteryType: this.custom.batteryType,
    });
    animateRickshawRig(this.rig, this.wheelAngle, this.crankPhase, 0);
    this.rig.group.position.copy(this.pos);
    this.rig.group.rotation.y = this.heading;
    this.attachWreckFxToRig();
    this.scene.add(this.rig.group);

    this.initSubRoadStops();
    this.spawnWaitingPassengers();
    this.spawnStreetLife();
    this.weatherAutoMode = true;
    this.setWeather(this.getDeviceTimeWeather(), true);

    window.addEventListener('resize', this.onResize);
    if (this.networkMode === 'online') {
      this.connectMultiplayer();
    }
    this.lastTime = performance.now();
    this.emitHud();
    this.loop();
  }

  public setNetworkMode(mode: PlayNetworkMode): void {
    if (this.networkMode === mode) return;
    this.networkMode = mode;
    if (mode === 'offline') {
      clearTimeout(this.wsReconnectTimer);
      this.ws?.close();
      this.ws = null;
      this.wsConnected = false;
      for (const actor of this.remoteRickshaws.values()) {
        this.scene.remove(actor.rig.group);
      }
      this.remoteRickshaws.clear();
      this.showToast('অফলাইন সোলো মোড: ২৫% ব্যাটারি সাশ্রয় চালু', 3.8);
    } else {
      this.connectMultiplayer();
      this.showToast('অনলাইন মোড: +৩০% ভাড়া বোনাস ও লাইভ রিকশা কনভয় চালু', 3.8);
    }
    this.emitHud();
  }

  private connectMultiplayer(): void {
    if (typeof window === 'undefined' || this.disposed || this.networkMode !== 'online') return;
    try {
      const ws = new WebSocket(getWsUrl('/ws/dlbs'));
      this.ws = ws;
      ws.onopen = () => {
        this.wsConnected = true;
        this.sendPlayerState(true);
      };
      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data));
          if (msg.type === 'init') {
            this.myPlayerId = msg.playerId;
            if (Array.isArray(msg.players)) {
              for (const p of msg.players as RemotePlayerState[]) {
                if (p.id !== this.myPlayerId && p.mode === 'rickshaw') this.upsertRemoteRickshaw(p);
              }
            }
          } else if (msg.type === 'player:joined' || msg.type === 'player:state') {
            const p = msg.player as RemotePlayerState;
            if (p && p.id !== this.myPlayerId && p.mode === 'rickshaw') this.upsertRemoteRickshaw(p);
          } else if (msg.type === 'player:left') {
            const actor = this.remoteRickshaws.get(msg.playerId);
            if (actor) {
              this.scene.remove(actor.rig.group);
              this.remoteRickshaws.delete(msg.playerId);
            }
          } else if (msg.type === 'player:bell') {
            const actor = this.remoteRickshaws.get(msg.playerId);
            if (actor && Math.hypot(actor.rig.group.position.x - this.pos.x, actor.rig.group.position.z - this.pos.z) < 48) {
              this.playBellSound();
            }
          }
        } catch {
          // ignore malformed messages
        }
      };
      ws.onclose = () => {
        this.wsConnected = false;
        this.ws = null;
        if (!this.disposed && this.networkMode === 'online') {
          this.wsReconnectTimer = window.setTimeout(() => this.connectMultiplayer(), 4500);
        }
      };
      ws.onerror = () => ws.close();
    } catch {
      this.wsConnected = false;
    }
  }

  private upsertRemoteRickshaw(p: RemotePlayerState): void {
    let actor = this.remoteRickshaws.get(p.id);
    if (!actor) {
      const safeTier = (p.tier >= 1 && p.tier <= 4 ? p.tier : 2) as 1 | 2 | 3 | 4;
      const rig = buildRickshawModel(p.frameColor || '#0ea5e9', p.hoodColor || '#e11d48', {
        isPlayer: false,
        tier: safeTier,
      });
      const labelTex = createTownSignTexture(p.busName || 'ধামরাই রিকশা', '#0f172a', '#67e8f9');
      const tag = new THREE.Mesh(
        new THREE.PlaneGeometry(2.1, 0.52),
        new THREE.MeshBasicMaterial({ map: labelTex, side: THREE.DoubleSide }),
      );
      tag.position.set(0, 2.55, 0);
      tag.name = 'remoteTag';
      rig.group.add(tag);
      rig.group.position.set(p.x, 0.08, p.z);
      rig.group.rotation.y = p.heading;
      this.scene.add(rig.group);
      actor = {
        rig,
        targetX: p.x,
        targetZ: p.z,
        targetHeading: p.heading,
        name: p.busName || 'ধামরাই রিকশা',
        lastUpdated: Date.now(),
      };
      this.remoteRickshaws.set(p.id, actor);
    } else {
      actor.targetX = p.x;
      actor.targetZ = p.z;
      actor.targetHeading = p.heading;
      actor.lastUpdated = Date.now();
    }
  }

  private sendPlayerState(force = false): void {
    if (this.networkMode !== 'online' || !this.ws || !this.wsConnected || this.ws.readyState !== WebSocket.OPEN) return;
    if (!force && this.wsSendTimer < 0.14) return;
    this.wsSendTimer = 0;
    this.ws.send(
      JSON.stringify({
        type: 'state',
        mode: 'rickshaw',
        busName: this.driverName || 'ধামরাই রিকশা',
        tier: this.custom.tier,
        x: this.pos.x,
        y: this.pos.y,
        z: this.pos.z,
        heading: this.heading,
        speed: this.speed * 3.6,
        frameColor: this.custom.frameColor,
        hoodColor: this.custom.hoodColor,
        earnings: Math.round(this.custom.totalEarnings),
        trips: this.tripsCompleted,
      }),
    );
  }

  public applyCustomUpdate(next: RickshawCustomState, fullCharge?: boolean): void {
    const modelChanged =
      next.tier !== this.rig.tier ||
      next.driverStyle !== this.rig.driverStyle ||
      next.decorStyle !== this.rig.decorStyle ||
      next.handleStyle !== this.rig.handleStyle ||
      next.batteryType !== this.rig.batteryType;
    this.custom = { ...next };
    if (modelChanged) {
      this.scene.remove(this.rig.group);
      this.rig = buildRickshawModel(next.frameColor, next.hoodColor, {
        isPlayer: true,
        tier: next.tier,
        driverStyle: next.driverStyle,
        decorStyle: next.decorStyle,
        handleStyle: next.handleStyle,
        batteryType: next.batteryType,
      });
      animateRickshawRig(this.rig, this.wheelAngle, this.crankPhase, -this.steer * 0.42);
      this.rig.group.position.copy(this.pos);
      this.rig.group.rotation.y = this.heading;
      setRickshawPassengers(this.rig, this.activeMission?.count || 0);
      this.syncHeadlightsVisual();
      this.attachWreckFxToRig();
      this.scene.add(this.rig.group);
    } else {
      applyRickshawPaint(this.rig, next.frameColor, next.hoodColor);
    }
    if (next.health >= 95) {
      this.wreckedTimer = 0;
      this.rig.wheels.forEach((w) => {
        w.rotation.z = 0;
      });
      if (this.rig.frontSteerGroup) this.rig.frontSteerGroup.rotation.z = 0;
    }
    if (fullCharge) {
      this.batteryPct = 100;
      this.activePoleCharge = false;
    }
  }

  private attachWreckFxToRig(): void {
    if (!this.wreckSmokeGroup) {
      const grp = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.72 });
      const geo = new THREE.SphereGeometry(0.16, 7, 6);
      this.wreckSmokePuffs = [];
      for (let i = 0; i < 6; i++) {
        const puff = new THREE.Mesh(geo, mat);
        puff.position.set((i % 2 === 0 ? 1 : -1) * 0.14, 0.45 + i * 0.24, -0.35);
        grp.add(puff);
        this.wreckSmokePuffs.push(puff);
      }
      grp.visible = false;
      this.wreckSmokeGroup = grp;
    }
    this.rig.group.add(this.wreckSmokeGroup);
  }

  private triggerRickshawWreck(reasonMsg: string, fineAmt = 120): void {
    this.wreckedTimer = 9.0;
    this.shopCrashCooldown = 3.2;
    this.speed *= 0.24;
    this.bumpShakeTimer = 0.85;
    this.redFlashTimer = 0.6;
    const nextHealth = Math.max(20, this.custom.health - 40);
    this.custom = { ...this.custom, health: nextHealth };
    this.onCustomSave(this.custom);
    this.applyFine(fineAmt, reasonMsg);
    this.pedHitCount += 2;
    this.pedHitDecayTimer = 45;
    if (this.pedHitCount >= 3 && this.crowdChasers.length === 0) {
      this.spawnCrowdChase();
    }
  }

  public applyCashUpdate(cash: number): void {
    this.custom = { ...this.custom, cash: Math.max(0, Math.round(cash)) };
  }

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  // Detect EVERY vertex AND mid-segment road intersection so curbs/footpaths/medians NEVER slice across asphalt!
  private buildJunctions(): void {
    const nodes: Array<{ x: number; z: number; maxW: number; ids: Set<string>; isMajor: boolean }> = [];
    const register = (x: number, z: number, width: number, isMajor: boolean, ...roadIds: string[]) => {
      const hit = nodes.find((n) => Math.hypot(n.x - x, n.z - z) < 16);
      if (hit) {
        roadIds.forEach((id) => hit.ids.add(id));
        if (width > hit.maxW) hit.maxW = width;
        if (isMajor) hit.isMajor = true;
      } else {
        nodes.push({ x, z, maxW: width, ids: new Set(roadIds), isMajor });
      }
    };
    for (const r of TOWN_ROADS) {
      const maj = r.kind === 'main' || r.kind === 'highway';
      for (const p of r.points) register(p.x, p.z, r.width, maj, r.id);
    }

    // True segment-segment crossings between distinct roads (catches T-junctions & mid-segment crossings!)
    for (let i = 0; i < TOWN_ROADS.length; i++) {
      const r1 = TOWN_ROADS[i];
      for (let j = i + 1; j < TOWN_ROADS.length; j++) {
        const r2 = TOWN_ROADS[j];
        const maxW = Math.max(r1.width, r2.width);
        const maj = r1.kind !== 'sub' || r2.kind !== 'sub';
        for (let aIdx = 0; aIdx < r1.points.length - 1; aIdx++) {
          const a = r1.points[aIdx];
          const b = r1.points[aIdx + 1];
          for (let bIdx = 0; bIdx < r2.points.length - 1; bIdx++) {
            const c = r2.points[bIdx];
            const d = r2.points[bIdx + 1];
            const denom = (b.x - a.x) * (d.z - c.z) - (b.z - a.z) * (d.x - c.x);
            if (Math.abs(denom) < 1e-4) continue;
            const ua = ((c.x - a.x) * (d.z - c.z) - (c.z - a.z) * (d.x - c.x)) / denom;
            const ub = ((c.x - a.x) * (b.z - a.z) - (c.z - a.z) * (b.x - a.x)) / denom;
            if (ua >= -0.04 && ua <= 1.04 && ub >= -0.04 && ub <= 1.04) {
              register(a.x + ua * (b.x - a.x), a.z + ua * (b.z - a.z), maxW, maj, r1.id, r2.id);
            }
          }
        }
      }
    }

    this.junctions = nodes
      .filter((n) => n.ids.size >= 2)
      .map((n) => ({
        x: n.x,
        z: n.z,
        radius: Math.max(11.0, n.maxW * 0.72),
        isMajor: n.isMajor,
      }));
  }

  private isInsideJunction(x: number, z: number, pad = 2.0): boolean {
    for (const j of this.junctions) {
      if (Math.hypot(x - j.x, z - j.z) < j.radius + pad) return true;
    }
    return false;
  }

  // Planar road graph built strictly from TOWN_ROADS points & true intersections/T-junctions!
  // Shared by ALL AI traffic vehicles AND Kala Raju so nobody ever leaves the road network.
  private buildRoadGraph(): void {
    const nodes: RoadGraphNode[] = [];
    const edges: RoadGraphEdge[] = [];
    const edgeSet = new Set<string>();

    const getOrCreateNode = (x: number, z: number, mergeDist = 2.6): number => {
      let bestId = -1;
      let bestDist = mergeDist;
      for (const n of nodes) {
        const d = Math.hypot(n.x - x, n.z - z);
        if (d < bestDist) {
          bestDist = d;
          bestId = n.id;
        }
      }
      if (bestId !== -1) return bestId;
      const id = nodes.length;
      nodes.push({ id, x, z, edgeIds: [] });
      return id;
    };

    const addEdge = (aId: number, bId: number, road: TownRoad): void => {
      if (aId === bId) return;
      const key = aId < bId ? `${aId}_${bId}` : `${bId}_${aId}`;
      if (edgeSet.has(key)) return;
      const na = nodes[aId];
      const nb = nodes[bId];
      const dx = nb.x - na.x;
      const dz = nb.z - na.z;
      const len = Math.hypot(dx, dz);
      if (len < 1.2) return;
      edgeSet.add(key);
      const ux = dx / len;
      const uz = dz / len;
      const id = edges.length;
      edges.push({
        id,
        a: aId,
        b: bId,
        len,
        ux,
        uz,
        nx: uz,
        nz: -ux,
        road,
        width: road.width,
      });
      na.edgeIds.push(id);
      nb.edgeIds.push(id);
    };

    const segSplits = new Map<string, number[]>();
    const getSplits = (rIdx: number, sIdx: number): number[] => {
      const k = `${rIdx}_${sIdx}`;
      let arr = segSplits.get(k);
      if (!arr) {
        arr = [0, 1];
        segSplits.set(k, arr);
      }
      return arr;
    };

    // 1. True segment-segment intersections between distinct roads
    for (let i = 0; i < TOWN_ROADS.length; i++) {
      const r1 = TOWN_ROADS[i];
      for (let j = i + 1; j < TOWN_ROADS.length; j++) {
        const r2 = TOWN_ROADS[j];
        for (let aIdx = 0; aIdx < r1.points.length - 1; aIdx++) {
          const a = r1.points[aIdx];
          const b = r1.points[aIdx + 1];
          for (let bIdx = 0; bIdx < r2.points.length - 1; bIdx++) {
            const c = r2.points[bIdx];
            const d = r2.points[bIdx + 1];
            const denom = (b.x - a.x) * (d.z - c.z) - (b.z - a.z) * (d.x - c.x);
            if (Math.abs(denom) < 1e-4) continue;
            const ua = ((c.x - a.x) * (d.z - c.z) - (c.z - a.z) * (d.x - c.x)) / denom;
            const ub = ((c.x - a.x) * (b.z - a.z) - (c.z - a.z) * (b.x - a.x)) / denom;
            if (ua >= -0.01 && ua <= 1.01 && ub >= -0.01 && ub <= 1.01) {
              getSplits(i, aIdx).push(Math.max(0, Math.min(1, ua)));
              getSplits(j, bIdx).push(Math.max(0, Math.min(1, ub)));
            }
          }
        }
      }
    }

    // 2. Snap T-junction endpoints that stop just short of another road's centerline
    const pendingConnectors: Array<{ x1: number; z1: number; x2: number; z2: number; road: TownRoad }> = [];
    for (let i = 0; i < TOWN_ROADS.length; i++) {
      const r1 = TOWN_ROADS[i];
      if (r1.points.length < 2) continue;
      for (const endPt of [r1.points[0], r1.points[r1.points.length - 1]]) {
        for (let j = 0; j < TOWN_ROADS.length; j++) {
          if (i === j) continue;
          const r2 = TOWN_ROADS[j];
          for (let bIdx = 0; bIdx < r2.points.length - 1; bIdx++) {
            const c = r2.points[bIdx];
            const d = r2.points[bIdx + 1];
            const cdx = d.x - c.x;
            const cdz = d.z - c.z;
            const cLenSq = cdx * cdx + cdz * cdz;
            if (cLenSq < 1) continue;
            const t = Math.max(0, Math.min(1, ((endPt.x - c.x) * cdx + (endPt.z - c.z) * cdz) / cLenSq));
            const px = c.x + cdx * t;
            const pz = c.z + cdz * t;
            const dist = Math.hypot(endPt.x - px, endPt.z - pz);
            if (dist > 0.4 && dist <= Math.max(4.5, r2.width * 0.48)) {
              getSplits(j, bIdx).push(t);
              if (dist >= 2.6) {
                pendingConnectors.push({ x1: endPt.x, z1: endPt.z, x2: px, z2: pz, road: r1 });
              }
            }
          }
        }
      }
    }

    // 3. Emit graph nodes & split edges strictly along TOWN_ROADS centerlines
    for (let i = 0; i < TOWN_ROADS.length; i++) {
      const r = TOWN_ROADS[i];
      for (let s = 0; s < r.points.length - 1; s++) {
        const a = r.points[s];
        const b = r.points[s + 1];
        const segLen = Math.hypot(b.x - a.x, b.z - a.z);
        if (segLen < 1.2) continue;
        const ts = getSplits(i, s).slice().sort((p, q) => p - q);
        const dedup: number[] = [ts[0]];
        for (let k = 1; k < ts.length; k++) {
          if ((ts[k] - dedup[dedup.length - 1]) * segLen >= 0.8) dedup.push(ts[k]);
        }
        if (dedup[dedup.length - 1] < 0.999) dedup.push(1);
        for (let k = 0; k < dedup.length - 1; k++) {
          const t0 = dedup[k];
          const t1 = dedup[k + 1];
          const nA = getOrCreateNode(a.x + (b.x - a.x) * t0, a.z + (b.z - a.z) * t0, 2.6);
          const nB = getOrCreateNode(a.x + (b.x - a.x) * t1, a.z + (b.z - a.z) * t1, 2.6);
          addEdge(nA, nB, r);
        }
      }
    }

    // 4. Add short T-junction connector edges so vehicles turn cleanly across near-miss junctions
    for (const c of pendingConnectors) {
      const n1 = getOrCreateNode(c.x1, c.z1, 2.6);
      const n2 = getOrCreateNode(c.x2, c.z2, 2.6);
      addEdge(n1, n2, c.road);
    }

    this.roadNodes = nodes;
    this.roadEdges = edges;
  }

  private findClosestGraphEdge(
    x: number,
    z: number,
    preferHeading?: number,
  ): { edge: RoadGraphEdge; t: number; dir: 1 | -1; dist: number; px: number; pz: number } | null {
    if (this.roadEdges.length === 0) return null;
    const pfx = preferHeading !== undefined ? Math.sin(preferHeading) : 0;
    const pfz = preferHeading !== undefined ? Math.cos(preferHeading) : 0;
    let bestEdge = this.roadEdges[0];
    let bestT = 0.5;
    let bestDist = Infinity;
    let bestPx = x;
    let bestPz = z;
    for (const e of this.roadEdges) {
      const na = this.roadNodes[e.a];
      const dx = e.ux * e.len;
      const dz = e.uz * e.len;
      const t = Math.max(0, Math.min(1, ((x - na.x) * dx + (z - na.z) * dz) / Math.max(1e-4, e.len * e.len)));
      const px = na.x + dx * t;
      const pz = na.z + dz * t;
      const dist = Math.hypot(x - px, z - pz);
      if (dist < bestDist) {
        bestDist = dist;
        bestEdge = e;
        bestT = t;
        bestPx = px;
        bestPz = pz;
      }
    }
    const dir: 1 | -1 =
      preferHeading !== undefined ? (bestEdge.ux * pfx + bestEdge.uz * pfz >= 0 ? 1 : -1) : 1;
    return { edge: bestEdge, t: bestT, dir, dist: bestDist, px: bestPx, pz: bestPz };
  }

  private pickNextGraphEdge(
    currEdgeId: number,
    atNodeId: number,
    mode: 'traffic' | 'escape',
    avoidX = 0,
    avoidZ = 0,
    preferMain = false,
  ): { edge: RoadGraphEdge; dir: 1 | -1; t: number } {
    const curr = this.roadEdges[currEdgeId];
    const node = this.roadNodes[atNodeId];
    const inDirX = curr.b === atNodeId ? curr.ux : -curr.ux;
    const inDirZ = curr.b === atNodeId ? curr.uz : -curr.uz;

    const candidates = node.edgeIds
      .filter((id) => id !== currEdgeId)
      .map((id) => {
        const edge = this.roadEdges[id];
        const dir: 1 | -1 = edge.a === atNodeId ? 1 : -1;
        const outX = edge.ux * dir;
        const outZ = edge.uz * dir;
        return { edge, dir, t: (dir === 1 ? 0 : 1) as number, outX, outZ };
      });

    if (candidates.length === 0) {
      // Dead end: reverse smoothly down the same road
      const revDir: 1 | -1 = curr.a === atNodeId ? 1 : -1;
      return { edge: curr, dir: revDir, t: revDir === 1 ? 0 : 1 };
    }

    if (mode === 'escape') {
      const awayX = node.x - avoidX;
      const awayZ = node.z - avoidZ;
      const awayLen = Math.max(0.1, Math.hypot(awayX, awayZ));
      const ax = awayX / awayLen;
      const az = awayZ / awayLen;
      let best = candidates[0];
      let bestScore = -Infinity;
      for (const c of candidates) {
        // Strongly favor roads heading away from the player + slight main-road preference & gentle variety
        const awayDot = c.outX * ax + c.outZ * az;
        const forwardDot = c.outX * inDirX + c.outZ * inDirZ;
        const roadBonus = c.edge.road.kind === 'sub' ? 0 : 0.16;
        const score = awayDot * 1.4 + forwardDot * 0.28 + roadBonus + (Math.random() - 0.5) * 0.18;
        if (score > bestScore) {
          bestScore = score;
          best = c;
        }
      }
      return { edge: best.edge, dir: best.dir, t: best.t };
    }

    // Normal road-graph traffic: weighted choice (smooth continuation or natural junction turns!)
    const weights = candidates.map((c) => {
      const forwardDot = c.outX * inDirX + c.outZ * inDirZ;
      const turnWeight = forwardDot > 0.65 ? 2.6 : forwardDot > -0.2 ? 1.55 : 0.65;
      const mainBonus = preferMain && c.edge.road.kind !== 'sub' ? 2.0 : 1.0;
      return turnWeight * mainBonus;
    });
    let total = 0;
    for (const w of weights) total += w;
    let r = Math.random() * total;
    for (let k = 0; k < candidates.length; k++) {
      r -= weights[k];
      if (r <= 0) return { edge: candidates[k].edge, dir: candidates[k].dir, t: candidates[k].t };
    }
    const last = candidates[candidates.length - 1];
    return { edge: last.edge, dir: last.dir, t: last.t };
  }

  private lerpAngle(from: number, to: number, alpha: number): number {
    let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return from + diff * Math.max(0, Math.min(1, alpha));
  }

  private isInsideOtherRoadAsphalt(x: number, z: number, selfRoadId: string, pad = 1.6): boolean {
    for (const r of TOWN_ROADS) {
      if (r.id === selfRoadId) continue;
      for (let i = 0; i < r.points.length - 1; i++) {
        if (this.pointToSegDist(x, z, r.points[i], r.points[i + 1]) < r.width * 0.5 + pad) {
          return true;
        }
      }
    }
    return false;
  }

  // Strict check for a curb/footpath/median rectangle against ALL other roads, ALL other segments of the SAME road, AND junctions!
  private isStripClear(
    cx: number,
    cz: number,
    halfW: number,
    halfL: number,
    rotY: number,
    selfRoadId: string,
    selfSegIdx: number,
    roadPad: number,
    junctionPad: number,
  ): boolean {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const samples: Array<[number, number]> = [
      [0, 0],
      [-halfW, -halfL],
      [halfW, -halfL],
      [-halfW, halfL],
      [halfW, halfL],
    ];
    for (const [lx, lz] of samples) {
      const wx = cx + lx * cos + lz * sin;
      const wz = cz - lx * sin + lz * cos;
      if (this.isInsideJunction(wx, wz, junctionPad)) return false;
      for (const r of TOWN_ROADS) {
        const isSelf = r.id === selfRoadId;
        for (let i = 0; i < r.points.length - 1; i++) {
          if (isSelf && i === selfSegIdx) continue;
          const margin = isSelf ? r.width * 0.5 + 0.35 : r.width * 0.5 + roadPad;
          if (this.pointToSegDist(wx, wz, r.points[i], r.points[i + 1]) < margin) {
            return false;
          }
        }
      }
    }
    return true;
  }

  private isNearAnyRoad(x: number, z: number, pad = 2.0): boolean {
    for (const r of TOWN_ROADS) {
      for (let i = 0; i < r.points.length - 1; i++) {
        if (this.pointToSegDist(x, z, r.points[i], r.points[i + 1]) < r.width * 0.5 + pad) {
          return true;
        }
      }
    }
    return false;
  }

  // Bulletproof 9-point footprint check so ZERO buildings EVER touch or poke into any road!
  private isFootprintClearOfAllRoads(
    cx: number,
    cz: number,
    halfW: number,
    halfD: number,
    rotY: number,
    extraPad = 2.2,
  ): boolean {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const samples: Array<[number, number]> = [
      [0, 0],
      [-halfW, -halfD],
      [halfW, -halfD],
      [-halfW, halfD],
      [halfW, halfD],
      [0, -halfD],
      [0, halfD],
      [-halfW, 0],
      [halfW, 0],
    ];
    for (const [lx, lz] of samples) {
      const wx = cx + lx * cos + lz * sin;
      const wz = cz - lx * sin + lz * cos;
      if (this.isNearAnyRoad(wx, wz, extraPad)) return false;
    }
    return true;
  }

  private isInsideBuildingObstacle(x: number, z: number, pad = 0.45): boolean {
    for (const b of this.buildingObstacles) {
      const dx = x - b.x;
      const dz = z - b.z;
      const maxR = b.hw + b.hd + pad;
      if (dx * dx + dz * dz > maxR * maxR) continue;
      const lx = dx * b.cos - dz * b.sin;
      const lz = dx * b.sin + dz * b.cos;
      if (Math.abs(lx) < b.hw + pad && Math.abs(lz) < b.hd + pad) return true;
    }
    return false;
  }

  private isInsideMedian(x: number, z: number, pad = 0.25): boolean {
    for (const m of this.medianSegments) {
      const dx = x - m.x;
      const dz = z - m.z;
      const maxR = m.hw + m.hl + pad;
      if (dx * dx + dz * dz > maxR * maxR) continue;
      const lx = dx * m.cos - dz * m.sin;
      const lz = dx * m.sin + dz * m.cos;
      if (Math.abs(lx) < m.hw + pad && Math.abs(lz) < m.hl + pad) return true;
    }
    return false;
  }

  private isInsidePointObstacle(x: number, z: number, pad = 0.28): boolean {
    for (const o of this.pointObstacles) {
      const dx = x - o.x;
      const dz = z - o.z;
      const lim = o.r + pad;
      if (dx * dx + dz * dz < lim * lim) return true;
    }
    return false;
  }

  private isOnDrivableRoad(x: number, z: number): boolean {
    for (const r of TOWN_ROADS) {
      // Allow riding on both asphalt AND side brick footpaths (strictly bounded by walls/buildings/obstacles)
      const footpathMargin = r.kind === 'sub' && !r.hasFootpath ? 2.55 : 2.95;
      const halfRoad = r.width * 0.5 + footpathMargin;
      for (let i = 0; i < r.points.length - 1; i++) {
        if (this.pointToSegDist(x, z, r.points[i], r.points[i + 1]) <= halfRoad) {
          return true;
        }
      }
    }
    for (const j of this.junctions) {
      if (Math.hypot(x - j.x, z - j.z) <= j.radius + 1.8) return true;
    }
    return false;
  }

  private getSurfaceLiftAt(x: number, z: number): number {
    for (const r of TOWN_ROADS) {
      const halfAsphalt = r.width * 0.5 + 0.12;
      for (let i = 0; i < r.points.length - 1; i++) {
        if (this.pointToSegDist(x, z, r.points[i], r.points[i + 1]) <= halfAsphalt) {
          return 0;
        }
      }
    }
    for (const j of this.junctions) {
      if (Math.hypot(x - j.x, z - j.z) <= j.radius + 0.05) return 0;
    }
    // Outside road asphalt — riding smoothly atop the raised brick footpath
    return 0.18;
  }

  private isRickshawSpotBlocked(x: number, z: number, heading: number): boolean {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const rx = fz;
    const rz = -fx;
    // Full perimeter checks so rickshaw glides freely on footpaths yet NEVER clips into boundary walls or buildings
    const checks: Array<[number, number]> = [
      [x, z],
      [x + fx * 0.96, z + fz * 0.96],
      [x + fx * 0.72 - rx * 0.44, z + fz * 0.72 - rz * 0.44],
      [x + fx * 0.72 + rx * 0.44, z + fz * 0.72 + rz * 0.44],
      [x - rx * 0.56, z - rz * 0.56],
      [x + rx * 0.56, z + rz * 0.56],
      [x - fx * 0.90, z - fz * 0.90],
      [x - fx * 0.62 - rx * 0.58, z - fz * 0.62 - rz * 0.58],
      [x - fx * 0.62 + rx * 0.58, z - fz * 0.62 + rz * 0.58],
    ];
    for (const [sx, sz] of checks) {
      if (!this.isOnDrivableRoad(sx, sz)) return true;
      if (this.isNearAnyWater(sx, sz, 0.65)) return true;
      if (this.isInsideMedian(sx, sz, 0.22)) return true;
      if (this.isInsidePointObstacle(sx, sz, 0.28)) return true;
      if (this.isInsideBuildingObstacle(sx, sz, 0.42)) return true;
    }
    return false;
  }

  private getFootpathEdgeSpot(stop: TownStop): { x: number; z: number; rotY: number } {
    let bestRoad: TownRoad = TOWN_ROADS[0];
    let bestAx = 0;
    let bestAz = 0;
    let bestDx = 1;
    let bestDz = 0;
    let bestLen = 1;
    let bestT = 0.5;
    let bestD = Infinity;
    for (const r of TOWN_ROADS) {
      for (let i = 0; i < r.points.length - 1; i++) {
        const a = r.points[i];
        const b = r.points[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const l2 = dx * dx + dz * dz;
        if (l2 < 4) continue;
        const t = Math.max(0, Math.min(1, ((stop.x - a.x) * dx + (stop.z - a.z) * dz) / l2));
        const px = a.x + t * dx;
        const pz = a.z + t * dz;
        const d = Math.hypot(stop.x - px, stop.z - pz);
        if (d < bestD) {
          bestD = d;
          bestRoad = r;
          bestAx = a.x;
          bestAz = a.z;
          bestDx = dx;
          bestDz = dz;
          bestLen = Math.sqrt(l2);
          bestT = t;
        }
      }
    }
    const nx = bestDz / bestLen;
    const nz = -bestDx / bestLen;
    const edgeOff = bestRoad.width * 0.5 + 1.15;
    const candidatesT = [bestT, 0.5, 0.28, 0.72, 0.16, 0.84];
    for (const ct of candidatesT) {
      const cx = bestAx + bestDx * ct;
      const cz = bestAz + bestDz * ct;
      for (const side of [1, -1]) {
        const ex = cx + nx * side * edgeOff;
        const ez = cz + nz * side * edgeOff;
        if (
          !this.isInsideBuildingObstacle(ex, ez, 0.65) &&
          !this.isInsideOtherRoadAsphalt(ex, ez, bestRoad.id, 1.1) &&
          !this.isInsideJunction(ex, ez, 0.6)
        ) {
          return { x: ex, z: ez, rotY: Math.atan2(-side * nx, -side * nz) };
        }
      }
    }
    const fx = bestAx + bestDx * bestT + nx * edgeOff;
    const fz = bestAz + bestDz * bestT + nz * edgeOff;
    return { x: fx, z: fz, rotY: Math.atan2(-nx, -nz) };
  }

  private isNearAnyWater(x: number, z: number, pad = 4): boolean {
    for (const wb of TOWN_WATERBODIES) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const p of wb.points) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
      if (x >= minX - pad && x <= maxX + pad && z >= minZ - pad && z <= maxZ + pad) return true;
    }
    return false;
  }

  private getNearestRoadInfo(x: number, z: number): { road: TownRoad; dist: number; nx: number; nz: number } | null {
    let best: { road: TownRoad; dist: number; nx: number; nz: number } | null = null;
    for (const r of TOWN_ROADS) {
      for (let i = 0; i < r.points.length - 1; i++) {
        const a = r.points[i];
        const b = r.points[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const l2 = dx * dx + dz * dz;
        if (l2 === 0) continue;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
        const px = a.x + t * dx;
        const pz = a.z + t * dz;
        const d = Math.hypot(x - px, z - pz);
        if (!best || d < best.dist) {
          const vx = x - px;
          const vz = z - pz;
          const vl = Math.hypot(vx, vz) || 1;
          best = { road: r, dist: d, nx: vx / vl, nz: vz / vl };
        }
      }
    }
    return best;
  }

  private buildRainSystem(): void {
    const count = 900;
    this.rainPositions = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 34;
      const rz = (Math.random() - 0.5) * 90;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.14;
      this.rainPositions[idx + 4] = ry - 1.5;
      this.rainPositions[idx + 5] = rz - 0.14;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.58 });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
  }

  private buildWorld(): void {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1800, 1800),
      new THREE.MeshStandardMaterial({ color: 0x3b5830, roughness: 0.96 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.35;
    this.scene.add(ground);

    const waterMat = new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.25, metalness: 0.3 });
    for (const wb of TOWN_WATERBODIES) {
      const shape = new THREE.Shape();
      wb.points.forEach((p, idx) => {
        if (idx === 0) shape.moveTo(p.x, -p.z);
        else shape.lineTo(p.x, -p.z);
      });
      shape.closePath();
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), waterMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = -0.06;
      this.scene.add(mesh);
    }

    const brickTex = createBrickFootpathTexture(1, 2);
    const curbTex = createYellowBlackCurbTexture(2);
    const medianCurbTex = createYellowBlackCurbTexture(2);
    const zebraTex = createZebraCrosswalkTexture();

    const footpathMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.9 });
    this.footpathMat = footpathMat;
    const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.72 });
    const medianCurbMat = new THREE.MeshStandardMaterial({ map: medianCurbTex, roughness: 0.72 });
    const medianTurfMat = new THREE.MeshStandardMaterial({ color: 0x2f6b2f, roughness: 0.94 });
    const zebraMat = new THREE.MeshBasicMaterial({
      map: zebraTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x525d69, metalness: 0.55, roughness: 0.5 });
    this.lampMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.85,
    });
    const wireMat = new THREE.LineBasicMaterial({ color: 0x111827 });

    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.3, 3.0, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.95 });
    const crownGeo = new THREE.DodecahedronGeometry(2.05, 1);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x275f28, roughness: 0.88 });

    const shopSignMats = SHOP_NAMES.map((sn) =>
      new THREE.MeshBasicMaterial({ map: createTownSignTexture(sn.title, sn.bg, sn.fg), side: THREE.FrontSide }),
    );
    const ropeBannerMats = HANGING_ROPE_BANNERS.map((bn) =>
      new THREE.MeshBasicMaterial({ map: createTownSignTexture(bn.title, bn.bg, bn.fg), side: THREE.FrontSide }),
    );

    const highwayTex = createTownRoadTexture(1, 1, true);
    const mainTex = createTownRoadTexture(1, 1, true);
    const subTex = createTownRoadTexture(1, 1, false);
    highwayTex.wrapS = highwayTex.wrapT = THREE.RepeatWrapping;
    mainTex.wrapS = mainTex.wrapT = THREE.RepeatWrapping;
    subTex.wrapS = subTex.wrapT = THREE.RepeatWrapping;

    // Cool dark charcoal divided 2-lane avenue materials & single-carriageway sub-road material
    const highwayMat = new THREE.MeshStandardMaterial({
      map: highwayTex,
      roughness: 0.82,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mainMat = new THREE.MeshStandardMaterial({
      map: mainTex,
      roughness: 0.84,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const subMat = new THREE.MeshStandardMaterial({
      map: subTex,
      roughness: 0.88,
      metalness: 0.02,
    });
    // Exact matching plain charcoal asphalt material (no lane dashes/yellow edges) for flat bend & junction polygons!
    const plainAsphaltTex = createPlainAsphaltTexture(1, 1);
    plainAsphaltTex.wrapS = plainAsphaltTex.wrapT = THREE.RepeatWrapping;
    const junctionAsphaltMat = new THREE.MeshStandardMaterial({
      map: plainAsphaltTex,
      roughness: 0.84,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.roadMaterials = [highwayMat, mainMat, subMat, junctionAsphaltMat];

    const mergeAndAddRoadBucket = (geos: THREE.BufferGeometry[], mat: THREE.Material) => {
      if (geos.length === 0) return;
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) return;
      merged.computeBoundingSphere();
      this.scene.add(new THREE.Mesh(merged, mat));
    };

    // Build a flat upward-facing (+Y) polygon BufferGeometry from ordered XZ ring vertices with world-space asphalt UVs
    const makeFlatAsphaltPoly = (
      cx: number,
      cz: number,
      y: number,
      ring: Array<{ x: number; z: number }>,
    ): THREE.BufferGeometry | null => {
      if (ring.length < 3) return null;
      const sorted = ring
        .slice()
        .sort((p, q) => Math.atan2(p.z - cz, p.x - cx) - Math.atan2(q.z - cz, q.x - cx));
      const positions: number[] = [];
      const normals: number[] = [];
      const uvs: number[] = [];
      const n = sorted.length;
      for (let k = 0; k < n; k++) {
        const vCurr = sorted[k];
        const vNext = sorted[(k + 1) % n];
        // Upward (+Y) winding for sorted atan2(z, x): (center, vNext, vCurr)
        positions.push(
          cx, y, cz,
          vNext.x, y, vNext.z,
          vCurr.x, y, vCurr.z,
        );
        normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        uvs.push(
          cx / 16, cz / 16,
          vNext.x / 16, vNext.z / 16,
          vCurr.x / 16, vCurr.z / 16,
        );
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      return geo;
    };

    // 2D line intersection helper for exact meeting road-edge corners
    const intersectLines2D = (
      p1x: number, p1z: number, d1x: number, d1z: number,
      p2x: number, p2z: number, d2x: number, d2z: number,
    ): { x: number; z: number } | null => {
      const denom = d1x * d2z - d1z * d2x;
      if (Math.abs(denom) < 0.08) return null;
      const t = ((p2x - p1x) * d2z - (p2z - p1z) * d2x) / denom;
      return { x: p1x + d1x * t, z: p1z + d1z * t };
    };

    // PASS 1: Layered roads + seamless flat asphalt bend/junction polygons (ZERO CircleGeometry discs!)
    const highwayGeos: THREE.BufferGeometry[] = [];
    const mainGeos: THREE.BufferGeometry[] = [];
    const subGeos: THREE.BufferGeometry[] = [];
    const flatPatchGeos: THREE.BufferGeometry[] = [];

    for (const road of TOWN_ROADS) {
      const roadBucket = road.kind === 'highway' ? highwayGeos : road.kind === 'main' ? mainGeos : subGeos;
      const baseLift = road.kind === 'highway' ? 0.14 : road.kind === 'main' ? 0.09 : 0.04;
      const hw = road.width * 0.5;
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 1) continue;
        const mx = (a.x + b.x) * 0.5;
        const mz = (a.z + b.z) * 0.5;
        const angle = Math.atan2(dx, dz);

        const segGeo = new THREE.PlaneGeometry(road.width, len);
        // Scale UV V-axis proportionally to segment length so dashed lane stripes look crisp & identical everywhere!
        const uv = segGeo.attributes.uv;
        const vRepeat = Math.max(1, len / 16);
        for (let u = 0; u < uv.count; u++) {
          uv.setY(u, uv.getY(u) * vRepeat);
        }
        segGeo.rotateX(-Math.PI / 2);
        segGeo.rotateY(angle);
        segGeo.translate(mx, baseLift + (i % 2) * 0.001, mz);
        roadBucket.push(segGeo);

        // Seamless flat polygon patch where two consecutive segments bend (exact road-edge corners, zero round disc!)
        if (i > 0) {
          const p = road.points[i - 1];
          const len1 = Math.hypot(a.x - p.x, a.z - p.z);
          if (len1 >= 1) {
            const u1x = (a.x - p.x) / len1;
            const u1z = (a.z - p.z) / len1;
            const n1x = u1z;
            const n1z = -u1x;
            const u2x = dx / len;
            const u2z = dz / len;
            const n2x = u2z;
            const n2z = -u2x;
            let turn = Math.abs(Math.atan2(u2x, u2z) - Math.atan2(u1x, u1z));
            if (turn > Math.PI) turn = Math.PI * 2 - turn;
            if (turn > 0.06) {
              const ring: Array<{ x: number; z: number }> = [
                { x: a.x + n1x * hw, z: a.z + n1z * hw },
                { x: a.x - n1x * hw, z: a.z - n1z * hw },
                { x: a.x + n2x * hw, z: a.z + n2z * hw },
                { x: a.x - n2x * hw, z: a.z - n2z * hw },
              ];
              // Add exact outer road-edge miter intersection (clamped cleanly so hairpins never spike)
              const intL = intersectLines2D(a.x + n1x * hw, a.z + n1z * hw, u1x, u1z, a.x + n2x * hw, a.z + n2z * hw, u2x, u2z);
              if (intL && Math.hypot(intL.x - a.x, intL.z - a.z) <= hw * 1.48) ring.push(intL);
              const intR = intersectLines2D(a.x - n1x * hw, a.z - n1z * hw, u1x, u1z, a.x - n2x * hw, a.z - n2z * hw, u2x, u2z);
              if (intR && Math.hypot(intR.x - a.x, intR.z - a.z) <= hw * 1.48) ring.push(intR);
              const bendPoly = makeFlatAsphaltPoly(a.x, a.z, baseLift + 0.002, ring);
              if (bendPoly) flatPatchGeos.push(bendPoly);
            }
          }
        }
      }
    }

    // PASS 1b: Flat intersection polygons constructed from the exact edge-meeting vertices of touching roads!
    for (const j of this.junctions) {
      let maxLift = 0.04;
      const rawArms: Array<{ ox: number; oz: number; hw: number; angle: number }> = [];
      for (const r of TOWN_ROADS) {
        const rLift = r.kind === 'highway' ? 0.14 : r.kind === 'main' ? 0.09 : 0.04;
        const hw = r.width * 0.5;
        for (let i = 0; i < r.points.length - 1; i++) {
          const a = r.points[i];
          const b = r.points[i + 1];
          const d = this.pointToSegDist(j.x, j.z, a, b);
          if (d > j.radius + 2.5) continue;
          if (rLift > maxLift) maxLift = rLift;
          const len = Math.hypot(b.x - a.x, b.z - a.z);
          if (len < 2) continue;
          const ux = (b.x - a.x) / len;
          const uz = (b.z - a.z) / len;
          // Push both directions if junction lies inside the segment; otherwise push the outward direction
          const tProj = ((j.x - a.x) * ux + (j.z - a.z) * uz) / len;
          if (tProj > 0.08 && tProj < 0.92) {
            rawArms.push({ ox: ux, oz: uz, hw, angle: Math.atan2(uz, ux) });
            rawArms.push({ ox: -ux, oz: -uz, hw, angle: Math.atan2(-uz, -ux) });
          } else {
            const mx = (a.x + b.x) * 0.5;
            const mz = (a.z + b.z) * 0.5;
            const dot = (mx - j.x) * ux + (mz - j.z) * uz;
            const ox = dot >= 0 ? ux : -ux;
            const oz = dot >= 0 ? uz : -uz;
            rawArms.push({ ox, oz, hw, angle: Math.atan2(oz, ox) });
          }
        }
      }

      // Deduplicate closely aligned arms keeping the widest half-width
      rawArms.sort((p, q) => p.angle - q.angle);
      const arms: Array<{ ox: number; oz: number; hw: number; angle: number }> = [];
      for (const arm of rawArms) {
        const last = arms[arms.length - 1];
        if (last && Math.abs(arm.angle - last.angle) < 0.28) {
          if (arm.hw > last.hw) arms[arms.length - 1] = arm;
        } else {
          arms.push(arm);
        }
      }
      if (arms.length >= 2 && arms[0].angle + Math.PI * 2 - arms[arms.length - 1].angle < 0.28) {
        if (arms[arms.length - 1].hw > arms[0].hw) arms[0] = arms[arms.length - 1];
        arms.pop();
      }
      if (arms.length < 2) continue;

      const maxReach = Math.max(j.radius, ...arms.map((a) => a.hw)) * 1.15;
      const ring: Array<{ x: number; z: number }> = [];
      for (let k = 0; k < arms.length; k++) {
        const arm = arms[k];
        const nextArm = arms[(k + 1) % arms.length];
        const lx = arm.oz;
        const lz = -arm.ox;
        const nlx = nextArm.oz;
        const nlz = -nextArm.ox;
        // Exact two edge endpoints of this road arm meeting the junction polygon
        const edgeReach = Math.max(arm.hw * 0.9, Math.min(maxReach, j.radius * 0.95));
        const pRight = { x: j.x + arm.ox * edgeReach - lx * arm.hw, z: j.z + arm.oz * edgeReach - lz * arm.hw };
        const pLeft = { x: j.x + arm.ox * edgeReach + lx * arm.hw, z: j.z + arm.oz * edgeReach + lz * arm.hw };
        ring.push(pRight, pLeft);

        // Exact meeting corner where this road arm's left edge meets the next road arm's right edge!
        const corner = intersectLines2D(
          j.x + lx * arm.hw, j.z + lz * arm.hw, arm.ox, arm.oz,
          j.x - nlx * nextArm.hw, j.z - nlz * nextArm.hw, nextArm.ox, nextArm.oz,
        );
        if (corner) {
          const cd = Math.hypot(corner.x - j.x, corner.z - j.z);
          if (cd <= maxReach * 1.25) {
            ring.push(corner);
          } else {
            ring.push({
              x: j.x + ((corner.x - j.x) / cd) * maxReach * 1.1,
              z: j.z + ((corner.z - j.z) / cd) * maxReach * 1.1,
            });
          }
        }
      }
      const jPoly = makeFlatAsphaltPoly(j.x, j.z, maxLift + 0.002, ring);
      if (jPoly) flatPatchGeos.push(jPoly);
    }

    mergeAndAddRoadBucket(highwayGeos, highwayMat);
    mergeAndAddRoadBucket(mainGeos, mainMat);
    mergeAndAddRoadBucket(subGeos, subMat);
    mergeAndAddRoadBucket(flatPatchGeos, junctionAsphaltMat);

    // Place named landmarks FIRST (auto-nudging any overlapping landmark safely behind the road curb/footpath!)
    const placedRects: PlacedRect[] = [];
    for (const lm of TOWN_LANDMARKS) {
      let lx = lm.x;
      let lz = lm.z;
      const halfSpan = Math.max(lm.w || 14, lm.d || 12) * 0.5;
      if (lm.kind !== 'park' && lm.kind !== 'cemetery') {
        const nr = this.getNearestRoadInfo(lx, lz);
        if (nr && nr.dist < nr.road.width * 0.5 + 3.8 + halfSpan) {
          const targetDist = nr.road.width * 0.5 + 4.2 + halfSpan;
          lx += nr.nx * (targetDist - nr.dist);
          lz += nr.nz * (targetDist - nr.dist);
        }
      }
      const m = buildTownLandmark(lm);
      m.position.set(lx, 0, lz);
      if (lm.rotY) m.rotation.y = lm.rotY;
      m.traverse((obj) => {
        if (obj instanceof THREE.Mesh && Array.isArray(obj.material)) {
          obj.material.forEach((mt) => {
            if (mt instanceof THREE.MeshStandardMaterial && mt.userData.isBuildingGlow) {
              this.buildingGlowMats.push(mt);
            }
          });
        }
      });
      this.scene.add(m);
      placedRects.push({ x: lx, z: lz, radius: halfSpan + 3.5 });
      if (lm.kind !== 'park' && lm.kind !== 'cemetery') {
        const rot = lm.rotY || 0;
        this.buildingObstacles.push({
          x: lx,
          z: lz,
          hw: (lm.w || 14) * 0.5,
          hd: (lm.d || 12) * 0.5,
          cos: Math.cos(rot),
          sin: Math.sin(rot),
        });
      }
    }

    // PASS 2: Intersection-safe curbs, footpaths, raised tree-lined center medians, zebra crosswalks, hanging banners & neatly aligned buildings!
    let shopCounter = 0;
    let bannerCounter = 0;
    const dummy = new THREE.Object3D();
    const curbMatrices: THREE.Matrix4[] = [];
    const fpMatrices: THREE.Matrix4[] = [];
    const medianMatrices: THREE.Matrix4[] = [];
    const medianTurfMatrices: THREE.Matrix4[] = [];
    const trunkMatrices: THREE.Matrix4[] = [];
    const crownMatrices: THREE.Matrix4[] = [];
    const lampPoleMatrices: THREE.Matrix4[] = [];
    const lampArmMatrices: THREE.Matrix4[] = [];
    const lampBulbMatrices: THREE.Matrix4[] = [];
    const lampGlowMatrices: THREE.Matrix4[] = [];
    const utilPoleMatrices: THREE.Matrix4[] = [];
    const utilArmMatrices: THREE.Matrix4[] = [];
    const wireVertices: number[] = [];
    const speedBreakerMatrices: THREE.Matrix4[] = [];

    for (const lm of TOWN_LANDMARKS) {
      if (lm.kind === 'charging') {
        this.chargingSpots.push({ name: lm.name, x: lm.x, z: lm.z });
      }
    }

    const upperBuckets = new Map<
      string,
      { palIdx: number; upperFloors: number; matrices: THREE.Matrix4[] }
    >();
    const roofCapItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
    const tankBaseMatrices: THREE.Matrix4[] = [];
    const tankBodyItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
    const tankLidItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
    const balconySlabItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
    const balconyRailItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
    const shopInteriorMatrices: THREE.Matrix4[] = [];
    const shopPillarItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
    const shopCounterItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
    const shopShelfMatrices: THREE.Matrix4[] = [];
    const shopAwningItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
    const signBuckets: THREE.Matrix4[][] = SHOP_NAMES.map(() => []);
    const zebraGeos: THREE.BufferGeometry[] = [];
    const customCitySlots: Array<{
      prefab: CustomCityPrefabSpec;
      x: number;
      y: number;
      z: number;
      rotY: number;
    }> = [];
    const obbOverlapsBuilding = (
      ax: number,
      az: number,
      ahw: number,
      ahd: number,
      aCos: number,
      aSin: number,
      pad = 0.55,
    ): boolean => {
      for (const b of this.buildingObstacles) {
        const tx = b.x - ax;
        const tz = b.z - az;
        const maxR = ahw + ahd + b.hw + b.hd + pad;
        if (tx * tx + tz * tz > maxR * maxR) continue;
        const aUx = aCos;
        const aUz = -aSin;
        const aVx = aSin;
        const aVz = aCos;
        const bUx = b.cos;
        const bUz = -b.sin;
        const bVx = b.sin;
        const bVz = b.cos;
        const aw = ahw + pad;
        const ad = ahd + pad;
        let separated = false;
        const axes: Array<[number, number]> = [
          [aUx, aUz],
          [aVx, aVz],
          [bUx, bUz],
          [bVx, bVz],
        ];
        for (const [lx, lz] of axes) {
          const dist = Math.abs(tx * lx + tz * lz);
          const ra = aw * Math.abs(aUx * lx + aUz * lz) + ad * Math.abs(aVx * lx + aVz * lz);
          const rb = b.hw * Math.abs(bUx * lx + bUz * lz) + b.hd * Math.abs(bVx * lx + bVz * lz);
          if (dist >= ra + rb) {
            separated = true;
            break;
          }
        }
        if (!separated) return true;
      }
      return false;
    };
    const marketRoadIds = new Set(['r315_main', 'north_bazar_rd', 'islampur_rd_main', 'n5_highway', 'college_rd', 'girls_school_rd', 'hardinge_borat_nagar', 'kumrail_ohab_corridor']);
    let customSlotCounter = 0;
    let shopSlotCounter = 0;
    let bayCounter = 0;

    for (const road of TOWN_ROADS) {
      const isMajor = road.kind === 'main' || road.kind === 'highway';
      const baseLift = road.kind === 'highway' ? 0.14 : road.kind === 'main' ? 0.09 : 0.04;

      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 6) continue;
        const angle = Math.atan2(dx, dz);
        const nx = dz / len;
        const nz = -dx / len;

        // Raised yellow-black center median divider with lush trees & instanced double-arm lamps on wide divided avenues!
        if (isMajor && len >= 28) {
          const mChunk = 6.0;
          const mCount = Math.max(1, Math.floor(len / mChunk));
          const mStep = len / mCount;
          for (let c = 0; c < mCount; c++) {
            const t = (c + 0.5) / mCount;
            const px = a.x + dx * t;
            const pz = a.z + dz * t;
            if (!this.isStripClear(px, pz, 0.9, mStep * 0.55, angle, road.id, i, 3.8, 8.2)) continue;

            dummy.position.set(px, baseLift + 0.13, pz);
            dummy.rotation.set(0, angle, 0);
            dummy.scale.set(1.72, 0.26, mStep + 0.06);
            dummy.updateMatrix();
            medianMatrices.push(dummy.matrix.clone());
            this.medianSegments.push({
              x: px,
              z: pz,
              hw: 0.86,
              hl: mStep * 0.5 + 0.03,
              cos: Math.cos(angle),
              sin: Math.sin(angle),
            });

            dummy.position.set(px, baseLift + 0.27, pz);
            dummy.scale.set(1.36, 0.06, mStep - 0.15);
            dummy.updateMatrix();
            medianTurfMatrices.push(dummy.matrix.clone());

            if (c % 3 === 1) {
              dummy.position.set(px, baseLift + 1.65, pz);
              dummy.rotation.set(0, c * 1.1, 0);
              dummy.scale.set(0.72, 0.9, 0.72);
              dummy.updateMatrix();
              trunkMatrices.push(dummy.matrix.clone());
              this.pointObstacles.push({ x: px, z: pz, r: 0.36 });

              dummy.position.set(px, baseLift + 4.1, pz);
              dummy.scale.set(0.92, 0.76, 0.92);
              dummy.updateMatrix();
              crownMatrices.push(dummy.matrix.clone());
            }

            if (c % 6 === 3) {
              dummy.position.set(px, baseLift + 3.8, pz);
              dummy.rotation.set(0, 0, 0);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              lampPoleMatrices.push(dummy.matrix.clone());
              this.pointObstacles.push({ x: px, z: pz, r: 0.24 });
              this.lampPositions.push({ x: px, y: baseLift + 6.9, z: pz });

              dummy.position.set(px, baseLift + 7.4, pz);
              dummy.rotation.set(0, angle, 0);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              lampArmMatrices.push(dummy.matrix.clone());

              for (const s of [-1.25, 1.25]) {
                const bxLamp = px + nx * s;
                const bzLamp = pz + nz * s;
                dummy.position.set(bxLamp, baseLift + 7.28, bzLamp);
                dummy.rotation.set(0, angle, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                lampBulbMatrices.push(dummy.matrix.clone());

                dummy.position.set(bxLamp, Math.min(0.18, baseLift + 0.03), bzLamp);
                dummy.rotation.set(-Math.PI / 2, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                lampGlowMatrices.push(dummy.matrix.clone());
              }
            }
          }

          // White pedestrian zebra crosswalk stripes right before major junctions (merged into single draw call!)
          for (const endT of [0.06, 0.94]) {
            const cx = a.x + dx * endT;
            const cz = a.z + dz * endT;
            const nearJ = this.junctions.some((j) => j.isMajor && Math.hypot(cx - j.x, cz - j.z) < j.radius + 9);
            if (nearJ && !this.isInsideJunction(cx, cz, -2.5)) {
              const zebraGeo = new THREE.PlaneGeometry(road.width - 1.2, 3.8);
              zebraGeo.rotateX(-Math.PI / 2);
              zebraGeo.rotateY(angle);
              zebraGeo.translate(cx, 0.19, cz);
              zebraGeos.push(zebraGeo);
            }
          }
        }

        // Yellow-black speed breakers on straight main/highway segments away from junctions & spawn
        if (isMajor && len >= 36 && i % 2 === 1) {
          const sx = a.x + dx * 0.5;
          const sz = a.z + dz * 0.5;
          const farFromSpawn = Math.hypot(sx - 14, sz + 336) > 28;
          const farFromOtherSb = this.speedBreakers.every((sb) => Math.hypot(sx - sb.x, sz - sb.z) > 68);
          if (farFromSpawn && farFromOtherSb && !this.isInsideJunction(sx, sz, 11) && !this.isInsideOtherRoadAsphalt(sx, sz, road.id, 3.0)) {
            const sbWidth = road.width - 1.4;
            dummy.position.set(sx, baseLift + 0.08, sz);
            dummy.rotation.set(0, angle, 0);
            dummy.scale.set(sbWidth, 0.16, 1.35);
            dummy.updateMatrix();
            speedBreakerMatrices.push(dummy.matrix.clone());
            this.speedBreakers.push({
              x: sx,
              z: sz,
              hw: sbWidth * 0.5,
              hl: 0.72,
              cos: Math.cos(angle),
              sin: Math.sin(angle),
            });
          }
        }

        // Broken open manhole with tree branch warning on select road edges (stay clear of spawn & speed breakers!)
        if (len >= 28 && this.manholes.length < 14 && (i + road.id.length) % 5 === 2) {
          const mt = 0.34;
          const laneSign = i % 2 === 0 ? 1 : -1;
          const laneOff = isMajor ? road.width * 0.25 : road.width * 0.18;
          const mx = a.x + dx * mt + nx * laneSign * laneOff;
          const mz = a.z + dz * mt + nz * laneSign * laneOff;
          const clear =
            Math.hypot(mx - 14, mz + 336) > 34 &&
            !this.isInsideJunction(mx, mz, 9) &&
            !this.isInsideMedian(mx, mz, 1.2) &&
            this.speedBreakers.every((sb) => Math.hypot(mx - sb.x, mz - sb.z) > 14) &&
            this.manholes.every((mh) => Math.hypot(mx - mh.x, mz - mh.z) > 70);
          if (clear) {
            const mhMesh = buildBrokenManhole();
            mhMesh.position.set(mx, baseLift + 0.01, mz);
            this.scene.add(mhMesh);
            this.cullables.push({ obj: mhMesh, x: mx, z: mz, maxDistSq: 115 * 115 });
            this.manholes.push({ x: mx, z: mz, r: 0.95, cooldown: 0 });
          }
        }

        // Intersection-safe & bend-safe yellow-black curbs & brick footpaths (unbroken runs of 2+ chunks — ZERO orphaned floating rectangles!)
        if (isMajor || road.hasFootpath) {
          const chunkLen = 4.8;
          const nChunks = Math.max(1, Math.floor(len / chunkLen));
          const stepLen = len / nChunks;
          for (const side of [-1, 1]) {
            const valid: boolean[] = [];
            for (let c = 0; c < nChunks; c++) {
              const t = (c + 0.5) / nChunks;
              const px = a.x + dx * t;
              const pz = a.z + dz * t;
              const cx = px + nx * side * (road.width * 0.5 + 0.28);
              const cz = pz + nz * side * (road.width * 0.5 + 0.28);
              const fx = px + nx * side * (road.width * 0.5 + 1.95);
              const fz = pz + nz * side * (road.width * 0.5 + 1.95);
              valid.push(
                this.isStripClear(cx, cz, 0.3, stepLen * 0.52, angle, road.id, i, 2.2, 3.8) &&
                  this.isStripClear(fx, fz, 1.58, stepLen * 0.52, angle, road.id, i, 2.2, 3.8),
              );
            }
            for (let c = 0; c < nChunks; c++) {
              if (!valid[c]) continue;
              // Drop lonely single 4.8m chunks by intersections so sidewalks always form clean continuous stretches
              const hasNeighbor = (c > 0 && valid[c - 1]) || (c < nChunks - 1 && valid[c + 1]);
              if (!hasNeighbor) continue;

              const t = (c + 0.5) / nChunks;
              const px = a.x + dx * t;
              const pz = a.z + dz * t;
              const cx = px + nx * side * (road.width * 0.5 + 0.28);
              const cz = pz + nz * side * (road.width * 0.5 + 0.28);
              const fx = px + nx * side * (road.width * 0.5 + 1.95);
              const fz = pz + nz * side * (road.width * 0.5 + 1.95);

              dummy.position.set(cx, baseLift + 0.13, cz);
              dummy.rotation.set(0, angle, 0);
              dummy.scale.set(0.48, 0.22, stepLen + 0.08);
              dummy.updateMatrix();
              curbMatrices.push(dummy.matrix.clone());

              dummy.position.set(fx, baseLift + 0.09, fz);
              dummy.rotation.set(0, angle, 0);
              dummy.scale.set(3.05, 0.16, stepLen + 0.08);
              dummy.updateMatrix();
              fpMatrices.push(dummy.matrix.clone());
            }
          }
        }

        // Instanced utility poles + cross-arms + 3 sagging overhead cables + pole charging points + hanging banners!
        if ((road.hasWires && len >= 26) || (road.kind === 'sub' && len >= 34)) {
          const wCount = Math.max(1, Math.floor(len / 38));
          let prevPos: { x: number; z: number; nx: number; nz: number } | null = null;
          for (let k = 0; k <= wCount; k++) {
            const t = k / wCount;
            const px = a.x + dx * t;
            const pz = a.z + dz * t;
            const lx = px + nx * (road.width * 0.5 + 1.0);
            const lz = pz + nz * (road.width * 0.5 + 1.0);
            if (!this.isStripClear(lx, lz, 0.4, 0.4, angle, road.id, i, 1.6, 2.8)) {
              prevPos = null;
              continue;
            }
            dummy.position.set(lx, 4.1, lz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            utilPoleMatrices.push(dummy.matrix.clone());
            this.pointObstacles.push({ x: lx, z: lz, r: 0.25 });

            // Crossbar arm at pole top holding 3 power lines
            dummy.position.set(lx, 7.62, lz);
            dummy.rotation.set(0, angle, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            utilArmMatrices.push(dummy.matrix.clone());

            if (prevPos && Math.hypot(lx - prevPos.x, lz - prevPos.z) < 54) {
              for (const wireOff of [-0.55, 0, 0.55]) {
                const p0 = new THREE.Vector3(prevPos.x + prevPos.nx * wireOff, 7.68, prevPos.z + prevPos.nz * wireOff);
                const p2 = new THREE.Vector3(lx + nx * wireOff, 7.68, lz + nz * wireOff);
                const mid = p0.clone().lerp(p2, 0.5);
                mid.y -= 0.68;
                const pts = new THREE.QuadraticBezierCurve3(p0, mid, p2).getPoints(4);
                for (let sIdx = 0; sIdx < pts.length - 1; sIdx++) {
                  wireVertices.push(
                    pts[sIdx].x, pts[sIdx].y, pts[sIdx].z,
                    pts[sIdx + 1].x, pts[sIdx + 1].y, pts[sIdx + 1].z,
                  );
                }
              }
            }
            prevPos = { x: lx, z: lz, nx, nz };

            // Every ~110m+ on utility poles, mount an electric Pole Charging Point (৳50 charge)!
            const farFromCharger = this.chargingSpots.every((cs) => Math.hypot(lx - cs.x, lz - cs.z) > 105);
            if (k > 0 && farFromCharger) {
              const chgName = `${road.name} খাম্বা চার্জিং`;
              this.chargingSpots.push({ name: chgName, x: lx, z: lz });
              const chgBox = new THREE.Group();
              const boxBody = new THREE.Mesh(
                new THREE.BoxGeometry(0.55, 0.85, 0.42),
                new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.45, metalness: 0.2 }),
              );
              boxBody.position.y = 1.65;
              const ledStrip = new THREE.Mesh(
                new THREE.BoxGeometry(0.36, 0.14, 0.06),
                new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
              );
              ledStrip.position.set(0, 1.88, -0.22);
              const badgeSign = new THREE.Group();
              const badgeBack = new THREE.Mesh(
                new THREE.BoxGeometry(2.26, 0.74, 0.06),
                new THREE.MeshBasicMaterial({ color: 0x0f172a }),
              );
              const badgeFace = new THREE.Mesh(
                new THREE.PlaneGeometry(2.2, 0.68),
                new THREE.MeshBasicMaterial({ map: createTownSignTexture('⚡ চার্জ ৫০৳', '#065f46', '#fef08a'), side: THREE.FrontSide }),
              );
              badgeFace.position.z = -0.036;
              badgeFace.rotation.y = Math.PI;
              badgeSign.add(badgeBack, badgeFace);
              badgeSign.position.set(0, 2.75, -0.2);
              const chgRing = new THREE.Mesh(
                new THREE.RingGeometry(1.1, 1.55, 18),
                new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
              );
              chgRing.rotation.x = -Math.PI / 2;
              chgRing.position.set(-nx * 2.2, baseLift + 0.08, -nz * 2.2);
              chgBox.add(boxBody, ledStrip, badgeSign, chgRing);
              chgBox.position.set(lx, 0, lz);
              chgBox.rotation.y = angle + Math.PI / 2;
              this.scene.add(chgBox);
              this.cullables.push({ obj: chgBox, x: lx, z: lz, maxDistSq: 120 * 120 });
            }

            if (road.hasWires && k > 0 && k < wCount && k % 2 === 1 && !this.isInsideJunction(px, pz, 8)) {
              const oppX = px - nx * (road.width * 0.5 + 1.0);
              const oppZ = pz - nz * (road.width * 0.5 + 1.0);
              wireVertices.push(lx, 7.1, lz, px, 6.65, pz, px, 6.65, pz, oppX, 7.1, oppZ);
              const bMat = ropeBannerMats[bannerCounter++ % ropeBannerMats.length];
              const banner = new THREE.Group();
              const bCore = new THREE.Mesh(
                new THREE.BoxGeometry(7.24, 1.48, 0.06),
                new THREE.MeshBasicMaterial({ color: 0x1e293b }),
              );
              const bFront = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.45), bMat);
              bFront.position.z = 0.036;
              const bBack = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.45), bMat);
              bBack.position.z = -0.036;
              bBack.rotation.y = Math.PI;
              banner.add(bCore, bFront, bBack);
              banner.position.set(px, 6.25, pz);
              banner.rotation.y = angle;
              this.scene.add(banner);
              this.cullables.push({ obj: banner, x: px, z: pz, maxDistSq: 135 * 135 });
            }
          }
        }

        // NEAT, DENSE ROW OF BUILDINGS ON BOTH SIDES (mostly merged 3D city buildings across main & sub roads!)
        const bStep = isMajor ? 12.6 : 12.8;
        const bCount = Math.floor(len / bStep);
        const bw = isMajor ? 9.6 : 8.2;
        const bd = isMajor ? 11.4 : 11.0;

        for (let k = 0; k < bCount; k++) {
          const t = (k + 0.5) / bCount;
          const px = a.x + dx * t;
          const pz = a.z + dz * t;
          for (const side of [-1, 1]) {
            const hash = Math.abs(Math.sin(px * 0.17 + pz * 0.31 + side * 4.7));
            const faceRotY = angle + (side === 1 ? -Math.PI / 2 : Math.PI / 2);
            const cosF = Math.cos(faceRotY);
            const sinF = Math.sin(faceRotY);
            const isMarketOrMain = isMajor || marketRoadIds.has(road.id);

            // Place optimized 3D city buildings densely on ALL roads (main, market & sub roads); keep old procedural buildings minimal!
            const wantCustom = isMarketOrMain ? hash < 0.94 : hash < 0.88;
            if (wantCustom) {
              const useCstreet = customSlotCounter % 4 === 1;
              const candidateList: CustomCityPrefabSpec[] = [];
              const seenIds = new Set<string>();
              const pushCand = (spec: CustomCityPrefabSpec) => {
                if (!seenIds.has(spec.id)) {
                  seenIds.add(spec.id);
                  candidateList.push(spec);
                }
              };
              if (useCstreet) {
                const pIdx = Math.floor(customSlotCounter / 2) % CUSTOM_CSTREET_PREFABS.length;
                pushCand(CUSTOM_CSTREET_PREFABS[pIdx]);
                pushCand(CUSTOM_CSTREET_PREFABS[(pIdx + 1) % CUSTOM_CSTREET_PREFABS.length]);
                const cIdx = Math.floor(customSlotCounter / 2) % CUSTOM_CCITY_COMPACT.length;
                pushCand(CUSTOM_CCITY_COMPACT[cIdx]);
              } else {
                const allowWide = isMajor && len >= 40 && k >= 1 && k <= bCount - 2 && customSlotCounter % 6 === 0;
                if (allowWide) {
                  pushCand(CUSTOM_CCITY_WIDE[customSlotCounter % CUSTOM_CCITY_WIDE.length]);
                }
                const cIdx = Math.floor(customSlotCounter / 2) % CUSTOM_CCITY_COMPACT.length;
                pushCand(CUSTOM_CCITY_COMPACT[cIdx]);
                pushCand(CUSTOM_CCITY_COMPACT[(cIdx + 2) % CUSTOM_CCITY_COMPACT.length]);
                pushCand(CUSTOM_CSTREET_PREFABS[customSlotCounter % CUSTOM_CSTREET_PREFABS.length]);
              }
              // Compact fallbacks so narrow/curved sub-road plots still get a real 3D city building
              for (const fb of CUSTOM_CSTREET_PREFABS) pushCand(fb);
              for (const fb of CUSTOM_CCITY_COMPACT) pushCand(fb);

              let placedCustom = false;
              for (const prefab of candidateList) {
                const cSetback = road.width * 0.5 + 4.45 + prefab.depth * 0.5;
                const cbx = px + nx * side * cSetback;
                const cbz = pz + nz * side * cSetback;
                if (
                  !this.isFootprintClearOfAllRoads(
                    cbx,
                    cbz,
                    prefab.depth * 0.5 + 0.45,
                    prefab.width * 0.5 + 0.25,
                    angle,
                    3.55,
                  )
                ) {
                  continue;
                }
                if (this.isNearAnyWater(cbx, cbz, 5.5)) continue;
                if (
                  obbOverlapsBuilding(
                    cbx,
                    cbz,
                    prefab.width * 0.5,
                    prefab.depth * 0.5,
                    cosF,
                    sinF,
                    0.35,
                  )
                ) {
                  continue;
                }
                customCitySlots.push({ prefab, x: cbx, y: baseLift, z: cbz, rotY: faceRotY });
                placedRects.push({
                  x: cbx,
                  z: cbz,
                  radius: Math.max(prefab.width, prefab.depth) * 0.5,
                });
                this.buildingObstacles.push({
                  x: cbx,
                  z: cbz,
                  hw: prefab.width * 0.5,
                  hd: prefab.depth * 0.5,
                  cos: cosF,
                  sin: sinF,
                });
                customSlotCounter++;
                placedCustom = true;
                break;
              }
              if (placedCustom) continue;
            }

            const setback = road.width * 0.5 + 4.45 + bw * 0.5;
            const bx = px + nx * side * setback;
            const bz = pz + nz * side * setback;

            if (!this.isFootprintClearOfAllRoads(bx, bz, bw * 0.5 + 0.85, bd * 0.5 + 0.3, angle, 3.55)) continue;
            if (this.isNearAnyWater(bx, bz, 6)) continue;
            if (obbOverlapsBuilding(bx, bz, bd * 0.5, bw * 0.5, cosF, sinF, 0.45)) continue;
            const hitPlaced = placedRects.some((pr) => Math.hypot(bx - pr.x, bz - pr.z) < pr.radius + Math.hypot(bw, bd) * 0.36);
            if (hitPlaced) continue;

            const palIdx = Math.floor(Math.abs(px + pz + side * 3 + 9000)) % BUILDING_PALETTES.length;
            const pal = BUILDING_PALETTES[palIdx];
            const wallColorNum = parseInt(pal.wall.slice(1), 16);
            const trimColorNum = parseInt(pal.trim.slice(1), 16);
            const railColorNum = parseInt(pal.rail.slice(1), 16);

            // 4-7 stories strictly! (1 open shop ground floor + 3..6 upper floors)
            const floors = 4 + (Math.floor(hash * 100) % 4);
            const upperFloors = floors - 1;
            const groundH = 3.85;
            const floorH = 3.25;
            const upperH = upperFloors * floorH;
            const bh = groundH + upperH;

            // Face toward road: local +Z points to road, local +X runs along street (faceRotY, cosF, sinF computed above)
            const pushLocal = (
              lx: number,
              ly: number,
              lz: number,
              sx: number,
              sy: number,
              sz: number,
              tiltX = 0,
            ): THREE.Matrix4 => {
              dummy.position.set(bx + lx * cosF + lz * sinF, baseLift + ly, bz - lx * sinF + lz * cosF);
              dummy.rotation.order = tiltX !== 0 ? 'YXZ' : 'XYZ';
              dummy.rotation.set(tiltX, faceRotY, 0);
              dummy.scale.set(sx, sy, sz);
              dummy.updateMatrix();
              dummy.rotation.order = 'XYZ';
              return dummy.matrix.clone();
            };

            // 1. Upper 3-6 floors block
            const bucketKey = `${palIdx}_${upperFloors}`;
            let bucket = upperBuckets.get(bucketKey);
            if (!bucket) {
              bucket = { palIdx, upperFloors, matrices: [] };
              upperBuckets.set(bucketKey, bucket);
            }
            bucket.matrices.push(pushLocal(0, groundH + upperH * 0.5, 0, bd, upperH, bw));

            // 2. Rooftop concrete cornice/parapet slab
            roofCapItems.push({
              matrix: pushLocal(0, bh + 0.22, 0, bd + 0.3, 0.44, bw + 0.3),
              color: trimColorNum,
            });

            // 3. Rooftop water tank (black or deep-blue tank on concrete base)
            const tankSide = hash > 0.5 ? 1 : -1;
            const tankLx = tankSide * bd * 0.24;
            const tankLz = bw * 0.16;
            const tankY = bh + 0.44;
            const tankColor = shopSlotCounter % 2 === 0 ? 0x111827 : 0x1d4ed8;
            tankBaseMatrices.push(pushLocal(tankLx, tankY + 0.18, tankLz, 1.32, 0.36, 1.32));
            tankBodyItems.push({
              matrix: pushLocal(tankLx, tankY + 0.36 + 0.78, tankLz, 1, 1, 1),
              color: tankColor,
            });
            tankLidItems.push({
              matrix: pushLocal(tankLx, tankY + 0.36 + 1.56 + 0.1, tankLz, 1, 1, 1),
              color: tankColor,
            });

            // 4. 3D projecting balconies start on 2nd upper floor (fl >= 1) so 1st-floor fascia stays open for shop signboards!
            for (let fl = 1; fl < upperFloors; fl++) {
              const fy = groundH + fl * floorH;
              balconySlabItems.push({
                matrix: pushLocal(0, fy + 0.08, bw * 0.5 + 0.28, bd * 0.34, 0.16, 0.58),
                color: trimColorNum,
              });
              balconyRailItems.push({
                matrix: pushLocal(0, fy + 0.54, bw * 0.5 + 0.54, bd * 0.34, 0.76, 0.08),
                color: railColorNum,
              });
            }

            // 5. Deep recessed brightly lit OPEN ground-floor shops (2 bays per building, 2.4m deep so shopkeepers stand cleanly behind counters!)
            shopInteriorMatrices.push(pushLocal(0, groundH * 0.5, -1.2, bd - 0.6, groundH, bw - 2.4));

            // Structural side & center-divider columns framing the 2 open shop bays cleanly back to the rear wall
            for (const colX of [-bd * 0.46, 0, bd * 0.46]) {
              shopPillarItems.push({
                matrix: pushLocal(colX, groundH * 0.5, bw * 0.5 - 1.2, 0.52, groundH, 2.4),
                color: wallColorNum,
              });
            }

            // Compact sloped shop awning below the signboard so camera always sees the full Bengali text cleanly
            shopAwningItems.push({
              matrix: pushLocal(0, 3.22, bw * 0.5 + 0.16, bd * 0.82, 0.10, 0.40, 0.24),
              color: AWNING_COLORS[shopSlotCounter % AWNING_COLORS.length],
            });

            // 6. Bengali shop signboard mounted ABOVE awning and slightly forward of the wall with dark backing board
            roofCapItems.push({
              matrix: pushLocal(0, 4.18, bw * 0.5 + 0.39, 5.74, 1.40, 0.06),
              color: 0x1e293b,
            });
            const signIdx = shopCounter++ % SHOP_NAMES.length;
            signBuckets[signIdx].push(pushLocal(0, 4.18, bw * 0.5 + 0.44, 1, 1, 1));

            placedRects.push({ x: bx, z: bz, radius: 5.2 });
            this.buildingObstacles.push({
              x: bx,
              z: bz,
              hw: bd * 0.5,
              hd: bw * 0.5,
              cos: cosF,
              sin: sinF,
            });
            if (floors <= 4) {
              this.lowRiseBuildings.push({
                x: bx,
                z: bz,
                bw,
                bd,
                roofY: baseLift + bh + 0.44,
                faceRotY,
                segAngle: angle,
                tankSide,
                roadId: road.id,
              });
            }

            // 7. 3D wooden counters, rear stocked shelves, shopkeepers (1 per 3 shops behind counter), & standing customers!
            const bayXs = [-bd * 0.23, bd * 0.23];
            for (let bayIdx = 0; bayIdx < bayXs.length; bayIdx++) {
              const bayX = bayXs[bayIdx];
              shopCounterItems.push({
                matrix: pushLocal(bayX, 0.48, bw * 0.5 - 0.66, bd * 0.32, 0.96, 0.46),
                color: (shopSlotCounter + bayIdx) % 2 === 0 ? 0x78350f : 0x92400e,
              });
              shopShelfMatrices.push(pushLocal(bayX, 1.92, bw * 0.5 - 2.26, bd * 0.34, 1.45, 0.24));

              // Every 3rd shop bay gets a shopkeeper standing cleanly between back shelf and counter (zero wall/counter clipping!)
              if (bayCounter % 3 === 0) {
                const skLz = bw * 0.5 - 1.50;
                const skx = bx + bayX * cosF + skLz * sinF;
                const skz = bz - bayX * sinF + skLz * cosF;
                const keeper = buildWalkingPedestrian(bayCounter + 17, bayIdx === 0 ? 'lungi_man' : 'shirt_man');
                keeper.group.position.set(skx, baseLift + 0.02, skz);
                keeper.group.rotation.y = faceRotY;
                this.scene.add(keeper.group);
                this.cullables.push({ obj: keeper.group, x: skx, z: skz, maxDistSq: 85 * 85 });
              }

              // Selected shops get a customer standing cleanly outside in front of the counter facing the shop!
              if (bayCounter % 5 === 1) {
                const custLx = bayX + (bayIdx === 0 ? 0.32 : -0.32);
                const custLz = bw * 0.5 + 0.34;
                const custX = bx + custLx * cosF + custLz * sinF;
                const custZ = bz - custLx * sinF + custLz * cosF;
                if (!this.isNearAnyRoad(custX, custZ, 3.60)) {
                  const cust = buildWalkingPedestrian(bayCounter * 3 + 5);
                  cust.group.position.set(custX, baseLift + 0.06, custZ);
                  cust.group.rotation.y = faceRotY + Math.PI + (bayIdx === 0 ? -0.14 : 0.14);
                  this.scene.add(cust.group);
                  this.cullables.push({ obj: cust.group, x: custX, z: custZ, maxDistSq: 85 * 85 });
                }
              }

              bayCounter++;
            }
            shopSlotCounter++;
          }
        }
      }
    }

    mergeAndAddRoadBucket(zebraGeos, zebraMat);

    // Mount merged, texture-compressed 3D city buildings into their reserved non-overlapping slots
    if (customCitySlots.length > 0) {
      const mountCustomCityBuildings = (protoRoot: THREE.Group) => {
        if (this.disposed) return;
        const prefabMap = new Map<string, THREE.Object3D>();
        const glowSeen = new Set<THREE.Material>();
        for (const spec of CUSTOM_CITY_PREFABS) {
          const found = protoRoot.getObjectByName(spec.id);
          if (!found) continue;
          found.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.castShadow = false;
              obj.receiveShadow = false;
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              for (const m of mats) {
                if (m instanceof THREE.MeshStandardMaterial && m.name.includes('GLOW') && !glowSeen.has(m)) {
                  glowSeen.add(m);
                  this.buildingGlowMats.push(m);
                }
              }
            }
          });
          prefabMap.set(spec.id, found);
        }
        const maxDistSq = 185 * 185;
        const px0 = this.pos.x;
        const pz0 = this.pos.z;
        for (const slot of customCitySlots) {
          const proto = prefabMap.get(slot.prefab.id);
          if (!proto) continue;
          const clone = proto.clone(true);
          clone.position.set(slot.x, slot.y, slot.z);
          clone.rotation.y = slot.rotY;
          const dx = slot.x - px0;
          const dz = slot.z - pz0;
          clone.visible = dx * dx + dz * dz < maxDistSq;
          this.scene.add(clone);
          this.cullables.push({ obj: clone, x: slot.x, z: slot.z, maxDistSq });
        }
      };

      const cachedBuildings = getResolvedCustomRickshawBuildingsGlb();
      if (cachedBuildings) {
        mountCustomCityBuildings(cachedBuildings);
      } else {
        void preloadCustomRickshawBuildingsGlb()
          .then(mountCustomCityBuildings)
          .catch((err) => {
            console.warn('Custom rickshaw city buildings failed to load:', err);
          });
      }
    }

    // Create InstancedMesh batches for all 4-7 story buildings, shops, shelves, awnings, balconies, water tanks & Bengali signs
    const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    const tmpColor = new THREE.Color();

    upperBuckets.forEach((b) => {
      if (b.matrices.length === 0) return;
      const pal = BUILDING_PALETTES[b.palIdx];
      const pair = createTownUpperFacadePair(pal.wall, pal.trim, b.upperFloors, pal.kind);
      const fMat = new THREE.MeshStandardMaterial({
        map: pair.map,
        emissive: 0xffd57e,
        emissiveMap: pair.emissiveMap,
        emissiveIntensity: 0.45,
        roughness: 0.78,
      });
      this.buildingGlowMats.push(fMat);
      const inst = new THREE.InstancedMesh(unitBoxGeo, fMat, b.matrices.length);
      b.matrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.scene.add(inst);
    });

    const addColoredInst = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      items: Array<{ matrix: THREE.Matrix4; color: number }>,
    ) => {
      if (items.length === 0) return;
      const inst = new THREE.InstancedMesh(geo, mat, items.length);
      items.forEach((it, idx) => {
        inst.setMatrixAt(idx, it.matrix);
        tmpColor.setHex(it.color);
        inst.setColorAt(idx, tmpColor);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      this.scene.add(inst);
    };

    addColoredInst(
      unitBoxGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
      roofCapItems,
    );
    addColoredInst(
      unitBoxGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 }),
      balconySlabItems,
    );
    addColoredInst(
      unitBoxGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0.25 }),
      balconyRailItems,
    );

    if (tankBaseMatrices.length > 0) {
      const tankBaseInst = new THREE.InstancedMesh(
        unitBoxGeo,
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 }),
        tankBaseMatrices.length,
      );
      tankBaseMatrices.forEach((m, idx) => tankBaseInst.setMatrixAt(idx, m));
      tankBaseInst.instanceMatrix.needsUpdate = true;
      tankBaseInst.computeBoundingSphere();
      this.scene.add(tankBaseInst);
    }
    addColoredInst(
      new THREE.CylinderGeometry(0.62, 0.62, 1.56, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.12 }),
      tankBodyItems,
    );
    addColoredInst(
      new THREE.CylinderGeometry(0.32, 0.42, 0.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 }),
      tankLidItems,
    );

    if (shopInteriorMatrices.length > 0) {
      const shopPair = createGroundShopInteriorPair();
      const shopInteriorMat = new THREE.MeshStandardMaterial({
        map: shopPair.map,
        emissive: 0xfff0b8,
        emissiveMap: shopPair.emissiveMap,
        emissiveIntensity: 0.55,
        roughness: 0.62,
      });
      this.buildingGlowMats.push(shopInteriorMat);
      const shopInteriorInst = new THREE.InstancedMesh(unitBoxGeo, shopInteriorMat, shopInteriorMatrices.length);
      shopInteriorMatrices.forEach((m, idx) => shopInteriorInst.setMatrixAt(idx, m));
      shopInteriorInst.instanceMatrix.needsUpdate = true;
      shopInteriorInst.computeBoundingSphere();
      this.scene.add(shopInteriorInst);
    }

    addColoredInst(
      unitBoxGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
      shopPillarItems,
    );
    addColoredInst(
      unitBoxGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68 }),
      shopCounterItems,
    );

    if (shopShelfMatrices.length > 0) {
      const shelfMat = new THREE.MeshStandardMaterial({
        map: createShopShelfTexture(),
        emissive: 0xffe4a0,
        emissiveMap: createShopShelfTexture(),
        emissiveIntensity: 0.22,
        roughness: 0.72,
      });
      const shopShelfInst = new THREE.InstancedMesh(unitBoxGeo, shelfMat, shopShelfMatrices.length);
      shopShelfMatrices.forEach((m, idx) => shopShelfInst.setMatrixAt(idx, m));
      shopShelfInst.instanceMatrix.needsUpdate = true;
      shopShelfInst.computeBoundingSphere();
      this.scene.add(shopShelfInst);
    }

    addColoredInst(
      unitBoxGeo,
      new THREE.MeshStandardMaterial({ map: createShopAwningTexture(), color: 0xffffff, roughness: 0.78 }),
      shopAwningItems,
    );

    const signGeo = new THREE.PlaneGeometry(5.6, 1.32);
    signBuckets.forEach((mats, idx) => {
      if (mats.length === 0) return;
      const sInst = new THREE.InstancedMesh(signGeo, shopSignMats[idx], mats.length);
      mats.forEach((m, i) => sInst.setMatrixAt(i, m));
      sInst.instanceMatrix.needsUpdate = true;
      sInst.computeBoundingSphere();
      this.scene.add(sInst);
    });

    // Build continuous 2.5m roadside walls & merge their front footpaths/curbs into the same InstancedMeshes
    this.buildEmptyCornerPosterWalls(curbMatrices, fpMatrices);

    const curbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), curbMat, Math.max(1, curbMatrices.length));
    curbMatrices.forEach((m, idx) => curbInst.setMatrixAt(idx, m));
    curbInst.instanceMatrix.needsUpdate = true;

    const fpInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), footpathMat, Math.max(1, fpMatrices.length));
    fpMatrices.forEach((m, idx) => fpInst.setMatrixAt(idx, m));
    fpInst.instanceMatrix.needsUpdate = true;

    const medInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), medianCurbMat, Math.max(1, medianMatrices.length));
    medianMatrices.forEach((m, idx) => medInst.setMatrixAt(idx, m));
    medInst.instanceMatrix.needsUpdate = true;

    const medTurfInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), medianTurfMat, Math.max(1, medianTurfMatrices.length));
    medianTurfMatrices.forEach((m, idx) => medTurfInst.setMatrixAt(idx, m));
    medTurfInst.instanceMatrix.needsUpdate = true;

    const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(1, trunkMatrices.length));
    trunkMatrices.forEach((m, idx) => trunksInst.setMatrixAt(idx, m));
    trunksInst.instanceMatrix.needsUpdate = true;

    const crownsInst = new THREE.InstancedMesh(crownGeo, crownMat, Math.max(1, crownMatrices.length));
    crownMatrices.forEach((m, idx) => crownsInst.setMatrixAt(idx, m));
    crownsInst.instanceMatrix.needsUpdate = true;

    const lampPolesInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.14, 7.6, 5), poleMat, Math.max(1, lampPoleMatrices.length));
    lampPoleMatrices.forEach((m, idx) => lampPolesInst.setMatrixAt(idx, m));
    lampPolesInst.instanceMatrix.needsUpdate = true;

    const lampArmsInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.8, 0.14, 0.14), poleMat, Math.max(1, lampArmMatrices.length));
    lampArmMatrices.forEach((m, idx) => lampArmsInst.setMatrixAt(idx, m));
    lampArmsInst.instanceMatrix.needsUpdate = true;

    const lampBulbsInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 0.2, 0.28), this.lampMat, Math.max(1, lampBulbMatrices.length));
    lampBulbMatrices.forEach((m, idx) => lampBulbsInst.setMatrixAt(idx, m));
    lampBulbsInst.instanceMatrix.needsUpdate = true;

    const utilPolesInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.16, 8.2, 5), poleMat, Math.max(1, utilPoleMatrices.length));
    utilPoleMatrices.forEach((m, idx) => utilPolesInst.setMatrixAt(idx, m));
    utilPolesInst.instanceMatrix.needsUpdate = true;

    const utilArmsInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.12, 0.12), poleMat, Math.max(1, utilArmMatrices.length));
    utilArmMatrices.forEach((m, idx) => utilArmsInst.setMatrixAt(idx, m));
    utilArmsInst.instanceMatrix.needsUpdate = true;

    if (wireVertices.length > 0) {
      const wireGeo = new THREE.BufferGeometry();
      wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wireVertices, 3));
      this.scene.add(new THREE.LineSegments(wireGeo, wireMat));
    }

    this.lampGroundGlowMat = new THREE.MeshBasicMaterial({
      map: createLampGroundGlowTexture(),
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
    });
    if (lampGlowMatrices.length > 0) {
      const glowInst = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(16.5, 16.5),
        this.lampGroundGlowMat,
        lampGlowMatrices.length,
      );
      lampGlowMatrices.forEach((m, idx) => glowInst.setMatrixAt(idx, m));
      glowInst.instanceMatrix.needsUpdate = true;
      glowInst.computeBoundingSphere();
      this.lampGroundGlowMesh = glowInst;
      this.scene.add(glowInst);
    }

    if (speedBreakerMatrices.length > 0) {
      const sbMat = new THREE.MeshStandardMaterial({
        map: createSpeedBreakerTexture(),
        roughness: 0.72,
      });
      const sbInst = new THREE.InstancedMesh(unitBoxGeo, sbMat, speedBreakerMatrices.length);
      speedBreakerMatrices.forEach((m, idx) => sbInst.setMatrixAt(idx, m));
      sbInst.instanceMatrix.needsUpdate = true;
      sbInst.computeBoundingSphere();
      this.scene.add(sbInst);
    }

    this.scene.add(
      curbInst,
      fpInst,
      medInst,
      medTurfInst,
      trunksInst,
      crownsInst,
      lampPolesInst,
      lampArmsInst,
      lampBulbsInst,
      utilPolesInst,
      utilArmsInst,
    );

    // Bustling DHAMRAI BAZAR market stalls cleanly on BOTH outer sidewalks around (-471, -108)!
    const stallOffsets = [
      [-13.5, -24], [-13.5, -14], [-13.5, -4], [-13.5, 6], [-13.5, 16], [-13.5, 26],
      [13.5, -24], [13.5, -14], [13.5, -4], [13.5, 6], [13.5, 16], [13.5, 26],
    ];
    stallOffsets.forEach(([ox, oz], idx) => {
      const stx = -471 + ox;
      const stz = -108 + oz;
      if (!this.isFootprintClearOfAllRoads(stx, stz, 1.4, 1.4, 0, 1.5)) return;
      const stall = buildBazarStall(idx);
      stall.position.set(stx, 0.08, stz);
      stall.rotation.y = ox < 0 ? Math.PI / 2 : -Math.PI / 2;
      this.scene.add(stall);
      this.cullables.push({ obj: stall, x: stx, z: stz, maxDistSq: 155 * 155 });
      this.pointObstacles.push({ x: stx, z: stz, r: 1.5 });
    });
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -9.6 : 9.6;
      const spx = -471 + side + (Math.random() - 0.5) * 1.2;
      const spz = -130 + i * 4.2;
      if (this.isInsideBuildingObstacle(spx, spz, 0.55) || this.isNearAnyRoad(spx, spz, 0.8)) continue;
      const shopper = buildWalkingPedestrian(i * 3 + 7);
      shopper.group.position.set(spx, 0.24, spz);
      shopper.group.rotation.y = i % 2 === 0 ? -Math.PI / 2 : Math.PI / 2;
      this.scene.add(shopper.group);
      this.cullables.push({ obj: shopper.group, x: spx, z: spz, maxDistSq: 110 * 110 });
    }

  }

  // Continuous 2.5-unit-tall plaster boundary walls along ALL building-less roadsides,
  // strictly behind the footpath (front face flush with outer footpath edge), wrapping seamlessly
  // around bends & junction corners without blocking any road opening. Reuses 6 Bengali posters (FrontSide).
  private buildEmptyCornerPosterWalls(curbMatrices: THREE.Matrix4[], fpMatrices: THREE.Matrix4[]): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.posterTextures = WALL_POSTER_SPECS.map((spec) => {
      const tex = posterTexture(spec.title, spec.sub, spec.small, spec.bg, spec.fg);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.max(1, maxAniso);
      return tex;
    });
    this.posterMaterials = this.posterTextures.map(
      (tex) =>
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          side: THREE.FrontSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
    );

    const wallH = 2.5;
    const bodyH = 2.36;
    const capH = 0.14;
    const plinthH = 0.30;
    const wallD = 0.40;
    const wallCenterOff = 3.68; // Footpath outer edge is at road.width/2 + 3.475; front face flush at 3.48

    // Snapshot existing building/landmark obstacles so walls never stand in front of existing buildings
    // (and walls added below never suppress neighboring segments of the same wall pass).
    const existingBuildings = this.buildingObstacles.slice();
    const isNearExistingBuilding = (x: number, z: number, pad: number): boolean => {
      for (const b of existingBuildings) {
        const dx = x - b.x;
        const dz = z - b.z;
        const maxR = b.hw + b.hd + pad;
        if (dx * dx + dz * dz > maxR * maxR) continue;
        const lx = dx * b.cos - dz * b.sin;
        const lz = dx * b.sin + dz * b.cos;
        if (Math.abs(lx) < b.hw + pad && Math.abs(lz) < b.hd + pad) return true;
      }
      return false;
    };

    // Spatial hash of existing footpath chunks so wall-front footpaths never duplicate or z-fight
    const fpCellSize = 2.5;
    const fpGrid = new Map<string, Array<[number, number]>>();
    const registerFpPoint = (x: number, z: number) => {
      const key = `${Math.floor(x / fpCellSize)},${Math.floor(z / fpCellSize)}`;
      let arr = fpGrid.get(key);
      if (!arr) {
        arr = [];
        fpGrid.set(key, arr);
      }
      arr.push([x, z]);
    };
    const hasNearbyFp = (x: number, z: number, radius = 2.35): boolean => {
      const gx = Math.floor(x / fpCellSize);
      const gz = Math.floor(z / fpCellSize);
      const rSq = radius * radius;
      for (let ix = gx - 1; ix <= gx + 1; ix++) {
        for (let iz = gz - 1; iz <= gz + 1; iz++) {
          const arr = fpGrid.get(`${ix},${iz}`);
          if (!arr) continue;
          for (const [px, pz] of arr) {
            const dx = x - px;
            const dz = z - pz;
            if (dx * dx + dz * dz < rSq) return true;
          }
        }
      }
      return false;
    };
    for (const m of fpMatrices) {
      registerFpPoint(m.elements[12], m.elements[14]);
    }

    const isClearOfOtherRoadFootpaths = (
      x: number,
      z: number,
      selfRoadId: string,
      selfSegIdx: number,
      pad = 3.42,
    ): boolean => {
      for (const r of TOWN_ROADS) {
        const isSelf = r.id === selfRoadId;
        for (let k = 0; k < r.points.length - 1; k++) {
          if (isSelf && k === selfSegIdx) continue;
          const margin = isSelf && Math.abs(k - selfSegIdx) === 1 ? r.width * 0.5 + 3.42 : r.width * 0.5 + pad;
          if (this.pointToSegDist(x, z, r.points[k], r.points[k + 1]) < margin) return false;
        }
      }
      return true;
    };

    const isClearOfOtherRoadAsphalt = (
      x: number,
      z: number,
      selfRoadId: string,
      selfSegIdx: number,
      pad = 0.25,
    ): boolean => {
      for (const r of TOWN_ROADS) {
        const isSelf = r.id === selfRoadId;
        for (let k = 0; k < r.points.length - 1; k++) {
          if (isSelf && k === selfSegIdx) continue;
          if (this.pointToSegDist(x, z, r.points[k], r.points[k + 1]) < r.width * 0.5 + pad) return false;
        }
      }
      return true;
    };

    const bodyMatrices: THREE.Matrix4[] = [];
    const plinthMatrices: THREE.Matrix4[] = [];
    const capMatrices: THREE.Matrix4[] = [];
    const pillarMatrices: THREE.Matrix4[] = [];
    const posterBuckets: THREE.Matrix4[][] = WALL_POSTER_SPECS.map(() => []);
    const dummy = new THREE.Object3D();
    let posterIdx = 0;

    const pushWallBox = (
      wx: number,
      wz: number,
      rotY: number,
      segLen: number,
      withPoster: boolean,
    ) => {
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const pushLocal = (lx: number, ly: number, lz: number, sx: number, sy: number, sz: number): THREE.Matrix4 => {
        dummy.position.set(wx + lx * cosR + lz * sinR, ly, wz - lx * sinR + lz * cosR);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        return dummy.matrix.clone();
      };

      bodyMatrices.push(pushLocal(0, bodyH * 0.5, 0, segLen, bodyH, wallD));
      plinthMatrices.push(pushLocal(0, plinthH * 0.5, 0, segLen + 0.08, plinthH, wallD + 0.12));
      capMatrices.push(pushLocal(0, bodyH + capH * 0.5, 0, segLen + 0.12, capH, wallD + 0.16));

      if (withPoster && segLen >= 2.0) {
        // Separate 4:3 planes side-by-side along the wall, slightly tilted (-2° to +2°)
        const offsets = segLen >= 3.7 ? [-0.94, 0.94] : [0];
        for (let slot = 0; slot < offsets.length; slot++) {
          const bIdx = posterIdx % this.posterMaterials.length;
          const rand01 = Math.abs(Math.sin((posterIdx + 1) * 12.9898 + wx * 0.13 + wz * 0.17) * 43758.5453) % 1;
          const tiltRad = (rand01 * 4 - 2) * (Math.PI / 180);
          const lx = offsets[slot];
          const ly = 1.32 + (rand01 - 0.5) * 0.08;
          const lz = wallD * 0.5 + 0.03 + slot * 0.004;
          dummy.position.set(wx + lx * cosR + lz * sinR, ly, wz - lx * sinR + lz * cosR);
          dummy.rotation.set(0, rotY, tiltRad);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          posterBuckets[bIdx].push(dummy.matrix.clone());
          posterIdx++;
        }
      }
    };

    const pushPillar = (px: number, pz: number, rotY = 0, w = 0.48, d = 0.50) => {
      dummy.position.set(px, (wallH + 0.04) * 0.5, pz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(w, wallH + 0.04, d);
      dummy.updateMatrix();
      pillarMatrices.push(dummy.matrix.clone());
    };

    interface WallEndpoint {
      x: number;
      z: number;
      roadId: string;
      segIdx: number;
      side: 1 | -1;
      dirX: number;
      dirZ: number;
      outX: number;
      outZ: number;
      baseLift: number;
      bridged: boolean;
    }
    const endpoints: WallEndpoint[] = [];

    for (const road of TOWN_ROADS) {
      const baseLift = road.kind === 'highway' ? 0.14 : road.kind === 'main' ? 0.09 : 0.04;
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 6) continue;
        const ux = dx / len;
        const uz = dz / len;
        const nx = uz;
        const nz = -ux;
        const segAngle = Math.atan2(dx, dz);

        const targetChunk = 4.0;
        const nChunks = Math.max(1, Math.round(len / targetChunk));
        const stepLen = len / nChunks;

        for (const side of [-1, 1] as const) {
          const valid = new Array<boolean>(nChunks).fill(false);
          const wallOff = road.width * 0.5 + wallCenterOff;

          for (let c = 0; c < nChunks; c++) {
            const t = (c + 0.5) / nChunks;
            const px = a.x + dx * t;
            const pz = a.z + dz * t;
            const wx = px + nx * side * wallOff;
            const wz = pz + nz * side * wallOff;

            if (wx < TOWN_BOUNDS.minX + 4 || wx > TOWN_BOUNDS.maxX - 4 || wz < TOWN_BOUNDS.minZ + 4 || wz > TOWN_BOUNDS.maxZ - 4) {
              continue;
            }
            if (!isClearOfOtherRoadFootpaths(wx, wz, road.id, i, 3.42)) continue;
            // Also keep the chunk's front ends clear of intersecting road mouths
            const wxA = wx - ux * (stepLen * 0.48);
            const wzA = wz - uz * (stepLen * 0.48);
            const wxB = wx + ux * (stepLen * 0.48);
            const wzB = wz + uz * (stepLen * 0.48);
            if (
              !isClearOfOtherRoadFootpaths(wxA, wzA, road.id, i, 3.35) ||
              !isClearOfOtherRoadFootpaths(wxB, wzB, road.id, i, 3.35)
            ) {
              continue;
            }
            // Skip wherever a building or landmark occupies the roadside plot
            if (
              isNearExistingBuilding(wx, wz, 1.6) ||
              isNearExistingBuilding(wx + nx * side * 2.8, wz + nz * side * 2.8, 1.2)
            ) {
              continue;
            }
            if (this.isNearAnyWater(wx, wz, 2.2)) continue;
            valid[c] = true;
          }

          // Local +Z of wall faces strictly inward toward the road center
          const faceRotY = segAngle + (side === 1 ? -Math.PI / 2 : Math.PI / 2);
          const cosR = Math.cos(faceRotY);
          const sinR = Math.sin(faceRotY);

          let c = 0;
          while (c < nChunks) {
            if (!valid[c]) {
              c++;
              continue;
            }
            const startC = c;
            while (c + 1 < nChunks && valid[c + 1]) c++;
            const endC = c;

            // Emit continuous overlapping wall chunks + side-by-side 4:3 posters + guaranteed front footpaths
            for (let k = startC; k <= endC; k++) {
              const t = (k + 0.5) / nChunks;
              const px = a.x + dx * t;
              const pz = a.z + dz * t;
              const wx = px + nx * side * wallOff;
              const wz = pz + nz * side * wallOff;

              pushWallBox(wx, wz, faceRotY, stepLen + 0.18, true);

              // Ensure brick footpath & curb directly in front of every wall segment
              const fx = px + nx * side * (road.width * 0.5 + 1.95);
              const fz = pz + nz * side * (road.width * 0.5 + 1.95);
              if (!hasNearbyFp(fx, fz, 2.35) && isClearOfOtherRoadAsphalt(fx, fz, road.id, i, 0.35)) {
                dummy.position.set(fx, baseLift + 0.09, fz);
                dummy.rotation.set(0, segAngle, 0);
                dummy.scale.set(3.05, 0.16, stepLen + 0.18);
                dummy.updateMatrix();
                fpMatrices.push(dummy.matrix.clone());
                registerFpPoint(fx, fz);

                const cx = px + nx * side * (road.width * 0.5 + 0.28);
                const cz = pz + nz * side * (road.width * 0.5 + 0.28);
                if (isClearOfOtherRoadAsphalt(cx, cz, road.id, i, 0.18)) {
                  dummy.position.set(cx, baseLift + 0.13, cz);
                  dummy.rotation.set(0, segAngle, 0);
                  dummy.scale.set(0.48, 0.22, stepLen + 0.18);
                  dummy.updateMatrix();
                  curbMatrices.push(dummy.matrix.clone());
                }
              }
            }

            // One merged collision OBB for the entire contiguous wall run
            const tMid = ((startC + endC) * 0.5 + 0.5) / nChunks;
            const mx = a.x + dx * tMid + nx * side * wallOff;
            const mz = a.z + dz * tMid + nz * side * wallOff;
            const runLen = (endC - startC + 1) * stepLen;
            this.buildingObstacles.push({
              x: mx,
              z: mz,
              hw: runLen * 0.5 + 0.14,
              hd: wallD * 0.5 + 0.10,
              cos: cosR,
              sin: sinR,
            });

            // Record both run ends + place clean end pillars
            const tStart = (startC / nChunks);
            const tEnd = ((endC + 1) / nChunks);
            const sx = a.x + dx * tStart + nx * side * wallOff;
            const sz = a.z + dz * tStart + nz * side * wallOff;
            const ex = a.x + dx * tEnd + nx * side * wallOff;
            const ez = a.z + dz * tEnd + nz * side * wallOff;
            pushPillar(sx, sz, faceRotY);
            pushPillar(ex, ez, faceRotY);

            endpoints.push({
              x: sx, z: sz, roadId: road.id, segIdx: i, side,
              dirX: -ux, dirZ: -uz, outX: nx * side, outZ: nz * side, baseLift, bridged: false,
            });
            endpoints.push({
              x: ex, z: ez, roadId: road.id, segIdx: i, side,
              dirX: ux, dirZ: uz, outX: nx * side, outZ: nz * side, baseLift, bridged: false,
            });

            c++;
          }
        }
      }
    }

    // Seamless corner & bend bridges: wrap walls cleanly around corners without ever crossing a road opening
    const isBridgeClear = (x1: number, z1: number, x2: number, z2: number): boolean => {
      for (const t of [0.2, 0.4, 0.5, 0.6, 0.8]) {
        const px = x1 + (x2 - x1) * t;
        const pz = z1 + (z2 - z1) * t;
        for (const r of TOWN_ROADS) {
          for (let k = 0; k < r.points.length - 1; k++) {
            if (this.pointToSegDist(px, pz, r.points[k], r.points[k + 1]) < r.width * 0.5 + 3.05) {
              return false;
            }
          }
        }
        if (isNearExistingBuilding(px, pz, 0.35)) return false;
        if (this.isNearAnyWater(px, pz, 1.2)) return false;
      }
      return true;
    };

    const bridgePairs: Array<{ i: number; j: number; dist: number }> = [];
    for (let i = 0; i < endpoints.length; i++) {
      const e1 = endpoints[i];
      for (let j = i + 1; j < endpoints.length; j++) {
        const e2 = endpoints[j];
        if (e1.roadId === e2.roadId && e1.segIdx === e2.segIdx) continue;
        const dist = Math.hypot(e2.x - e1.x, e2.z - e1.z);
        if (dist < 0.45 || dist > 14.5) continue;
        const dirDot = e1.dirX * e2.dirX + e1.dirZ * e2.dirZ;
        // Skip collinear long bridges so gaps across open driveways/buildings are never bridged
        if (dist > 4.5 && Math.abs(dirDot) > 0.978) continue;
        if (!isBridgeClear(e1.x, e1.z, e2.x, e2.z)) continue;
        bridgePairs.push({ i, j, dist });
      }
    }
    bridgePairs.sort((p, q) => p.dist - q.dist);

    for (const pair of bridgePairs) {
      const e1 = endpoints[pair.i];
      const e2 = endpoints[pair.j];
      if (e1.bridged || e2.bridged) continue;
      e1.bridged = true;
      e2.bridged = true;

      const bdx = e2.x - e1.x;
      const bdz = e2.z - e1.z;
      const mx = (e1.x + e2.x) * 0.5;
      const mz = (e1.z + e2.z) * 0.5;
      const rotY = Math.atan2(-bdz, bdx);
      const bridgeLen = pair.dist + 0.36;

      pushWallBox(mx, mz, rotY, bridgeLen, false);
      pushPillar(e1.x, e1.z, rotY, 0.54, 0.54);
      pushPillar(e2.x, e2.z, rotY, 0.54, 0.54);

      this.buildingObstacles.push({
        x: mx,
        z: mz,
        hw: bridgeLen * 0.5 + 0.1,
        hd: wallD * 0.5 + 0.1,
        cos: Math.cos(rotY),
        sin: Math.sin(rotY),
      });

      // Guarantee footpath coverage right in front of corner bridges too
      const steps = Math.max(1, Math.ceil(pair.dist / 3.0));
      const inAvgX = -(e1.outX + e2.outX);
      const inAvgZ = -(e1.outZ + e2.outZ);
      const inLen = Math.hypot(inAvgX, inAvgZ) || 1;
      const uxIn = inAvgX / inLen;
      const uzIn = inAvgZ / inLen;
      const lift = Math.max(e1.baseLift, e2.baseLift);
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        const fx = e1.x + bdx * t + uxIn * 1.75;
        const fz = e1.z + bdz * t + uzIn * 1.75;
        if (!hasNearbyFp(fx, fz, 2.2) && !this.isNearAnyRoad(fx, fz, 0.3)) {
          dummy.position.set(fx, lift + 0.09, fz);
          dummy.rotation.set(0, rotY, 0);
          dummy.scale.set(Math.max(2.6, pair.dist / steps + 0.6), 0.16, 3.05);
          dummy.updateMatrix();
          fpMatrices.push(dummy.matrix.clone());
          registerFpPoint(fx, fz);
        }
      }
    }

    if (bodyMatrices.length === 0) return;

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const plasterMat = new THREE.MeshStandardMaterial({ color: 0xede5d6, roughness: 0.92, metalness: 0.0 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x8f887d, roughness: 0.94, metalness: 0.02 });
    const posterGeo = new THREE.PlaneGeometry(1.68, 1.26); // Exact 4:3 aspect ratio

    const addInst = (geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[]) => {
      if (mats.length === 0) return;
      const inst = new THREE.InstancedMesh(geo, mat, mats.length);
      mats.forEach((m, idx) => inst.setMatrixAt(idx, m));
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.scene.add(inst);
    };

    addInst(unitBox, plasterMat, bodyMatrices);
    addInst(unitBox, concreteMat, plinthMatrices);
    addInst(unitBox, concreteMat, capMatrices);
    addInst(unitBox, concreteMat, pillarMatrices);
    posterBuckets.forEach((mats, bIdx) => {
      addInst(posterGeo, this.posterMaterials[bIdx], mats);
    });
  }

  // Place intersection directional boards (real TOWN_ROADS names + arrows) & road warning/place signs before targets!
  private buildRoadSignboards(): void {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.35 });
    const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 1.0, 6);
    const placedSigns: Array<{ x: number; z: number }> = [];
    const postMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    const canPlaceSign = (x: number, z: number, minSpacing = 14): boolean => {
      if (placedSigns.some((s) => Math.hypot(x - s.x, z - s.z) < minSpacing)) return false;
      if (this.isInsideBuildingObstacle(x, z, 0.55) || this.isNearAnyRoad(x, z, 0.45)) return false;
      if (this.isInsideJunction(x, z, 1.0)) return false;
      return true;
    };

    // Pole strictly from yBase up to yTop (stops flush beneath the board — NEVER crosses the face!)
    const addPost = (x: number, z: number, yBase: number, height: number, scaleXZ = 1) => {
      dummy.position.set(x, yBase + height * 0.5, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(scaleXZ, height, scaleXZ);
      dummy.updateMatrix();
      postMatrices.push(dummy.matrix.clone());
    };

    // 1. Directional signboards before intersections using real TOWN_ROADS names!
    // Double-sided (two separate FrontSide planes back-to-back, 180° rotated), twin side poles stopping BELOW board!
    const dirFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.38 });
    const dirBackGeo = new THREE.BoxGeometry(3.74, 1.56, 0.09);
    const dirFaceGeo = new THREE.PlaneGeometry(3.62, 1.46);

    for (const j of this.junctions) {
      if (!j.isMajor) continue;
      const touching: Array<{ road: TownRoad; segIdx: number; dirX: number; dirZ: number; approachX: number; approachZ: number; baseLift: number }> = [];
      for (const r of TOWN_ROADS) {
        if (r.kind === 'sub') continue;
        const baseLift = r.kind === 'highway' ? 0.14 : 0.09;
        for (let i = 0; i < r.points.length - 1; i++) {
          const a = r.points[i];
          const b = r.points[i + 1];
          const len = Math.hypot(b.x - a.x, b.z - a.z);
          if (len < 16) continue;
          const distToJ = this.pointToSegDist(j.x, j.z, a, b);
          if (distToJ < j.radius + 3) {
            const dx = (b.x - a.x) / len;
            const dz = (b.z - a.z) / len;
            const mx = (a.x + b.x) * 0.5;
            const mz = (a.z + b.z) * 0.5;
            const toCenterDot = (mx - j.x) * dx + (mz - j.z) * dz;
            const outX = toCenterDot >= 0 ? dx : -dx;
            const outZ = toCenterDot >= 0 ? dz : -dz;
            const backDist = Math.min(len * 0.65, j.radius + 9.5);
            touching.push({
              road: r,
              segIdx: i,
              dirX: outX,
              dirZ: outZ,
              approachX: j.x + outX * backDist,
              approachZ: j.z + outZ * backDist,
              baseLift,
            });
          }
        }
      }

      if (touching.length < 2) continue;
      for (let ti = 0; ti < Math.min(2, touching.length); ti++) {
        const inc = touching[ti];
        const travelX = -inc.dirX;
        const travelZ = -inc.dirZ;
        const rightX = -travelZ;
        const rightZ = travelX;
        const off = inc.road.width * 0.5 + 1.45;
        const sx = inc.approachX + rightX * off;
        const sz = inc.approachZ + rightZ * off;
        if (!canPlaceSign(sx, sz, 18)) continue;

        const KEY_DESTINATIONS: Array<{ name: string; x: number; z: number }> = [
          { name: 'বাজার', x: -471, z: -108 },
          { name: 'ইসলামপুর', x: 585, z: 35 },
          { name: 'কলেজ', x: -45, z: 58 },
          { name: 'হাইওয়ে', x: 100, z: 445 },
        ];
        const rows: Array<{ arrow: string; roadName: string }> = [];
        const candidates = KEY_DESTINATIONS
          .map((dest) => ({ dest, dist: Math.hypot(dest.x - j.x, dest.z - j.z) }))
          .filter((item) => item.dist > 32)
          .sort((a, b) => a.dist - b.dist);
        for (const item of candidates) {
          const dxD = (item.dest.x - j.x) / item.dist;
          const dzD = (item.dest.z - j.z) / item.dist;
          const dot = travelX * dxD + travelZ * dzD;
          const cross = travelX * dzD - travelZ * dxD;
          const arrow = dot > 0.55 ? '↑' : cross > 0 ? '→' : '←';
          rows.push({ arrow, roadName: item.dest.name });
          if (rows.length >= 2) break;
        }
        if (rows.length === 0) continue;

        const rotY = Math.atan2(-travelX, -travelZ);
        const tex = createDirectionBoardTexture(rows);
        const faceMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide });
        const board = new THREE.Group();
        const bFrame = new THREE.Mesh(dirBackGeo, dirFrameMat);
        const frontFace = new THREE.Mesh(dirFaceGeo, faceMat);
        frontFace.position.z = 0.052;
        const backFace = new THREE.Mesh(dirFaceGeo, faceMat);
        backFace.position.z = -0.052;
        backFace.rotation.y = Math.PI; // 180° rotated back-to-back, NEVER mirrored!
        board.add(bFrame, frontFace, backFace);

        const boardCenterY = inc.baseLift + 3.38;
        const boardBottomY = boardCenterY - 0.78;
        board.position.set(sx, boardCenterY, sz);
        board.rotation.y = rotY;
        this.scene.add(board);
        this.cullables.push({ obj: board, x: sx, z: sz, maxDistSq: 120 * 120 });

        // Two side poles stopping strictly beneath the board frame!
        const cosR = Math.cos(rotY);
        const sinR = Math.sin(rotY);
        const pH = boardBottomY - inc.baseLift + 0.04;
        const sideSpan = 1.48;
        const pLx = sx - sideSpan * cosR;
        const pLz = sz + sideSpan * sinR;
        const pRx = sx + sideSpan * cosR;
        const pRz = sz - sideSpan * sinR;
        if (!this.isNearAnyRoad(pLx, pLz, 0.25) && !this.isNearAnyRoad(pRx, pRz, 0.25)) {
          addPost(pLx, pLz, inc.baseLift, pH, 0.95);
          addPost(pRx, pRz, inc.baseLift, pH, 0.95);
        } else {
          addPost(sx, sz, inc.baseLift, pH, 1.15);
        }
        placedSigns.push({ x: sx, z: sz });
      }
    }

    // 2. Warning & landmark alert signs ("সামনে মোড়", "সামনে স্কুল", "মসজিদ", "বাজার", "হাসপাতাল")
    // Two FrontSide planes back-to-back (180° rotated) + thin frame + pole stopping strictly at bottom edge!
    const alertMats: Record<RoadAlertSignKind, THREE.MeshBasicMaterial> = {
      turn: new THREE.MeshBasicMaterial({ map: createRoadAlertSignTexture('turn'), side: THREE.FrontSide }),
      school: new THREE.MeshBasicMaterial({ map: createRoadAlertSignTexture('school'), side: THREE.FrontSide }),
      mosque: new THREE.MeshBasicMaterial({ map: createRoadAlertSignTexture('mosque'), side: THREE.FrontSide }),
      market: new THREE.MeshBasicMaterial({ map: createRoadAlertSignTexture('market'), side: THREE.FrontSide }),
      hospital: new THREE.MeshBasicMaterial({ map: createRoadAlertSignTexture('hospital'), side: THREE.FrontSide }),
    };
    const alertBuckets: Record<RoadAlertSignKind, THREE.Matrix4[]> = {
      turn: [],
      school: [],
      mosque: [],
      market: [],
      hospital: [],
    };
    const alertBackMatrices: THREE.Matrix4[] = [];

    const pushAlert = (kind: RoadAlertSignKind, x: number, z: number, yBase: number, rotY: number) => {
      const centerY = yBase + 2.98;
      const bottomY = centerY - 0.78;
      // Thin dark frame centered at (x, centerY, z)
      dummy.position.set(x, centerY, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      alertBackMatrices.push(dummy.matrix.clone());

      // Front face (+Z)
      const sX = Math.sin(rotY);
      const cZ = Math.cos(rotY);
      dummy.position.set(x + sX * 0.042, centerY, z + cZ * 0.042);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      alertBuckets[kind].push(dummy.matrix.clone());

      // Back face (-Z, rotated 180° around Y so text is readable from behind, NOT mirrored!)
      dummy.position.set(x - sX * 0.042, centerY, z - cZ * 0.042);
      dummy.rotation.set(0, rotY + Math.PI, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      alertBuckets[kind].push(dummy.matrix.clone());

      // Single pole stopping strictly BELOW bottom frame edge!
      addPost(x, z, yBase, bottomY - yBase + 0.02, 1.0);
      placedSigns.push({ x, z });
    };

    for (const lm of TOWN_LANDMARKS) {
      let kind: RoadAlertSignKind | null = null;
      if (lm.kind === 'school' || lm.kind === 'college' || lm.kind === 'madrasa') kind = 'school';
      else if (lm.kind === 'mosque' || lm.kind === 'panchpir_complex') kind = 'mosque';
      else if (lm.kind === 'market') kind = 'market';
      else if (lm.kind === 'hospital') kind = 'hospital';
      if (!kind) continue;

      let bestR: TownRoad | null = null;
      let bestIdx = 0;
      let bestT = 0.5;
      let bestD = Infinity;
      for (const r of TOWN_ROADS) {
        for (let i = 0; i < r.points.length - 1; i++) {
          const a = r.points[i];
          const b = r.points[i + 1];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const l2 = dx * dx + dz * dz;
          if (l2 < 16) continue;
          const t = Math.max(0, Math.min(1, ((lm.x - a.x) * dx + (lm.z - a.z) * dz) / l2));
          const d = Math.hypot(lm.x - (a.x + t * dx), lm.z - (a.z + t * dz));
          if (d < bestD) {
            bestD = d;
            bestR = r;
            bestIdx = i;
            bestT = t;
          }
        }
      }
      if (!bestR || bestD > 42) continue;
      const a = bestR.points[bestIdx];
      const b = bestR.points[bestIdx + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 18) continue;
      const ux = dx / len;
      const uz = dz / len;
      const baseLift = bestR.kind === 'highway' ? 0.14 : bestR.kind === 'main' ? 0.09 : 0.04;
      const dt = Math.min(0.4, 22 / len);
      for (const dir of [1, -1]) {
        const st = Math.max(0.08, Math.min(0.92, bestT - dir * dt));
        const px = a.x + dx * st;
        const pz = a.z + dz * st;
        const rightX = -(uz * dir);
        const rightZ = ux * dir;
        const sx = px + rightX * (bestR.width * 0.5 + 1.35);
        const sz = pz + rightZ * (bestR.width * 0.5 + 1.35);
        if (canPlaceSign(sx, sz, 15)) {
          pushAlert(kind, sx, sz, baseLift, Math.atan2(-(ux * dir), -(uz * dir)));
        }
      }
    }

    for (const r of TOWN_ROADS) {
      if (r.kind === 'sub') continue;
      const baseLift = r.kind === 'highway' ? 0.14 : 0.09;
      for (let i = 1; i < r.points.length - 1; i++) {
        const p = r.points[i - 1];
        const a = r.points[i];
        const b = r.points[i + 1];
        const len1 = Math.hypot(a.x - p.x, a.z - p.z);
        const len2 = Math.hypot(b.x - a.x, b.z - a.z);
        if (len1 < 24 || len2 < 18) continue;
        let turn = Math.abs(Math.atan2(b.x - a.x, b.z - a.z) - Math.atan2(a.x - p.x, a.z - p.z));
        if (turn > Math.PI) turn = Math.PI * 2 - turn;
        if (turn < 0.44) continue;
        const ux = (a.x - p.x) / len1;
        const uz = (a.z - p.z) / len1;
        const px = a.x - ux * 20;
        const pz = a.z - uz * 20;
        const sx = px - uz * (r.width * 0.5 + 1.35);
        const sz = pz + ux * (r.width * 0.5 + 1.35);
        if (canPlaceSign(sx, sz, 18)) {
          pushAlert('turn', sx, sz, baseLift, Math.atan2(-ux, -uz));
        }
      }
    }

    if (postMatrices.length > 0) {
      const postsInst = new THREE.InstancedMesh(postGeo, postMat, postMatrices.length);
      postMatrices.forEach((m, idx) => postsInst.setMatrixAt(idx, m));
      postsInst.instanceMatrix.needsUpdate = true;
      postsInst.computeBoundingSphere();
      this.scene.add(postsInst);
    }

    const alertPlaneGeo = new THREE.PlaneGeometry(1.92, 1.50);
    if (alertBackMatrices.length > 0) {
      const backInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(2.02, 1.60, 0.07),
        dirFrameMat,
        alertBackMatrices.length,
      );
      alertBackMatrices.forEach((m, idx) => backInst.setMatrixAt(idx, m));
      backInst.instanceMatrix.needsUpdate = true;
      backInst.computeBoundingSphere();
      this.scene.add(backInst);
    }
    (Object.keys(alertBuckets) as RoadAlertSignKind[]).forEach((k) => {
      const mats = alertBuckets[k];
      if (mats.length === 0) return;
      const inst = new THREE.InstancedMesh(alertPlaneGeo, alertMats[k], mats.length);
      mats.forEach((m, idx) => inst.setMatrixAt(idx, m));
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.scene.add(inst);
    });

    // 3. Large single-pole (monopole) footpath-edge billboards + rooftop monopole billboards
    //    Back-to-back FrontSide MeshBasicMaterial planes (180° rotated), single sturdy pole strictly beneath board!
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.billboardTextures = BILLBOARD_SPECS.map((spec) => createBillboardTexture(spec, maxAniso));
    this.billboardMaterials = this.billboardTextures.map(
      (tex) => new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide }),
    );
    const placedBillboards: Array<{ x: number; z: number }> = [];
    const bbBackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.45 });
    const bbPoleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.65 });

    // Large, bold footpath-edge monopole billboard (4.5m x 2.25m, raised 4.15m so road/traffic clears freely below!)
    const bbW = 4.5;
    const bbH = 2.25;
    const bbBackGeo = new THREE.BoxGeometry(bbW, bbH, 0.14);
    const bbFaceGeo = new THREE.PlaneGeometry(bbW - 0.16, bbH - 0.14);
    const bbBottomY = 4.15;
    const bbCenterY = bbBottomY + bbH * 0.5;
    const bbPoleGeo = new THREE.CylinderGeometry(0.16, 0.22, bbBottomY, 8);
    const bbBaseGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.24, 8);
    const bbBeamGeo = new THREE.BoxGeometry(bbW - 0.28, 0.14, 0.22);
    let bbIdx = 0;

    // 3a. Standalone single-pole footpath billboards along roads
    for (const road of TOWN_ROADS) {
      const baseLift = road.kind === 'highway' ? 0.14 : road.kind === 'main' ? 0.09 : 0.07;
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 18) continue;
        const nx = dz / len;
        const nz = -dx / len;
        const ux = dx / len;
        const uz = dz / len;
        const segAngle = Math.atan2(dx, dz);
        const tStops = len > 65 ? [0.20, 0.50, 0.80] : len > 36 ? [0.28, 0.72] : [0.5];
        for (const t of tStops) {
          const firstSide: 1 | -1 = (i + bbIdx) % 2 === 0 ? 1 : -1;
          for (const side of [firstSide, -firstSide as 1 | -1]) {
            const off = road.width * 0.5 + 1.55; // Single pole solidly on footpath; outer edge 3.80m clears buildings (+4.45m) & balconies (+3.88m)!
            const bx = a.x + dx * t + nx * side * off;
            const bz = a.z + dz * t + nz * side * off;
            if (placedBillboards.some((p) => Math.hypot(bx - p.x, bz - p.z) < 28)) continue;
            if (this.isInsideJunction(bx, bz, 11.0) || this.isNearAnyWater(bx, bz, 2.5)) continue;

            // Single central pole must sit cleanly on footpath away from roads, trees, lamps, & buildings
            if (
              this.isInsideBuildingObstacle(bx, bz, 0.65) ||
              this.isNearAnyRoad(bx, bz, 0.65) ||
              this.isInsidePointObstacle(bx, bz, 0.65)
            ) {
              continue;
            }

            // Full upper board width check so ZERO clipping into any building wall or balcony!
            let clear = true;
            for (const lx of [-2.2, -1.1, 0, 1.1, 2.2]) {
              for (const lz of [-0.3, 0.3]) {
                const wx = bx + nx * lx + ux * lz;
                const wz = bz + nz * lx + uz * lz;
                if (this.isInsideBuildingObstacle(wx, wz, 0.45)) {
                  clear = false;
                  break;
                }
              }
              if (!clear) break;
            }
            if (!clear) continue;

            const bb = new THREE.Group();
            const mat = this.billboardMaterials[bbIdx % this.billboardMaterials.length];
            const frame = new THREE.Mesh(bbBackGeo, bbBackMat);
            frame.position.set(0, bbCenterY, 0);
            const frontFace = new THREE.Mesh(bbFaceGeo, mat);
            frontFace.position.set(0, bbCenterY, 0.076);
            const backFace = new THREE.Mesh(bbFaceGeo, mat);
            backFace.position.set(0, bbCenterY, -0.076);
            backFace.rotation.y = Math.PI; // 180° rotated, FrontSide, readable both ways!

            const beam = new THREE.Mesh(bbBeamGeo, bbPoleMat);
            beam.position.set(0, bbBottomY - 0.07, 0);
            const pole = new THREE.Mesh(bbPoleGeo, bbPoleMat);
            pole.position.set(0, bbBottomY * 0.5, 0);
            const baseCollar = new THREE.Mesh(bbBaseGeo, bbBackMat);
            baseCollar.position.set(0, 0.12, 0);

            bb.add(frame, frontFace, backFace, beam, pole, baseCollar);
            this.pointObstacles.push({ x: bx, z: bz, r: 0.35 });

            bb.position.set(bx, baseLift, bz);
            bb.rotation.y = segAngle;
            this.scene.add(bb);
            this.cullables.push({ obj: bb, x: bx, z: bz, maxDistSq: 205 * 205 });
            placedBillboards.push({ x: bx, z: bz });
            bbIdx++;
            break;
          }
        }
      }
    }

    // 3b. Large single-pole rooftop billboards on low-rise (4-story) buildings (opposite side of water tank!)
    const roofW = 5.6;
    const roofH = 2.8;
    const roofBackGeo = new THREE.BoxGeometry(roofW, roofH, 0.16);
    const roofFaceGeo = new THREE.PlaneGeometry(roofW - 0.2, roofH - 0.18);
    const roofLegH = 0.78;
    const roofPoleGeo = new THREE.CylinderGeometry(0.17, 0.22, roofLegH, 8);
    const roofBeamGeo = new THREE.BoxGeometry(roofW - 0.35, 0.16, 0.24);

    for (const bld of this.lowRiseBuildings) {
      if (placedBillboards.some((p) => Math.hypot(bld.x - p.x, bld.z - p.z) < 42)) continue;
      const cosF = Math.cos(bld.faceRotY);
      const sinF = Math.sin(bld.faceRotY);
      const lx = -bld.tankSide * Math.min(1.5, bld.bd * 0.2);
      const lz = bld.bw * 0.5 - 0.9;
      const rx = bld.x + lx * cosF + lz * sinF;
      const rz = bld.z - lx * sinF + lz * cosF;

      const bb = new THREE.Group();
      const mat = this.billboardMaterials[bbIdx % this.billboardMaterials.length];
      const frame = new THREE.Mesh(roofBackGeo, bbBackMat);
      frame.position.set(0, roofLegH + roofH * 0.5, 0);
      const frontFace = new THREE.Mesh(roofFaceGeo, mat);
      frontFace.position.set(0, roofLegH + roofH * 0.5, 0.088);
      const backFace = new THREE.Mesh(roofFaceGeo, mat);
      backFace.position.set(0, roofLegH + roofH * 0.5, -0.088);
      backFace.rotation.y = Math.PI;
      const beam = new THREE.Mesh(roofBeamGeo, bbPoleMat);
      beam.position.set(0, roofLegH - 0.08, 0);
      const pole = new THREE.Mesh(roofPoleGeo, bbPoleMat);
      pole.position.set(0, roofLegH * 0.5, 0);

      bb.add(frame, frontFace, backFace, beam, pole);
      bb.position.set(rx, bld.roofY, rz);
      bb.rotation.y = bld.segAngle;
      this.scene.add(bb);
      this.cullables.push({ obj: bb, x: rx, z: rz, maxDistSq: 215 * 215 });
      placedBillboards.push({ x: rx, z: rz });
      bbIdx++;
    }

    // 4. Reduced street food, veg, fruit & tea vans ONLY on 'main' roads near market/school/college/madrasa/mosque/hospital landmarks
    //    (2-3 per hub, spaced >= 18m apart, single curb-hugging side, never on sub roads or junctions!)
    const vendorKinds: VendorKind[] = ['veg', 'fruit', 'fuchka', 'chotpoti', 'jhalmuri', 'tea'];
    const allowedHubKinds = new Set(['market', 'school', 'college', 'madrasa', 'mosque', 'hospital']);
    const hubLandmarks = TOWN_LANDMARKS.filter((lm) => allowedHubKinds.has(lm.kind));
    const hubCounts = new Map<string, number>();
    const placedStalls: Array<{ x: number; z: number }> = [];
    let stallIdx = 0;
    const shirtPalette = [0xe2e8f0, 0x0ea5e9, 0x16a34a, 0xdc2626, 0xf59e0b, 0x7c3aed, 0xec4899, 0x0f766e];
    const lowerPalette = [0x1e3a8a, 0x15803d, 0x7c2d12, 0x334155, 0x6b21a8, 0x475569];
    const skinPalette = [0x8d5524, 0xa06438, 0x75421b, 0xb27345];

    for (const road of TOWN_ROADS) {
      if (road.kind !== 'main' || road.width < 12) continue;
      const baseLift = 0.11;
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 22) continue;
        const nx = dz / len;
        const nz = -dx / len;
        const segAngle = Math.atan2(dx, dz);
        const steps = Math.max(1, Math.floor(len / 20));
        for (let k = 0; k < steps; k++) {
          const t = (k + 0.5) / steps;
          const cx = a.x + dx * t;
          const cz = a.z + dz * t;

          let nearestHubIdx = -1;
          let nearestHubDist = 52;
          for (let hIdx = 0; hIdx < hubLandmarks.length; hIdx++) {
            const lm = hubLandmarks[hIdx];
            const d = Math.hypot(cx - lm.x, cz - lm.z);
            if (d < nearestHubDist) {
              nearestHubDist = d;
              nearestHubIdx = hIdx;
            }
          }
          if (nearestHubIdx === -1) continue;

          const hub = hubLandmarks[nearestHubIdx];
          const maxForHub = 2 + (nearestHubIdx % 2); // 2 or 3 stalls max per hub
          const currentCount = hubCounts.get(hub.id) || 0;
          if (currentCount >= maxForHub) continue;

          // Single curb-hugging side facing that landmark hub so clear road width remains wide open!
          const sideDot = (hub.x - cx) * nx + (hub.z - cz) * nz;
          const side: -1 | 1 = sideDot >= 0 ? 1 : -1;
          const off = road.width * 0.5 - 0.85;
          const vx = cx + nx * side * off;
          const vz = cz + nz * side * off;

          if (placedStalls.some((s) => Math.hypot(vx - s.x, vz - s.z) < 18)) continue;
          if (this.isInsideBuildingObstacle(vx, vz, 0.85) || this.isInsideMedian(vx, vz, 1.6)) continue;
          if (this.isInsideOtherRoadAsphalt(vx, vz, road.id, 1.5)) continue;
          if (this.isInsideJunction(vx, vz, 16) || this.isNearAnyWater(vx, vz, 2.5)) continue;
          if (this.chargingSpots.some((cs) => Math.hypot(vx - cs.x, vz - cs.z) < 7)) continue;

          const kind = vendorKinds[stallIdx % vendorKinds.length];
          const rotY = segAngle + (side === 1 ? -Math.PI / 2 : Math.PI / 2);
          const custCount: 1 | 2 = stallIdx % 2 === 0 ? 1 : 2;
          this.vendorStalls.push({ x: vx, z: vz, yBase: baseLift, rotY, kind, seed: stallIdx, custCount, smashedTimer: 0, smashDir: 0 });

          const cosR = Math.cos(rotY);
          const sinR = Math.sin(rotY);
          const addLocalHuman = (lx: number, lz: number, lRot: number, hSeed: number) => {
            this.vendorHumans.push({
              x: vx + lx * cosR + lz * sinR,
              y: baseLift,
              z: vz - lx * sinR + lz * cosR,
              rotY: rotY + lRot,
              scale: 0.94 + ((hSeed * 17) % 10) * 0.012,
              shirtHex: shirtPalette[hSeed % shirtPalette.length],
              lowerHex: lowerPalette[(hSeed * 3) % lowerPalette.length],
              skinHex: skinPalette[(hSeed * 5) % skinPalette.length],
              fallenTimer: 0,
              fallDir: 0,
              hitCooldown: 0,
            });
          };
          addLocalHuman(0, -0.78, 0, stallIdx + 13);
          for (let c = 0; c < custCount; c++) {
            addLocalHuman(
              custCount === 1 ? 0.06 : c === 0 ? -0.4 : 0.42,
              0.72 + (c % 2) * 0.08,
              Math.PI + (c === 0 ? 0.16 : -0.16),
              stallIdx * 3 + c + 7,
            );
          }

          // Do NOT block player rickshaw around roadside stalls/customers so player can drive through them (triggering fine & wreck!)
          placedStalls.push({ x: vx, z: vz });
          hubCounts.set(hub.id, currentCount + 1);
          stallIdx++;
        }
      }
    }

    this.buildInstancedVendors();
  }

  private buildInstancedVendors(): void {
    const count = this.vendorStalls.length;
    if (count === 0) return;

    const wheelGeo = new THREE.TorusGeometry(0.28, 0.055, 6, 12);
    wheelGeo.rotateY(Math.PI / 2);
    const wheels = new THREE.InstancedMesh(
      wheelGeo,
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 }),
      count * 2,
    );
    const frames = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.9, 0.36, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.6 }),
      count,
    );
    const decks = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.12, 0.14, 1.18),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 }),
      count,
    );
    const poles = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.032, 0.036, 1.62, 5),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.65 }),
      count * 4,
    );
    const canopies = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.38, 0.12, 1.48),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }),
      count,
    );
    const goods = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.46, 0.30, 0.44),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 }),
      count * 3,
    );
    const tagBacks = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.78, 0.44, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.35 }),
      count,
    );

    const tagCfg: Record<VendorKind, { label: string; bg: string }> = {
      veg: { label: 'তাজা সবজি', bg: '#15803d' },
      fruit: { label: 'তাজা ফল', bg: '#ea580c' },
      fuchka: { label: 'ফুচকা', bg: '#b91c1c' },
      chotpoti: { label: 'চটপটি', bg: '#9f1239' },
      jhalmuri: { label: 'ঝালমুড়ি', bg: '#b45309' },
      tea: { label: 'গরম চা', bg: '#0369a1' },
    };
    const kinds: VendorKind[] = ['veg', 'fruit', 'fuchka', 'chotpoti', 'jhalmuri', 'tea'];
    const tagFaceGeo = new THREE.PlaneGeometry(1.70, 0.38);
    const tagFaces = {} as Record<VendorKind, THREE.InstancedMesh>;
    for (const k of kinds) {
      const tex = createTownSignTexture(tagCfg[k].label, tagCfg[k].bg, '#fef08a');
      const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide });
      this.vendorTagTextures.push(tex);
      this.vendorTagMaterials.push(mat);
      const maxK = Math.max(1, this.vendorStalls.filter((s) => s.kind === k).length);
      const im = new THREE.InstancedMesh(tagFaceGeo, mat, maxK * 2); // Front + 180° back!
      im.count = 0;
      im.frustumCulled = false;
      this.scene.add(im);
      tagFaces[k] = im;
    }

    for (const im of [wheels, frames, decks, poles, canopies, goods, tagBacks]) {
      im.count = 0;
      im.frustumCulled = false;
      this.scene.add(im);
    }

    this.vendorMeshes = { wheels, frames, decks, poles, canopies, goods, tagBacks, tagFaces };
    this.updateInstancedVendors(true);
  }

  private updateInstancedVendors(force = false): void {
    const vm = this.vendorMeshes;
    if (!vm) return;
    if (!force && Math.hypot(this.pos.x - this.lastVendorCullX, this.pos.z - this.lastVendorCullZ) < 4.5) return;
    this.lastVendorCullX = this.pos.x;
    this.lastVendorCullZ = this.pos.z;

    const maxDistSq = 108 * 108;
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    const canopyHex: Record<VendorKind, number> = {
      veg: 0x15803d,
      fruit: 0xea580c,
      fuchka: 0xdc2626,
      chotpoti: 0x9f1239,
      jhalmuri: 0xd97706,
      tea: 0x0284c7,
    };
    const goodsHex: Record<VendorKind, [number, number, number]> = {
      veg: [0x16a34a, 0xdc2626, 0xfacc15],
      fruit: [0xf59e0b, 0xef4444, 0xfde047],
      fuchka: [0xfef3c7, 0x7c2d12, 0xe2e8f0],
      chotpoti: [0xe2e8f0, 0xf59e0b, 0x991b1b],
      jhalmuri: [0xcbd5e1, 0xfde047, 0xef4444],
      tea: [0xe2e8f0, 0x92400e, 0x38bdf8],
    };

    let n = 0;
    let wIdx = 0;
    let pIdx = 0;
    let gIdx = 0;
    const tCounts: Record<VendorKind, number> = { veg: 0, fruit: 0, fuchka: 0, chotpoti: 0, jhalmuri: 0, tea: 0 };

    for (let i = 0; i < this.vendorStalls.length; i++) {
      const s = this.vendorStalls[i];
      const dx = s.x - this.pos.x;
      const dz = s.z - this.pos.z;
      if (dx * dx + dz * dz > maxDistSq) continue;

      const cosR = Math.cos(s.rotY);
      const sinR = Math.sin(s.rotY);
      const isSmashed = s.smashedTimer > 0;
      const tiltR = isSmashed ? 0.44 : 0;
      const sinkY = isSmashed ? -0.18 : 0;
      const setLocal = (lx: number, ly: number, lz: number, rx = 0, ry = 0, rz = 0) => {
        dummy.position.set(s.x + lx * cosR + lz * sinR, s.yBase + ly + sinkY, s.z - lx * sinR + lz * cosR);
        dummy.rotation.set(rx + tiltR * 0.5, s.rotY + ry, rz + tiltR);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
      };

      for (const wx of [-0.72, 0.72]) {
        setLocal(wx, 0.3, 0, 0, 0, isSmashed ? 0.65 : 0);
        vm.wheels.setMatrixAt(wIdx++, dummy.matrix);
      }
      setLocal(0, 0.42, 0);
      vm.frames.setMatrixAt(n, dummy.matrix);
      setLocal(0, 0.66, 0);
      vm.decks.setMatrixAt(n, dummy.matrix);
      for (const [px, pz] of [[-0.95, -0.5], [0.95, -0.5], [-0.95, 0.5], [0.95, 0.5]]) {
        setLocal(px, 1.45, pz, isSmashed ? 0.35 : 0, 0, isSmashed ? -0.45 : 0);
        vm.poles.setMatrixAt(pIdx++, dummy.matrix);
      }
      setLocal(isSmashed ? 0.25 : 0, isSmashed ? 1.85 : 2.24, 0, isSmashed ? 0.4 : 0.06, 0, isSmashed ? 0.55 : 0);
      vm.canopies.setMatrixAt(n, dummy.matrix);
      tmpColor.setHex(canopyHex[s.kind]);
      vm.canopies.setColorAt(n, tmpColor);

      const gColors = goodsHex[s.kind];
      for (let gi = 0; gi < 3; gi++) {
        setLocal(
          -0.62 + gi * 0.62 + (isSmashed ? (gi - 1) * 0.55 : 0),
          isSmashed ? 0.22 : 0.88,
          isSmashed ? 0.65 + gi * 0.25 : 0.08,
          isSmashed ? 0.8 : 0,
        );
        vm.goods.setMatrixAt(gIdx, dummy.matrix);
        tmpColor.setHex(gColors[gi]);
        vm.goods.setColorAt(gIdx, tmpColor);
        gIdx++;
      }

      // Sign tag at front of canopy: double-sided FrontSide planes (180° back), thin frame!
      setLocal(isSmashed ? 0.25 : 0, isSmashed ? 1.72 : 2.08, 0.74);
      vm.tagBacks.setMatrixAt(n, dummy.matrix);
      const tf = vm.tagFaces[s.kind];
      let tc = tCounts[s.kind];
      setLocal(isSmashed ? 0.25 : 0, isSmashed ? 1.72 : 2.08, 0.778, 0, 0);
      tf.setMatrixAt(tc++, dummy.matrix);
      setLocal(isSmashed ? 0.25 : 0, isSmashed ? 1.72 : 2.08, 0.702, 0, Math.PI);
      tf.setMatrixAt(tc++, dummy.matrix);
      tCounts[s.kind] = tc;

      n++;
    }

    vm.wheels.count = wIdx;
    vm.frames.count = n;
    vm.decks.count = n;
    vm.poles.count = pIdx;
    vm.canopies.count = n;
    vm.goods.count = gIdx;
    vm.tagBacks.count = n;
    for (const im of [vm.wheels, vm.frames, vm.decks, vm.poles, vm.canopies, vm.goods, vm.tagBacks]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    (['veg', 'fruit', 'fuchka', 'chotpoti', 'jhalmuri', 'tea'] as VendorKind[]).forEach((k) => {
      const tf = vm.tagFaces[k];
      tf.count = tCounts[k];
      tf.instanceMatrix.needsUpdate = true;
    });
  }

  private buildInstancedHumans(): void {
    const maxCount = Math.max(64, this.pedestrians.length + this.crossers.length + this.vendorHumans.length);
    const legGeo = new THREE.BoxGeometry(0.14, 0.70, 0.14);
    legGeo.translate(0, -0.35, 0);
    const armGeo = new THREE.BoxGeometry(0.12, 0.50, 0.12);
    armGeo.translate(0, -0.25, 0);
    const lowerGeo = new THREE.BoxGeometry(0.38, 0.38, 0.24);
    const torsoGeo = new THREE.BoxGeometry(0.42, 0.50, 0.24);
    const headGeo = new THREE.BoxGeometry(0.24, 0.25, 0.24);
    const hairGeo = new THREE.BoxGeometry(0.26, 0.10, 0.26);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.90 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.92 });

    const makeIM = (geo: THREE.BufferGeometry, mat: THREE.Material, cap: number) => {
      const im = new THREE.InstancedMesh(geo, mat, cap);
      im.count = 0;
      im.frustumCulled = false;
      this.scene.add(im);
      return im;
    };

    this.humanMeshes = {
      legs: makeIM(legGeo, clothMat, maxCount * 2),
      lower: makeIM(lowerGeo, clothMat, maxCount),
      torso: makeIM(torsoGeo, clothMat, maxCount),
      arms: makeIM(armGeo, skinMat, maxCount * 2),
      heads: makeIM(headGeo, skinMat, maxCount),
      hair: makeIM(hairGeo, hairMat, maxCount),
      maxCount,
    };
  }

  private spawnStreetLife(): void {
    const mainRoads = TOWN_ROADS.filter((r) => (r.kind === 'main' || r.kind === 'highway') && r.points.length >= 2);
    const allRoads = TOWN_ROADS.filter((r) => r.points.length >= 2);

    const frameHexes = ['#0ea5e9', '#16a34a', '#dc2626', '#eab308', '#9333ea'];
    const hoodHexes = ['#e11d48', '#15803d', '#1d4ed8', '#d97706', '#7e22ce'];
    const actorDims: Record<MovingRoadActor['kind'], { halfLen: number; halfWid: number }> = {
      rickshaw: { halfLen: 1.45, halfWid: 0.72 },
      bike: { halfLen: 1.05, halfWid: 0.36 },
      car: { halfLen: 2.35, halfWid: 1.05 },
      cng: { halfLen: 1.65, halfWid: 0.85 },
      motorbike: { halfLen: 1.12, halfWid: 0.45 },
    };

    const mainEdges = this.roadEdges.filter((e) => e.road.kind !== 'sub' && e.len >= 12);
    const allEdges = this.roadEdges.filter((e) => e.len >= 10);
    const fallbackEdges = this.roadEdges.length > 0 ? this.roadEdges : [];

    const pickClearSpawn = (
      edgePool: RoadGraphEdge[],
      dir: 1 | -1,
      laneFrac: number,
      halfLen: number,
    ): { edge: RoadGraphEdge; t: number; laneSide: number; x: number; z: number; fx: number; fz: number } => {
      const pool = edgePool.length > 0 ? edgePool : fallbackEdges;
      for (let attempt = 0; attempt < 24; attempt++) {
        const edge = pool[Math.floor(Math.random() * pool.length)];
        const na = this.roadNodes[edge.a];
        const t = 0.12 + Math.random() * 0.76;
        const laneOff = edge.width * laneFrac;
        const laneSide = dir === 1 ? -laneOff : laneOff;
        const sx = na.x + edge.ux * edge.len * t + edge.nx * laneSide;
        const sz = na.z + edge.uz * edge.len * t + edge.nz * laneSide;
        const overlap = this.aiVehicles.some((other) => Math.hypot(other.x - sx, other.z - sz) < other.halfLen + halfLen + 4.5);
        if (!overlap) {
          return { edge, t, laneSide, x: sx, z: sz, fx: edge.ux * dir, fz: edge.uz * dir };
        }
      }
      const edge = pool[Math.floor(Math.random() * pool.length)];
      const na = this.roadNodes[edge.a];
      const t = 0.5;
      const laneOff = edge.width * laneFrac;
      const laneSide = dir === 1 ? -laneOff : laneOff;
      return {
        edge,
        t,
        laneSide,
        x: na.x + edge.ux * edge.len * t + edge.nx * laneSide,
        z: na.z + edge.uz * edge.len * t + edge.nz * laneSide,
        fx: edge.ux * dir,
        fz: edge.uz * dir,
      };
    };

    const pushActor = (
      kind: MovingRoadActor['kind'],
      edgePool: RoadGraphEdge[],
      dir: 1 | -1,
      laneFrac: number,
      baseSpeedMs: number,
      group: THREE.Group,
      wheels: THREE.Object3D[],
    ) => {
      const dims = actorDims[kind];
      const sp = pickClearSpawn(edgePool, dir, laneFrac, dims.halfLen);
      const heading = Math.atan2(sp.fx, sp.fz);
      group.position.set(sp.x, 0.1, sp.z);
      group.rotation.y = heading;
      this.scene.add(group);
      this.aiVehicles.push({
        kind,
        edgeId: sp.edge.id,
        t: sp.t,
        dir,
        laneSide: sp.laneSide,
        avoidOffset: 0,
        yieldTimer: 0,
        waitTimer: 0,
        hitCooldown: 0,
        speedMs: baseSpeedMs,
        baseSpeedMs,
        currentSpeedMs: baseSpeedMs,
        halfLen: dims.halfLen,
        halfWid: dims.halfWid,
        x: sp.x,
        z: sp.z,
        fx: sp.fx,
        fz: sp.fz,
        heading,
        group,
        wheels,
      });
    };

    // 2× Rickshaws (68) & 2× Bicycles (32) — all lane-keeping on shared road graph, zero ghosting!
    for (let i = 0; i < 68; i++) {
      const rRig = buildRickshawModel(frameHexes[i % frameHexes.length], hoodHexes[i % hoodHexes.length]);
      pushActor('rickshaw', mainEdges, i % 2 === 0 ? 1 : -1, 0.28, 5.4 + Math.random() * 2.8, rRig.group, rRig.wheels);
    }

    for (let i = 0; i < 32; i++) {
      const bike = buildAiBicycle(i);
      pushActor('bike', allEdges, i % 2 === 0 ? -1 : 1, 0.32, 3.8 + Math.random() * 1.9, bike.group, bike.wheels);
    }

    for (let i = 0; i < 12; i++) {
      const car = buildTownCar(i);
      pushActor('car', mainEdges, i % 2 === 0 ? 1 : -1, 0.22, 8.2 + Math.random() * 3.4, car.group, car.wheels);
    }

    for (let i = 0; i < 12; i++) {
      const cng = buildTownCng();
      pushActor('cng', mainEdges, i % 2 === 0 ? -1 : 1, 0.29, 7.0 + Math.random() * 2.4, cng.group, cng.wheels);
    }

    // Commuter Motorbikes (মোটরবাইক) across all roads — buses intentionally excluded!
    for (let i = 0; i < 14; i++) {
      const moto = buildTownMotorbike(i);
      pushActor('motorbike', allEdges, i % 2 === 0 ? 1 : -1, 0.30, 9.6 + Math.random() * 3.0, moto.group, moto.wheels);
    }

    this.spawnBrokenVehicles();

    // 2× Walking pedestrians (336) rendered via shared InstancedMesh + strict distance culling!
    const shirtPalette = [0xe2e8f0, 0x0ea5e9, 0x16a34a, 0xdc2626, 0xf59e0b, 0x7c3aed, 0xec4899, 0x0f766e, 0xfef08a];
    const lowerPalette = [0x1e3a8a, 0x15803d, 0x7c2d12, 0x334155, 0x6b21a8, 0x475569];
    const skinPalette = [0x8d5524, 0xa06438, 0x75421b, 0xb27345];

    const walkRoads = allRoads.filter((r) => r.hasFootpath || r.kind !== 'sub');
    const pedPool = walkRoads.length > 0 ? walkRoads : mainRoads;
    let pedSeed = 0;
    while (this.pedestrians.length < 336) {
      const remaining = 336 - this.pedestrians.length;
      const roll = Math.random();
      const groupSize = Math.min(remaining, roll < 0.42 ? 1 : roll < 0.78 ? 2 : 3);
      let pickedRoad = pedPool[pedSeed % pedPool.length];
      let pickedSeg = 0;
      let pickedT = 0.5;
      let pickedSide: -1 | 1 = pedSeed % 2 === 0 ? 1 : -1;
      for (let attempt = 0; attempt < 14; attempt++) {
        const road = pedPool[(pedSeed + attempt * 5) % pedPool.length];
        const segIdx = Math.floor(Math.random() * (road.points.length - 1));
        const t = 0.12 + Math.random() * 0.76;
        const side: -1 | 1 = (pedSeed + attempt) % 2 === 0 ? 1 : -1;
        const a = road.points[segIdx];
        const b = road.points[segIdx + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 12) continue;
        const nx = dz / len;
        const nz = -dx / len;
        const off = road.width * 0.5 + 1.95;
        const px = a.x + dx * t + nx * side * off;
        const pz = a.z + dz * t + nz * side * off;
        if (
          !this.isInsideBuildingObstacle(px, pz, 0.6) &&
          !this.isInsideOtherRoadAsphalt(px, pz, road.id, 1.0) &&
          !this.isInsideJunction(px, pz, 1.0)
        ) {
          pickedRoad = road;
          pickedSeg = segIdx;
          pickedT = t;
          pickedSide = side;
          break;
        }
      }
      const groupDir: 1 | -1 = pedSeed % 2 === 0 ? 1 : -1;
      const groupSpeed = 1.12 + Math.random() * 0.62;
      const offsets = groupSize === 1 ? [0] : groupSize === 2 ? [-0.42, 0.42] : [-0.62, 0, 0.62];
      for (let g = 0; g < groupSize; g++) {
        const s = pedSeed++;
        this.pedestrians.push({
          road: pickedRoad,
          segIdx: pickedSeg,
          t: Math.max(0.05, Math.min(0.95, pickedT + (g - (groupSize - 1) * 0.5) * 0.008)),
          dir: groupDir,
          side: pickedSide,
          groupOffset: offsets[g],
          speedMs: groupSpeed,
          phase: Math.random() * Math.PI * 2,
          scale: 0.94 + ((s * 13) % 11) * 0.011,
          shirtHex: shirtPalette[s % shirtPalette.length],
          lowerHex: lowerPalette[(s * 3) % lowerPalette.length],
          skinHex: skinPalette[(s * 5) % skinPalette.length],
        });
      }
    }

    // 2× Road-crossing pedestrians (56) spaced cleanly so there is ALWAYS room for the rickshaw to pass!
    const crossCandidates: Array<{ ax: number; az: number; bx: number; bz: number; mx: number; mz: number }> = [];
    for (const road of allRoads) {
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 16) continue;
        const nx = dz / len;
        const nz = -dx / len;
        const ts = road.kind === 'sub' ? [0.3, 0.7] : [0.08, 0.25, 0.75, 0.92];
        for (const t of ts) {
          const mx = a.x + dx * t;
          const mz = a.z + dz * t;
          if (this.isInsideMedian(mx, mz, 1.2) || this.isInsideJunction(mx, mz, -2.5)) continue;
          if (crossCandidates.some((cc) => Math.hypot(mx - cc.mx, mz - cc.mz) < 20)) continue;
          const halfSpan = road.width * 0.5 + 1.05;
          const ax = mx - nx * halfSpan;
          const az = mz - nz * halfSpan;
          const bx = mx + nx * halfSpan;
          const bz = mz + nz * halfSpan;
          if (!this.isInsideBuildingObstacle(ax, az, 0.5) && !this.isInsideBuildingObstacle(bx, bz, 0.5)) {
            crossCandidates.push({ ax, az, bx, bz, mx, mz });
          }
        }
      }
    }
    const crossTarget = Math.min(56, crossCandidates.length);
    for (let i = 0; i < crossTarget; i++) {
      const spot = crossCandidates[Math.floor((i * crossCandidates.length) / crossTarget)];
      this.crossers.push({
        ax: spot.ax,
        az: spot.az,
        bx: spot.bx,
        bz: spot.bz,
        t: (i % 4) * 0.28 > 0.95 ? 0 : (i % 4) * 0.28,
        dir: i % 2 === 0 ? 1 : -1,
        waitTimer: 1.6 + (i % 4) * 0.7,
        speedMs: 1.28 + (i % 4) * 0.14,
        phase: Math.random() * Math.PI * 2,
        fallenTimer: 0,
        fallDir: 0,
        hitCooldown: 0,
        scale: 0.95 + ((i * 7) % 10) * 0.012,
        shirtHex: shirtPalette[(i * 2 + 1) % shirtPalette.length],
        lowerHex: lowerPalette[(i * 3 + 2) % lowerPalette.length],
        skinHex: skinPalette[(i * 5 + 1) % skinPalette.length],
      });
    }

    this.buildInstancedHumans();
  }

  private pointToSegDist(px: number, pz: number, a: TownPoint, b: TownPoint): number {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l2 = dx * dx + dz * dz;
    if (l2 === 0) return Math.hypot(px - a.x, pz - a.z);
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / l2));
    return Math.hypot(px - (a.x + t * dx), pz - (a.z + t * dz));
  }

  private getCurrentRoadName(): string {
    let best = 'ধামরাই পৌরসভা সড়ক';
    let bestD = 999;
    for (const r of TOWN_ROADS) {
      for (let i = 0; i < r.points.length - 1; i++) {
        const d = this.pointToSegDist(this.pos.x, this.pos.z, r.points[i], r.points[i + 1]);
        if (d < bestD) {
          bestD = d;
          best = r.name;
        }
      }
    }
    return best;
  }

  private initSubRoadStops(): void {
    const stops: TownStop[] = [...TOWN_STOPS];
    let subAdded = 0;
    for (const road of TOWN_ROADS) {
      if (road.kind !== 'sub' || subAdded >= 34) continue;
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 18) continue;
        const ts = len >= 44 ? [0.34, 0.68] : [0.5];
        for (const t of ts) {
          const sx = a.x + dx * t;
          const sz = a.z + dz * t;
          if (this.isInsideJunction(sx, sz, 11) || this.isNearAnyWater(sx, sz, 4)) continue;
          if (stops.some((st) => Math.hypot(st.x - sx, st.z - sz) < 34)) continue;
          stops.push({
            id: `sub_${road.id}_${i}_${Math.round(t * 100)}`,
            name: road.name,
            x: Math.round(sx),
            z: Math.round(sz),
          });
          subAdded++;
          if (subAdded >= 34) break;
        }
        if (subAdded >= 34) break;
      }
    }
    this.allStops = stops;
  }

  private spawnWaitingPassengers(): void {
    const desired = 38;
    const usedIds = new Set(this.waitingSlots.map((w) => w.stop.id));
    if (this.activeMission) {
      usedIds.add(this.activeMission.origin.id);
      usedIds.add(this.activeMission.dest.id);
    }

    const addSlot = (stop: TownStop) => {
      const count = 1 + Math.floor(Math.random() * 4);
      const persona = getStopPersona(stop);
      const mesh = buildWaitingGroupMarker(count, persona);
      const edge = this.getFootpathEdgeSpot(stop);
      mesh.position.set(edge.x, 0.24, edge.z);
      mesh.rotation.y = edge.rotY;
      this.scene.add(mesh);
      this.waitingSlots.push({ stop, count, persona, mesh });
      usedIds.add(stop.id);
    };

    // Ensure steady waiting passengers inside small sub-roads (ছোট গলি) too!
    let subWaitCount = this.waitingSlots.filter((w) => w.stop.id.startsWith('sub_')).length;
    const subCandidates = this.allStops.filter((s) => s.id.startsWith('sub_') && !usedIds.has(s.id));
    while (this.waitingSlots.length < desired && subWaitCount < 14 && subCandidates.length > 0) {
      const idx = Math.floor(Math.random() * subCandidates.length);
      addSlot(subCandidates.splice(idx, 1)[0]);
      subWaitCount++;
    }

    const candidates = this.allStops.filter((s) => !usedIds.has(s.id));
    while (this.waitingSlots.length < desired && candidates.length > 0) {
      const idx = Math.floor(Math.random() * candidates.length);
      addSlot(candidates.splice(idx, 1)[0]);
    }
  }

  private getAudioCtx(): AudioContext | null {
    if (this.audioCtx) return this.audioCtx;
    try {
      this.audioCtx = new AudioContext();
    } catch {
      return null;
    }
    return this.audioCtx;
  }

  private ensureAudio(): AudioContext | null {
    const ctx = this.getAudioCtx();
    if (!ctx) return null;
    if (ctx.state === 'suspended') void ctx.resume();
    if (!this.motorGain) {
      try {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 240;
        filter.Q.value = 1.6;

        const gain = ctx.createGain();
        gain.gain.value = 0;

        const osc1 = ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc1.frequency.value = 54;

        const osc2 = ctx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.value = 108;

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc1.start();
        osc2.start();

        this.motorOsc = osc1;
        this.motorSubOsc = osc2;
        this.motorFilter = filter;
        this.motorGain = gain;
      } catch {
        // ignore audio init failures
      }
    }
    return ctx;
  }

  private updateMotorSound(absSpeedMs: number): void {
    if (!this.audioCtx || !this.motorGain || !this.motorOsc || !this.motorSubOsc || !this.motorFilter) return;
    if (this.audioCtx.state !== 'running') return;
    const now = this.audioCtx.currentTime;
    const ratio = Math.min(1, absSpeedMs / 13.5);
    const targetGain = absSpeedMs > 0.25 ? 0.014 + ratio * 0.052 : 0;
    this.motorGain.gain.setTargetAtTime(targetGain, now, 0.06);
    this.motorOsc.frequency.setTargetAtTime(52 + ratio * 124, now, 0.06);
    this.motorSubOsc.frequency.setTargetAtTime(104 + ratio * 248, now, 0.06);
    this.motorFilter.frequency.setTargetAtTime(220 + ratio * 740, now, 0.06);
  }

  private playBellSound(): void {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const partials = [2740, 4180, 6120, 8240];
    for (const strike of [0, 0.11, 0.22]) {
      partials.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now + strike);
        const vol = idx === 0 ? 0.16 : idx === 1 ? 0.08 : 0.04;
        gain.gain.setValueAtTime(vol, now + strike);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + strike + (idx === 0 ? 0.42 : 0.22));
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + strike);
        osc.stop(now + strike + 0.44);
      });
    }
  }

  public ringBell(): void {
    this.playBellSound();
    if (this.networkMode === 'online' && this.ws && this.wsConnected && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'bell' }));
    }
    // Honking alerts nearby AI traffic ahead/around to yield smoothly toward their road shoulder!
    for (const v of this.aiVehicles) {
      const dx = v.group.position.x - this.pos.x;
      const dz = v.group.position.z - this.pos.z;
      if (dx * dx + dz * dz < 32 * 32) {
        v.yieldTimer = 3.2;
      }
    }
  }

  private playCrashSound(): void {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  private playSlapSound(): void {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.18));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650, now);
    filter.Q.setValueAtTime(1.1, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.55, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.09);
    oGain.gain.setValueAtTime(0.32, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  private applyFine(amount: number, msg: string): void {
    const finalAmt = this.wrongWay ? Math.round(amount * 1.5) : amount;
    const nextCash = Math.max(0, this.custom.cash - finalAmt);
    this.custom = { ...this.custom, cash: nextCash };
    this.onCustomSave(this.custom);
    this.redFlashTimer = 0.45;
    this.playCrashSound();
    const note = this.wrongWay ? `${msg} (উল্টো পথ: ১.৫× → ৳${finalAmt})` : msg;
    this.showToast(note, 3.2);
  }

  private playCashChime(): void {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    [660, 880, 1180].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.14, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.28);
    });
  }

  private showToast(msg: string, sec = 4.2): void {
    this.toastText = msg;
    this.toastTimer = sec;
  }

  private speakBengali(text: string): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'bn-BD';
      utter.rate = 1.2;
      utter.pitch = this.activePassengerPitch;
      const voices = synth.getVoices();
      const bnBdVoices = voices.filter((v) => v.lang.toLowerCase() === 'bn-bd');
      const bnVoices = bnBdVoices.length > 0 ? bnBdVoices : voices.filter((v) => v.lang.toLowerCase().startsWith('bn'));
      if (bnVoices.length > 0) {
        utter.voice = bnVoices[this.activePassengerVoiceIdx % bnVoices.length];
      }
      synth.speak(utter);
    } catch {
      // ignore unsupported TTS environments
    }
  }

  private showPassengerBubble(category: DialogueCategory): void {
    const line = pickPassengerDialogue(category);
    if (!line) return;
    this.passengerBubble = line;
    this.bubbleTimer = 3.2;
    this.speakBengali(line);
  }

  private recordGoalProgress(kind: 'trips' | 'earnings' | 'action', amount: number): void {
    if (kind === 'trips') this.dailyGoals.trips += amount;
    else if (kind === 'earnings') this.dailyGoals.earnings += amount;
    else this.dailyGoals.actions += amount;

    const items = getDailyGoalItems(this.dailyGoals);
    let bonusTotal = 0;
    for (const item of items) {
      if (!this.dailyGoals.claimed[item.id] && item.progress >= item.target) {
        this.dailyGoals.claimed[item.id] = true;
        bonusTotal += item.reward;
      }
    }
    persistDailyGoalState(this.dailyGoals);
    if (bonusTotal > 0) {
      this.todayCash += bonusTotal;
      this.custom = {
        ...this.custom,
        cash: this.custom.cash + bonusTotal,
        totalEarnings: this.custom.totalEarnings + bonusTotal,
      };
      this.onCustomSave(this.custom);
      this.playCashChime();
      this.showToast(`দিনের লক্ষ্য সম্পন্ন! বোনাস +৳${bonusTotal}`, 4.6);
    }
  }

  private findSafeRoadSpot(preferFarFromX?: number, preferFarFromZ?: number): { x: number; z: number; heading: number } {
    const mainRoads = TOWN_ROADS.filter((r) => (r.kind === 'main' || r.kind === 'highway') && r.points.length >= 2);
    for (let attempt = 0; attempt < 24; attempt++) {
      const road = mainRoads[Math.floor(Math.random() * mainRoads.length)];
      const i = Math.floor(Math.random() * (road.points.length - 1));
      const a = road.points[i];
      const b = road.points[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 16) continue;
      const t = 0.25 + Math.random() * 0.5;
      const nx = dz / len;
      const nz = -dx / len;
      const side = Math.random() < 0.5 ? -1 : 1;
      const off = road.width * 0.36;
      const sx = a.x + dx * t + nx * side * off;
      const sz = a.z + dz * t + nz * side * off;
      if (preferFarFromX !== undefined && preferFarFromZ !== undefined && Math.hypot(sx - preferFarFromX, sz - preferFarFromZ) < 60) {
        continue;
      }
      if (!this.isInsideJunction(sx, sz, 10) && !this.isInsideMedian(sx, sz, 1.5)) {
        return { x: sx, z: sz, heading: Math.atan2(dx, dz) };
      }
    }
    return { x: -24, z: -260, heading: 0 };
  }

  private spawnBrokenVehicles(): void {
    for (let i = 0; i < 3; i++) {
      const spot = this.findSafeRoadSpot(this.pos.x, this.pos.z);
      const bv = buildBrokenTowVehicle(i);
      bv.group.position.set(spot.x, 0.12, spot.z);
      bv.group.rotation.y = spot.heading;
      this.scene.add(bv.group);
      this.brokenVehicles.push({
        group: bv.group,
        hazardMats: bv.hazardMats,
        smokeMesh: bv.smokeMesh,
        x: spot.x,
        z: spot.z,
        heading: spot.heading,
        active: true,
      });
    }
  }

  public cancelTow(): void {
    if (!this.towingState) return;
    const bv = this.brokenVehicles[this.towingState.vehicleIdx];
    if (bv) {
      bv.active = true;
      bv.x = this.pos.x - Math.sin(this.heading) * 4.5;
      bv.z = this.pos.z - Math.cos(this.heading) * 4.5;
      bv.group.position.set(bv.x, 0.12, bv.z);
    }
    this.scene.remove(this.towingState.beacon);
    this.scene.remove(this.towingState.ropeLine);
    this.towingState.ropeLine.geometry.dispose();
    this.towingState = null;
    this.showToast('অচল গাড়ি ছেড়ে দেওয়া হয়েছে', 2.4);
  }

  private spawnKalaRaju(): void {
    if (this.kalaRajuState || this.fleeingPassengerState || this.todayCash < 200 || this.custom.cash < 40) return;
    const rig = buildKalaRajuActor();
    const bike = buildKalaRajuMotorbike();
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const pRightX = -fz;
    const pRightZ = fx;

    // ALWAYS start behind the rickshaw on the road (NEVER from in front!)
    const distBehind = 22;
    const rawX = this.pos.x - fx * distBehind;
    const rawZ = this.pos.z - fz * distBehind;
    let snap = this.findClosestGraphEdge(rawX, rawZ, this.heading);
    let passSide: 1 | -1 = 1;
    let sx = rawX;
    let sz = rawZ;
    let startHeading = this.heading;
    let graphEdgeId = 0;
    let graphT = 0.5;
    let graphDir: 1 | -1 = 1;
    let laneOffset = 0;

    if (snap) {
      const playerLat = (this.pos.x - snap.px) * snap.edge.nx + (this.pos.z - snap.pz) * snap.edge.nz;
      const maxLane = Math.max(0.9, snap.edge.width * 0.28);
      const offsetSign = playerLat >= 0 ? -1 : 1;
      laneOffset = Math.max(-maxLane, Math.min(maxLane, playerLat + offsetSign * 2.15));
      sx = snap.px + snap.edge.nx * laneOffset;
      sz = snap.pz + snap.edge.nz * laneOffset;

      // Safety check: guarantee he spawns strictly behind player along the player's road!
      if ((sx - this.pos.x) * fx + (sz - this.pos.z) * fz > -6) {
        const pSnap = this.findClosestGraphEdge(this.pos.x, this.pos.z, this.heading);
        if (pSnap) {
          snap = pSnap;
          const backT = Math.max(0.05, Math.min(0.95, pSnap.t - (pSnap.dir * distBehind) / Math.max(1, pSnap.edge.len)));
          const na = this.roadNodes[pSnap.edge.a];
          const bx = na.x + pSnap.edge.ux * pSnap.edge.len * backT;
          const bz = na.z + pSnap.edge.uz * pSnap.edge.len * backT;
          sx = bx + pSnap.edge.nx * laneOffset;
          sz = bz + pSnap.edge.nz * laneOffset;
          snap.t = backT;
        } else {
          sx = rawX + pRightX * 2.1;
          sz = rawZ + pRightZ * 2.1;
        }
      }

      graphEdgeId = snap.edge.id;
      graphT = snap.t;
      graphDir = snap.dir;
      passSide = (snap.edge.nx * offsetSign) * pRightX + (snap.edge.nz * offsetSign) * pRightZ >= 0 ? 1 : -1;
      startHeading = Math.atan2(this.pos.x - sx, this.pos.z - sz);
    } else {
      sx = rawX + pRightX * 2.2;
      sz = rawZ + pRightZ * 2.2;
    }

    bike.group.position.set(sx, 0.1, sz);
    bike.group.rotation.y = startHeading;
    bike.riderGroup.visible = true;
    rig.group.position.set(sx, 0.12, sz);
    rig.group.visible = false;
    this.scene.add(bike.group, rig.group);
    this.kalaRajuState = {
      phase: 'overtaking',
      rig,
      bike,
      x: sx,
      z: sz,
      bikeX: sx,
      bikeZ: sz,
      bikeHeading: startHeading,
      graphEdgeId,
      graphT,
      graphDir,
      laneOffset,
      passSide,
      slapSide: 1,
      slapAnimTimer: 0,
      fleeAngle: startHeading,
      stolenAmount: 0,
      timeLeft: 32,
      phaseTimer: 0,
    };
    this.rajuCooldown = 68 + Math.random() * 28;
    this.playCrashSound();
    this.showToast('পেছনে মোটরসাইকেলে কালা রাজু! সাবধান!', 4.2);
    if (this.activeMission) {
      this.showPassengerBubble('raju');
    }
  }

  private spawnCrowdChase(): void {
    if (this.crowdChasers.length > 0) return;
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    for (let i = 0; i < 3; i++) {
      const rig = buildAngryChaserActor(i);
      const sx = this.pos.x - fx * (10 + i * 2.2) + (i - 1) * 1.8;
      const sz = this.pos.z - fz * (10 + i * 2.2);
      rig.group.position.set(sx, 0.12, sz);
      this.scene.add(rig.group);
      this.crowdChasers.push({ rig, x: sx, z: sz, speedMs: 7.1 + i * 0.35, phase: i * 1.4 });
    }
    this.crowdEscapeTimer = 0;
    this.playCrashSound();
    this.showToast('বেশি মানুষকে ধাক্কা দিয়েছেন! লোকজন তাড়া করছে — পালাও!', 4.5);
  }

  private clearCrowdChase(): void {
    for (const ch of this.crowdChasers) {
      this.scene.remove(ch.rig.group);
    }
    this.crowdChasers = [];
    this.crowdEscapeTimer = 0;
    this.pedHitCount = 0;
  }

  private isPlayerWrongWay(): boolean {
    if (Math.abs(this.speed) < 1.8) return false;
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    let bestD = Infinity;
    let bestRoad: TownRoad | null = null;
    let bestAx = 0;
    let bestAz = 0;
    let bestBx = 0;
    let bestBz = 0;
    let bestPx = 0;
    let bestPz = 0;
    for (const r of TOWN_ROADS) {
      if (r.kind === 'sub') continue;
      for (let i = 0; i < r.points.length - 1; i++) {
        const a = r.points[i];
        const b = r.points[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const l2 = dx * dx + dz * dz;
        if (l2 < 16) continue;
        const t = Math.max(0, Math.min(1, ((this.pos.x - a.x) * dx + (this.pos.z - a.z) * dz) / l2));
        const px = a.x + t * dx;
        const pz = a.z + t * dz;
        const d = Math.hypot(this.pos.x - px, this.pos.z - pz);
        if (d < bestD) {
          bestD = d;
          bestRoad = r;
          bestAx = a.x;
          bestAz = a.z;
          bestBx = b.x;
          bestBz = b.z;
          bestPx = px;
          bestPz = pz;
        }
      }
    }
    if (!bestRoad || bestD > bestRoad.width * 0.5 + 1.0) return false;
    const dx = bestBx - bestAx;
    const dz = bestBz - bestAz;
    const len = Math.max(1, Math.hypot(dx, dz));
    const tx = dx / len;
    const tz = dz / len;
    const nx = dz / len;
    const nz = -dx / len;
    const lat = (this.pos.x - bestPx) * nx + (this.pos.z - bestPz) * nz;
    const dirDot = fx * tx + fz * tz;
    // Matches aiVehicles lane convention: dir=+1 drives on laneSide<0; dir=-1 drives on laneSide>0
    return Math.abs(lat) > 1.8 && Math.abs(dirDot) > 0.35 && Math.sign(lat) === Math.sign(dirDot);
  }

  public setInputs(patch: Partial<{ throttle: boolean; brake: boolean; steer: number; boost: boolean }>): void {
    if (patch.throttle || patch.brake || patch.steer || patch.boost) this.ensureAudio();
    if (patch.throttle !== undefined) this.inputs.throttle = patch.throttle;
    if (patch.brake !== undefined) this.inputs.brake = patch.brake;
    if (patch.boost !== undefined) this.inputs.boost = patch.boost;
    if (patch.steer !== undefined) {
      if (this.stuckInPothole && patch.steer !== 0 && patch.steer !== this.potholeLastSteer) {
        this.potholeLastSteer = patch.steer;
        this.potholeProgress = Math.min(100, this.potholeProgress + 20);
        this.bankAngle = patch.steer * 0.24;
        this.bumpShakeTimer = 0.24;
        this.playBumpSound();
        if (this.potholeProgress >= 100) {
          this.stuckInPothole = false;
          this.potholeProgress = 0;
          if (this.potholeManholeIdx >= 0 && this.manholes[this.potholeManholeIdx]) {
            this.manholes[this.potholeManholeIdx].cooldown = 6.0;
          }
          this.potholeManholeIdx = -1;
          this.speed = 2.6;
          this.showToast('গর্ত থেকে রিকশা উঠে গেছে!', 2.4);
        }
      }
      this.inputs.steer = patch.steer;
    }
  }

  public cycleCamera(): void {
    const order: RickshawCameraMode[] = ['chase', 'cockpit', 'wide'];
    const nextIdx = (order.indexOf(this.cameraMode) + 1) % order.length;
    this.cameraMode = order[nextIdx];
    const label = this.cameraMode === 'chase' ? 'পেছনের ক্যামেরা' : this.cameraMode === 'cockpit' ? 'চালকের ভিউ (হ্যান্ডেল)' : 'উপরের ওয়াইড ভিউ';
    this.showToast(`ক্যামেরা: ${label}`, 2.4);
  }

  private playBumpSound(): void {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.14);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public chargeAtPole(): boolean {
    if (this.activePoleCharge) {
      this.showToast('⚡ চার্জ চলছে...', 1.8);
      return false;
    }
    const near = this.findNearestChargingSpot();
    if (!near) return false;
    if (Math.abs(this.speed) >= 1.6) {
      this.showToast('চার্জ দিতে রিকশা থামান!', 2.4);
      return false;
    }
    if (this.batteryPct >= 99) {
      this.showToast('ব্যাটারি আগে থেকেই ১০০% পূর্ণ!', 2.2);
      return false;
    }
    if (this.custom.cash < 50) {
      this.playCrashSound();
      this.showToast('টাকা কম! চার্জ দিতে ৳৫০ লাগবে।', 3.0);
      return false;
    }
    this.custom = { ...this.custom, cash: this.custom.cash - 50 };
    this.onCustomSave(this.custom);
    this.activePoleCharge = true;
    const battSpec = getBatterySpec(this.custom.batteryType);
    this.playBellSound();
    this.showToast(
      battSpec.chargeSpeedFactor > 1
        ? '⚡ ৫০৳: লিথিয়াম দ্রুত চার্জ শুরু (অর্ধেক সময়)!'
        : '⚡ ৫০৳: চার্জ শুরু হয়েছে...',
      3.2,
    );
    this.emitHud();
    return true;
  }

  private findNearestChargingSpot(): { name: string; x: number; z: number } | null {
    let best: { name: string; x: number; z: number } | null = null;
    let bestD = 15;
    for (const cs of this.chargingSpots) {
      const d = Math.hypot(this.pos.x - cs.x, this.pos.z - cs.z);
      if (d < bestD) {
        bestD = d;
        best = cs;
      }
    }
    return best;
  }

  private findAbsoluteNearestChargingSpot(): { name: string; x: number; z: number; distM: number } | null {
    let best: { name: string; x: number; z: number; distM: number } | null = null;
    let bestD = Infinity;
    for (const cs of this.chargingSpots) {
      const d = Math.hypot(this.pos.x - cs.x, this.pos.z - cs.z);
      if (d < bestD) {
        bestD = d;
        best = { name: cs.name, x: cs.x, z: cs.z, distM: Math.round(d) };
      }
    }
    return best;
  }

  private syncHeadlightsVisual(): void {
    const tier = this.rig.tier;
    if (this.rig.spotLight) {
      const onInt = tier === 4 ? 52 : tier === 3 ? 38 : 28;
      this.rig.spotLight.intensity = this.headlightsOn ? onInt : 0;
    }
    this.rig.headlightMat.emissiveIntensity = this.headlightsOn ? (tier >= 3 ? 4.4 : 3.6) : 0.45;
    this.rig.ledMats.forEach((m) => (m.emissiveIntensity = this.headlightsOn ? 3.2 : 0.95));
  }

  public toggleHeadlights(): void {
    this.headlightsOn = !this.headlightsOn;
    this.syncHeadlightsVisual();
  }

  private updateNearbyLampLights(): void {
    const isDark = this.weatherPreset === 'night' || this.weatherPreset === 'rain' || this.weatherPreset === 'dawn_fog';
    if (!isDark || this.lampPositions.length === 0) {
      this.nearbyLampLights.forEach((l) => (l.intensity = 0));
      return;
    }
    const baseInt = this.weatherPreset === 'night' ? 38 : this.weatherPreset === 'rain' ? 16 : 10;
    const closest: Array<{ lp: { x: number; y: number; z: number }; dSq: number }> = [];
    for (let i = 0; i < this.lampPositions.length; i++) {
      const lp = this.lampPositions[i];
      const dx = lp.x - this.pos.x;
      const dz = lp.z - this.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > 55 * 55) continue;
      closest.push({ lp, dSq });
    }
    closest.sort((a, b) => a.dSq - b.dSq);
    for (let i = 0; i < this.nearbyLampLights.length; i++) {
      const pl = this.nearbyLampLights[i];
      const pick = closest[i];
      if (pick) {
        pl.position.set(pick.lp.x, pick.lp.y - 0.35, pick.lp.z);
        pl.intensity = baseInt * Math.max(0.25, 1 - pick.dSq / (55 * 55));
      } else {
        pl.intensity = 0;
      }
    }
  }

  private getDeviceTimeWeather(): RickshawWeatherPreset {
    const now = new Date();
    const h = now.getHours() + now.getMinutes() / 60;
    if (h >= 5 && h < 10.5) return 'morning';
    if (h >= 10.5 && h < 16) return 'day';
    if (h >= 16 && h < 18.25) return 'sunset';
    return 'night';
  }

  public setWeatherAuto(): void {
    this.weatherAutoMode = true;
    const target = this.getDeviceTimeWeather();
    this.setWeather(target, true);
    this.showToast(`অটো আলো চালু: ${WEATHER_CONFIGS[target].label}`, 3.0);
    this.emitHud();
  }

  public setWeather(preset: RickshawWeatherPreset, fromAuto = false): void {
    this.weatherPreset = preset;
    if (!fromAuto) {
      this.weatherAutoMode = false;
      this.isAutoRaining = false;
      this.autoRainDuration = 0;
      this.autoRainTimer = 600 + Math.random() * 300; // Every 10-15 minutes
    }
    const cfg = WEATHER_CONFIGS[preset];
    this.scene.background = new THREE.Color(cfg.fogHex);
    this.scene.fog = new THREE.Fog(cfg.fogHex, cfg.fogNear, cfg.fogFar);

    this.skyMat.map?.dispose();
    this.skyMat.map = createSkyDomeTexture(cfg.skyTop, cfg.skyMid, cfg.skyBot);
    this.skyMat.needsUpdate = true;

    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiInt;
    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunInt;
    this.renderer.toneMappingExposure = cfg.exposure;

    this.buildingGlowMats.forEach((m) => (m.emissiveIntensity = cfg.buildingGlow));
    this.lampMat.emissiveIntensity = cfg.lampGlow;
    const glowOp =
      preset === 'night'
        ? 0.62
        : preset === 'rain'
          ? 0.36
          : preset === 'dawn_fog'
            ? 0.22
            : preset === 'sunset'
              ? 0.14
              : preset === 'morning'
                ? 0.06
                : preset === 'overcast'
                  ? 0.05
                  : 0;
    if (this.lampGroundGlowMat) this.lampGroundGlowMat.opacity = glowOp;
    if (this.lampGroundGlowMesh) this.lampGroundGlowMesh.visible = glowOp > 0.01;
    this.updateNearbyLampLights();

    const isWet = preset === 'rain';
    this.roadMaterials.forEach((m) => {
      m.roughness = cfg.roadRough;
      m.metalness = cfg.roadMetal;
      m.color.setHex(isWet ? 0xb8c8dc : 0xffffff);
    });
    if (this.footpathMat) {
      this.footpathMat.roughness = isWet ? 0.38 : 0.9;
    }

    if (this.rainLines) this.rainLines.visible = isWet;
    if (isWet && this.activeMission) {
      this.showPassengerBubble('rain');
    }
    if (cfg.autoLights && !this.headlightsOn) this.toggleHeadlights();
    else if (!cfg.autoLights && this.headlightsOn && (preset === 'day' || preset === 'morning')) this.toggleHeadlights();
  }

  public toggleNight(): void {
    this.setWeather(this.weatherPreset === 'night' ? 'sunset' : 'night');
  }

  private updateStreetLife(dt: number): void {
    const absPlayerSpd = Math.abs(this.speed);
    const list = this.aiVehicles;
    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      if (v.yieldTimer > 0) v.yieldTimer = Math.max(0, v.yieldTimer - dt);
      const edge = this.roadEdges[v.edgeId];
      if (!edge) continue;
      const ux = edge.ux;
      const uz = edge.uz;
      const nx = edge.nx;
      const nz = edge.nz;
      const tx = ux * v.dir;
      const tz = uz * v.dir;

      // Strict lane boundaries inside own road asphalt (never enter footpath or cross median on divided roads!)
      const sideSign = Math.sign(v.laneSide) || (v.dir === 1 ? -1 : 1);
      const maxOuter = Math.max(Math.abs(v.laneSide), edge.width * 0.5 - v.halfWid - 0.65);
      const minLane = edge.road.kind === 'sub' ? -maxOuter : sideSign > 0 ? Math.min(Math.abs(v.laneSide), 1.35 + v.halfWid) : -maxOuter;
      const maxLane = edge.road.kind === 'sub' ? maxOuter : sideSign > 0 ? maxOuter : -Math.min(Math.abs(v.laneSide), 1.35 + v.halfWid);
      const clampLane = (val: number) => Math.max(minLane, Math.min(maxLane, val));

      const myLane = clampLane(v.laneSide + v.avoidOffset);
      const isBandClear = (candLane: number, fwdMax: number, bwdMax: number): boolean => {
        for (let j = 0; j < list.length; j++) {
          if (i === j) continue;
          const o = list[j];
          const rx = o.x - (v.x + nx * (candLane - myLane));
          const rz = o.z - (v.z + nz * (candLane - myLane));
          if (rx * rx + rz * rz > 22 * 22) continue;
          const fwd = rx * tx + rz * tz;
          const lat = Math.abs(rx * nx + rz * nz);
          if (fwd > -bwdMax && fwd < fwdMax && lat < v.halfWid + o.halfWid + 0.52) return false;
        }
        const prx = this.pos.x - (v.x + nx * (candLane - myLane));
        const prz = this.pos.z - (v.z + nz * (candLane - myLane));
        const pfwd = prx * tx + prz * tz;
        const plat = Math.abs(prx * nx + prz * nz);
        if (pfwd > -1.2 && pfwd < fwdMax && plat < v.halfWid + 0.85 + 0.45) return false;
        // Also check road-edge parked street vendor stalls!
        for (let k = 0; k < this.vendorStalls.length; k++) {
          const vs = this.vendorStalls[k];
          const vrx = vs.x - (v.x + nx * (candLane - myLane));
          const vrz = vs.z - (v.z + nz * (candLane - myLane));
          if (vrx * vrx + vrz * vrz > 16 * 16) continue;
          const vfwd = vrx * tx + vrz * tz;
          const vlat = Math.abs(vrx * nx + vrz * nz);
          if (vfwd > -bwdMax && vfwd < fwdMax && vlat < v.halfWid + 1.2 + 0.45) return false;
        }
        return true;
      };

      // Detect closest vehicle, player, or road-edge vendor stall ahead inside current lane band!
      let closestGap = Infinity;
      let blockerSpeed = v.baseSpeedMs;
      let blockedHard = false;
      for (let j = 0; j < list.length; j++) {
        if (i === j) continue;
        const o = list[j];
        const rx = o.x - v.x;
        const rz = o.z - v.z;
        if (rx * rx + rz * rz > 24 * 24) continue;
        const fwd = rx * tx + rz * tz;
        const lat = Math.abs(rx * nx + rz * nz);
        const minLong = v.halfLen + o.halfLen + 1.85;
        if (fwd > -0.1 && lat < v.halfWid + o.halfWid + 0.62) {
          const gap = fwd - minLong;
          if (fwd < minLong + 9.0 && gap < closestGap) {
            closestGap = gap;
            blockerSpeed = Math.min(v.baseSpeedMs, o.currentSpeedMs);
            if (gap <= 0.35) blockedHard = true;
          }
        }
      }
      // Also avoid ghosting through the player rickshaw ahead!
      const prx = this.pos.x - v.x;
      const prz = this.pos.z - v.z;
      if (prx * prx + prz * prz < 20 * 20) {
        const pfwd = prx * tx + prz * tz;
        const plat = Math.abs(prx * nx + prz * nz);
        const pMinLong = v.halfLen + 1.45 + 1.9;
        if (pfwd > 0 && plat < v.halfWid + 0.78 + 0.55) {
          const pGap = pfwd - pMinLong;
          if (pfwd < pMinLong + 8.0 && pGap < closestGap) {
            closestGap = pGap;
            blockerSpeed = Math.max(0, Math.min(v.baseSpeedMs, absPlayerSpd));
            if (pGap <= 0.25) blockedHard = true;
          }
        }
      }
      // Detect curb-parked street vendor vans ahead so traffic smoothly overtakes them!
      let vendorAhead = false;
      for (let k = 0; k < this.vendorStalls.length; k++) {
        const vs = this.vendorStalls[k];
        const vrx = vs.x - v.x;
        const vrz = vs.z - v.z;
        if (vrx * vrx + vrz * vrz > 18 * 18) continue;
        const vfwd = vrx * tx + vrz * tz;
        const vlat = Math.abs(vrx * nx + vrz * nz);
        const vMinLong = v.halfLen + 1.45 + 1.65;
        if (vfwd > -0.2 && vlat < v.halfWid + 1.18 + 0.55) {
          const vGap = vfwd - vMinLong;
          if (vfwd < vMinLong + 11.5 && vGap < closestGap) {
            closestGap = vGap;
            blockerSpeed = 0;
            vendorAhead = true;
            if (vGap <= 0.45) blockedHard = true;
          }
        }
      }

      // Compute safe target lane offset (horn yield OR overtaking ONLY if clear inside road bounds!)
      let targetLane = v.laneSide;
      if (v.yieldTimer > 0) {
        const yieldCand = clampLane(sideSign * maxOuter);
        if (isBandClear(yieldCand, v.halfLen + 4.5, v.halfLen + 2.8)) {
          targetLane = yieldCand;
        } else {
          targetLane = myLane;
        }
      } else if (closestGap < (vendorAhead ? 10.5 : 6.5)) {
        const step = v.halfWid * 2 + (vendorAhead ? 1.55 : 1.05);
        const innerCand = clampLane(v.laneSide - sideSign * step);
        const outerCand = clampLane(v.laneSide + sideSign * step);
        if (vendorAhead) {
          // Prefer overtaking on the inner (road-center) side around curb vendor vans!
          if (Math.abs(innerCand - myLane) > 0.55 && isBandClear(innerCand, v.halfLen + 7.5, v.halfLen + 2.8)) {
            targetLane = innerCand;
          } else if (Math.abs(outerCand - myLane) > 0.55 && isBandClear(outerCand, v.halfLen + 7.5, v.halfLen + 2.8)) {
            targetLane = outerCand;
          }
        } else if (Math.abs(outerCand - myLane) > 0.7 && isBandClear(outerCand, v.halfLen + 7.5, v.halfLen + 3.0)) {
          targetLane = outerCand;
        } else if (Math.abs(innerCand - myLane) > 0.7 && isBandClear(innerCand, v.halfLen + 7.5, v.halfLen + 3.0)) {
          targetLane = innerCand;
        }
      }

      // Compute target speed: slow down smoothly behind traffic, stop & wait if blocked with no room to pass
      let targetSpeed = v.baseSpeedMs;
      if (closestGap < Infinity && Math.abs(targetLane - myLane) < 0.75) {
        if (closestGap <= 0.35) targetSpeed = 0;
        else if (closestGap < 7.5) targetSpeed = Math.min(v.baseSpeedMs, Math.max(0.8, blockerSpeed * (closestGap / 7.5)));
      }
      if (blockedHard && Math.abs(targetLane - myLane) < 0.75) {
        targetSpeed = 0;
      }

      // Prevent gridlock inside intersections: if waiting > 2.2s in a junction, creep past gently!
      if (targetSpeed < 0.5) {
        v.waitTimer += dt;
        if (v.waitTimer > 2.2 && this.isInsideJunction(v.x, v.z, 10.5)) {
          targetSpeed = v.baseSpeedMs * 0.48;
          blockedHard = false;
        }
      } else {
        v.waitTimer = Math.max(0, v.waitTimer - dt * 1.6);
      }

      const speedLerp = 1 - Math.exp(-(targetSpeed < v.currentSpeedMs ? 7.5 : 3.2) * dt);
      v.currentSpeedMs += (targetSpeed - v.currentSpeedMs) * speedLerp;
      if (blockedHard && v.currentSpeedMs < 0.25) v.currentSpeedMs = 0;
      v.speedMs = v.currentSpeedMs;

      // Advance along shared road graph & turn naturally onto connected roads at every junction!
      v.t += (v.currentSpeedMs * dt * v.dir) / Math.max(1, edge.len);
      let switchedEdge = false;
      if (v.t >= 1 || v.t <= 0) {
        switchedEdge = true;
        const atNodeId = v.t >= 1 ? edge.b : edge.a;
        const prevFrac = Math.max(0.18, Math.min(0.34, Math.abs(v.laneSide) / Math.max(4, edge.width)));
        const preferMain = v.kind === 'car' || v.kind === 'cng' || v.kind === 'rickshaw';
        const next = this.pickNextGraphEdge(edge.id, atNodeId, 'traffic', 0, 0, preferMain);
        const prevX = v.x;
        const prevZ = v.z;
        v.edgeId = next.edge.id;
        v.dir = next.dir;
        v.t = next.t;
        const newLaneOff = next.edge.width * prevFrac;
        v.laneSide = next.dir === 1 ? -newLaneOff : newLaneOff;
        // Carry over lateral delta smoothly so vehicles glide around corners instead of popping
        const naNode = this.roadNodes[next.edge.a];
        const baseX = naNode.x + next.edge.ux * next.edge.len * v.t;
        const baseZ = naNode.z + next.edge.uz * next.edge.len * v.t;
        const prevLat = (prevX - baseX) * next.edge.nx + (prevZ - baseZ) * next.edge.nz;
        const maxShift = Math.max(0.6, next.edge.width * 0.5 - v.halfWid - 0.65);
        v.avoidOffset = Math.max(-maxShift, Math.min(maxShift, prevLat)) - v.laneSide;
      }

      const activeEdge = this.roadEdges[v.edgeId];
      const activeSide = Math.sign(v.laneSide) || (v.dir === 1 ? -1 : 1);
      const activeMaxOuter = Math.max(Math.abs(v.laneSide), activeEdge.width * 0.5 - v.halfWid - 0.65);
      const activeMin = activeEdge.road.kind === 'sub' ? -activeMaxOuter : activeSide > 0 ? Math.min(Math.abs(v.laneSide), 1.35 + v.halfWid) : -activeMaxOuter;
      const activeMax = activeEdge.road.kind === 'sub' ? activeMaxOuter : activeSide > 0 ? activeMaxOuter : -Math.min(Math.abs(v.laneSide), 1.35 + v.halfWid);
      const clampedTarget = switchedEdge ? v.laneSide : Math.max(activeMin, Math.min(activeMax, targetLane));
      const targetAvoid = clampedTarget - v.laneSide;
      v.avoidOffset += (targetAvoid - v.avoidOffset) * (1 - Math.exp(-4.2 * dt));
      const finalLane = Math.max(activeMin, Math.min(activeMax, v.laneSide + v.avoidOffset));

      const na = this.roadNodes[activeEdge.a];
      const vx = na.x + activeEdge.ux * activeEdge.len * v.t + activeEdge.nx * finalLane;
      const vz = na.z + activeEdge.uz * activeEdge.len * v.t + activeEdge.nz * finalLane;
      v.x = vx;
      v.z = vz;
      v.fx = activeEdge.ux * v.dir;
      v.fz = activeEdge.uz * v.dir;
      const targetHeading = Math.atan2(v.fx, v.fz);
      v.heading = this.lerpAngle(v.heading, targetHeading, 1 - Math.exp(-8.5 * dt));
      v.group.position.set(vx, 0.1, vz);
      v.group.rotation.y = v.heading;
      const dvx = vx - this.pos.x;
      const dvz = vz - this.pos.z;
      const distSq = dvx * dvx + dvz * dvz;
      const visible = distSq < 128 * 128;
      v.group.visible = visible;
      if (visible) {
        v.wheels.forEach((w) => (w.rotation.x += (v.currentSpeedMs * dt) / 0.38));

        // Collision check with player rickshaw: ৳20 fine ONCE per collision (no fine when stopped!)
        const hitR =
          v.kind === 'car'
            ? 2.15
            : v.kind === 'cng'
              ? 1.65
              : v.kind === 'rickshaw'
                ? 1.38
                : v.kind === 'motorbike'
                  ? 1.15
                  : 1.2;
        const dist = Math.sqrt(distSq);
        if (dist < hitR + 1.2) {
          if (dist < hitR && v.hitCooldown <= 0 && absPlayerSpd > 0.45) {
            v.hitCooldown = 2.8;
            this.speed = -Math.sign(this.speed || 1) * 1.5;
            this.applyFine(20, 'গাড়িতে ধাক্কা লেগেছে! জরিমানা ৳২০');
            // bump dialogue removed per user request
          } else if (v.hitCooldown > 0) {
            v.hitCooldown = Math.max(v.hitCooldown, 0.65);
          }
        } else if (v.hitCooldown > 0) {
          v.hitCooldown = Math.max(0, v.hitCooldown - dt);
        }
      } else if (v.hitCooldown > 0) {
        v.hitCooldown = Math.max(0, v.hitCooldown - dt);
      }
    }

    // Road-crossing pedestrians: cross road, pause on curb, fall down + red flash + ৳40 fine on collision!
    // Update distance-culled static vendor vans whenever player moves > 4.5m
    this.updateInstancedVendors(false);

    // Pack ALL nearby walking, crossing, and stall humans into ONE shared InstancedMesh pass (6 draw calls total!)
    const hm = this.humanMeshes;
    const hMaxDistSq = 102 * 102;
    let hCount = 0;
    const hColor = new THREE.Color();
    const hParent = new THREE.Object3D();
    const hPart = new THREE.Object3D();
    const emitHuman = (
      x: number,
      y: number,
      z: number,
      rotY: number,
      scale: number,
      swing: number,
      shirtHex: number,
      lowerHex: number,
      skinHex: number,
      fallen: boolean,
    ) => {
      if (!hm || hCount >= hm.maxCount) return;
      hParent.position.set(x, y, z);
      hParent.rotation.set(fallen ? Math.PI * 0.46 : 0, rotY, 0);
      hParent.scale.setScalar(scale);
      hParent.updateMatrix();

      const applyPart = (
        im: THREE.InstancedMesh,
        idx: number,
        lx: number,
        ly: number,
        lz: number,
        rx: number,
        hex: number,
      ) => {
        hPart.position.set(lx, ly, lz);
        hPart.rotation.set(rx, 0, 0);
        hPart.scale.set(1, 1, 1);
        hPart.updateMatrix();
        hPart.matrix.premultiply(hParent.matrix);
        im.setMatrixAt(idx, hPart.matrix);
        hColor.setHex(hex);
        im.setColorAt(idx, hColor);
      };

      const legBase = hCount * 2;
      applyPart(hm.legs, legBase, -0.10, 0.70, 0, swing, lowerHex);
      applyPart(hm.legs, legBase + 1, 0.10, 0.70, 0, -swing, lowerHex);
      applyPart(hm.lower, hCount, 0, 0.85, 0, 0, lowerHex);
      applyPart(hm.torso, hCount, 0, 1.25, 0, 0, shirtHex);
      applyPart(hm.arms, legBase, -0.27, 1.44, 0, -swing * 0.7, skinHex);
      applyPart(hm.arms, legBase + 1, 0.27, 1.44, 0, swing * 0.7, skinHex);
      applyPart(hm.heads, hCount, 0, 1.63, 0, 0, skinHex);
      applyPart(hm.hair, hCount, 0, 1.76, 0, 0, 0x18181b);
      hCount++;
    };

    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    for (const c of this.crossers) {
      if (c.fallenTimer > 0) {
        c.fallenTimer = Math.max(0, c.fallenTimer - dt);
      } else if (c.waitTimer > 0) {
        c.waitTimer = Math.max(0, c.waitTimer - dt);
      } else {
        // Yield slightly at road edge if player rickshaw is right in front so rickshaw always has a fair gap!
        const cxNow = c.ax + (c.bx - c.ax) * c.t;
        const czNow = c.az + (c.bz - c.az) * c.t;
        const nearEdge = c.t < 0.14 || c.t > 0.86;
        const distPlayer = Math.hypot(cxNow - this.pos.x, czNow - this.pos.z);
        if (nearEdge && distPlayer < 9.5 && absPlayerSpd > 2.2) {
          c.waitTimer = 0.6;
        } else {
          const span = Math.max(1, Math.hypot(c.bx - c.ax, c.bz - c.az));
          c.t += (c.speedMs * dt * c.dir) / span;
          if (c.t >= 1) {
            c.t = 1;
            c.dir = -1;
            c.waitTimer = 2.0 + Math.random() * 2.4;
          } else if (c.t <= 0) {
            c.t = 0;
            c.dir = 1;
            c.waitTimer = 2.0 + Math.random() * 2.4;
          }
        }
      }

      const cx = c.ax + (c.bx - c.ax) * c.t;
      const cz = c.az + (c.bz - c.az) * c.t;
      const dcx = cx - this.pos.x;
      const dcz = cz - this.pos.z;
      const distSq = dcx * dcx + dcz * dcz;
      if (distSq < hMaxDistSq) {
        const fallen = c.fallenTimer > 0;
        const rotY = fallen ? c.fallDir : Math.atan2((c.bx - c.ax) * c.dir, (c.bz - c.az) * c.dir);
        const sw = fallen || c.waitTimer > 0 ? 0 : Math.sin(this.elapsed * 7.2 + c.phase) * 0.55;
        emitHuman(cx, fallen ? 0.28 : 0.12, cz, rotY, c.scale, sw, c.shirtHex, c.lowerHex, c.skinHex, fallen);

        const dist = Math.sqrt(distSq);
        if (dist < 2.15) {
          if (dist < 1.38 && absPlayerSpd > 0.65 && c.hitCooldown <= 0) {
            c.hitCooldown = 5.0;
            c.fallenTimer = 4.2;
            c.fallDir = Math.atan2(fx, fz);
            this.speed *= 0.28;
            this.pedHitCount += 1;
            this.pedHitDecayTimer = 45;
            this.applyFine(40, 'পথচারীকে ধাক্কা লেগেছে! জরিমানা ৳৪০');
            // bump dialogue removed per user request
            if (this.pedHitCount >= 3 && this.crowdChasers.length === 0) {
              this.spawnCrowdChase();
            }
          } else if (c.hitCooldown > 0) {
            c.hitCooldown = Math.max(c.hitCooldown, 0.6);
          }
        } else if (c.hitCooldown > 0) {
          c.hitCooldown = Math.max(0, c.hitCooldown - dt);
        }
      } else if (c.hitCooldown > 0) {
        c.hitCooldown = Math.max(0, c.hitCooldown - dt);
      }
    }

    for (const p of this.pedestrians) {
      const a = p.road.points[p.segIdx];
      const b = p.road.points[p.segIdx + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.max(1, Math.hypot(dx, dz));
      p.t += (p.speedMs * dt * p.dir) / len;
      if (p.t >= 1) {
        if (p.segIdx < p.road.points.length - 2) {
          p.segIdx++;
          p.t = 0;
        } else {
          p.dir = -1;
          p.t = 1;
        }
      } else if (p.t <= 0) {
        if (p.segIdx > 0) {
          p.segIdx--;
          p.t = 1;
        } else {
          p.dir = 1;
          p.t = 0;
        }
      }
      const nx = dz / len;
      const nz = -dx / len;
      let off = p.road.width * 0.5 + 1.95 + p.groupOffset * p.side;
      let px = a.x + dx * p.t + nx * p.side * off;
      let pz = a.z + dz * p.t + nz * p.side * off;
      const dpx = px - this.pos.x;
      const dpz = pz - this.pos.z;
      if (dpx * dpx + dpz * dpz >= hMaxDistSq) continue;

      if (this.isInsideBuildingObstacle(px, pz, 0.55) || this.isInsideOtherRoadAsphalt(px, pz, p.road.id, 0.85)) {
        off = p.road.width * 0.5 + 1.45;
        px = a.x + dx * p.t + nx * p.side * off;
        pz = a.z + dz * p.t + nz * p.side * off;
        if (this.isInsideBuildingObstacle(px, pz, 0.5) || this.isInsideOtherRoadAsphalt(px, pz, p.road.id, 0.6)) {
          p.dir *= -1;
          p.t = Math.max(0.02, Math.min(0.98, p.t + (p.speedMs * dt * p.dir) / len));
          px = a.x + dx * p.t + nx * p.side * off;
          pz = a.z + dz * p.t + nz * p.side * off;
        }
      }
      const clearSpot = !this.isInsideBuildingObstacle(px, pz, 0.48) && !this.isInsideOtherRoadAsphalt(px, pz, p.road.id, 0.5);
      if (clearSpot) {
        const footY = p.road.kind === 'highway' ? 0.31 : p.road.kind === 'main' ? 0.26 : 0.06;
        const rotY = Math.atan2(dx * p.dir, dz * p.dir);
        const swing = Math.sin(this.elapsed * 7.2 + p.phase) * 0.55;
        emitHuman(px, footY, pz, rotY, p.scale, swing, p.shirtHex, p.lowerHex, p.skinHex, false);
      }
    }

    // Nearby stall vendors & customers: drivable over (knocks them down, smashes stall, wrecks rickshaw & fines!)
    let stallNeedsRefresh = false;
    for (let sIdx = 0; sIdx < this.vendorStalls.length; sIdx++) {
      const vs = this.vendorStalls[sIdx];
      const wasSmashed = vs.smashedTimer > 0;
      if (wasSmashed) {
        vs.smashedTimer = Math.max(0, vs.smashedTimer - dt);
        if (vs.smashedTimer === 0) stallNeedsRefresh = true;
      }
      if (!wasSmashed && absPlayerSpd > 0.75 && this.shopCrashCooldown <= 0) {
        const sd = Math.hypot(vs.x - this.pos.x, vs.z - this.pos.z);
        if (sd < 1.85) {
          vs.smashedTimer = 9.0;
          vs.smashDir = this.heading;
          stallNeedsRefresh = true;
          for (const vh2 of this.vendorHumans) {
            if (Math.hypot(vh2.x - vs.x, vh2.z - vs.z) < 2.6) {
              vh2.fallenTimer = 7.0;
              vh2.hitCooldown = 5.5;
              vh2.fallDir = Math.atan2(fx, fz);
            }
          }
          this.triggerRickshawWreck('দোকান ও মানুষের উপর গাড়ি উঠেছে! গাড়ি চুরমার · জরিমানা ৳১২০', 120);
        }
      }
    }
    for (let i = 0; i < this.vendorHumans.length; i++) {
      const vh = this.vendorHumans[i];
      if (vh.fallenTimer > 0) vh.fallenTimer = Math.max(0, vh.fallenTimer - dt);
      if (vh.hitCooldown > 0) vh.hitCooldown = Math.max(0, vh.hitCooldown - dt);
      const dx = vh.x - this.pos.x;
      const dz = vh.z - this.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq >= hMaxDistSq) continue;
      if (dSq < 1.38 * 1.38 && absPlayerSpd > 0.75 && vh.hitCooldown <= 0) {
        vh.hitCooldown = 5.5;
        vh.fallenTimer = 7.0;
        vh.fallDir = Math.atan2(fx, fz);
        for (const vh2 of this.vendorHumans) {
          if (vh2 !== vh && Math.hypot(vh2.x - vh.x, vh2.z - vh.z) < 2.2) {
            vh2.fallenTimer = 7.0;
            vh2.hitCooldown = 5.5;
            vh2.fallDir = Math.atan2(fx, fz);
          }
        }
        for (const vs of this.vendorStalls) {
          if (Math.hypot(vs.x - vh.x, vs.z - vh.z) < 2.6 && vs.smashedTimer <= 0) {
            vs.smashedTimer = 9.0;
            vs.smashDir = this.heading;
            stallNeedsRefresh = true;
          }
        }
        if (this.shopCrashCooldown <= 0) {
          this.triggerRickshawWreck('দোকানের মানুষের উপর গাড়ি উঠেছে! গাড়ি চুরমার · জরিমানা ৳১২০', 120);
        }
      }
      const fallen = vh.fallenTimer > 0;
      emitHuman(
        vh.x,
        fallen ? vh.y + 0.14 : vh.y,
        vh.z,
        fallen ? vh.fallDir : vh.rotY,
        vh.scale,
        0,
        vh.shirtHex,
        vh.lowerHex,
        vh.skinHex,
        fallen,
      );
    }
    if (stallNeedsRefresh) {
      this.updateInstancedVendors(true);
    }

    if (hm) {
      hm.legs.count = hCount * 2;
      hm.lower.count = hCount;
      hm.torso.count = hCount;
      hm.arms.count = hCount * 2;
      hm.heads.count = hCount;
      hm.hair.count = hCount;
      for (const im of [hm.legs, hm.lower, hm.torso, hm.arms, hm.heads, hm.hair]) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
      }
    }

    for (let i = this.transitions.length - 1; i >= 0; i--) {
      const tr = this.transitions[i];
      tr.progress += dt * 1.15;
      const t = Math.max(0, Math.min(1, tr.progress));
      tr.rig.group.position.lerpVectors(tr.start, tr.end, t);
      tr.rig.group.rotation.y = Math.atan2(tr.end.x - tr.start.x, tr.end.z - tr.start.z);
      const sw = t > 0 ? Math.sin(t * Math.PI * 5) * 0.6 : 0;
      tr.rig.leftLeg.rotation.x = sw;
      tr.rig.rightLeg.rotation.x = -sw;
      tr.rig.leftArm.rotation.x = -sw * 0.7;
      tr.rig.rightArm.rotation.x = sw * 0.7;
      if (t >= 1) {
        this.scene.remove(tr.rig.group);
        this.transitions.splice(i, 1);
        tr.onDone?.();
      }
    }
  }

  private updateRain(dt: number): void {
    if (!this.rainLines || !this.rainLines.visible) return;
    this.rainLines.position.set(this.pos.x, 0, this.pos.z);
    const arr = this.rainPositions;
    const drop = dt * 36;
    for (let i = 0; i < arr.length; i += 6) {
      arr[i + 1] -= drop;
      arr[i + 4] -= drop;
      if (arr[i + 1] < 0) {
        const rx = (Math.random() - 0.5) * 90;
        const ry = 28 + Math.random() * 10;
        const rz = (Math.random() - 0.5) * 90;
        arr[i] = rx;
        arr[i + 1] = ry;
        arr[i + 2] = rz;
        arr[i + 3] = rx - 0.14;
        arr[i + 4] = ry - 1.5;
        arr[i + 5] = rz - 0.14;
      }
    }
    this.rainLines.geometry.attributes.position.needsUpdate = true;
  }

  private loop = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
    if (this.bubbleTimer > 0) {
      this.bubbleTimer = Math.max(0, this.bubbleTimer - dt);
      if (this.bubbleTimer === 0) this.passengerBubble = '';
    }
    if (this.redFlashTimer > 0) this.redFlashTimer = Math.max(0, this.redFlashTimer - dt);
    if (this.slapBurstTimer > 0) this.slapBurstTimer = Math.max(0, this.slapBurstTimer - dt);
    if (this.bumpShakeTimer > 0) this.bumpShakeTimer = Math.max(0, this.bumpShakeTimer - dt);
    if (this.bumpCooldown > 0) this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);
    if (this.wreckedTimer > 0) this.wreckedTimer = Math.max(0, this.wreckedTimer - dt);
    if (this.shopCrashCooldown > 0) this.shopCrashCooldown = Math.max(0, this.shopCrashCooldown - dt);
    if (this.pedHitDecayTimer > 0) {
      this.pedHitDecayTimer = Math.max(0, this.pedHitDecayTimer - dt);
      if (this.pedHitDecayTimer === 0 && this.crowdChasers.length === 0) this.pedHitCount = 0;
    }
    if (this.rajuCooldown > 0 && !this.kalaRajuState) this.rajuCooldown = Math.max(0, this.rajuCooldown - dt);
    for (const mh of this.manholes) {
      if (mh.cooldown > 0) mh.cooldown = Math.max(0, mh.cooldown - dt);
    }

    // Periodic device-time automatic lighting check (when auto mode is active and not raining)
    if (this.weatherAutoMode && !this.isAutoRaining && this.weatherPreset !== 'rain') {
      this.autoClockTimer -= dt;
      if (this.autoClockTimer <= 0) {
        this.autoClockTimer = 30;
        const target = this.getDeviceTimeWeather();
        if (target !== this.weatherPreset) {
          this.setWeather(target, true);
        }
      }
    }

    // Rare automatic rain cycle: once every 10-15 min, lasting 1-2 min (wet slippery roads + 2x fare!)
    if (this.isAutoRaining) {
      this.autoRainDuration -= dt;
      if (this.autoRainDuration <= 0) {
        this.isAutoRaining = false;
        this.autoRainTimer = 600 + Math.random() * 300;
        this.setWeather(this.preRainWeather, true);
        this.showToast('বৃষ্টি থেমে গেছে! রাস্তা শুকাচ্ছে', 3.4);
      }
    } else if (this.weatherPreset !== 'rain') {
      this.autoRainTimer -= dt;
      if (this.autoRainTimer <= 0) {
        this.preRainWeather = this.weatherPreset;
        this.isAutoRaining = true;
        this.autoRainDuration = 60 + Math.random() * 60;
        this.setWeather('rain', true);
        this.showToast('বৃষ্টি শুরু হয়েছে! রাস্তা পিছলা · ব্রেক দেরিতে ধরবে · ভাড়া দ্বিগুণ (২×)', 5.2);
      }
    }

    // Fast, responsive, buttery-smooth rickshaw physics constrained strictly to drivable asphalt!
    // Battery drains 2x faster normally, even faster on "টান" boost; <=20% alerts nearest charger; 0% allows slow manual pedaling!
    const isRain = this.weatherPreset === 'rain';
    const tierSpec = RICKSHAW_TIERS.find((t) => t.tier === this.custom.tier) || RICKSHAW_TIERS[0];
    const battSpec = getBatterySpec(this.custom.batteryType);
    const hasCharge = this.batteryPct > 0.5;
    const boostActive = Boolean(this.inputs.boost && hasCharge && !this.stuckInPothole);
    const wreckSpeedMult = this.wreckedTimer > 0 ? 0.58 : this.custom.health <= 45 ? 0.8 : 1.0;
    const maxSpeed = (hasCharge ? (tierSpec.maxSpeedKmh / 3.6) * (boostActive ? 1.48 : 1.0) : 2.6) * wreckSpeedMult;
    const accelRate = hasCharge ? (14.5 + this.custom.tier * 3.5) * (boostActive ? 1.55 : 1.0) * (isRain ? 0.92 : 1.0) : 5.5;
    const offlineBatterySaver = this.networkMode === 'offline' ? 0.75 : 1.0;
    const drainRate = (0.48 / (tierSpec.batteryFactor * battSpec.batteryFactor)) * (boostActive ? 3.8 : 1.0) * offlineBatterySaver;
    const brakeDecel = isRain ? 9.8 : 22.0; // Wet road: brakes catch late!
    const coastDrag = isRain ? 0.92 : 2.15; // Wet road: rickshaw glides farther!

    if (this.stuckInPothole) {
      this.speed = 0;
    } else if (this.inputs.throttle || boostActive) {
      this.speed += accelRate * dt;
      if (this.batteryPct > 0 && hasCharge) this.batteryPct = Math.max(0, this.batteryPct - dt * drainRate);
    } else if (this.inputs.brake) {
      this.speed -= brakeDecel * dt;
    } else {
      this.speed *= Math.exp(-coastDrag * dt);
      if (Math.abs(this.speed) < 0.04) this.speed = 0;
    }
    this.speed = Math.max(-8.5, Math.min(maxSpeed, this.speed));

    if (this.batteryPct > 28) {
      this.lowBatteryWarned = false;
    } else if (this.batteryPct <= 20 && !this.activePoleCharge && !this.lowBatteryWarned) {
      this.lowBatteryWarned = true;
      const absNear = this.findAbsoluteNearestChargingSpot();
      if (absNear) {
        this.showToast(`⚠ ব্যাটারি ${Math.round(this.batteryPct)}%! কাছের চার্জ: ${absNear.name} (${absNear.distM} মি.)`, 5.0);
      }
    }

    const canRajuAmbush = this.todayCash >= 200 && this.custom.cash >= 40;
    if (this.activePoleCharge) {
      this.poleChargeDuration += dt;
      const poleTrigger = this.networkMode === 'offline' ? 4.5 : 1.8;
      // Kala Raju loves ambushing players who are distracted charging at a pole once they carry rich earnings!
      if (canRajuAmbush && !this.kalaRajuState && this.poleChargeDuration > poleTrigger && this.rajuCooldown <= 0) {
        this.spawnKalaRaju();
      }
      const nearSpot = this.findNearestChargingSpot();
      if (!nearSpot || Math.abs(this.speed) > 2.2) {
        this.activePoleCharge = false;
        this.poleChargeDuration = 0;
        this.showToast('চার্জিং পয়েন্ট থেকে সরে যাওয়ায় চার্জ বন্ধ হয়েছে', 2.4);
      } else {
        this.batteryPct = Math.min(100, this.batteryPct + dt * 22 * battSpec.chargeSpeedFactor);
        if (this.batteryPct >= 100) {
          this.batteryPct = 100;
          this.activePoleCharge = false;
          this.poleChargeDuration = 0;
          this.playCashChime();
          this.showToast('⚡ চার্জ ১০০% সম্পন্ন!', 3.2);
        }
      }
    } else {
      this.poleChargeDuration = 0;
      const rajuChance = this.networkMode === 'offline' ? 0.045 : 0.09;
      if (canRajuAmbush && !this.kalaRajuState && !this.fleeingPassengerState && this.rajuCooldown <= 0 && Math.abs(this.speed) < 7.5 && Math.random() < dt * rajuChance) {
        this.spawnKalaRaju();
      }
    }

    const prevX = this.pos.x;
    const prevZ = this.pos.z;
    const prevHeading = this.heading;

    const steerBlend =
      this.inputs.steer === 0 ? 1 - Math.exp(-28 * dt) : 1 - Math.exp(-(isRain ? 6.5 : 10.5) * dt);
    this.steer += (this.inputs.steer - this.steer) * steerBlend;
    if (this.inputs.steer === 0 && Math.abs(this.steer) < 0.025) this.steer = 0;

    const turnDir = this.speed >= -0.05 ? 1 : -1;
    const absSpdBeforeMove = Math.abs(this.speed);
    const lowFactor = Math.min(1, absSpdBeforeMove / 2.2);
    const highStability = 1 / (1 + absSpdBeforeMove * (isRain ? 0.04 : 0.025));
    const wetSlipBoost =
      isRain && this.inputs.steer !== 0 && absSpdBeforeMove > 5.5
        ? Math.sin(this.elapsed * 3.8) * 0.045 * Math.abs(this.steer)
        : 0;
    let nextHeading = this.stuckInPothole
      ? this.heading
      : this.heading - (this.steer + wetSlipBoost) * 2.35 * lowFactor * highStability * turnDir * dt;

    // Gentle straight-road lane-keeping assist: prevents drifting off straight/slightly-angled roads when NOT steering,
    // while keeping Left/Right buttons strictly required for corners, turns & lane changes!
    if (!this.stuckInPothole && this.inputs.steer === 0 && this.speed > 1.2) {
      const snap = this.findClosestGraphEdge(prevX, prevZ, nextHeading);
      if (snap && snap.dist <= snap.edge.width * 0.5 + 3.2 && !this.isInsideJunction(prevX, prevZ, snap.edge.width * 0.72)) {
        const roadHeading = Math.atan2(snap.edge.ux * snap.dir, snap.edge.uz * snap.dir);
        const diff = Math.atan2(Math.sin(roadHeading - nextHeading), Math.cos(roadHeading - nextHeading));
        if (Math.abs(diff) < 0.34) {
          nextHeading += diff * (1 - Math.exp(-5.0 * dt));
        }
      }
    }

    const moveFx = Math.sin(nextHeading);
    const moveFz = Math.cos(nextHeading);
    const candX = Math.max(TOWN_BOUNDS.minX, Math.min(TOWN_BOUNDS.maxX, prevX + moveFx * this.speed * dt));
    const candZ = Math.max(TOWN_BOUNDS.minZ, Math.min(TOWN_BOUNDS.maxZ, prevZ + moveFz * this.speed * dt));

    if (!this.stuckInPothole) {
      if (!this.isRickshawSpotBlocked(candX, candZ, nextHeading)) {
        this.pos.x = candX;
        this.pos.z = candZ;
        this.heading = nextHeading;
        if (absSpdBeforeMove > 0.25) this.reverseWarning = false;
      } else if (absSpdBeforeMove > 0.05) {
        // Blocked by footpath boundary wall, divider, tree, lamppost, or building — stop immediately & show "ব্যাক দিন"!
        this.pos.x = prevX;
        this.pos.z = prevZ;
        this.heading = prevHeading;
        this.speed = 0;
        this.reverseWarning = true;
        if (this.toastTimer <= 0.2) this.showToast('ব্যাক দিন!', 1.8);
      }
    }

    this.wrongWay = this.isPlayerWrongWay();

    // Broken open manhole hazard check: rickshaw gets stuck — alternate Left/Right to escape!
    if (!this.stuckInPothole) {
      for (let mIdx = 0; mIdx < this.manholes.length; mIdx++) {
        const mh = this.manholes[mIdx];
        if (mh.cooldown <= 0 && absSpdBeforeMove > 0.25 && Math.hypot(this.pos.x - mh.x, this.pos.z - mh.z) < 1.25) {
          mh.cooldown = 5.5;
          this.speed = 0;
          this.bumpShakeTimer = 0.52;
          this.stuckInPothole = true;
          this.potholeProgress = 0;
          this.potholeLastSteer = 0;
          this.potholeManholeIdx = mIdx;
          this.applyFine(30, 'ভাঙা ম্যানহোলে আটকে গেছে! বাম-ডান চেপে তুলুন');
          break;
        }
      }
    }

    // Yellow-black speed breaker check: smooth bump when slow, hard jolt/shake when speeding!
    let bumpLift = 0;
    for (const sb of this.speedBreakers) {
      const dx = this.pos.x - sb.x;
      const dz = this.pos.z - sb.z;
      const maxR = sb.hw + sb.hl + 0.5;
      if (dx * dx + dz * dz > maxR * maxR) continue;
      const lx = dx * sb.cos - dz * sb.sin;
      const lz = dx * sb.sin + dz * sb.cos;
      if (Math.abs(lx) < sb.hw && Math.abs(lz) < sb.hl) {
        bumpLift = 0.14 * Math.cos((lz / sb.hl) * (Math.PI * 0.5));
        if (Math.abs(this.speed) > 6.5 && this.bumpCooldown <= 0) {
          this.bumpCooldown = 1.05;
          this.bumpShakeTimer = 0.48;
          this.speed *= 0.85;
          this.playBumpSound();
          this.showToast('স্পিড ব্রেকার! আস্তে চালান', 1.8);
        }
        break;
      }
    }

    const absSpd = Math.abs(this.speed);
    this.updateMotorSound(absSpd);

    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);

    // Gentle body roll/bank, speed-breaker jolt & suspension micro-bob
    const targetBank = this.steer * Math.min(0.09, absSpd * 0.005);
    this.bankAngle += (targetBank - this.bankAngle) * (1 - Math.exp(-10 * dt));
    const bob = absSpd > 0.3 ? Math.sin(this.elapsed * (6 + absSpd * 0.6)) * 0.025 : 0;
    const joltY = this.bumpShakeTimer > 0 ? Math.sin(this.elapsed * 52) * 0.18 * (this.bumpShakeTimer / 0.48) : 0;
    const joltPitch = this.bumpShakeTimer > 0 ? Math.sin(this.elapsed * 44) * 0.09 * (this.bumpShakeTimer / 0.48) : 0;

    // Smoothly lift rickshaw wheels onto brick footpaths when riding off the asphalt
    const targetSurfaceY = this.getSurfaceLiftAt(this.pos.x, this.pos.z);
    this.pos.y += (targetSurfaceY - this.pos.y) * (1 - Math.exp(-14 * dt));

    // Wrecked / smashed visual deformation (tilted frame, slumped suspension, wobbly camber wheels & dark crash smoke!)
    const isHeavilyWrecked = this.wreckedTimer > 0 || this.custom.health <= 45;
    const wreckIntensity = this.wreckedTimer > 0 ? 1.0 : this.custom.health <= 45 ? 0.55 : 0;
    const wreckDrop = wreckIntensity * 0.09;
    const wreckRoll = wreckIntensity * (0.21 + Math.sin(this.elapsed * 9.5) * 0.03 * (absSpd > 0.5 ? 1 : 0));
    const wreckPitch = wreckIntensity * 0.13;

    this.rig.group.position.set(this.pos.x, this.pos.y + 0.08 + bob + bumpLift + Math.max(0, joltY) - wreckDrop, this.pos.z);
    this.rig.group.rotation.y = this.heading;
    this.rig.group.rotation.x = joltPitch + wreckPitch;
    this.rig.group.rotation.z = this.bankAngle + wreckRoll;
    this.wheelAngle += (this.speed * dt) / 0.44;
    this.crankPhase += (this.speed * dt) / 0.24;
    animateRickshawRig(this.rig, this.wheelAngle, this.crankPhase, -this.steer * 0.42 + wreckIntensity * 0.26);

    if (isHeavilyWrecked) {
      this.rig.wheels.forEach((w, wIdx) => {
        w.rotation.z = (wIdx % 2 === 0 ? 0.28 : -0.26) * wreckIntensity + Math.sin(this.wheelAngle * 1.4 + wIdx) * 0.12 * wreckIntensity;
      });
      if (this.rig.frontSteerGroup) {
        this.rig.frontSteerGroup.rotation.z = 0.24 * wreckIntensity;
      }
      if (this.wreckSmokeGroup) {
        this.wreckSmokeGroup.visible = true;
        this.wreckSmokePuffs.forEach((puff, pIdx) => {
          const cycle = (this.elapsed * 1.45 + pIdx * 0.18) % 1;
          puff.position.set(
            Math.sin(this.elapsed * 3.1 + pIdx) * 0.22 + (pIdx % 2 === 0 ? 0.08 : -0.08),
            0.42 + cycle * 1.45,
            -0.38 - cycle * 0.45,
          );
          puff.scale.setScalar(0.65 + cycle * 1.35);
        });
      }
    } else {
      this.rig.wheels.forEach((w) => {
        if (w.rotation.z !== 0) w.rotation.z = 0;
      });
      if (this.rig.frontSteerGroup && this.rig.frontSteerGroup.rotation.z !== 0) {
        this.rig.frontSteerGroup.rotation.z = 0;
      }
      if (this.wreckSmokeGroup) this.wreckSmokeGroup.visible = false;
    }

    this.updateStreetLife(dt);
    this.updateRain(dt);

    for (const ws of this.waitingSlots) {
      const sign = ws.mesh.getObjectByName('floatingSign');
      if (sign) {
        sign.lookAt(this.camera.position);
        sign.position.y = 3.25 + Math.sin(this.elapsed * 3.2) * 0.16;
      }
    }
    if (this.activeMission) {
      const ds = this.activeMission.beacon.getObjectByName('dropSign');
      if (ds) {
        ds.lookAt(this.camera.position);
        ds.position.y = 5.4 + Math.sin(this.elapsed * 3.6) * 0.22;
      }
    }

    // Pickup logic: all 1-4 waiting passengers walk from footpath edge onto rickshaw & sit visibly!
    if (!this.activeMission && this.transitions.length === 0 && absSpd < 7.8) {
      const idx = this.waitingSlots.findIndex((ws) => Math.hypot(this.pos.x - ws.mesh.position.x, this.pos.z - ws.mesh.position.z) < 12.8);
      if (idx !== -1) {
        const picked = this.waitingSlots.splice(idx, 1)[0];
        const startPos = picked.mesh.position.clone();
        this.scene.remove(picked.mesh);

        const farStops = this.allStops.filter((s) => s.id !== picked.stop.id && Math.hypot(s.x - picked.stop.x, s.z - picked.stop.z) >= 110);
        const dest = farStops[Math.floor(Math.random() * farStops.length)] || TOWN_STOPS[0];
        const dropEdge = this.getFootpathEdgeSpot(dest);
        const dropSpot = { x: dropEdge.x, z: dropEdge.z };
        const dist = Math.hypot(dropSpot.x - startPos.x, dropSpot.z - startPos.z);
        const boardCount = Math.max(1, Math.min(4, picked.count));
        const baseFare = Math.max(25, Math.round((dist * 0.16 * (1 + (boardCount - 1) * 0.28)) / 5) * 5);
        const onlineBonusMult = this.networkMode === 'online' ? 1.3 : 1.0;
        const fare = Math.round(((isRain ? baseFare * 2 : baseFare) * onlineBonusMult) / 5) * 5;

        const beacon = buildDropoffBeacon();
        beacon.position.set(dropSpot.x, 0, dropSpot.z);
        this.scene.add(beacon);
        this.activeMission = { origin: picked.stop, dest, dropSpot, fare, count: boardCount, beacon };

        // Assign distinct pitch (0.8–1.2) and rotate through available bn-BD voices per passenger trip!
        this.activePassengerPitch = Number((0.8 + Math.random() * 0.4).toFixed(2));
        this.activePassengerVoiceIdx = this.nextVoiceRoundRobin++;

        for (let pIdx = 0; pIdx < boardCount; pIdx++) {
          const walker = buildWalkingPedestrian(idx + pIdx * 3 + 5, picked.persona);
          const offX = (pIdx - (boardCount - 1) * 0.5) * 0.65;
          const pStart = new THREE.Vector3(startPos.x + offX, 0.24, startPos.z + (pIdx % 2) * 0.35);
          walker.group.position.copy(pStart);
          this.scene.add(walker.group);
          this.transitions.push({
            rig: walker,
            start: pStart,
            end: this.pos.clone(),
            progress: -pIdx * 0.12,
            onDone:
              pIdx === boardCount - 1
                ? () => {
                    setRickshawPassengers(this.rig, boardCount);
                  }
                : undefined,
          });
        }
        this.playBellSound();
        this.showToast(
          isRain
            ? `বৃষ্টির দিন! দ্বিগুণ ভাড়া ৳${fare} (${boardCount} জন) · গন্তব্য: ${dest.name}`
            : `যাত্রী উঠে আসছে (${boardCount} জন)! গন্তব্য: ${dest.name} (ভাড়া ৳${fare})`,
          5.5,
        );
        this.showPassengerBubble('pickup');
        this.ridingChatTimer = 14 + Math.random() * 8;
        this.spawnWaitingPassengers();
      }
    }

    // Periodic passenger chatter while riding (or rain complaint!)
    if (this.activeMission && this.bubbleTimer <= 0 && absSpd > 1.2) {
      this.ridingChatTimer -= dt;
      if (this.ridingChatTimer <= 0) {
        this.ridingChatTimer = 16 + Math.random() * 10;
        this.showPassengerBubble(this.weatherPreset === 'rain' ? 'rain' : 'riding');
      }
    }

    // Drop-off logic: exact boarded count (1-4) walks off; ~28% chance a passenger flees without paying!
    if (this.activeMission && absSpd < 7.8) {
      const dropSpot = this.activeMission.dropSpot;
      const d = Math.hypot(this.pos.x - dropSpot.x, this.pos.z - dropSpot.z);
      if (d < 13.5) {
        const earned = this.activeMission.fare;
        const destName = this.activeMission.dest.name;
        const dropCount = this.activeMission.count;
        const destPersona = getStopPersona(this.activeMission.dest);
        this.scene.remove(this.activeMission.beacon);
        this.activeMission = null;
        setRickshawPassengers(this.rig, 0);
        this.tripsCompleted += 1;

        const fleeProb = this.networkMode === 'offline' ? 0.14 : 0.28;
        const shouldFlee = !this.kalaRajuState && !this.fleeingPassengerState && Math.random() < fleeProb;
        const startPos = this.pos.clone();
        if (shouldFlee) {
          const runner = buildWalkingPedestrian(this.tripsCompleted + 33, destPersona);
          const signTex = createTownSignTexture('ভাড়া না দিয়ে পালাচ্ছে! ধরুন', '#b45309', '#fef08a');
          const sign = new THREE.Group();
          const sBack = new THREE.Mesh(
            new THREE.BoxGeometry(3.86, 0.91, 0.06),
            new THREE.MeshBasicMaterial({ color: 0x1e293b }),
          );
          const sFace = new THREE.Mesh(
            new THREE.PlaneGeometry(3.8, 0.85),
            new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide }),
          );
          sFace.position.z = 0.036;
          sign.add(sBack, sFace);
          sign.position.y = 2.6;
          sign.name = 'floatingSign';
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.6, 0.9, 18),
            new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.12;
          runner.group.add(ring, sign);
          const fxRun = Math.sin(this.heading);
          const fzRun = Math.cos(this.heading);
          const rx = this.pos.x + fxRun * 6.5;
          const rz = this.pos.z + fzRun * 6.5;
          runner.group.position.set(rx, 0.12, rz);
          this.scene.add(runner.group);
          this.fleeingPassengerState = {
            rig: runner,
            x: rx,
            z: rz,
            fleeAngle: this.heading,
            fare: earned,
            timeLeft: 24,
          };
          this.playCrashSound();
          this.showToast(`যাত্রী ৳${earned} ভাড়া না দিয়ে দৌড় দিয়েছে! ধাওয়া করে ধরুন!`, 5.0);
        } else {
          for (let pIdx = 0; pIdx < dropCount; pIdx++) {
            const walker = buildWalkingPedestrian(this.tripsCompleted + pIdx * 5 + 11, destPersona);
            const offX = (pIdx - (dropCount - 1) * 0.5) * 0.7;
            const endPos = new THREE.Vector3(dropSpot.x + offX, 0.24, dropSpot.z + (pIdx % 2) * 0.4);
            walker.group.position.copy(startPos);
            this.scene.add(walker.group);
            this.transitions.push({ rig: walker, start: startPos.clone(), end: endPos, progress: -pIdx * 0.1 });
          }

          this.todayCash += earned;
          this.custom = {
            ...this.custom,
            cash: this.custom.cash + earned,
            totalEarnings: this.custom.totalEarnings + earned,
          };
          this.onCustomSave(this.custom);
          this.recordGoalProgress('trips', 1);
          this.recordGoalProgress('earnings', earned);
          this.playCashChime();
          this.showPassengerBubble('dropoff');
          this.showToast(`সবাই নেমে গেছে (${dropCount} জন · ${destName})! +৳${earned}`, 5.0);
        }
        this.spawnWaitingPassengers();
      }
    }

    // Update Kala Raju motorcycle ambush:
    // NEVER dismounts! Overtakes onto road side beside rickshaw → slows down & reaches arm out from bike
    // → SLAP ("ঠাস!", screen shake) → steals cash & IMMEDIATELY flees STRICTLY along the shared TOWN_ROADS road graph!
    // Ramming him knocks him off his bike & refunds full cash with NO fine!
    if (this.kalaRajuState) {
      const kr = this.kalaRajuState;
      const rightX = -fz;
      const rightZ = fx;
      const distPlayerToBike = Math.hypot(this.pos.x - kr.bikeX, this.pos.z - kr.bikeZ);

      const triggerKnockdown = (msg: string) => {
        const back = kr.stolenAmount;
        if (back > 0) {
          this.todayCash += back;
          this.custom = { ...this.custom, cash: this.custom.cash + back };
          this.onCustomSave(this.custom);
        }
        kr.stolenAmount = 0;
        kr.phase = 'knocked';
        kr.phaseTimer = 2.4;
        kr.x = kr.bikeX - Math.sin(kr.bikeHeading) * 1.1;
        kr.z = kr.bikeZ - Math.cos(kr.bikeHeading) * 1.1;
        kr.rig.group.visible = true;
        kr.bike.riderGroup.visible = false;
        kr.rig.group.rotation.x = Math.PI * 0.46;
        kr.bike.group.rotation.z = Math.PI * 0.44;
        this.bumpShakeTimer = 0.45;
        this.recordGoalProgress('action', 1);
        this.playCashChime();
        this.showToast(msg, 4.8);
      };

      // Reset rider arms back to handlebar grip unless reaching out to slap
      const restArms = () => {
        kr.bike.riderLeftArm.rotation.set(-0.95, 0, 0);
        kr.bike.riderRightArm.rotation.set(-0.95, 0, 0);
      };

      if (kr.slapAnimTimer > 0) {
        kr.slapAnimTimer = Math.max(0, kr.slapAnimTimer - dt);
        const reachArm = kr.slapSide > 0 ? kr.bike.riderRightArm : kr.bike.riderLeftArm;
        reachArm.rotation.set(-1.35, 0, -kr.slapSide * 1.25);
        if (kr.slapAnimTimer === 0) restArms();
      } else if (kr.phase !== 'slapping') {
        restArms();
      }

      if (kr.phase === 'overtaking') {
        kr.rig.group.visible = false;
        kr.bike.riderGroup.visible = true;

        // Pull just beside & slightly ahead of the rickshaw on the road side
        const sideDist = 2.05;
        const sideCandX = this.pos.x + rightX * kr.passSide * sideDist + fx * 1.8;
        const sideCandZ = this.pos.z + rightZ * kr.passSide * sideDist + fz * 1.8;
        const snapTarget = this.findClosestGraphEdge(sideCandX, sideCandZ, this.heading);
        let targetX = sideCandX;
        let targetZ = sideCandZ;
        if (snapTarget) {
          const maxLat = Math.max(0.9, snapTarget.edge.width * 0.5 - 1.15);
          const rawLat = (sideCandX - snapTarget.px) * snapTarget.edge.nx + (sideCandZ - snapTarget.pz) * snapTarget.edge.nz;
          const clampedLat = Math.max(-maxLat, Math.min(maxLat, rawLat));
          targetX = snapTarget.px + snapTarget.edge.nx * clampedLat;
          targetZ = snapTarget.pz + snapTarget.edge.nz * clampedLat;
        }

        const toTx = targetX - kr.bikeX;
        const toTz = targetZ - kr.bikeZ;
        const dT = Math.hypot(toTx, toTz);
        const overtakeSpd = Math.max(absSpd + 4.5, 10.5);

        if (dT < 2.25) {
          kr.phase = 'slapping';
          kr.phaseTimer = 0;
          // Which arm faces the player rickshaw?
          const bRightX = -Math.cos(kr.bikeHeading);
          const bRightZ = Math.sin(kr.bikeHeading);
          const sideDot = (this.pos.x - kr.bikeX) * bRightX + (this.pos.z - kr.bikeZ) * bRightZ;
          kr.slapSide = sideDot >= 0 ? 1 : -1;
          this.showToast('কালা রাজু বাইক নিয়ে পাশে এসেছে! হাত বাড়াচ্ছে!', 2.2);
        } else {
          // Stay anchored along the road while catching up
          const ux = toTx / Math.max(0.1, dT);
          const uz = toTz / Math.max(0.1, dT);
          const step = Math.min(dT, overtakeSpd * dt);
          kr.bikeX += ux * step;
          kr.bikeZ += uz * step;
          kr.bikeHeading = this.lerpAngle(kr.bikeHeading, Math.atan2(ux, uz), 1 - Math.exp(-9 * dt));
          kr.bike.wheels.forEach((w) => (w.rotation.x += (overtakeSpd * dt) / 0.34));
        }
        kr.x = kr.bikeX;
        kr.z = kr.bikeZ;
      } else if (kr.phase === 'slapping') {
        // Stay seated on bike beside rickshaw — NO collision & NO bike breaking during slap so he ALWAYS steals cash & flees!
        kr.rig.group.visible = false;
        kr.bike.riderGroup.visible = true;
        kr.phaseTimer += dt;

        if (distPlayerToBike > 12.0) {
          // Player zoomed far away — chase back up alongside from front/side!
          kr.phase = 'overtaking';
          restArms();
        } else {
          // Pace closely right beside the rickshaw
          const sideCandX = this.pos.x + rightX * kr.passSide * 1.95 + fx * 0.45;
          const sideCandZ = this.pos.z + rightZ * kr.passSide * 1.95 + fz * 0.45;
          const toX = sideCandX - kr.bikeX;
          const toZ = sideCandZ - kr.bikeZ;
          const toD = Math.hypot(toX, toZ);
          const matchSpd = Math.min(Math.max(0, absSpd * 0.9), 5.0);
          if (toD > 0.15) {
            const moveSpd = Math.max(matchSpd, Math.min(9.5, toD * 5.2));
            kr.bikeX += (toX / toD) * Math.min(toD, moveSpd * dt);
            kr.bikeZ += (toZ / toD) * Math.min(toD, moveSpd * dt);
          }
          kr.bikeHeading = this.lerpAngle(kr.bikeHeading, this.heading, 1 - Math.exp(-9 * dt));
          kr.bike.wheels.forEach((w) => (w.rotation.x += (matchSpd * dt) / 0.34));

          // Reach arm sideways from bike toward the rickshaw driver!
          const reachProg = Math.min(1, kr.phaseTimer / 0.8);
          const reachArm = kr.slapSide > 0 ? kr.bike.riderRightArm : kr.bike.riderLeftArm;
          reachArm.rotation.set(-0.95 - reachProg * 0.55, 0, -kr.slapSide * reachProg * 1.38);

          if (kr.phaseTimer >= 0.85) {
            // SLAP! ("ঠাস!") — sound + screen shake + red flash + steal 20% of today's earnings (৳40–৳140) + flee!
            const rawSteal = Math.round(this.todayCash * 0.2);
            const stolen = Math.min(this.todayCash, this.custom.cash, Math.max(40, Math.min(140, rawSteal)));
            kr.stolenAmount = stolen;
            if (stolen > 0) {
              this.todayCash = Math.max(0, this.todayCash - stolen);
              this.custom = { ...this.custom, cash: Math.max(0, this.custom.cash - stolen) };
              this.onCustomSave(this.custom);
            }
            this.slapBurstTimer = 0.95;
            this.bumpShakeTimer = 0.72;
            this.redFlashTimer = 0.5;
            this.speed *= 0.45;
            this.playSlapSound();

            // Snap cleanly onto the road graph fleeing AHEAD in front of the player!
            const snap = this.findClosestGraphEdge(kr.bikeX, kr.bikeZ);
            if (snap) {
              kr.graphEdgeId = snap.edge.id;
              const forwardDot = snap.edge.ux * fx + snap.edge.uz * fz;
              kr.graphDir = forwardDot >= 0 ? 1 : -1;
              kr.graphT = Math.max(0.05, Math.min(0.95, snap.t + (4.2 * kr.graphDir) / Math.max(1, snap.edge.len)));
              const maxLat = Math.max(0.8, snap.edge.width * 0.26);
              const curLat = (kr.bikeX - snap.px) * snap.edge.nx + (kr.bikeZ - snap.pz) * snap.edge.nz;
              kr.laneOffset = Math.max(-maxLat, Math.min(maxLat, curLat));
            }
            kr.slapAnimTimer = 0.32;
            kr.phase = 'fleeing';
            kr.phaseTimer = 0; // Brief escape grace before player can ram & break bike
            kr.timeLeft = 30;
            kr.x = kr.bikeX;
            kr.z = kr.bikeZ;
            this.showToast(`ঠাস! কালা রাজু চড় মেরে ৳${stolen} নিয়ে পালাচ্ছে! ধাক্কা দিয়ে টাকা ফেরত নিন!`, 4.8);
          }
        }
        kr.x = kr.bikeX;
        kr.z = kr.bikeZ;
      } else if (kr.phase === 'fleeing') {
        kr.rig.group.visible = false;
        kr.bike.riderGroup.visible = true;
        kr.phaseTimer += dt;
        kr.timeLeft = Math.max(0, kr.timeLeft - dt);

        // ONLY after escaping from the slap does running the rickshaw over him break his bike & recover the cash!
        if (kr.phaseTimer > 0.7 && distPlayerToBike < 3.45) {
          const back = kr.stolenAmount;
          triggerKnockdown(`কালা রাজুর বাইক ভেঙে দিয়েছেন! ৳${back} ফেরত (জরিমানা নেই)`);
        } else if (kr.timeLeft <= 0) {
          const lost = kr.stolenAmount;
          this.scene.remove(kr.bike.group);
          this.scene.remove(kr.rig.group);
          this.kalaRajuState = null;
          this.showToast(`কালা রাজু বাইকে ৳${lost} নিয়ে পালিয়ে গেছে!`, 4.2);
        } else {
          // STRICTLY follow the TOWN_ROADS road graph — balanced chase speed (1.06x base speed, 0.78x corners) so players can catch him!
          const baseFleeSpd = (tierSpec.maxSpeedKmh / 3.6) * 1.06;
          const nearCorner = this.isInsideJunction(kr.bikeX, kr.bikeZ, 14) || kr.graphT < 0.16 || kr.graphT > 0.84;
          const fleeSpd = nearCorner ? baseFleeSpd * 0.78 : baseFleeSpd;
          const edge = this.roadEdges[kr.graphEdgeId];
          if (edge) {
            kr.graphT += (fleeSpd * dt * kr.graphDir) / Math.max(1, edge.len);
            if (kr.graphT >= 1 || kr.graphT <= 0) {
              const atNodeId = kr.graphT >= 1 ? edge.b : edge.a;
              const next = this.pickNextGraphEdge(edge.id, atNodeId, 'escape', this.pos.x, this.pos.z);
              const prevX = kr.bikeX;
              const prevZ = kr.bikeZ;
              kr.graphEdgeId = next.edge.id;
              kr.graphDir = next.dir;
              kr.graphT = next.t;
              // Smoothly keep lane centered inside the new road's asphalt
              const naNode = this.roadNodes[next.edge.a];
              const baseX = naNode.x + next.edge.ux * next.edge.len * kr.graphT;
              const baseZ = naNode.z + next.edge.uz * next.edge.len * kr.graphT;
              const prevLat = (prevX - baseX) * next.edge.nx + (prevZ - baseZ) * next.edge.nz;
              const maxLat = Math.max(0.7, next.edge.width * 0.24);
              kr.laneOffset = Math.max(-maxLat, Math.min(maxLat, prevLat));
            }
            const actEdge = this.roadEdges[kr.graphEdgeId];
            const na = this.roadNodes[actEdge.a];
            const targetLane = (kr.graphDir === 1 ? -1 : 1) * Math.min(actEdge.width * 0.24, 2.8);
            kr.laneOffset += (targetLane - kr.laneOffset) * (1 - Math.exp(-4.5 * dt));
            const targetX = na.x + actEdge.ux * actEdge.len * kr.graphT + actEdge.nx * kr.laneOffset;
            const targetZ = na.z + actEdge.uz * actEdge.len * kr.graphT + actEdge.nz * kr.laneOffset;
            kr.bikeX = targetX;
            kr.bikeZ = targetZ;
            const roadHeading = Math.atan2(actEdge.ux * kr.graphDir, actEdge.uz * kr.graphDir);
            kr.bikeHeading = this.lerpAngle(kr.bikeHeading, roadHeading, 1 - Math.exp(-10 * dt));
            kr.bike.wheels.forEach((w) => (w.rotation.x += (fleeSpd * dt) / 0.34));
          }
          kr.x = kr.bikeX;
          kr.z = kr.bikeZ;
        }
      } else if (kr.phase === 'knocked') {
        kr.phaseTimer -= dt;
        if (kr.phaseTimer <= 0) {
          this.scene.remove(kr.bike.group);
          this.scene.remove(kr.rig.group);
          this.kalaRajuState = null;
        }
      }

      if (this.kalaRajuState) {
        const s = this.kalaRajuState;
        s.bike.group.position.set(s.bikeX, s.phase === 'knocked' ? 0.38 : 0.1, s.bikeZ);
        s.bike.group.rotation.y = s.bikeHeading;
        s.rig.group.position.set(s.x, s.phase === 'knocked' ? 0.32 : 0.14, s.z);
        const bSign = s.bike.group.getObjectByName('floatingSign');
        if (bSign) bSign.lookAt(this.camera.position);
        const rSign = s.rig.group.getObjectByName('floatingSign');
        if (rSign) rSign.lookAt(this.camera.position);
      }
    }

    // Update Fleeing Passenger chase (catch with rickshaw to collect fare!)
    if (this.fleeingPassengerState) {
      const fp = this.fleeingPassengerState;
      fp.timeLeft = Math.max(0, fp.timeLeft - dt);
      const dx = fp.x - this.pos.x;
      const dz = fp.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.95) {
        const fare = fp.fare;
        this.scene.remove(fp.rig.group);
        this.fleeingPassengerState = null;
        this.todayCash += fare;
        this.custom = {
          ...this.custom,
          cash: this.custom.cash + fare,
          totalEarnings: this.custom.totalEarnings + fare,
        };
        this.onCustomSave(this.custom);
        this.recordGoalProgress('trips', 1);
        this.recordGoalProgress('earnings', fare);
        this.recordGoalProgress('action', 1);
        this.playCashChime();
        this.showToast(`পালানো যাত্রীকে ধরে ভাড়া আদায়! +৳${fare}`, 4.5);
      } else if (fp.timeLeft <= 0) {
        this.scene.remove(fp.rig.group);
        this.fleeingPassengerState = null;
        this.showToast('যাত্রী ভাড়া না দিয়েই পালিয়ে গেছে!', 3.6);
      } else {
        const ux = dx / Math.max(0.1, dist);
        const uz = dz / Math.max(0.1, dist);
        const spd = 7.0;
        fp.x = Math.max(TOWN_BOUNDS.minX + 12, Math.min(TOWN_BOUNDS.maxX - 12, fp.x + ux * spd * dt));
        fp.z = Math.max(TOWN_BOUNDS.minZ + 12, Math.min(TOWN_BOUNDS.maxZ - 12, fp.z + uz * spd * dt));
        fp.rig.group.position.set(fp.x, 0.14, fp.z);
        fp.rig.group.rotation.y = Math.atan2(ux, uz);
        const sw = Math.sin(this.elapsed * 13.5) * 0.78;
        fp.rig.leftLeg.rotation.x = sw;
        fp.rig.rightLeg.rotation.x = -sw;
        fp.rig.leftArm.rotation.x = -sw * 0.85;
        fp.rig.rightArm.rotation.x = sw * 0.85;
        const sign = fp.rig.group.getObjectByName('floatingSign');
        if (sign) sign.lookAt(this.camera.position);
      }
    }

    // Update Angry Crowd Chase after too many pedestrian hits
    if (this.crowdChasers.length > 0) {
      let nearest = Infinity;
      let caught = false;
      for (const ch of this.crowdChasers) {
        const dx = this.pos.x - ch.x;
        const dz = this.pos.z - ch.z;
        const dist = Math.hypot(dx, dz);
        if (dist < nearest) nearest = dist;
        if (dist < 2.25 && absSpd < 7.5) {
          caught = true;
          break;
        }
        const ux = dx / Math.max(0.1, dist);
        const uz = dz / Math.max(0.1, dist);
        ch.x += ux * ch.speedMs * dt;
        ch.z += uz * ch.speedMs * dt;
        ch.rig.group.position.set(ch.x, 0.14, ch.z);
        ch.rig.group.rotation.y = Math.atan2(ux, uz);
        const sw = Math.sin(this.elapsed * 12 + ch.phase) * 0.72;
        ch.rig.leftLeg.rotation.x = sw;
        ch.rig.rightLeg.rotation.x = -sw;
        ch.rig.leftArm.rotation.x = -1.25 + sw * 0.2;
        ch.rig.rightArm.rotation.x = -1.25 - sw * 0.2;
      }
      if (caught) {
        this.clearCrowdChase();
        this.applyFine(80, 'লোকজন ধরে ফেলেছে! জরিমানা ৳৮০');
      } else if (nearest > 44) {
        this.crowdEscapeTimer += dt;
        if (this.crowdEscapeTimer > 4.2) {
          this.clearCrowdChase();
          this.showToast('লোকজন আর তাড়া করছে না, বেঁচে গেছেন!', 3.0);
        }
      } else {
        this.crowdEscapeTimer = 0;
      }
    }

    // Update Broken Towable Vehicles (blink hazard, smoke puff, attach tow rope & deliver to garage for ৳100!)
    const blinkOn = Math.sin(this.elapsed * 7.5) > 0;
    for (let i = 0; i < this.brokenVehicles.length; i++) {
      const bv = this.brokenVehicles[i];
      bv.hazardMats.forEach((m) => (m.emissiveIntensity = blinkOn ? 2.4 : 0.15));
      bv.smokeMesh.position.y = 1.6 + ((this.elapsed * 0.9 + i * 0.4) % 1.0) * 1.1;
      bv.smokeMesh.scale.setScalar(0.85 + ((this.elapsed * 0.9 + i * 0.4) % 1.0) * 0.65);
      const sign = bv.group.getObjectByName('floatingSign');
      if (sign) sign.lookAt(this.camera.position);

      if (bv.active && !this.towingState && absSpd < 5.8 && Math.hypot(this.pos.x - bv.x, this.pos.z - bv.z) < 8.5) {
        const farSpots = this.chargingSpots.filter((cs) => Math.hypot(cs.x - this.pos.x, cs.z - this.pos.z) >= 40);
        const destPool = farSpots.length > 0 ? farSpots : this.chargingSpots;
        const destSpot =
          destPool.reduce(
            (best, cs) =>
              Math.hypot(cs.x - this.pos.x, cs.z - this.pos.z) < Math.hypot(best.x - this.pos.x, best.z - this.pos.z) ? cs : best,
            destPool[0] || { name: 'গ্যারেজ', x: 0, z: 0 },
          );
        const beacon = buildDropoffBeacon();
        beacon.position.set(destSpot.x, 0, destSpot.z);
        this.scene.add(beacon);
        const ropeGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(this.pos.x, 0.55, this.pos.z),
          new THREE.Vector3(bv.x, 0.55, bv.z),
        ]);
        const ropeLine = new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: 0xfacc15 }));
        this.scene.add(ropeLine);
        bv.active = false;
        this.towingState = {
          vehicleIdx: i,
          destName: destSpot.name,
          destX: destSpot.x,
          destZ: destSpot.z,
          beacon,
          ropeLine,
        };
        this.playBellSound();
        this.showToast(`অচল গাড়ি বাঁধা হয়েছে! টেনে ${destSpot.name}-এ দিন (৳১০০)`, 4.5);
      }
    }

    if (this.towingState) {
      const ts = this.towingState;
      const bv = this.brokenVehicles[ts.vehicleIdx];
      const rearX = this.pos.x - fx * 4.4;
      const rearZ = this.pos.z - fz * 4.4;
      bv.x += (rearX - bv.x) * (1 - Math.exp(-5.0 * dt));
      bv.z += (rearZ - bv.z) * (1 - Math.exp(-5.0 * dt));
      bv.group.position.set(bv.x, 0.12, bv.z);
      bv.group.rotation.y = Math.atan2(this.pos.x - bv.x, this.pos.z - bv.z);

      const ropeAttr = ts.ropeLine.geometry.attributes.position as THREE.BufferAttribute;
      ropeAttr.setXYZ(0, this.pos.x - fx * 1.1, 0.55, this.pos.z - fz * 1.1);
      ropeAttr.setXYZ(1, bv.x, 0.55, bv.z);
      ropeAttr.needsUpdate = true;

      const ds = ts.beacon.getObjectByName('dropSign');
      if (ds) ds.lookAt(this.camera.position);

      if (Math.hypot(this.pos.x - ts.destX, this.pos.z - ts.destZ) < 15.5) {
        this.scene.remove(ts.beacon);
        this.scene.remove(ts.ropeLine);
        ts.ropeLine.geometry.dispose();
        const nextSpot = this.findSafeRoadSpot(this.pos.x, this.pos.z);
        bv.x = nextSpot.x;
        bv.z = nextSpot.z;
        bv.group.position.set(bv.x, 0.12, bv.z);
        bv.group.rotation.y = nextSpot.heading;
        bv.active = true;
        this.towingState = null;

        const towPay = this.networkMode === 'online' ? 130 : 100;
        this.todayCash += towPay;
        this.custom = {
          ...this.custom,
          cash: this.custom.cash + towPay,
          totalEarnings: this.custom.totalEarnings + towPay,
        };
        this.onCustomSave(this.custom);
        this.recordGoalProgress('earnings', towPay);
        this.recordGoalProgress('action', 1);
        this.playCashChime();
        this.showToast(`অচল গাড়ি গ্যারেজে পৌঁছেছে! +৳${towPay}`, 4.6);
      }
    }

    // 3 selectable camera modes: 'chase' (classic behind), 'cockpit' (driver handlebar view), 'wide' (elevated overview)!
    const speedRatio = Math.min(1, absSpd / 20);
    const boostFov = boostActive ? 4.5 : 0;
    const targetFov = this.cameraMode === 'cockpit' ? 72 + boostFov : this.cameraMode === 'wide' ? 60 : 62 + speedRatio * 10 + boostFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-6 * dt));
      this.camera.updateProjectionMatrix();
    }

    let desiredCam: THREE.Vector3;
    let desiredLook: THREE.Vector3;
    if (this.cameraMode === 'cockpit') {
      desiredCam = new THREE.Vector3(this.pos.x + fx * 0.65, this.pos.y + 1.92, this.pos.z + fz * 0.65);
      desiredLook = new THREE.Vector3(this.pos.x + fx * 18.0, this.pos.y + 1.38, this.pos.z + fz * 18.0);
    } else if (this.cameraMode === 'wide') {
      desiredCam = new THREE.Vector3(this.pos.x - fx * 13.5, this.pos.y + 9.2, this.pos.z - fz * 13.5);
      desiredLook = new THREE.Vector3(this.pos.x + fx * 9.0, this.pos.y + 1.2, this.pos.z + fz * 9.0);
    } else {
      const camBack = 6.9 + speedRatio * 0.85;
      desiredCam = new THREE.Vector3(this.pos.x - fx * camBack, this.pos.y + 3.9, this.pos.z - fz * camBack);
      desiredLook = new THREE.Vector3(this.pos.x + fx * 10.5, this.pos.y + 1.55, this.pos.z + fz * 10.5);
    }

    const camSmooth = 1 - Math.exp(-(this.cameraMode === 'cockpit' ? 18 : 10.5) * dt);
    this.camPos.lerp(desiredCam, camSmooth);
    this.camLook.lerp(desiredLook, camSmooth);
    const camShake = this.bumpShakeTimer > 0 ? Math.sin(this.elapsed * 55) * 0.14 * (this.bumpShakeTimer / 0.48) : 0;
    this.camera.position.set(this.camPos.x, this.camPos.y + camShake, this.camPos.z);
    this.camera.lookAt(this.camLook);

    this.sunLight.position.set(this.pos.x + 110, 165, this.pos.z + 80);
    this.sunLight.target.position.copy(this.pos);

    // Distance-cull distant buildings, signs, stalls, & update nearest 3 night lamp PointLights every 6 frames
    this.cullTick = (this.cullTick + 1) % 6;
    if (this.cullTick === 0) {
      this.updateNearbyLampLights();
      const px = this.pos.x;
      const pz = this.pos.z;
      for (let i = 0; i < this.cullables.length; i++) {
        const c = this.cullables[i];
        const dx = c.x - px;
        const dz = c.z - pz;
        c.obj.visible = dx * dx + dz * dz < c.maxDistSq;
      }
      for (let i = 0; i < this.waitingSlots.length; i++) {
        const ws = this.waitingSlots[i];
        const dx = ws.mesh.position.x - px;
        const dz = ws.mesh.position.z - pz;
        ws.mesh.visible = dx * dx + dz * dz < 145 * 145;
      }
    }

    // Interpolate online remote rickshaws & sync player state over WebSocket
    if (this.networkMode === 'online') {
      const lerpAlpha = Math.min(1, dt * 8);
      for (const actor of this.remoteRickshaws.values()) {
        actor.rig.group.position.x += (actor.targetX - actor.rig.group.position.x) * lerpAlpha;
        actor.rig.group.position.z += (actor.targetZ - actor.rig.group.position.z) * lerpAlpha;
        let dh = actor.targetHeading - actor.rig.group.rotation.y;
        while (dh > Math.PI) dh -= Math.PI * 2;
        while (dh < -Math.PI) dh += Math.PI * 2;
        actor.rig.group.rotation.y += dh * lerpAlpha;
        const tag = actor.rig.group.getObjectByName('remoteTag');
        if (tag) tag.lookAt(this.camera.position);
      }
      this.wsSendTimer += dt;
      this.sendPlayerState(false);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.emitHud();
    }
  };

  private emitHud(): void {
    const nearChg = this.findNearestChargingSpot();
    const nearCharging = nearChg?.name ?? null;

    let nearestWaiting: RickshawHudSnapshot['nearestWaiting'] = null;
    let bestD = Infinity;
    for (const ws of this.waitingSlots) {
      const d = Math.hypot(this.pos.x - ws.mesh.position.x, this.pos.z - ws.mesh.position.z);
      if (d < bestD) {
        bestD = d;
        nearestWaiting = { name: ws.stop.name, distM: Math.round(d) };
      }
    }

    const absNearChg = this.findAbsoluteNearestChargingSpot();
    const lowBatteryAlert =
      this.batteryPct <= 20 && !this.activePoleCharge && absNearChg
        ? { pct: Math.round(this.batteryPct), nearestName: absNearChg.name, distM: absNearChg.distM }
        : null;

    this.onHud({
      speedKmh: Math.round(Math.abs(this.speed * 3.6)),
      batteryPct: Math.round(this.batteryPct),
      cash: Math.round(this.custom.cash),
      todayCash: Math.round(this.todayCash),
      health: Math.round(this.custom.health),
      wrecked: this.wreckedTimer > 0 || this.custom.health <= 45,
      tripsCompleted: this.tripsCompleted,
      currentRoadName: this.getCurrentRoadName(),
      nearChargingName: nearCharging,
      nearChargingPoint: nearChg ? { name: nearChg.name, price: 50 } : null,
      lowBatteryAlert,
      canChargeHere: Boolean(nearChg && Math.abs(this.speed) < 1.6),
      charging: this.activePoleCharge,
      headlightsOn: this.headlightsOn,
      cameraMode: this.cameraMode,
      weatherPreset: this.weatherPreset,
      weatherLabel: WEATHER_CONFIGS[this.weatherPreset].label,
      weatherAutoMode: this.weatherAutoMode,
      carrying: this.activeMission
        ? {
            destName: this.activeMission.dest.name,
            fare: this.activeMission.fare,
            distM: Math.round(Math.hypot(this.pos.x - this.activeMission.dropSpot.x, this.pos.z - this.activeMission.dropSpot.z)),
            destX: this.activeMission.dropSpot.x,
            destZ: this.activeMission.dropSpot.z,
            count: this.activeMission.count,
          }
        : null,
      nearestWaiting,
      waitingPoints: this.waitingSlots.map((w) => ({ x: w.mesh.position.x, z: w.mesh.position.z })),
      chargingPoles: this.chargingSpots.map((c) => ({ x: c.x, z: c.z })),
      towSpots: this.brokenVehicles.filter((b) => b.active).map((b) => ({ x: b.x, z: b.z })),
      trafficDots: this.aiVehicles.map((v) => ({ x: v.group.position.x, z: v.group.position.z, kind: v.kind })),
      playerX: this.pos.x,
      playerZ: this.pos.z,
      playerHeading: this.heading,
      toastText: this.toastTimer > 0 ? this.toastText : '',
      passengerBubble: this.bubbleTimer > 0 ? this.passengerBubble : '',
      reverseWarning: this.reverseWarning,
      wrongWay: this.wrongWay,
      boostActive: Boolean(this.inputs.boost && this.batteryPct > 0.5 && !this.stuckInPothole),
      stuckInPothole: this.stuckInPothole,
      potholeProgress: Math.round(this.potholeProgress),
      kalaRaju: this.kalaRajuState
        ? {
            phase: this.kalaRajuState.phase,
            stolenAmount: this.kalaRajuState.stolenAmount,
            distM: Math.round(Math.hypot(this.pos.x - this.kalaRajuState.x, this.pos.z - this.kalaRajuState.z)),
            timeLeft: Math.ceil(this.kalaRajuState.timeLeft),
            x: this.kalaRajuState.x,
            z: this.kalaRajuState.z,
            heading: this.kalaRajuState.bikeHeading,
          }
        : null,
      slapBurst: this.slapBurstTimer > 0,
      fleeingPassenger: this.fleeingPassengerState
        ? {
            fare: this.fleeingPassengerState.fare,
            distM: Math.round(Math.hypot(this.pos.x - this.fleeingPassengerState.x, this.pos.z - this.fleeingPassengerState.z)),
            timeLeft: Math.ceil(this.fleeingPassengerState.timeLeft),
            x: this.fleeingPassengerState.x,
            z: this.fleeingPassengerState.z,
          }
        : null,
      crowdChase:
        this.crowdChasers.length > 0
          ? {
              count: this.crowdChasers.length,
              nearestDistM: Math.round(
                Math.min(...this.crowdChasers.map((c) => Math.hypot(this.pos.x - c.x, this.pos.z - c.z))),
              ),
            }
          : null,
      towing: this.towingState
        ? {
            targetName: this.towingState.destName,
            distM: Math.round(Math.hypot(this.pos.x - this.towingState.destX, this.pos.z - this.towingState.destZ)),
            destX: this.towingState.destX,
            destZ: this.towingState.destZ,
          }
        : null,
      dailyGoals: getDailyGoalItems(this.dailyGoals),
      redFlash: this.redFlashTimer > 0,
      isNight: this.weatherPreset === 'night',
      isRain: this.weatherPreset === 'rain',
      networkMode: this.networkMode,
      onlinePlayers: this.remoteRickshaws.size + 1,
      wsConnected: this.wsConnected,
      remoteDots: Array.from(this.remoteRickshaws.values()).map((r) => ({
        x: r.rig.group.position.x,
        z: r.rig.group.position.z,
        name: r.name,
      })),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.wsReconnectTimer);
    this.ws?.close();
    window.removeEventListener('resize', this.onResize);
    this.skyMat.map?.dispose();
    this.posterTextures.forEach((t) => t.dispose());
    this.posterMaterials.forEach((m) => m.dispose());
    this.billboardTextures.forEach((t) => t.dispose());
    this.billboardMaterials.forEach((m) => m.dispose());
    this.vendorTagTextures.forEach((t) => t.dispose());
    this.vendorTagMaterials.forEach((m) => m.dispose());
    this.renderer.dispose();
    try {
      this.motorOsc?.stop();
      this.motorSubOsc?.stop();
      this.motorOsc?.disconnect();
      this.motorSubOsc?.disconnect();
      this.motorFilter?.disconnect();
      this.motorGain?.disconnect();
    } catch {
      // ignore cleanup
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}
