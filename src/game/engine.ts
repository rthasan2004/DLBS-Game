import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getApiUrl, getWsUrl } from '../utils/backendUrl';
import { DLBSAudioEngine } from './audio';
import {
  getConductorStopCallout,
  getDropoffCallout,
  type ConductorCalloutId,
} from './conductorVoice';
import {
  ALL_STOPS,
  BRANCH_UNITS_PER_KM,
  BRANCH_WAYPOINTS,
  BRIDGES,
  BUS_TIERS,
  CARRIAGEWAY_OFFSET,
  CORRIDOR_SCALE,
  GULISTAN_PT,
  JAM_ZONES,
  LANDMARKS,
  OVERBRIDGES,
  PUMPS,
  ROAD_HALF_WIDTH,
  SHARED_END_KM,
  SHARED_UNITS_PER_KM,
  SHARED_WAYPOINTS,
  TOTAL_CORRIDOR_KM,
  TRAFFIC_SIGNALS,
  WASH_POINTS,
  WORLD_SCALE_PER_KM,
  formatBstTime,
  getActiveStopsForRoute,
  getBstNow,
  isStudentHours,
  pickBusCompanyForKm,
} from './data';
import {
  attachCustomBusStopModel,
  buildBusModel,
  buildCustomPlayerBusRigFromProto,
  buildLandmarkModel,
  buildOverbridgeModel,
  buildPassengerModel,
  buildPumpModel,
  buildTrafficSignalAndPolice,
  buildTrafficVehicle,
  buildWashModel,
  getResolvedCustomBusGlbPrototype,
  getResolvedCustomBusStopGlb,
  loadCustomPlayerBusRig,
  preloadCustomBusGlbs,
  preloadCustomBusStopGlb,
  preloadCustomCarGlb,
  preloadCustomTruckGlb,
  preloadRedMotorcycleGlb,
  syncSeatedPassengersOnRig,
  type BusMeshRig,
  type PassengerAnimRefs,
} from './models';
import {
  buildBusCorridorScenery,
  getSideRoadPlacements,
  type BuildingOBB,
  type SceneryChunk,
} from './busScenery';
import { createAsphaltTexture, createBusTextureSet, createGrassTerrainTexture, createSignTexture } from './textures';
import type {
  AutoGear,
  BoardedPassenger,
  CameraMode,
  ControlInputState,
  DhakaRouteId,
  HornUpgrade,
  HudSnapshot,
  IndicatorState,
  PlayNetworkMode,
  PlayerSaveState,
  PoliceCase,
  PumpDef,
  RemotePlayerState,
  StopDef,
  TripDirection,
  UniformType,
  VehicleKind,
  WashDef,
  WeatherPreset,
} from './types';

interface CorridorSample {
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3; // cross(tangent, UP) => true RIGHT when facing forward along tangent
}

interface TrafficActor {
  id: number;
  kind: VehicleKind;
  group: THREE.Group;
  wheels: THREE.Object3D[];
  brakeMat: THREE.MeshStandardMaterial;
  km: number;
  direction: TripDirection;
  laneOffset: number; // relative to carriageway center: -2..+2
  targetLaneOffset: number;
  speedMs: number;
  baseSpeedMs: number;
  length: number;
  width: number;
  braking: boolean;
  routeId: DhakaRouteId;
  hornCooldown: number;
  overtaking: boolean;
  overtakeLane: number;
}

interface RuntimeSignal {
  id: string;
  name: string;
  branch: 'shared' | DhakaRouteId;
  km: number;
  offsetSec: number;
  pos: THREE.Vector3;
  redMat: THREE.MeshStandardMaterial;
  yellowMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
  armPivot: THREE.Object3D;
  state: 'red' | 'yellow' | 'green';
  lastFineAt: number;
}

interface SolidObstacle {
  x: number;
  z: number;
  radius: number;
}

interface WaitingCrowd {
  stopId: string;
  sideSign: -1 | 1;
  group: THREE.Group;
  actors: Array<{ mesh: THREE.Group; uniform: UniformType; active: boolean; boardProgress: number }>;
  km: number;
}

interface WalkingPassenger {
  mesh: THREE.Group;
  mode: 'board' | 'alight';
  start: THREE.Vector3;
  end: THREE.Vector3;
  progress: number;
  duration: number;
  phase: number;
  uniform: UniformType;
  stop: StopDef;
  crowdActor?: WaitingCrowd['actors'][number];
}

interface RemoteBusActor {
  id: string;
  rig: BusMeshRig;
  targetPos: THREE.Vector3;
  targetHeading: number;
  busName: string;
  tier: number;
  lastUpdated: number;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

function getBridgeElevation(km: number, routeId: DhakaRouteId): number {
  let y = 0;
  for (const b of BRIDGES) {
    if (b.branch !== 'shared' && b.branch !== routeId) continue;
    if (km >= b.kmStart && km <= b.kmEnd) {
      const t = (km - b.kmStart) / Math.max(0.01, b.kmEnd - b.kmStart);
      const arch = Math.sin(t * Math.PI);
      y = Math.max(y, arch * b.height);
    }
  }
  return y;
}

function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export class DLBSEngine {
  private container: HTMLElement;
  private onHud: (snap: HudSnapshot) => void;
  private onSave: (save: PlayerSaveState) => void;
  private audio = new DLBSAudioEngine();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private maxAniso = 1;
  private disposed = false;
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;

  // Splines
  private sharedCurve!: THREE.CatmullRomCurve3;
  private branchCurves!: Record<DhakaRouteId, THREE.CatmullRomCurve3>;
  private roadSamplesShared: CorridorSample[] = [];
  private routeId: DhakaRouteId = 'farmgate_shahbagh';
  private activeStops: StopDef[] = [];

  // Lighting & Sky
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private fog!: THREE.FogExp2;
  private roadMaterials: THREE.MeshStandardMaterial[] = [];
  private medianLampHeadMat!: THREE.MeshStandardMaterial;
  private garageStudioGroup = new THREE.Group();
  private garageKeyLight!: THREE.DirectionalLight;
  private garageFillLight!: THREE.DirectionalLight;
  private trafficSignals: RuntimeSignal[] = [];
  private solidObstacles: SolidObstacle[] = [];
  private sceneryBuildingOBBs: BuildingOBB[] = [];
  private sceneryGlowMats: THREE.MeshStandardMaterial[] = [];
  private sceneryDisposableGeos: THREE.BufferGeometry[] = [];
  private sceneryDisposableMats: THREE.Material[] = [];
  private sceneryDisposableTextures: THREE.Texture[] = [];
  private sceneryCullChunks: SceneryChunk[] = [];
  private lastCullPos = new THREE.Vector3(Infinity, 0, Infinity);
  private sideRoadCenters: Array<{ x: number; z: number; radius: number }> = [];

  // Player state
  private save: PlayerSaveState;
  private playerRig!: BusMeshRig;
  private playerRigVersion = 0;
  private playerPos = new THREE.Vector3();
  private playerHeading = 0; // radians, 0 => +Z
  private playerSpeedMs = 0;
  private playerSteer = 0;
  private currentKm = 0;
  private direction: TripDirection = 'outbound';
  private engineOn = true;
  private doorsOpen = false;
  private headlightsMode: 0 | 1 | 2 = 0;
  private wiperMode: 0 | 1 | 2 = 0;
  private indicator: IndicatorState = 'none';
  private indicatorBlinkOn = false;
  private indicatorTimer = 0;
  private cameraMode: CameraMode = 'chase';
  private handbrake = false;
  private autoGear: AutoGear = 'D';
  private manualGear = 1;
  private rpm = 820;
  private distanceTraveledLegKm = 0;
  private lastMudTextureValue = -1;
  private suspensionPitch = 0;
  private suspensionRoll = 0;
  private collisionCooldown = 0;
  private speedViolationCooldown = 0;

  // Game loop / UI state
  private started = false;
  private paused = false;
  private inputs: ControlInputState = { steer: 0, throttle: false, brake: false, handbrake: false };
  private boarded: BoardedPassenger[] = [];
  private fareEarnedTrip = 0;
  private finesLeg = 0;
  private passengersLeg = 0;
  private completedLeg: HudSnapshot['completedLeg'] = null;
  private atStop: StopDef | null = null;
  private lastCalledStopId = '';
  private lastAnnouncedDropStopId = '';
  private alertText = '';
  private alertTimer = 0;
  private boardingTimer = 0;
  private nearPump: PumpDef | null = null;
  private nearWash: WashDef | null = null;
  private canUturnAtGulistan = false;
  private showRouteFork = false;
  private forkChosen = false;
  private fuelLowWarned = false;

  // Live 3D interactive garage showroom camera
  private garageMode = false;
  private garagePreviewTier: 1 | 2 | 3 | 4 | null = null;
  private autoRainWiperLatched = false;
  private garageYaw = 0.72;
  private garagePitch = 0.2;
  private garageTargetYaw = 0.72;
  private garageTargetPitch = 0.2;
  private garageDist = 13.8;
  private garageTargetDist = 13.8;
  private garageFocusMode: 'overview' | 'front' | 'side' | 'wheels' | 'interior' = 'overview';

  // World collections
  private traffic: TrafficActor[] = [];
  private nextTrafficId = 1;
  private crowds: WaitingCrowd[] = [];
  private walkingPassengers: WalkingPassenger[] = [];
  private pumpWorldPos: Array<{ pump: PumpDef; pos: THREE.Vector3 }> = [];
  private washWorldPos: Array<{ wash: WashDef; pos: THREE.Vector3 }> = [];
  private stopWorldPos = new Map<string, THREE.Vector3>();
  private worldGroup = new THREE.Group();
  private weatherGroup = new THREE.Group();
  private rainLines!: THREE.LineSegments;
  private splashPoints!: THREE.Points;
  private dustPoints!: THREE.Points;
  private splashParticles: Particle[] = [];
  private dustParticles: Particle[] = [];
  private isRaining = false;
  private weatherLabel = 'দিন · রৌদ্রোজ্জ্বল';
  private bstNow = getBstNow();
  private bstTimer = 0;

  // Multiplayer WebSocket
  private networkMode: PlayNetworkMode = 'online';
  private ws: WebSocket | null = null;
  private wsConnected = false;
  private myPlayerId = '';
  private remoteBuses = new Map<string, RemoteBusActor>();
  private wsSendTimer = 0;
  private wsReconnectTimer = 0;

  // Live Google Maps traffic state
  private liveTrafficZones: Record<string, 'clear' | 'medium' | 'heavy'> = {};
  private liveTrafficSource: 'live' | 'fallback' = 'fallback';
  private liveTrafficTimer: number | null = null;
  private liveTrafficHalted = false;

  // Reusable scratch vectors (zero GC in loop!)
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();
  private readonly _v3 = new THREE.Vector3();
  private readonly _camTarget = new THREE.Vector3();
  private readonly _camPos = new THREE.Vector3();
  private hudEmitTimer = 0;

  // Pre-bound listeners
  private onResizeBound = () => this.handleResize();
  private onUnlockAudioBound = () => this.audio.ensureInit();
  private onContextLostBound = (e: Event) => {
    e.preventDefault();
  };

  constructor(
    container: HTMLElement,
    initialSave: PlayerSaveState,
    onHud: (snap: HudSnapshot) => void,
    onSave: (save: PlayerSaveState) => void,
    networkMode: PlayNetworkMode = 'online',
  ) {
    this.container = container;
    this.save = { ...initialSave, impounded: false, cases: [] };
    this.onHud = onHud;
    this.onSave = onSave;
    this.networkMode = networkMode;
    this.audio.setOnlineTtsEnabled(networkMode === 'online');
    void this.audio.loadCustomConductorAudios();
    void preloadCustomBusGlbs();
    void preloadCustomTruckGlb();
    void preloadCustomCarGlb();
    void preloadRedMotorcycleGlb();
    void preloadCustomBusStopGlb();

    this.initCurves();
    this.initRenderer();
    this.initScene();
    this.initWeatherParticles();
    this.buildCorridorWorld();
    this.buildPlayerBus();
    this.spawnInitialCrowds();
    this.spawnInitialTraffic();
    this.placePlayerAtStop('dhulivita', 'outbound');
    this.updateWeatherAndLighting(0.016);
    if (this.networkMode === 'online') {
      this.connectMultiplayer();
      void this.fetchLiveTraffic();
    }
    this.liveTrafficTimer = window.setInterval(() => {
      if (this.networkMode === 'online' && !this.liveTrafficHalted) void this.fetchLiveTraffic();
    }, 10 * 60_000);

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('pointerdown', this.onUnlockAudioBound, { passive: true });
    window.addEventListener('touchstart', this.onUnlockAudioBound, { passive: true });
    window.addEventListener('keydown', this.onUnlockAudioBound, { passive: true });
    this.lastTime = performance.now();
    this.scheduleNextFrame();
    this.emitHud();
  }

  public setNetworkMode(mode: PlayNetworkMode): void {
    if (this.networkMode === mode) return;
    this.networkMode = mode;
    this.audio.setOnlineTtsEnabled(mode === 'online');
    if (mode === 'offline') {
      clearTimeout(this.wsReconnectTimer);
      this.ws?.close();
      this.ws = null;
      this.wsConnected = false;
      for (const actor of this.remoteBuses.values()) {
        this.scene.remove(actor.rig.group);
      }
      this.remoteBuses.clear();
      this.liveTrafficZones = {};
      this.liveTrafficSource = 'fallback';
      this.showAlert('অফলাইন সোলো মোড: ২৫% গ্যাস সাশ্রয় চালু');
    } else {
      this.connectMultiplayer();
      void this.fetchLiveTraffic();
      this.showAlert('অনলাইন লাইভ মোড: +৩০% ভাড়া বোনাস ও মাল্টিপ্লেয়ার চালু');
    }
    this.emitHud();
  }

  private initCurves(): void {
    const sharedPts = SHARED_WAYPOINTS.map((p) => new THREE.Vector3(p.x, 0, p.z));
    this.sharedCurve = new THREE.CatmullRomCurve3(sharedPts, false, 'centripetal', 0.5);

    this.branchCurves = {
      bijoy_sarani: new THREE.CatmullRomCurve3(
        BRANCH_WAYPOINTS.bijoy_sarani.map((p) => new THREE.Vector3(p.x, 0, p.z)),
        false,
        'centripetal',
        0.5,
      ),
      farmgate_shahbagh: new THREE.CatmullRomCurve3(
        BRANCH_WAYPOINTS.farmgate_shahbagh.map((p) => new THREE.Vector3(p.x, 0, p.z)),
        false,
        'centripetal',
        0.5,
      ),
      minto_kakrail: new THREE.CatmullRomCurve3(
        BRANCH_WAYPOINTS.minto_kakrail.map((p) => new THREE.Vector3(p.x, 0, p.z)),
        false,
        'centripetal',
        0.5,
      ),
    };

    this.activeStops = getActiveStopsForRoute(this.routeId);
    for (let i = 0; i <= 160; i++) {
      const km = (i / 160) * SHARED_END_KM;
      this.roadSamplesShared.push(this.sampleCorridor(km, this.routeId));
    }
  }

  private sampleCorridor(km: number, routeId: DhakaRouteId): CorridorSample {
    const clamped = Math.max(0, Math.min(TOTAL_CORRIDOR_KM, km));
    let curve: THREE.CatmullRomCurve3;
    let u: number;
    if (clamped <= SHARED_END_KM) {
      curve = this.sharedCurve;
      u = Math.max(0, Math.min(1, clamped / SHARED_END_KM));
    } else {
      curve = this.branchCurves[routeId];
      u = Math.max(0, Math.min(1, (clamped - SHARED_END_KM) / (TOTAL_CORRIDOR_KM - SHARED_END_KM)));
    }
    const pos = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).setY(0).normalize();
    pos.y = getBridgeElevation(clamped, routeId);
    // cross(tangent, UP) => true RIGHT vector in Y-up right-handed space
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    return { pos, tangent, right };
  }

  private findClosestKm(x: number, z: number): { km: number; dist: number; signedRight: number; tangent: THREE.Vector3; routeId: DhakaRouteId } {
    // Dynamically test ALL 3 Dhaka branches past Asad Gate so player seamlessly drives onto any visible road!
    const candidates: DhakaRouteId[] =
      this.currentKm >= 31.35
        ? ['bijoy_sarani', 'farmgate_shahbagh', 'minto_kakrail']
        : [this.routeId];

    let bestKm = this.currentKm;
    let bestRoute: DhakaRouteId = this.routeId;
    let bestDistSq = Infinity;
    const minKm = Math.max(0, this.currentKm - 2.4);
    const maxKm = Math.min(TOTAL_CORRIDOR_KM, this.currentKm + 2.4);

    for (const rid of candidates) {
      for (let km = minKm; km <= maxKm; km += 0.14) {
        const s = this.sampleCorridor(km, rid);
        const dx = x - s.pos.x;
        const dz = z - s.pos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestKm = km;
          bestRoute = rid;
        }
      }
    }
    for (let km = Math.max(0, bestKm - 0.18); km <= Math.min(TOTAL_CORRIDOR_KM, bestKm + 0.18); km += 0.025) {
      const s = this.sampleCorridor(km, bestRoute);
      const dx = x - s.pos.x;
      const dz = z - s.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestKm = km;
      }
    }
    const best = this.sampleCorridor(bestKm, bestRoute);
    const dx = x - best.pos.x;
    const dz = z - best.pos.z;
    const signedRight = dx * best.right.x + dz * best.right.z;
    return { km: bestKm, dist: Math.sqrt(bestDistSq), signedRight, tangent: best.tangent, routeId: bestRoute };
  }

  private initRenderer(): void {
    const tempCanvas = document.createElement('canvas');
    const gl = tempCanvas.getContext('webgl2') || tempCanvas.getContext('webgl');
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const name = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        if (/SwiftShader|llvmpipe|Software|Mesa/i.test(name)) {
          this.isSoftwareGl = true;
        }
      }
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1.0 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    this.maxAniso = this.isSoftwareGl ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.container.appendChild(this.renderer.domElement);
  }

  private initScene(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bc4e2);
    this.fog = new THREE.FogExp2(0x9bc4e2, 0.00145);
    this.scene.fog = this.fog;

    const aspect = (this.container.clientWidth || window.innerWidth) / Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.25, 620);

    // RoomEnvironment reflections (works crisp on all GPUs)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environmentIntensity = 0.72;
    roomEnv.dispose();
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b4d32, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff6e0, 1.55);
    this.sunLight.position.set(120, 180, 90);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 420;
      const s = 90;
      this.sunLight.shadow.camera.left = -s;
      this.sunLight.shadow.camera.right = s;
      this.sunLight.shadow.camera.top = s;
      this.sunLight.shadow.camera.bottom = -s;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.scene.add(this.worldGroup);
    this.scene.add(this.weatherGroup);

    // Clean, illuminated BSBD-style 3D Garage Showroom Studio (hides world & fog while customizing!)
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(18, 18, 0.3, 48),
      new THREE.MeshStandardMaterial({ color: 0x1e2631, roughness: 0.28, metalness: 0.45 }),
    );
    floor.position.y = -0.16;
    floor.receiveShadow = true;
    this.garageStudioGroup.add(floor);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(8.2, 8.65, 48),
      new THREE.MeshBasicMaterial({ color: 0xdce84f, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    this.garageStudioGroup.add(ring);

    const outerWall = new THREE.Mesh(
      new THREE.CylinderGeometry(24, 24, 16, 36, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.85, side: THREE.BackSide }),
    );
    outerWall.position.y = 7.8;
    this.garageStudioGroup.add(outerWall);

    // Glowing overhead showroom softbox strips
    for (const sz of [-4.5, 0, 4.5]) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(10, 0.14, 0.7),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
      );
      strip.position.set(0, 7.6, sz);
      this.garageStudioGroup.add(strip);
    }

    this.garageKeyLight = new THREE.DirectionalLight(0xffffff, 1.05);
    this.garageKeyLight.position.set(12, 10, 2);
    this.garageKeyLight.target.position.set(0, 1.5, 0);
    this.garageStudioGroup.add(this.garageKeyLight);
    this.garageStudioGroup.add(this.garageKeyLight.target);

    this.garageFillLight = new THREE.DirectionalLight(0xffffff, 1.05);
    this.garageFillLight.position.set(-12, 10, 2);
    this.garageFillLight.target.position.set(0, 1.5, 0);
    this.garageStudioGroup.add(this.garageFillLight);
    this.garageStudioGroup.add(this.garageFillLight.target);

    this.garageStudioGroup.visible = false;
    this.scene.add(this.garageStudioGroup);
  }

  private buildRoadRibbon(
    curve: THREE.CatmullRomCurve3,
    kmStart: number,
    kmEnd: number,
    segments: number,
    halfWidth: number,
    routeIdForHeight: DhakaRouteId,
    mat: THREE.MeshStandardMaterial,
  ): THREE.Mesh {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const totalLen = Math.max(10, (kmEnd - kmStart) * WORLD_SCALE_PER_KM);
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const km = kmStart + u * (kmEnd - kmStart);
      const pt = curve.getPointAt(u);
      const tan = curve.getTangentAt(u).setY(0).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const y = getBridgeElevation(km, routeIdForHeight) + 0.04;

      const lx = pt.x - right.x * halfWidth;
      const lz = pt.z - right.z * halfWidth;
      const rx = pt.x + right.x * halfWidth;
      const rz = pt.z + right.z * halfWidth;

      positions.push(lx, y, lz, rx, y, rz);
      const v = (u * totalLen) / 26;
      uvs.push(0, v, 1, v);

      if (i < segments) {
        const idx = i * 2;
        indices.push(idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  private buildCorridorWorld(): void {
    // Expansive lush Bengal green terrain plane beneath the 40 km corridor (scaled 4.2x)
    const grassTex = createGrassTerrainTexture(this.maxAniso);
    grassTex.repeat.set(grassTex.repeat.x * CORRIDOR_SCALE, grassTex.repeat.y * CORRIDOR_SCALE);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(7800 * CORRIDOR_SCALE, 5600 * CORRIDOR_SCALE),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94, metalness: 0.02 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(2200 * CORRIDOR_SCALE, -0.15, 1600 * CORRIDOR_SCALE);
    ground.receiveShadow = true;
    this.worldGroup.add(ground);

    const asphaltTexShared = createAsphaltTexture(this.maxAniso, 1);
    const asphaltMatShared = new THREE.MeshStandardMaterial({ map: asphaltTexShared, roughness: 0.82, metalness: 0.08 });
    this.roadMaterials.push(asphaltMatShared);

    // Main shared N5 corridor (Dhulivita -> Asad Gate)
    this.worldGroup.add(
      this.buildRoadRibbon(this.sharedCurve, 0, SHARED_END_KM, 560, ROAD_HALF_WIDTH, 'farmgate_shahbagh', asphaltMatShared),
    );

    // Visual-only 4-lane highway extension behind Dhulivita (km = 0) so grass never cuts off behind the start stop
    {
      const startPt = this.sharedCurve.getPointAt(0);
      const startTan = this.sharedCurve.getTangentAt(0).setY(0).normalize();
      const startRight = new THREE.Vector3(-startTan.z, 0, startTan.x).normalize();
      const backLen = 400;
      const backSegs = 16;
      const backPos: number[] = [];
      const backUvs: number[] = [];
      const backIdx: number[] = [];
      for (let i = 0; i <= backSegs; i++) {
        const u = i / backSegs;
        const dist = (1 - u) * backLen;
        const px = startPt.x - startTan.x * dist;
        const pz = startPt.z - startTan.z * dist;
        const py = 0.04;
        backPos.push(
          px - startRight.x * ROAD_HALF_WIDTH,
          py,
          pz - startRight.z * ROAD_HALF_WIDTH,
          px + startRight.x * ROAD_HALF_WIDTH,
          py,
          pz + startRight.z * ROAD_HALF_WIDTH,
        );
        const v = (u * backLen) / 26;
        backUvs.push(0, v, 1, v);
        if (i < backSegs) {
          const idx = i * 2;
          backIdx.push(idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2);
        }
      }
      const backGeo = new THREE.BufferGeometry();
      backGeo.setAttribute('position', new THREE.Float32BufferAttribute(backPos, 3));
      backGeo.setAttribute('uv', new THREE.Float32BufferAttribute(backUvs, 2));
      backGeo.setIndex(backIdx);
      backGeo.computeVertexNormals();
      const backRoad = new THREE.Mesh(backGeo, asphaltMatShared);
      backRoad.receiveShadow = true;
      this.worldGroup.add(backRoad);

      // Decorative median dividers & lamps behind Dhulivita (1.2x widened)
      const backDivGeo = new THREE.BoxGeometry(1.08, 0.42, 4.5);
      const backDivMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.85 });
      const backYaw = Math.atan2(startTan.x, startTan.z);
      for (let d = 18; d < backLen - 16; d += 12) {
        const div = new THREE.Mesh(backDivGeo, backDivMat);
        div.position.set(startPt.x - startTan.x * d, 0.2, startPt.z - startTan.z * d);
        div.rotation.y = backYaw;
        this.worldGroup.add(div);
      }
      const backLampPoleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
      for (let d = 32; d < backLen - 20; d += 44) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 7.6, 6), backLampPoleMat);
        pole.position.set(startPt.x - startTan.x * d, 3.8, startPt.z - startTan.z * d);
        this.worldGroup.add(pole);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.14, 0.18), backLampPoleMat);
        arm.position.set(startPt.x - startTan.x * d, 7.55, startPt.z - startTan.z * d);
        arm.rotation.y = backYaw;
        this.worldGroup.add(arm);
      }
    }

    // All 3 Dhaka city branches visible in 3D from Asad Gate!
    (['bijoy_sarani', 'farmgate_shahbagh', 'minto_kakrail'] as DhakaRouteId[]).forEach((bid) => {
      const mat = new THREE.MeshStandardMaterial({ map: asphaltTexShared, roughness: 0.8, metalness: 0.08 });
      this.roadMaterials.push(mat);
      this.worldGroup.add(
        this.buildRoadRibbon(this.branchCurves[bid], SHARED_END_KM, TOTAL_CORRIDOR_KM, 140, ROAD_HALF_WIDTH, bid, mat),
      );
    });

    // Wide Gulistan U-Turn Loop Plaza (1.2x widened for smooth turnaround!)
    const gPlaza = new THREE.Mesh(
      new THREE.CylinderGeometry(57.6, 60, 0.14, 40),
      asphaltMatShared,
    );
    gPlaza.position.set(GULISTAN_PT.x, -0.01, GULISTAN_PT.z);
    gPlaza.receiveShadow = true;
    this.worldGroup.add(gPlaza);

    const uTurnIsland = new THREE.Mesh(
      new THREE.CylinderGeometry(9.0, 9.8, 0.45, 24),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.88 }),
    );
    uTurnIsland.position.set(GULISTAN_PT.x, 0.22, GULISTAN_PT.z);
    this.worldGroup.add(uTurnIsland);

    const uSignTex = createSignTexture('গুলিস্তান U-TURN', 'ডান পাশ দিয়ে ঢুলিভিটা ফিরুন', '#5b21b6', '#ffffff', this.maxAniso, '#facc15');
    const uSignMat = new THREE.MeshBasicMaterial({ map: uSignTex, side: THREE.FrontSide });
    const uSignF = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 3.2), uSignMat);
    uSignF.position.set(GULISTAN_PT.x, 4.4, GULISTAN_PT.z + 0.12);
    const uSignB = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 3.2), uSignMat);
    uSignB.position.set(GULISTAN_PT.x, 4.4, GULISTAN_PT.z - 0.12);
    uSignB.rotation.y = Math.PI;
    this.worldGroup.add(uSignF, uSignB);

    // Center raised median divider blocks (chunk-instanced for fast performance & distance culling)
    const dividerGeo = new THREE.BoxGeometry(1.08, 0.42, 4.5);
    const dividerMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.85 });
    const dividerMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    const addDividers = (kmStart: number, kmEnd: number, stepKm: number, rid: DhakaRouteId) => {
      for (let km = kmStart; km < kmEnd; km += stepKm) {
        // Leave opening near Gulistan U-turn & Asad Gate fork
        if (km > 39.88 || (km > 31.92 && km < 32.06)) continue;
        const s = this.sampleCorridor(km, rid);
        dummy.position.set(s.pos.x, s.pos.y + 0.2, s.pos.z);
        dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
        dummy.updateMatrix();
        dividerMatrices.push(dummy.matrix.clone());
      }
    };
    addDividers(0.05, SHARED_END_KM, 0.024, 'farmgate_shahbagh');
    addDividers(SHARED_END_KM + 0.05, TOTAL_CORRIDOR_KM - 0.05, 0.032, 'bijoy_sarani');
    addDividers(SHARED_END_KM + 0.05, TOTAL_CORRIDOR_KM - 0.05, 0.032, 'farmgate_shahbagh');
    addDividers(SHARED_END_KM + 0.05, TOTAL_CORRIDOR_KM - 0.05, 0.032, 'minto_kakrail');

    // Real 3D River Bridges: anchored piers, box girder deck, parapet railings & grand Bengali arch signs!
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x0e6b80, roughness: 0.16, metalness: 0.38 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4, metalness: 0.5 });
    const pierMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 });
    const archMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.42, metalness: 0.35 });

    for (const b of BRIDGES) {
      const rid: DhakaRouteId = b.branch === 'shared' ? 'farmgate_shahbagh' : b.branch;
      const midKm = (b.kmStart + b.kmEnd) * 0.5;
      const mid = this.sampleCorridor(midKm, rid);
      const riverLen = (b.kmEnd - b.kmStart) * WORLD_SCALE_PER_KM * 0.78;
      const river = new THREE.Mesh(new THREE.PlaneGeometry(240, riverLen), waterMat);
      river.rotation.x = -Math.PI / 2;
      river.rotation.z = -Math.atan2(mid.tangent.x, mid.tangent.z);
      river.position.set(mid.pos.x, -0.02, mid.pos.z);
      this.worldGroup.add(river);

      // Concrete piers & box girder spans under elevated bridge deck
      for (let k = b.kmStart + 0.04; k <= b.kmEnd - 0.04; k += 0.09) {
        const sp = this.sampleCorridor(k, rid);
        const deckH = Math.max(0.8, sp.pos.y);
        const yaw = Math.atan2(sp.tangent.x, sp.tangent.z);

        const girder = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 1.4, 1.35, 11.2), pierMat);
        girder.position.set(sp.pos.x, sp.pos.y - 0.68, sp.pos.z);
        girder.rotation.y = yaw;
        this.worldGroup.add(girder);

        for (const px of [-ROAD_HALF_WIDTH * 0.68, 0, ROAD_HALF_WIDTH * 0.68]) {
          const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.35, deckH + 1.4, 8), pierMat);
          pier.position.set(
            sp.pos.x + sp.right.x * px,
            deckH * 0.5 - 0.7,
            sp.pos.z + sp.right.z * px,
          );
          this.worldGroup.add(pier);
        }
      }

      // Parapet railings along both edges
      for (const sideSign of [-1, 1]) {
        for (let k = b.kmStart; k <= b.kmEnd; k += 0.06) {
          const sp = this.sampleCorridor(k, rid);
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, 7.2), railMat);
          rail.position.set(
            sp.pos.x + sp.right.x * sideSign * (ROAD_HALF_WIDTH + 0.25),
            sp.pos.y + 0.68,
            sp.pos.z + sp.right.z * sideSign * (ROAD_HALF_WIDTH + 0.25),
          );
          rail.rotation.y = Math.atan2(sp.tangent.x, sp.tangent.z);
          this.worldGroup.add(rail);
        }
      }

      // Grand Bengali Bridge Name Arch at entry/exit of bridge
      const bSignTex = createSignTexture(b.name, 'সেতু · সাবধানে চালান', '#0f766e', '#ffffff', this.maxAniso, '#facc15');
      const bSignMat = new THREE.MeshBasicMaterial({ map: bSignTex, side: THREE.FrontSide });
      for (const ak of [b.kmStart + 0.02, b.kmEnd - 0.02]) {
        const sp = this.sampleCorridor(ak, rid);
        const arch = new THREE.Group();
        for (const sx of [-1, 1]) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.75, 7.8, 0.75), archMat);
          col.position.set(sx * (ROAD_HALF_WIDTH + 0.6), 3.9, 0);
          arch.add(col);
        }
        const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 1.8, 0.75, 0.75), archMat);
        beam.position.y = 7.6;
        arch.add(beam);
        const signF = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 2.7), bSignMat);
        signF.position.set(0, 7.3, 0.42);
        const signB = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 2.7), bSignMat);
        signB.position.set(0, 7.3, -0.42);
        signB.rotation.y = Math.PI;
        arch.add(signF, signB);
        arch.position.copy(sp.pos);
        arch.rotation.y = Math.atan2(sp.tangent.x, sp.tangent.z);
        this.worldGroup.add(arch);
      }
    }

    // Overbridges, Flyovers, Elevated Expy & Metro Viaducts
    for (const ob of OVERBRIDGES) {
      const rid: DhakaRouteId = ob.branch === 'shared' ? 'farmgate_shahbagh' : ob.branch;
      const s = this.sampleCorridor(ob.km, rid);
      const mesh = buildOverbridgeModel(ob.name, ob.style, ROAD_HALF_WIDTH * 2 + 4, this.maxAniso);
      mesh.position.copy(s.pos);
      mesh.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      this.worldGroup.add(mesh);
    }

    // Working 3D Traffic Signals + Uniformed BD Traffic Police at 11 major intersections!
    this.trafficSignals = [];
    for (const sig of TRAFFIC_SIGNALS) {
      const rid: DhakaRouteId = sig.branch === 'shared' ? 'farmgate_shahbagh' : sig.branch;
      const s = this.sampleCorridor(sig.km, rid);
      const built = buildTrafficSignalAndPolice(sig.name, ROAD_HALF_WIDTH * 2, this.maxAniso);
      built.group.position.copy(s.pos);
      built.group.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      this.worldGroup.add(built.group);
      this.trafficSignals.push({
        id: sig.id,
        name: sig.name,
        branch: sig.branch,
        km: sig.km,
        offsetSec: sig.offsetSec,
        pos: s.pos.clone(),
        redMat: built.redMat,
        yellowMat: built.yellowMat,
        greenMat: built.greenMat,
        armPivot: built.armPivot,
        state: 'green',
        lastFineAt: -999,
      });
    }

    // Connecting side roads (1.2x widened, yaw-aligned at every highway heading, chunked!)
    const sideRoadMat = new THREE.MeshStandardMaterial({ color: 0x3b4148, roughness: 0.88 });
    this.sideRoadCenters = [];
    const chunkedStaticNodes: Array<{ x: number; z: number; obj: THREE.Object3D }> = [];
    for (const srp of getSideRoadPlacements((km, rid) => this.sampleCorridor(km, rid), ROAD_HALF_WIDTH)) {
      const srGroup = new THREE.Group();
      const srMesh = new THREE.Mesh(new THREE.PlaneGeometry(srp.width, srp.length), sideRoadMat);
      srMesh.rotation.x = -Math.PI / 2;
      srMesh.receiveShadow = true;
      srGroup.add(srMesh);
      srGroup.position.set(srp.centerX, srp.y + 0.025, srp.centerZ);
      srGroup.rotation.y = srp.outYaw;
      chunkedStaticNodes.push({ x: srp.centerX, z: srp.centerZ, obj: srGroup });
      this.sideRoadCenters.push({ x: srp.centerX, z: srp.centerZ, radius: 42 });
    }

    // Alternating 3D Bus Stop Shelters & Signs (bus_stop_low & outdated_soviet_bus_stop alternating one per stop, facing road on left/right/both sides!)
    const resolvedBusStop = getResolvedCustomBusStopGlb();
    const pendingShelterBodies: Array<{ group: THREE.Group; variant: 'green_tin' | 'soviet_blue' }> = [];
    for (let stopIdx = 0; stopIdx < ALL_STOPS.length; stopIdx++) {
      const stop = ALL_STOPS[stopIdx];
      const variant: 'green_tin' | 'soviet_blue' = stopIdx % 2 === 0 ? 'green_tin' : 'soviet_blue';
      const rid: DhakaRouteId = stop.branch === 'shared' ? 'farmgate_shahbagh' : stop.branch;
      const stopCenter = this.sampleCorridor(stop.km, rid);
      this.stopWorldPos.set(stop.id, stopCenter.pos.clone());

      // For starting stop Dhulivita (km=0), place visual shelter ~15m ahead so it's immediately visible in front/beside the bus
      const shelterKm = stop.km === 0 ? 0.022 : stop.km;
      const s = this.sampleCorridor(shelterKm, rid);
      const roadYaw = Math.atan2(s.tangent.x, s.tangent.z);
      const sides: Array<-1 | 1> = stop.side === 'both' ? [-1, 1] : [stop.side === 'right' ? 1 : -1];

      for (const sideSign of sides) {
        const stopAnchor = new THREE.Vector3(
          s.pos.x + s.right.x * sideSign * (ROAD_HALF_WIDTH + 2.35),
          s.pos.y + 0.24,
          s.pos.z + s.right.z * sideSign * (ROAD_HALF_WIDTH + 2.35),
        );

        const sh = new THREE.Group();
        const shelterBody = new THREE.Group();
        if (resolvedBusStop) {
          attachCustomBusStopModel(shelterBody, resolvedBusStop, { castShadow: true, variant });
        } else {
          pendingShelterBodies.push({ group: shelterBody, variant });
        }
        sh.add(shelterBody);

        // Keep Bengali stop name sign board clearly visible above the shelter, post mounted cleanly behind back wall
        const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 4.65, 6), railMat);
        signPost.position.set(1.05, 2.325, 0);
        sh.add(signPost);

        const signTex = createSignTexture(stop.shortName, stop.calloutName, '#5b21b6', '#ffffff', this.maxAniso, '#fde047');
        const stopSignMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide });
        const signFrame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.38, 0.12), railMat);
        signFrame.position.set(0.05, 4.55, 0);
        const boardBack = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 1.3), stopSignMat);
        boardBack.position.set(0.05, 4.55, -0.07);
        boardBack.rotation.y = Math.PI;
        const boardFwd = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 1.3), stopSignMat);
        boardFwd.position.set(0.05, 4.55, 0.07);
        sh.add(signFrame, boardBack, boardFwd);

        sh.position.copy(stopAnchor);
        // On left (-1) roadYaw puts local -X toward highway; on right (+1) roadYaw + PI puts local -X toward highway
        sh.rotation.y = sideSign === -1 ? roadYaw : roadYaw + Math.PI;
        chunkedStaticNodes.push({ x: stopAnchor.x, z: stopAnchor.z, obj: sh });
      }
    }
    if (pendingShelterBodies.length > 0) {
      void preloadCustomBusStopGlb().then((proto) => {
        for (const item of pendingShelterBodies) {
          item.group.clear();
          attachCustomBusStopModel(item.group, proto, { castShadow: true, variant: item.variant });
        }
      });
    }

    // All 28 CNG / LPG / Diesel Pumps (set cleanly behind sidewalk with open driveway mouths!)
    for (const pump of PUMPS) {
      const rid: DhakaRouteId = pump.branch === 'shared' ? 'farmgate_shahbagh' : pump.branch;
      const s = this.sampleCorridor(pump.km, rid);
      const sideSign = pump.side === 'left' ? -1 : 1;
      const pos = new THREE.Vector3(
        s.pos.x + s.right.x * sideSign * (ROAD_HALF_WIDTH + 22),
        s.pos.y,
        s.pos.z + s.right.z * sideSign * (ROAD_HALF_WIDTH + 22),
      );
      const mesh = buildPumpModel(pump, this.maxAniso);
      mesh.position.copy(pos);
      mesh.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      chunkedStaticNodes.push({ x: pos.x, z: pos.z, obj: mesh });
      this.pumpWorldPos.push({ pump, pos });
    }

    // All 6 Car/Bus Wash Bays
    for (const wash of WASH_POINTS) {
      const rid: DhakaRouteId = wash.branch === 'shared' ? 'farmgate_shahbagh' : wash.branch;
      const s = this.sampleCorridor(wash.km, rid);
      const sideSign = wash.side === 'left' ? -1 : 1;
      const pos = new THREE.Vector3(
        s.pos.x + s.right.x * sideSign * (ROAD_HALF_WIDTH + 16),
        s.pos.y,
        s.pos.z + s.right.z * sideSign * (ROAD_HALF_WIDTH + 16),
      );
      const mesh = buildWashModel(wash, this.maxAniso);
      mesh.position.copy(pos);
      mesh.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      chunkedStaticNodes.push({ x: pos.x, z: pos.z, obj: mesh });
      this.washWorldPos.push({ wash, pos });
    }

    // Authentic Landmarks (set well clear of 4-lane highway + registered as solid collision obstacles!)
    this.solidObstacles = [];
    for (const lm of LANDMARKS) {
      const rid: DhakaRouteId = lm.branch === 'shared' ? 'farmgate_shahbagh' : lm.branch;
      const s = this.sampleCorridor(lm.km, rid);
      const sideSign = lm.side === 'left' ? -1 : lm.side === 'right' ? 1 : 0;
      const offsetDist =
        sideSign === 0
          ? 0
          : ROAD_HALF_WIDTH +
            (lm.kind === 'monument' || lm.id === 'l_songsod' ? 40 : lm.kind === 'lake' ? 34 : 24);
      const mesh = buildLandmarkModel(lm, this.maxAniso);
      const lx = s.pos.x + s.right.x * sideSign * offsetDist;
      const lz = s.pos.z + s.right.z * sideSign * offsetDist;
      mesh.position.set(lx, s.pos.y, lz);
      mesh.rotation.y = Math.atan2(s.tangent.x, s.tangent.z) + (sideSign === -1 ? -Math.PI * 0.5 : Math.PI * 0.5);
      chunkedStaticNodes.push({ x: lx, z: lz, obj: mesh });

      if (lm.kind !== 'pond' && lm.kind !== 'lake' && lm.kind !== 'park' && lm.kind !== 'nursery' && lm.kind !== 'army_gate' && lm.kind !== 'metro_station') {
        const sc = lm.scale ?? 1;
        const rad = lm.id === 'l_songsod' || lm.kind === 'monument' ? 19 : lm.kind === 'stadium' ? 18 * sc : 7.2 * Math.min(1.6, sc);
        this.solidObstacles.push({ x: lx, z: lz, radius: rad });
      }
    }

    // Prominent overhead directional fork gantry at Asad Gate (3 Dhaka routes!)
    const forkSample = this.sampleCorridor(SHARED_END_KM - 0.04, 'farmgate_shahbagh');
    const gantry = new THREE.Group();
    const gPillarMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.5 });
    for (const sx of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 7.6, 8), gPillarMat);
      pillar.position.set(sx * (ROAD_HALF_WIDTH + 1.2), 3.8, 0);
      gantry.add(pillar);
    }
    const gBeam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 3.2, 0.55, 0.55), gPillarMat);
    gBeam.position.y = 7.4;
    gantry.add(gBeam);
    const forkSignTex = createSignTexture(
      '◀ বিজয় সরণি  |  ▲ ফার্মগেট  |  ▶ মিন্টো রোড',
      'আসাদ গেট মোড় · গুলিস্তানগামী ৩টি রুট',
      '#065f46',
      '#ffffff',
      this.maxAniso,
      '#fde047',
    );
    const forkSignMat = new THREE.MeshBasicMaterial({ map: forkSignTex, side: THREE.FrontSide });
    const forkBoardF = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 2.7), forkSignMat);
    forkBoardF.position.set(0, 6.95, 0.24);
    const forkBoardB = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 2.7), forkSignMat);
    forkBoardB.position.set(0, 6.95, -0.24);
    forkBoardB.rotation.y = Math.PI;
    gantry.add(forkBoardF, forkBoardB);
    gantry.position.copy(forkSample.pos);
    gantry.rotation.y = Math.atan2(forkSample.tangent.x, forkSample.tangent.z);
    this.worldGroup.add(gantry);

    // Populate sidewalks, yellow-black curbs, dense edge-checked buildings, walls & billboards
    const scenery = buildBusCorridorScenery({
      worldGroup: this.worldGroup,
      sampleCorridor: (km, rid) => this.sampleCorridor(km, rid),
      sharedCurve: this.sharedCurve,
      maxAniso: this.maxAniso,
      pumpWorldPos: this.pumpWorldPos,
      washWorldPos: this.washWorldPos,
      onAsyncMounted: () => this.updateChunkCulling(true),
    });
    this.sceneryGlowMats = scenery.sceneryGlowMats;
    this.sceneryBuildingOBBs = scenery.buildingOBBs;
    this.sceneryDisposableGeos = scenery.disposableGeos;
    this.sceneryDisposableMats = scenery.disposableMats;
    this.sceneryDisposableTextures = scenery.disposableTextures;
    for (const po of scenery.pointObstacles) {
      this.solidObstacles.push({ x: po.x, z: po.z, radius: po.radius });
    }
    for (const item of chunkedStaticNodes) {
      scenery.chunkCollector.getChunk(item.x, item.z).group.add(item.obj);
    }

    // Instanced Roadside Trees + Double-Arm CENTER MEDIAN Street Lamps (1.2x widened + chunked!)
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 4.8, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
    const crownGeo = new THREE.DodecahedronGeometry(2.4, 1);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x2f682b, roughness: 0.88 });
    const lampPoleGeo = new THREE.CylinderGeometry(0.14, 0.2, 8.6, 6);
    const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.65 });
    const lampArmGeo = new THREE.BoxGeometry(6.7, 0.16, 0.16);
    const lampHeadGeo = new THREE.BoxGeometry(1.1, 0.24, 0.45);
    this.medianLampHeadMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0xffd27a,
      emissiveIntensity: 0.08,
      roughness: 0.25,
    });
    this.sceneryDisposableGeos.push(dividerGeo, trunkGeo, crownGeo, lampPoleGeo, lampArmGeo, lampHeadGeo);
    this.sceneryDisposableMats.push(dividerMat, trunkMat, crownMat, lampPoleMat, this.medianLampHeadMat);

    const trunkMatrices: THREE.Matrix4[] = [];
    const crownMatrices: THREE.Matrix4[] = [];
    const lampPoleMatrices: THREE.Matrix4[] = [];
    const lampArmMatrices: THREE.Matrix4[] = [];
    const lampHeadMatrices: THREE.Matrix4[] = [];

    // Back-extension trees placed strictly clear of back sidewalks/buildings/walls
    {
      const startPt = this.sharedCurve.getPointAt(0);
      const startTan = this.sharedCurve.getTangentAt(0).setY(0).normalize();
      const startRight = new THREE.Vector3(-startTan.z, 0, startTan.x).normalize();
      for (let d = 32; d < 380; d += 44) {
        for (const s of [-1, 1]) {
          for (const baseOff of [10, 17.5, 23]) {
            const cx = startPt.x - startTan.x * d + startRight.x * s * (ROAD_HALF_WIDTH + baseOff);
            const cz = startPt.z - startTan.z * d + startRight.z * s * (ROAD_HALF_WIDTH + baseOff);
            if (!scenery.isInsideScenery(cx, cz, 3.2)) {
              const sc = 0.9 + Math.random() * 0.5;
              dummy.position.set(cx, 2.4 * sc, cz);
              dummy.rotation.set(0, 0, 0);
              dummy.scale.setScalar(sc);
              dummy.updateMatrix();
              trunkMatrices.push(dummy.matrix.clone());

              dummy.position.set(cx, 5.1 * sc, cz);
              dummy.scale.set(sc * 1.2, sc * 0.82, sc * 1.2);
              dummy.updateMatrix();
              crownMatrices.push(dummy.matrix.clone());
              break;
            }
          }
        }
      }
    }

    const addMedianLampsAndTrees = (kmEnd: number, rid: DhakaRouteId, kmStart = 0) => {
      for (let km = kmStart; km < kmEnd; km += 0.068) {
        const s = this.sampleCorridor(km, rid);
        const yaw = Math.atan2(s.tangent.x, s.tangent.z);

        // Center Median Double-Arm Street Lamp (skip Gulistan plaza & Asad fork)
        if (km > 0.04 && km < 39.88 && !(km > 31.92 && km < 32.06)) {
          dummy.position.set(s.pos.x, s.pos.y + 4.3, s.pos.z);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          lampPoleMatrices.push(dummy.matrix.clone());

          dummy.position.set(s.pos.x, s.pos.y + 8.5, s.pos.z);
          dummy.rotation.set(0, yaw, 0);
          dummy.updateMatrix();
          lampArmMatrices.push(dummy.matrix.clone());

          for (const armSide of [-1, 1]) {
            dummy.position.set(
              s.pos.x + s.right.x * armSide * 3.06,
              s.pos.y + 8.32,
              s.pos.z + s.right.z * armSide * 3.06,
            );
            dummy.rotation.set(0, yaw, 0);
            dummy.updateMatrix();
            lampHeadMatrices.push(dummy.matrix.clone());
          }
        }

        for (const sideSign of [-1, 1]) {
          if (Math.random() < 0.78) {
            const sc = 0.85 + Math.random() * 0.65;
            let placedTree = false;
            let tx = 0;
            let tz = 0;
            // Strictly clear of sidewalks, buildings, and boundary walls
            for (const baseOff of [9.5 + Math.random() * 14, 18 + Math.random() * 16]) {
              const dist = ROAD_HALF_WIDTH + baseOff;
              const cx = s.pos.x + s.right.x * sideSign * dist;
              const cz = s.pos.z + s.right.z * sideSign * dist;
              if (!scenery.isInsideScenery(cx, cz, 3.2)) {
                tx = cx;
                tz = cz;
                placedTree = true;
                break;
              }
            }
            if (!placedTree) continue;

            dummy.position.set(tx, s.pos.y + 2.4 * sc, tz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(sc);
            dummy.updateMatrix();
            trunkMatrices.push(dummy.matrix.clone());

            dummy.position.set(tx, s.pos.y + 5.1 * sc, tz);
            dummy.scale.set(sc * 1.2, sc * 0.82, sc * 1.2);
            dummy.updateMatrix();
            crownMatrices.push(dummy.matrix.clone());
          }
        }
      }
    };
    addMedianLampsAndTrees(SHARED_END_KM, 'farmgate_shahbagh', 0);
    addMedianLampsAndTrees(TOTAL_CORRIDOR_KM, 'bijoy_sarani', SHARED_END_KM + 0.2);
    addMedianLampsAndTrees(TOTAL_CORRIDOR_KM, 'farmgate_shahbagh', SHARED_END_KM + 0.2);
    addMedianLampsAndTrees(TOTAL_CORRIDOR_KM, 'minto_kakrail', SHARED_END_KM + 0.2);

    scenery.chunkCollector.addSimpleInst(dividerGeo, dividerMat, dividerMatrices);
    scenery.chunkCollector.addSimpleInst(trunkGeo, trunkMat, trunkMatrices);
    scenery.chunkCollector.addSimpleInst(crownGeo, crownMat, crownMatrices);
    scenery.chunkCollector.addSimpleInst(lampPoleGeo, lampPoleMat, lampPoleMatrices);
    scenery.chunkCollector.addSimpleInst(lampArmGeo, lampPoleMat, lampArmMatrices);
    scenery.chunkCollector.addSimpleInst(lampHeadGeo, this.medianLampHeadMat, lampHeadMatrices);

    this.sceneryCullChunks = scenery.cullChunks;
    this.updateChunkCulling(true);
  }

  private buildPlayerBus(): void {
    const reqVersion = ++this.playerRigVersion;
    const prevRig = this.playerRig;
    const activeDisplayTier = this.garageMode && this.garagePreviewTier !== null ? this.garagePreviewTier : this.save.activeTier;

    const attachPlayerRig = (rig: BusMeshRig) => {
      if (this.playerRig && this.playerRig !== rig) {
        this.scene.remove(this.playerRig.group);
      }
      this.playerRig = rig;
      this.playerRig.group.position.copy(this.playerPos);
      this.playerRig.group.rotation.order = 'YXZ';
      this.playerRig.group.rotation.y = this.playerHeading;
      this.playerRig.group.rotation.x = this.suspensionPitch;
      this.playerRig.group.rotation.z = this.suspensionRoll;
      this.scene.add(this.playerRig.group);
      syncSeatedPassengersOnRig(this.playerRig, this.boarded);
      this.lastMudTextureValue = this.save.mudLevel;
      this.refreshPlayerMudTextures();
      this.updateWeatherAndLighting(0.016);
    };

    // Tier 1 is custom_bus.glb (Free), Tier 2 is custom_bus_2.glb (Ecoline DLBS); Tiers 3-4 use upgraded highway coaches!
    if (activeDisplayTier > 2) {
      const nextProc = buildBusModel('dlink', this.maxAniso, {
        customName: this.save.customBusName,
        plateText: this.save.platePrimary,
        mudLevel: this.save.mudLevel,
        bumperUpgrade: this.save.bumperUpgrade,
        wheelCoverUpgrade: this.save.wheelCoverUpgrade,
        wheelColor: this.save.wheelColor,
        interiorTheme: this.save.interiorTheme,
        steeringCover: this.save.steeringCover,
        stickerPack: this.save.stickerPack,
        tier: activeDisplayTier,
        isPlayer: true,
      });
      attachPlayerRig(nextProc);
      return;
    }

    const customUrl = activeDisplayTier === 2 ? '/assets/custom_bus_2.glb' : '/assets/custom_bus.glb';
    const customOpts = {
      modelUrl: customUrl,
      interiorTheme: this.save.interiorTheme,
      steeringCover: this.save.steeringCover,
      wheelColor: this.save.wheelColor,
      wheelCoverUpgrade: this.save.wheelCoverUpgrade,
    };

    const cachedProto = getResolvedCustomBusGlbPrototype(customUrl);
    if (cachedProto) {
      attachPlayerRig(buildCustomPlayerBusRigFromProto(cachedProto, customOpts));
      return;
    }

    // Keep an invisible rig stub only if nothing exists yet so physics/camera never sees null,
    // without ever flashing the old procedural bus on screen while GLB finishes downloading.
    if (!prevRig) {
      const hiddenStub = buildBusModel('dlink', this.maxAniso, {
        customName: this.save.customBusName,
        plateText: this.save.platePrimary,
        mudLevel: this.save.mudLevel,
        bumperUpgrade: this.save.bumperUpgrade,
        wheelCoverUpgrade: this.save.wheelCoverUpgrade,
        wheelColor: this.save.wheelColor,
        interiorTheme: this.save.interiorTheme,
        steeringCover: this.save.steeringCover,
        stickerPack: this.save.stickerPack,
        tier: activeDisplayTier,
        isPlayer: true,
      });
      hiddenStub.group.visible = false;
      attachPlayerRig(hiddenStub);
    }

    void loadCustomPlayerBusRig(customOpts)
      .then((glbRig) => {
        if (this.disposed || reqVersion !== this.playerRigVersion) return;
        attachPlayerRig(glbRig);
      })
      .catch((err) => {
        console.warn('Custom GLB bus load failed, keeping procedural bus fallback:', err);
        if (this.playerRig && !this.playerRig.isCustomGlb) {
          this.playerRig.group.visible = true;
        }
      });
  }

  private refreshPlayerMudTextures(): void {
    if (!this.playerRig) return;
    if (this.playerRig.isCustomGlb) {
      for (const mat of this.playerRig.bodyMaterials) {
        mat.roughness = 0.34 + this.save.mudLevel * 0.48;
        mat.needsUpdate = true;
      }
      this.lastMudTextureValue = this.save.mudLevel;
      return;
    }
    const activeDisplayTier = this.garageMode && this.garagePreviewTier !== null ? this.garagePreviewTier : this.save.activeTier;
    const set = createBusTextureSet('dlink', this.maxAniso, {
      customName: this.save.customBusName,
      plateText: this.save.platePrimary,
      mudLevel: this.save.mudLevel,
      stickerPack: this.save.stickerPack,
      tier: activeDisplayTier,
    });
    const mats = this.playerRig.bodyMaterials;
    if (mats.length >= 6) {
      mats[0].map?.dispose();
      mats[0].map = set.side;
      mats[0].needsUpdate = true;
      mats[1].map = set.side;
      mats[1].needsUpdate = true;
      mats[4].map?.dispose();
      mats[4].map = set.front;
      mats[4].needsUpdate = true;
      mats[5].map?.dispose();
      mats[5].map = set.rear;
      mats[5].needsUpdate = true;
    }
    this.lastMudTextureValue = this.save.mudLevel;
  }

  private initWeatherParticles(): void {
    // Rain streaks
    const rainCount = this.isSoftwareGl ? 180 : 420;
    const rainPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 70;
      const ry = Math.random() * 34;
      const rz = (Math.random() - 0.5) * 70;
      rainPos[i * 6] = rx;
      rainPos[i * 6 + 1] = ry;
      rainPos[i * 6 + 2] = rz;
      rainPos[i * 6 + 3] = rx - 0.2;
      rainPos[i * 6 + 4] = ry - 2.3;
      rainPos[i * 6 + 5] = rz - 0.2;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xcbe3ff, transparent: true, opacity: 0.45 }),
    );
    this.rainLines.visible = false;
    this.weatherGroup.add(this.rainLines);

    // Wheel water splash particles
    const splashCount = 80;
    const splashArr = new Float32Array(splashCount * 3);
    const splashGeo = new THREE.BufferGeometry();
    splashGeo.setAttribute('position', new THREE.BufferAttribute(splashArr, 3));
    this.splashPoints = new THREE.Points(
      splashGeo,
      new THREE.PointsMaterial({ color: 0xdbeafe, size: 0.42, transparent: true, opacity: 0.65 }),
    );
    this.weatherGroup.add(this.splashPoints);

    // Dry road dust cloud particles
    const dustCount = 80;
    const dustArr = new Float32Array(dustCount * 3);
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustArr, 3));
    this.dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({ color: 0xb79f7d, size: 0.68, transparent: true, opacity: 0.4 }),
    );
    this.weatherGroup.add(this.dustPoints);
  }

  private pickUniformForStop(stop: StopDef): UniformType {
    const studentsOn = isStudentHours(this.bstNow);
    if (studentsOn && stop.hasStudent && stop.hasStudent.length > 0 && Math.random() < 0.68) {
      return stop.hasStudent[Math.floor(Math.random() * stop.hasStudent.length)];
    }
    const civilians: UniformType[] = [
      'civilian_lungi',
      'civilian_panjabi',
      'civilian_shirt',
      'civilian_saree',
      'civilian_salwar',
      'civilian_burqa',
      'hawker',
    ];
    return civilians[Math.floor(Math.random() * civilians.length)];
  }

  private spawnInitialCrowds(): void {
    const benchSlotsZ = [-1.45, -0.48, 0.48, 1.4];
    for (let stopIdx = 0; stopIdx < ALL_STOPS.length; stopIdx++) {
      const stop = ALL_STOPS[stopIdx];
      const rid: DhakaRouteId = stop.branch === 'shared' ? 'farmgate_shahbagh' : stop.branch;
      const shelterKm = stop.km === 0 ? 0.022 : stop.km;
      const s = this.sampleCorridor(shelterKm, rid);
      const roadYaw = Math.atan2(s.tangent.x, s.tangent.z);
      const benchX = stopIdx % 2 === 0 ? 0.72 : 0.62;
      const sides: Array<-1 | 1> = stop.side === 'both' ? [-1, 1] : [stop.side === 'right' ? 1 : -1];

      for (const sideSign of sides) {
        const group = new THREE.Group();
        const count = Math.min(8, Math.max(2, Math.round(stop.passengerDemand * 0.55)));
        const seatedCount = Math.min(benchSlotsZ.length, count >= 3 ? Math.ceil(count * 0.5) : 1);
        const standingCount = count - seatedCount;
        const actors: WaitingCrowd['actors'] = [];

        for (let i = 0; i < count; i++) {
          const uniform = this.pickUniformForStop(stop);
          const mesh = buildPassengerModel(uniform);
          const anim = mesh.userData.anim as PassengerAnimRefs | undefined;
          if (i < seatedCount) {
            if (anim) {
              anim.leftLeg.rotation.x = -Math.PI * 0.46;
              anim.rightLeg.rotation.x = -Math.PI * 0.46;
              anim.leftArm.rotation.x = -0.45;
              anim.rightArm.rotation.x = -0.45;
            }
            mesh.position.set(benchX, 0.32, benchSlotsZ[i]);
            mesh.rotation.y = -Math.PI * 0.5 + (Math.random() - 0.5) * 0.14;
          } else {
            const si = i - seatedCount;
            const sz = standingCount > 1 ? (si - (standingCount - 1) * 0.5) * 0.72 : 0;
            mesh.position.set(-1.12 + (Math.random() - 0.5) * 0.34, 0.24, sz);
            mesh.rotation.y = -Math.PI * 0.5 + (Math.random() - 0.5) * 0.28;
          }
          group.add(mesh);
          actors.push({ mesh, uniform, active: true, boardProgress: 0 });
        }
        group.position.set(
          s.pos.x + s.right.x * sideSign * (ROAD_HALF_WIDTH + 2.35),
          s.pos.y,
          s.pos.z + s.right.z * sideSign * (ROAD_HALF_WIDTH + 2.35),
        );
        // Match shelter orientation: left (-1) faces +right toward road; right (+1) faces -right toward road
        group.rotation.y = sideSign === -1 ? roadYaw : roadYaw + Math.PI;
        this.worldGroup.add(group);
        this.crowds.push({ stopId: stop.id, sideSign, group, actors, km: stop.km });
      }
    }
  }

  private spawnInitialTraffic(): void {
    // Highway coaches, old-model cars, hiace, motorcycles & Tata 1615 trucks across both carriageways
    const poolKinds: VehicleKind[] = ['bus', 'car', 'truck', 'truck', 'car', 'motorcycle', 'bus', 'hiace', 'mini_highway', 'car'];
    // Lively 4-lane highway traffic scaled cleanly for the longer 4.2x corridor
    const total = this.isSoftwareGl ? 10 : 14;
    for (let i = 0; i < total; i++) {
      // Slightly favor oncoming right carriageway (60%) so right lane is visibly balanced!
      const dir: TripDirection = i % 5 < 3 ? 'return' : 'outbound';
      const km =
        dir === 'return'
          ? Math.max(0.1, Math.min(TOTAL_CORRIDOR_KM - 0.1, this.currentKm + 0.12 + Math.random() * 1.15))
          : Math.max(0.08, Math.min(TOTAL_CORRIDOR_KM - 0.1, this.currentKm - 0.18 + Math.random() * 1.25));
      const kind = poolKinds[i % poolKinds.length];
      this.spawnTrafficActor(kind, km, dir);
    }
  }

  private spawnTrafficActor(kind: VehicleKind, km: number, dir: TripDirection): void {
    const id = this.nextTrafficId++;
    let group: THREE.Group;
    let wheels: THREE.Object3D[];
    let brakeMat: THREE.MeshStandardMaterial;
    let length = 4.4;
    let width = 1.8;

    if (kind === 'bus') {
      const company = pickBusCompanyForKm(km);
      const rig = buildBusModel(company, this.maxAniso, { mudLevel: Math.random() * 0.25 });
      group = rig.group;
      wheels = rig.wheels;
      brakeMat = rig.brakeLights[0];
      length = 10.6;
      width = 2.52;
    } else {
      const v = buildTrafficVehicle(kind);
      group = v.group;
      wheels = v.wheels;
      brakeMat = v.brakeMat;
      length = v.length;
      width = v.width;
    }

    const baseSpeedMs =
      kind === 'motorcycle'
        ? 21 + Math.random() * 8
        : kind === 'car' || kind === 'hiace'
          ? 20 + Math.random() * 8
          : kind === 'auto'
            ? 11 + Math.random() * 4
            : kind === 'truck' || kind === 'mini_truck'
              ? 14 + Math.random() * 5
              : 17 + Math.random() * 7;

    // Distribute cleanly across BOTH inner & outer lanes of the 1.2x widened carriageway
    const laneOffset = (id % 2 === 0 ? 1 : -1) * 5.04;
    this.scene.add(group);
    this.traffic.push({
      id,
      kind,
      group,
      wheels,
      brakeMat,
      km,
      direction: dir,
      laneOffset,
      targetLaneOffset: laneOffset,
      speedMs: baseSpeedMs,
      baseSpeedMs,
      length,
      width,
      braking: false,
      routeId: this.routeId,
      hornCooldown: 0,
      overtaking: false,
      overtakeLane: laneOffset,
    });
  }

  private placePlayerAtStop(stopId: string, dir: TripDirection): void {
    const stop = ALL_STOPS.find((s) => s.id === stopId) || ALL_STOPS[0];
    this.currentKm = stop.km;
    this.direction = dir;
    const s = this.sampleCorridor(stop.km, this.routeId);
    // Outbound keeps left carriageway (-right), Return keeps opposite carriageway (+right)
    const sideSign = dir === 'outbound' ? -1 : 1;
    this.playerPos.set(
      s.pos.x + s.right.x * sideSign * (CARRIAGEWAY_OFFSET + 3.8),
      s.pos.y,
      s.pos.z + s.right.z * sideSign * (CARRIAGEWAY_OFFSET + 3.8),
    );
    const fx = dir === 'outbound' ? s.tangent.x : -s.tangent.x;
    const fz = dir === 'outbound' ? s.tangent.z : -s.tangent.z;
    this.playerHeading = Math.atan2(fx, fz);
    this.playerSpeedMs = 0;
    this.playerSteer = 0;
    if (this.playerRig) {
      this.playerRig.group.position.copy(this.playerPos);
      this.playerRig.group.rotation.y = this.playerHeading;
    }
    this.activeStops = getActiveStopsForRoute(this.routeId);
    this.updateChunkCulling(true);
  }

  public startTrip(checkpointStopId: string, chosenRouteId?: DhakaRouteId): void {
    this.audio.ensureInit();
    if (chosenRouteId) {
      this.routeId = chosenRouteId;
      this.activeStops = getActiveStopsForRoute(chosenRouteId);
    }
    this.started = true;
    this.paused = false;
    this.garageMode = false;
    this.completedLeg = null;
    this.boarded = [];
    if (this.playerRig) syncSeatedPassengersOnRig(this.playerRig, this.boarded);
    this.fareEarnedTrip = 0;
    this.finesLeg = 0;
    this.passengersLeg = 0;
    this.distanceTraveledLegKm = 0;
    this.forkChosen = Boolean(chosenRouteId) || (checkpointStopId !== 'dhulivita' && this.activeStops.some((s) => s.id === checkpointStopId && s.km >= SHARED_END_KM));
    const startDir: TripDirection = checkpointStopId === 'gulistan' ? 'return' : 'outbound';
    this.placePlayerAtStop(checkpointStopId, startDir);
    this.engineOn = true;
    this.handbrake = false;
    this.autoGear = 'D';
    this.doorsOpen = false;
    this.lastCalledStopId = '';
    this.lastAnnouncedDropStopId = '';
    this.audio.stopAllSpeech();
    this.emitHud();
  }

  public continueReturnLeg(): void {
    // Physical continuous round-trip — do NOT teleport back to Dhulivita!
    this.completedLeg = null;
    this.direction = 'return';
    this.distanceTraveledLegKm = 0;
    this.finesLeg = 0;
    this.passengersLeg = 0;
    this.fareEarnedTrip = 0;
    this.forkChosen = false;
    this.lastCalledStopId = '';
    this.lastAnnouncedDropStopId = '';
    this.audio.stopAllSpeech();
    this.emitHud();
  }

  public chooseRoute(routeId: DhakaRouteId): void {
    this.routeId = routeId;
    this.activeStops = getActiveStopsForRoute(routeId);
    this.showRouteFork = false;
    this.forkChosen = true;
    this.emitHud();
  }

  public setInputs(next: Partial<ControlInputState>): void {
    this.audio.ensureInit();
    Object.assign(this.inputs, next);
  }

  public setAutoGear(g: AutoGear): void {
    this.autoGear = g;
    if (g !== 'N') this.handbrake = false;
    this.emitHud();
  }

  public shiftManualGear(delta: number): void {
    this.manualGear = Math.max(-1, Math.min(5, this.manualGear + delta));
    if (this.manualGear !== 0) this.handbrake = false;
    this.emitHud();
  }

  public toggleEngine(): void {
    this.audio.ensureInit();
    this.engineOn = !this.engineOn;
    if (!this.engineOn) this.rpm = 0;
    this.emitHud();
  }

  public toggleDoors(): void {
    this.audio.ensureInit();
    if (Math.abs(this.playerSpeedMs * 3.6) > 8 && !this.doorsOpen) {
      this.showAlert('গেট খুলতে বাস থামান!');
      return;
    }
    this.doorsOpen = !this.doorsOpen;
    this.audio.playDoorHiss(this.doorsOpen);
    this.emitHud();
  }

  public toggleHandbrake(): void {
    this.handbrake = !this.handbrake;
    this.emitHud();
  }

  public cycleHeadlights(): void {
    this.headlightsMode = ((this.headlightsMode + 1) % 3) as 0 | 1 | 2;
    this.emitHud();
  }

  public cycleWipers(): void {
    this.wiperMode = ((this.wiperMode + 1) % 3) as 0 | 1 | 2;
    this.emitHud();
  }

  public setIndicator(ind: IndicatorState): void {
    this.indicator = this.indicator === ind ? 'none' : ind;
    this.emitHud();
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'cockpit', 'side'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.emitHud();
  }

  public honk(air: boolean): void {
    this.audio.playHorn(this.save.hornUpgrade, air);
    if (this.ws && this.wsConnected) {
      this.ws.send(JSON.stringify({ type: 'horn', style: air ? this.save.hornUpgrade : 'standard' }));
    }
  }

  public toggleRadio(): void {
    this.audio.toggleRadio();
    this.emitHud();
  }

  public nextRadioTrack(): void {
    this.audio.nextTrack();
    this.emitHud();
  }

  public uploadMp3(file: File): void {
    this.audio.addLocalMp3(file);
    this.emitHud();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    this.emitHud();
  }

  public setWeatherPreset(preset: WeatherPreset): void {
    this.save.weatherPreset = preset;
    this.persist();
    this.updateWeatherAndLighting(0.016);
    this.emitHud();
  }

  public setGarageMode(active: boolean, focus: 'overview' | 'front' | 'side' | 'wheels' | 'interior' = 'overview'): void {
    this.garageMode = active;
    // Toggle clean illuminated 3D Showroom Studio vs open road world!
    this.worldGroup.visible = !active;
    this.weatherGroup.visible = !active;
    this.garageStudioGroup.visible = active;
    this.traffic.forEach((t) => (t.group.visible = !active));
    this.remoteBuses.forEach((r) => (r.rig.group.visible = !active));
    if (active) {
      this.garageStudioGroup.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      this.garageStudioGroup.rotation.y = this.playerHeading;
      this.setGarageFocus(focus);
      this.updateWeatherAndLighting(0.016);
    } else {
      if (this.garagePreviewTier !== null) {
        this.garagePreviewTier = null;
        this.buildPlayerBus();
      }
      this.updateWeatherAndLighting(0.016);
    }
    this.emitHud();
  }

  public setGaragePreviewTier(tier: 1 | 2 | 3 | 4 | null): void {
    if (this.garagePreviewTier === tier) return;
    this.garagePreviewTier = tier;
    if (this.garageMode) {
      this.buildPlayerBus();
    }
  }

  public setGarageFocus(focus: 'overview' | 'front' | 'side' | 'wheels' | 'interior'): void {
    this.garageFocusMode = focus;
    if (focus === 'overview') {
      this.garageTargetYaw = 0.72;
      this.garageTargetPitch = 0.2;
      this.garageTargetDist = 13.8;
    } else if (focus === 'front') {
      this.garageTargetYaw = 0.2;
      this.garageTargetPitch = 0.14;
      this.garageTargetDist = 10.2;
    } else if (focus === 'side') {
      this.garageTargetYaw = 1.56;
      this.garageTargetPitch = 0.12;
      this.garageTargetDist = 12.2;
    } else if (focus === 'wheels') {
      this.garageTargetYaw = 0.92;
      this.garageTargetPitch = 0.04;
      this.garageTargetDist = 8.4;
    } else if (focus === 'interior') {
      // Smoothly move camera inside the cab overlooking the steering wheel!
      this.garageTargetYaw = 0;
      this.garageTargetPitch = 0;
      this.garageTargetDist = 1;
    }
  }

  public orbitGarage(dYaw: number, dPitch: number): void {
    if (this.garageFocusMode === 'interior') {
      this.garageFocusMode = 'overview';
      this.garageTargetDist = 12.5;
    }
    this.garageTargetYaw += dYaw;
    this.garageTargetPitch = Math.max(-0.08, Math.min(0.68, this.garageTargetPitch + dPitch));
  }

  public previewHorn(kind: HornUpgrade): void {
    this.audio.ensureInit();
    this.audio.playHorn(kind, kind !== 'standard');
  }

  public flashHeadlightsPreview(): void {
    this.headlightsMode = this.headlightsMode === 2 ? 0 : 2;
    this.emitHud();
  }

  public applySaveUpdate(next: PlayerSaveState): void {
    const rebuildBus =
      next.customBusName !== this.save.customBusName ||
      next.activeTier !== this.save.activeTier ||
      next.bumperUpgrade !== this.save.bumperUpgrade ||
      next.wheelCoverUpgrade !== this.save.wheelCoverUpgrade ||
      next.wheelColor !== this.save.wheelColor ||
      next.interiorTheme !== this.save.interiorTheme ||
      next.steeringCover !== this.save.steeringCover ||
      next.stickerPack !== this.save.stickerPack ||
      next.platePrimary !== this.save.platePrimary;
    if (next.activeTier !== this.save.activeTier) {
      this.garagePreviewTier = null;
    }
    this.save = { ...next };
    if (rebuildBus) this.buildPlayerBus();
    else if (Math.abs(this.save.mudLevel - this.lastMudTextureValue) > 0.08) this.refreshPlayerMudTextures();
    this.updateWeatherAndLighting(0.016);
    this.persist();
    this.emitHud();
  }

  public refuelAtPump(fuelType: 'CNG' | 'LPG' | 'ডিজেল', liters: number, cost: number): boolean {
    if (this.save.cash < cost) {
      this.showAlert('পর্যাপ্ত টাকা নেই!');
      return false;
    }
    const spec = BUS_TIERS.find((t) => t.tier === this.save.activeTier) || BUS_TIERS[0];
    this.save.cash -= cost;
    this.save.fuel = Math.min(spec.tankCapacity, this.save.fuel + liters);
    if (this.save.fuel > spec.tankCapacity * 0.35) {
      this.fuelLowWarned = false;
    }
    this.audio.playCashPing();
    this.showAlert(`${fuelType} ভরা সম্পন্ন! -৳${cost}`);
    this.persist();
    this.emitHud();
    return true;
  }

  public washBus(price: number): boolean {
    if (this.save.cash < price) {
      this.showAlert('বাস ওয়াশের জন্য পর্যাপ্ত টাকা নেই!');
      return false;
    }
    this.save.cash -= price;
    this.save.mudLevel = 0;
    this.audio.playWashSpray();
    this.refreshPlayerMudTextures();
    this.showAlert('বাস ঝকঝকে পরিষ্কার হয়েছে!');
    this.persist();
    this.emitHud();
    return true;
  }

  public payBail(): boolean {
    const bail = 5000;
    if (this.save.cash < bail) {
      this.save.cash = 0;
    } else {
      this.save.cash -= bail;
    }
    this.save.impounded = false;
    this.save.cases = [];
    this.audio.playCashPing();
    this.showAlert('জামিন পরিশোধ! বাস ছাড়া পেয়েছেন।');
    this.persist();
    this.emitHud();
    return true;
  }

  private addPoliceCase(reason: string, _fine: number): void {
    // Fines & impound disabled per player preference — show gentle warning notice only
    this.showAlert(`সতর্কতা: ${reason}`);
    this.emitHud();
  }

  public previewConductorCallout(id: ConductorCalloutId): void {
    this.audio.speakConductorCallout(id, true);
    this.emitHud();
  }

  public setCustomConductorAudio(id: ConductorCalloutId, url: string | null): void {
    this.audio.setCustomConductorAudio(id, url);
  }

  public stopConductorSpeech(): void {
    this.audio.stopAllSpeech();
    this.emitHud();
  }

  private showAlert(text: string): void {
    this.alertText = text;
    this.alertTimer = 3.8;
  }

  private persist(): void {
    this.onSave({ ...this.save });
  }

  private findNearestStop(): StopDef | null {
    let best: StopDef | null = null;
    let bestD = Infinity;
    for (const st of this.activeStops) {
      const p = this.stopWorldPos.get(st.id);
      if (!p) continue;
      const d = this.playerPos.distanceTo(p);
      if (d < bestD) {
        bestD = d;
        best = st;
      }
    }
    return best;
  }

  private getNextStopInfo(): { stop: StopDef; distM: number } {
    const ordered = this.direction === 'outbound' ? this.activeStops : [...this.activeStops].reverse();
    let target = ordered[ordered.length - 1];
    for (const st of ordered) {
      if (this.direction === 'outbound' && st.km > this.currentKm + 0.08) {
        target = st;
        break;
      }
      if (this.direction === 'return' && st.km < this.currentKm - 0.08) {
        target = st;
        break;
      }
    }
    const kmDiff = Math.abs(target.km - this.currentKm);
    return { stop: target, distM: Math.max(0, Math.round(kmDiff * 1000)) };
  }

  private updateWeatherAndLighting(dt: number): void {
    this.bstTimer += dt;
    if (this.bstTimer > 5) {
      this.bstTimer = 0;
      this.bstNow = getBstNow();
    }

    const preset = this.save.weatherPreset;
    const h = this.bstNow.getHours();
    let mode: Exclude<WeatherPreset, 'live'> = 'day';
    if (preset === 'live') {
      if (h >= 5 && h < 7) mode = 'dawn_fog';
      else if (h >= 7 && h < 16) mode = 'day';
      else if (h >= 16 && h < 18) mode = 'sunset';
      else mode = 'night';
    } else {
      mode = preset;
    }

    this.isRaining = mode === 'rain';
    if (this.isRaining && !this.autoRainWiperLatched) {
      this.autoRainWiperLatched = true;
      if (this.wiperMode === 0) this.wiperMode = 1;
    } else if (!this.isRaining && this.autoRainWiperLatched) {
      this.autoRainWiperLatched = false;
      if (this.wiperMode === 1) this.wiperMode = 0;
    }
    const skyColors: Record<typeof mode, { sky: number; fog: number; density: number; sun: number; sunCol: number; hemi: number; label: string }> = {
      dawn_fog: { sky: 0xbec9d2, fog: 0xcbd5df, density: 0.0042, sun: 0.9, sunCol: 0xffe6cc, hemi: 0.85, label: 'ভোর · কুয়াশা' },
      day: { sky: 0x8cc2eb, fog: 0x9fc9e8, density: 0.00125, sun: 1.6, sunCol: 0xfff8e7, hemi: 0.96, label: 'দিন · রৌদ্রোজ্জ্বল' },
      overcast: { sky: 0x94a3b8, fog: 0x9aa8b8, density: 0.0022, sun: 0.85, sunCol: 0xdbeafe, hemi: 0.88, label: 'মেঘলা আকাশ' },
      sunset: { sky: 0xe6976c, fog: 0xe29f7a, density: 0.0018, sun: 1.25, sunCol: 0xffb36b, hemi: 0.72, label: 'সন্ধ্যা · গোধূলি' },
      night: { sky: 0x0b1526, fog: 0x0d182b, density: 0.0032, sun: 0.25, sunCol: 0x93c5fd, hemi: 0.28, label: 'রাত · হাইওয়ে' },
      rain: { sky: 0x526477, fog: 0x5d7084, density: 0.0038, sun: 0.55, sunCol: 0xcbd5e1, hemi: 0.65, label: 'বৃষ্টি · পিচ্ছিল রাস্তা' },
    };

    const cfg = skyColors[mode];
    this.weatherLabel = cfg.label;
    if (this.garageMode) {
      // Balanced symmetric dark-slate studio lighting on BOTH sides of the bus — rich contrast, zero side washout!
      (this.scene.background as THREE.Color).setHex(0x18202c);
      this.fog.density = 0;
      this.scene.environmentIntensity = 0.28;
      this.sunLight.intensity = 0.35;
      this.sunLight.color.setHex(0xffffff);
      this.hemiLight.intensity = 0.55;
      if (this.rainLines) this.rainLines.visible = false;
    } else {
      (this.scene.background as THREE.Color).setHex(cfg.sky);
      this.fog.color.setHex(cfg.fog);
      this.fog.density = cfg.density;
      this.scene.environmentIntensity = 0.72;
      this.sunLight.intensity = cfg.sun;
      this.sunLight.color.setHex(cfg.sunCol);
      this.hemiLight.intensity = cfg.hemi;
      if (this.rainLines) this.rainLines.visible = this.isRaining;
    }

    // Center median street lamps & roadside open-shop / window lights automatically glow bright at dusk, night, fog & rain!
    if (this.medianLampHeadMat) {
      const lampsOn = mode === 'night' || mode === 'sunset' || mode === 'dawn_fog' || mode === 'rain';
      this.medianLampHeadMat.emissiveIntensity = mode === 'night' ? 3.2 : lampsOn ? 1.85 : 0.08;
      this.medianLampHeadMat.color.setHex(lampsOn ? 0xfff3c4 : 0xcbd5e1);
    }
    if (this.sceneryGlowMats.length > 0) {
      const glowInt =
        mode === 'night' ? 1.75 : mode === 'sunset' || mode === 'dawn_fog' || mode === 'rain' ? 0.95 : 0.16;
      for (const gm of this.sceneryGlowMats) {
        gm.emissiveIntensity = glowInt;
      }
    }

    // Wet shiny asphalt in rain!
    for (const rm of this.roadMaterials) {
      rm.roughness = this.isRaining ? 0.24 : 0.82;
      rm.metalness = this.isRaining ? 0.28 : 0.08;
    }

    // Spreading headlights: real SpotLights + volumetric cones + bright asphalt glow pool!
    const beamMult = this.save.headlightUpgrade === 2 ? 1.45 : 1.0;
    const isDark = mode === 'night' || mode === 'sunset' || mode === 'dawn_fog' || mode === 'rain';
    const spIntensity = this.headlightsMode === 2 ? 78 * beamMult : this.headlightsMode === 1 ? 38 * beamMult : 0;
    const beamOn = this.headlightsMode > 0 && !this.garageMode;
    const coneOpacity = this.headlightsMode === 2 ? (isDark ? 0.24 : 0.08) : this.headlightsMode === 1 ? (isDark ? 0.14 : 0.045) : 0;
    const poolOpacity = this.headlightsMode === 2 ? (isDark ? 0.68 : 0.22) : this.headlightsMode === 1 ? (isDark ? 0.44 : 0.14) : 0;

    if (this.playerRig) {
      this.playerRig.spotLights.forEach((sp) => (sp.intensity = spIntensity));
      this.playerRig.headlightMats.forEach((hm) => (hm.emissiveIntensity = this.headlightsMode === 2 ? 3.4 : this.headlightsMode === 1 ? 2.2 : mode === 'night' ? 0.9 : 0.35));
      this.playerRig.headlightBeams.forEach((b, idx) => {
        b.visible = beamOn;
        if (this.headlightsMode === 2) {
          b.scale.set(1.18, idx < 2 ? 1.25 : 1.0, idx < 2 ? 1.25 : 1.28);
        } else {
          b.scale.set(0.95, 0.85, 0.85);
        }
      });
      this.playerRig.headlightBeamMats.forEach((bm, idx) => {
        bm.opacity = idx < 2 ? coneOpacity : poolOpacity;
      });
    }
  }

  private updateParticles(dt: number): void {
    const speedKmh = Math.abs(this.playerSpeedMs * 3.6);
    if (this.isRaining) {
      this.rainLines.position.set(this.playerPos.x, 0, this.playerPos.z);
      const arr = this.rainLines.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i + 1] -= 32 * dt;
        arr[i + 4] -= 32 * dt;
        if (arr[i + 1] < 0) {
          const ny = 24 + Math.random() * 14;
          arr[i + 1] = ny;
          arr[i + 4] = ny - 2.4;
        }
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }

    // Spawn wheel water splashes (in rain) OR dust clouds (when dry)
    if (speedKmh > 12) {
      const fx = Math.sin(this.playerHeading);
      const fz = Math.cos(this.playerHeading);
      const rx = fz;
      const rz = -fx;
      for (const side of [-1.25, 1.25]) {
        const wx = this.playerPos.x + rx * side - fx * 2.6;
        const wz = this.playerPos.z + rz * side - fz * 2.6;
        if (this.isRaining && this.splashParticles.length < 80) {
          this.splashParticles.push({
            x: wx,
            y: 0.35,
            z: wz,
            vx: (Math.random() - 0.5) * 3 - fx * speedKmh * 0.08,
            vy: 1.8 + Math.random() * 2.4,
            vz: (Math.random() - 0.5) * 3 - fz * speedKmh * 0.08,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.25,
          });
        } else if (!this.isRaining && this.dustParticles.length < 80 && Math.random() < 0.6) {
          this.dustParticles.push({
            x: wx,
            y: 0.45,
            z: wz,
            vx: (Math.random() - 0.5) * 2.2,
            vy: 0.8 + Math.random() * 1.4,
            vz: (Math.random() - 0.5) * 2.2,
            life: 0,
            maxLife: 0.75 + Math.random() * 0.45,
          });
        }
      }
    }

    const updateSet = (list: Particle[], pts: THREE.Points, gravity: number) => {
      const arr = pts.geometry.attributes.position.array as Float32Array;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          list.splice(i, 1);
          continue;
        }
        p.vy -= gravity * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.1, p.y + p.vy * dt);
        p.z += p.vz * dt;
      }
      for (let i = 0; i < arr.length / 3; i++) {
        const p = list[i];
        if (p) {
          arr[i * 3] = p.x;
          arr[i * 3 + 1] = p.y;
          arr[i * 3 + 2] = p.z;
        } else {
          arr[i * 3] = 0;
          arr[i * 3 + 1] = -999;
          arr[i * 3 + 2] = 0;
        }
      }
      pts.geometry.attributes.position.needsUpdate = true;
    };

    updateSet(this.splashParticles, this.splashPoints, 9.5);
    updateSet(this.dustParticles, this.dustPoints, 0.2);

    // Gradual mud build-up in rain / dust in dry
    if (speedKmh > 10 && !this.paused && this.started) {
      const rate = this.isRaining ? 0.0045 : 0.0008;
      this.save.mudLevel = Math.min(1, this.save.mudLevel + rate * dt);
      if (Math.abs(this.save.mudLevel - this.lastMudTextureValue) > 0.16) {
        this.refreshPlayerMudTextures();
      }
    }
  }

  private updatePlayerPhysics(dt: number): void {
    const spec = BUS_TIERS.find((t) => t.tier === this.save.activeTier) || BUS_TIERS[0];
    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    this.speedViolationCooldown = Math.max(0, this.speedViolationCooldown - dt);

    // Smooth steering
    const targetSteer = this.inputs.steer;
    this.playerSteer += (targetSteer - this.playerSteer) * Math.min(1, dt * 7.5);

    const hasFuel = this.save.fuel > 0.1;
    const isStopped = Math.abs(this.playerSpeedMs) < 0.2;
    const gearDir =
      this.save.gearMode === 'auto'
        ? this.autoGear === 'R'
          ? -1
          : this.autoGear === 'D'
            ? 1
            : 0
        : this.manualGear === -1
          ? -1
          : this.manualGear === 0
            ? 0
            : 1;

    const maxMs = (spec.maxSpeedKmh / 3.6) * (this.save.gearMode === 'manual' && this.manualGear > 0 ? 0.22 + this.manualGear * 0.16 : 1);
    const grip = this.isRaining ? 0.72 : 1.0;

    if (this.engineOn && hasFuel && !this.save.impounded && !this.handbrake && !this.inputs.handbrake) {
      if (this.inputs.throttle && gearDir !== 0 && !this.doorsOpen) {
        const accelVal = spec.accel * (gearDir === -1 ? 0.5 : 1) * grip;
        this.playerSpeedMs += gearDir * accelVal * dt;
        const fuelSaver = this.networkMode === 'offline' ? 0.75 : 1.0;
        this.save.fuel = Math.max(0, this.save.fuel - dt * ((0.048 + Math.abs(this.playerSpeedMs) * 0.002) / CORRIDOR_SCALE) * fuelSaver);
      } else if (this.inputs.throttle && this.doorsOpen) {
        this.showAlert('গেট খোলা! আগে গেট বন্ধ করুন।');
      }
    }

    if (this.inputs.brake || this.handbrake || this.inputs.handbrake) {
      const dec = spec.brakeForce * grip * (this.handbrake || this.inputs.handbrake ? 1.4 : 1);
      if (this.playerSpeedMs > 0) this.playerSpeedMs = Math.max(0, this.playerSpeedMs - dec * dt);
      else if (this.playerSpeedMs < 0) this.playerSpeedMs = Math.min(0, this.playerSpeedMs + dec * dt);
    } else {
      // Natural rolling drag
      this.playerSpeedMs *= Math.max(0, 1 - dt * 0.42);
      if (isStopped && !this.inputs.throttle) this.playerSpeedMs = 0;
    }

    // Clamp speeds
    const revMax = -7.5;
    if (this.playerSpeedMs > maxMs) this.playerSpeedMs = maxMs;
    if (this.playerSpeedMs < revMax) this.playerSpeedMs = revMax;

    // Turning physics (feels weighty like a real Hino AK coach!)
    const speedFactor = Math.min(1, Math.abs(this.playerSpeedMs) / 4.5);
    const dirSign = this.playerSpeedMs >= 0 ? 1 : -1;
    // Left button/steer is negative -> counter-clockwise (+Y yaw), Right is positive -> clockwise (-Y yaw)
    this.playerHeading -= this.playerSteer * dirSign * speedFactor * 1.15 * dt;

    const fx = Math.sin(this.playerHeading);
    const fz = Math.cos(this.playerHeading);
    this.playerPos.x += fx * this.playerSpeedMs * dt;
    this.playerPos.z += fz * this.playerSpeedMs * dt;

    // Keep player inside corridor bounds — seamlessly switch Dhaka branches & allow side-road driving!
    const closest = this.findClosestKm(this.playerPos.x, this.playerPos.z);
    if (closest.routeId !== this.routeId && this.currentKm >= 31.4) {
      this.routeId = closest.routeId;
      this.activeStops = getActiveStopsForRoute(closest.routeId);
      this.forkChosen = true;
      this.showRouteFork = false;
    }

    const distFromCenter = closest.dist;
    const isNearGulistan = Math.hypot(this.playerPos.x - GULISTAN_PT.x, this.playerPos.z - GULISTAN_PT.z) < 62;
    const nearServiceBay =
      this.pumpWorldPos.some((e) => this.playerPos.distanceTo(e.pos) < 42) ||
      this.washWorldPos.some((e) => this.playerPos.distanceTo(e.pos) < 34);
    const onSideRoad = this.sideRoadCenters.some(
      (sr) => Math.hypot(this.playerPos.x - sr.x, this.playerPos.z - sr.z) < sr.radius,
    );
    const maxLat = isNearGulistan ? 58 : onSideRoad ? ROAD_HALF_WIDTH + 48 : nearServiceBay ? ROAD_HALF_WIDTH + 40 : ROAD_HALF_WIDTH + 4.5;
    if (distFromCenter > maxLat) {
      const sample = this.sampleCorridor(closest.km, this.routeId);
      const pushDir = closest.signedRight > 0 ? 1 : -1;
      this.playerPos.x = sample.pos.x + sample.right.x * pushDir * maxLat;
      this.playerPos.z = sample.pos.z + sample.right.z * pushDir * maxLat;
      this.playerSpeedMs *= 0.84;
    }

    // Solid building/landmark collision walls — NEVER clip inside buildings or roadside walls!
    for (const obs of this.solidObstacles) {
      const dx = this.playerPos.x - obs.x;
      const dz = this.playerPos.z - obs.z;
      const minD = obs.radius + 2.4;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 0.001) {
        const d = Math.sqrt(d2);
        this.playerPos.x = obs.x + (dx / d) * minD;
        this.playerPos.z = obs.z + (dz / d) * minD;
        this.playerSpeedMs *= 0.35;
      }
    }
    const busPad = 2.3;
    for (const b of this.sceneryBuildingOBBs) {
      const dx = this.playerPos.x - b.x;
      const dz = this.playerPos.z - b.z;
      const maxR = b.hw + b.hd + busPad;
      if (dx * dx + dz * dz > maxR * maxR) continue;
      const lx = dx * b.cos - dz * b.sin;
      const lz = dx * b.sin + dz * b.cos;
      const px = b.hw + busPad - Math.abs(lx);
      const pz = b.hd + busPad - Math.abs(lz);
      if (px > 0 && pz > 0) {
        let corrLx = 0;
        let corrLz = 0;
        if (px < pz) {
          corrLx = (lx >= 0 ? 1 : -1) * px;
        } else {
          corrLz = (lz >= 0 ? 1 : -1) * pz;
        }
        this.playerPos.x += corrLx * b.cos + corrLz * b.sin;
        this.playerPos.z += -corrLx * b.sin + corrLz * b.cos;
        this.playerSpeedMs *= 0.4;
      }
    }

    const targetY = getBridgeElevation(closest.km, this.routeId);
    this.playerPos.y += (targetY - this.playerPos.y) * Math.min(1, dt * 12);

    const prevKm = this.currentKm;
    this.currentKm = closest.km;
    this.distanceTraveledLegKm += Math.abs(this.currentKm - prevKm);

    // RPM synth curve
    const speedKmh = Math.abs(this.playerSpeedMs * 3.6);
    const targetRpm = this.engineOn ? 780 + (speedKmh / Math.max(20, spec.maxSpeedKmh)) * 2150 + (this.inputs.throttle ? 260 : 0) : 0;
    this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * 6);
    this.audio.updateAmbient(this.engineOn, this.rpm, speedKmh, this.isRaining);

    // Subtle chassis pitch & roll
    const targetPitch = (this.inputs.brake ? 0.025 : 0) - (this.inputs.throttle && this.playerSpeedMs > 0 ? 0.015 : 0);
    const targetRoll = this.playerSteer * Math.min(1, speedKmh / 50) * 0.03;
    this.suspensionPitch += (targetPitch - this.suspensionPitch) * Math.min(1, dt * 7);
    this.suspensionRoll += (targetRoll - this.suspensionRoll) * Math.min(1, dt * 7);

    // Overspeed police check near Nabinagar / Asad Gate / Gulistan (fine = ৳100, raised limit for faster buses!)
    if (speedKmh > 118 && this.speedViolationCooldown <= 0 && (Math.abs(this.currentKm - 13.5) < 0.4 || Math.abs(this.currentKm - 32) < 0.5)) {
      this.speedViolationCooldown = 25;
      this.addPoliceCase('অতিরিক্ত গতি (স্পিড ক্যামেরা)', 100);
    }

    // Visual rig sync
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.order = 'YXZ';
    this.playerRig.group.rotation.y = this.playerHeading;
    this.playerRig.group.rotation.x = this.suspensionPitch;
    this.playerRig.group.rotation.z = this.suspensionRoll;

    // Spin wheels & steer front wheel visual
    const wheelRadius = this.playerRig.isCustomGlb ? 0.465 : 0.54;
    const wheelSpin = (this.playerSpeedMs * dt) / wheelRadius;
    this.playerRig.wheels.forEach((w) => (w.rotation.x += wheelSpin));
    this.playerRig.frontWheelSteerPivots?.forEach((p) => (p.rotation.y = -this.playerSteer * 0.42));
    if (this.playerRig.steeringWheel) this.playerRig.steeringWheel.rotation.z = -this.playerSteer * 2.2;
    if (this.playerRig.driverArmsPivot) this.playerRig.driverArmsPivot.rotation.z = -this.playerSteer * 0.28;
    if (this.playerRig.frontDoor) {
      const targetDoor = this.doorsOpen ? -1.15 : 0;
      this.playerRig.frontDoor.rotation.y += (targetDoor - this.playerRig.frontDoor.rotation.y) * Math.min(1, dt * 6);
    }
    (this.playerRig.damageOverlay.material as THREE.MeshStandardMaterial).opacity = Math.max(
      0,
      ((100 - this.save.health) / 100) * 0.55,
    );

    // Brake lights
    this.playerRig.brakeLights.forEach((bm) => (bm.emissiveIntensity = this.inputs.brake || this.handbrake ? 2.1 : 0.2));

    // Indicators blinking
    this.indicatorTimer += dt;
    if (this.indicatorTimer >= 0.48) {
      this.indicatorTimer = 0;
      this.indicatorBlinkOn = !this.indicatorBlinkOn;
      if (this.indicator !== 'none' && this.indicatorBlinkOn) this.audio.playIndicatorTick();
    }
    const leftOn = this.indicatorBlinkOn && (this.indicator === 'left' || this.indicator === 'hazard');
    const rightOn = this.indicatorBlinkOn && (this.indicator === 'right' || this.indicator === 'hazard');
    this.playerRig.leftIndicators.forEach((m) => (m.emissiveIntensity = leftOn ? 2.0 : 0));
    this.playerRig.rightIndicators.forEach((m) => (m.emissiveIntensity = rightOn ? 2.0 : 0));

    // Wipers (automatically wipe windshield in rain or manual wiperMode!)
    if (this.wiperMode > 0) {
      const freq = this.wiperMode === 2 ? 7.5 : 4.2;
      const amp = this.playerRig.isCustomGlb ? 0.54 : 0.72;
      const angle = Math.sin(this.elapsed * freq) * amp;
      this.playerRig.wipers.forEach((w) => (w.rotation.z = angle));
    } else {
      this.playerRig.wipers.forEach((w) => {
        w.rotation.z += (0 - w.rotation.z) * Math.min(1, dt * 8);
      });
    }

    // Move shadow-casting directional light with player
    this.sunLight.position.set(this.playerPos.x + 110, this.playerPos.y + 150, this.playerPos.z + 70);
    this.sunLight.target.position.copy(this.playerPos);
  }

  private updateTraffic(dt: number): void {
    // Update all 11 traffic signals (staggered 28s cycle: 12s green, 3s yellow, 13s red) + waving police arm!
    const waveAngle = Math.sin(this.elapsed * 5.2) * 0.55 - 0.65;
    for (const sig of this.trafficSignals) {
      const cycle = (this.elapsed + sig.offsetSec) % 28;
      sig.state = cycle < 12 ? 'green' : cycle < 15 ? 'yellow' : 'red';
      sig.redMat.emissiveIntensity = sig.state === 'red' ? 3.2 : 0.08;
      sig.yellowMat.emissiveIntensity = sig.state === 'yellow' ? 3.0 : 0.08;
      sig.greenMat.emissiveIntensity = sig.state === 'green' ? 3.2 : 0.08;
      sig.armPivot.rotation.z = sig.state === 'red' ? -1.45 : waveAngle;

      // Red light camera / police enforcement (৳100 fine if player runs red at > 12 km/h)
      if (this.started && !this.garageMode && sig.state === 'red' && (sig.branch === 'shared' || sig.branch === this.routeId)) {
        const dKm = Math.abs(this.currentKm - sig.km);
        const speedKmh = Math.abs(this.playerSpeedMs * 3.6);
        if (dKm < 0.06 && speedKmh > 12 && this.elapsed - sig.lastFineAt > 18) {
          sig.lastFineAt = this.elapsed;
          this.addPoliceCase(`${sig.name} রেড সিগন্যাল অমান্য`, 100);
        }
      }
    }

    const bstHour = this.bstNow.getHours();
    const isRushHour = (bstHour >= 7 && bstHour <= 11) || (bstHour >= 16 && bstHour <= 22);
    const inJam = JAM_ZONES.some(
      (j) =>
        (j.branch === 'shared' || j.branch === this.routeId) &&
        this.isJamZoneActive(j) &&
        this.currentKm >= j.kmStart - 0.2 &&
        this.currentKm <= j.kmEnd + 0.2,
    );

    for (const v of this.traffic) {
      const dirSign = v.direction === 'outbound' ? 1 : -1;

      // Scaled persistence window for 4.2x corridor so traffic stays lively around player!
      const tooFarBehind = v.direction === 'return' ? v.km < this.currentKm - 0.45 : v.km < this.currentKm - 0.55;
      const tooFarAhead = v.direction === 'return' ? v.km > this.currentKm + 1.45 : v.km > this.currentKm + 1.65;
      if (tooFarBehind || tooFarAhead) {
        if (v.direction === 'return') {
          // Keep right-side oncoming carriageway naturally flowing from ahead
          v.km = Math.max(0.08, Math.min(TOTAL_CORRIDOR_KM - 0.1, this.currentKm + 0.3 + Math.random() * 1.05));
        } else {
          const spawnAhead = Math.random() > 0.28;
          const offset = spawnAhead ? 0.38 + Math.random() * 1.15 : -(0.2 + Math.random() * 0.3);
          v.km = Math.max(0.05, Math.min(TOTAL_CORRIDOR_KM - 0.08, this.currentKm + offset));
        }
        v.routeId = this.routeId;
        v.overtaking = false;
        v.targetLaneOffset = v.id % 2 === 0 ? 5.04 : -5.04;
      }

      // Compute world pose along 4-lane carriageway
      const s = this.sampleCorridor(v.km, this.routeId);
      const sideSign = v.direction === 'outbound' ? -1 : 1;
      const lat = sideSign * CARRIAGEWAY_OFFSET + v.laneOffset;
      const wx = s.pos.x + s.right.x * lat;
      const wz = s.pos.z + s.right.z * lat;
      const fx = dirSign * s.tangent.x;
      const fz = dirSign * s.tangent.z;

      const dxP = this.playerPos.x - wx;
      const dzP = this.playerPos.z - wz;
      const distP = Math.hypot(dxP, dzP);
      const aheadDot = dxP * fx + dzP * fz;

      v.hornCooldown = Math.max(0, v.hornCooldown - dt);
      v.braking = false;

      // Bumper-to-bumper slowdown inside active live/rush-hour JAM_ZONES
      const matchedJam = JAM_ZONES.find(
        (j) => (j.branch === 'shared' || j.branch === this.routeId) && this.isJamZoneActive(j) && v.km >= j.kmStart && v.km <= j.kmEnd,
      );
      const vInJam = Boolean(matchedJam);
      const liveSev = matchedJam ? this.liveTrafficZones[matchedJam.id] || matchedJam.severity : null;
      let targetSpeed = vInJam || inJam ? (liveSev === 'heavy' || isRushHour ? 2.6 : 5.4) : v.baseSpeedMs;
      if (vInJam) v.braking = true;

      // Stop AI vehicles cleanly at RED traffic signals!
      const redAhead = this.trafficSignals.some((sig) => {
        if (sig.state !== 'red') return false;
        if (sig.branch !== 'shared' && sig.branch !== this.routeId) return false;
        const dk = (sig.km - v.km) * dirSign;
        return dk > 0.008 && dk < 0.055;
      });
      if (redAhead) {
        v.braking = true;
        targetSpeed = 0;
      }

      // COMMITTED OVERTAKING AI (zero back-and-forth jitter!)
      const passingLane = sideSign * -5.4; // true RIGHT passing lane on 1.2x widened 4-lane highway
      const latDiff = Math.abs(dxP * s.right.x + dzP * s.right.z);

      if (v.overtaking) {
        // Stay firmly committed in passing lane until cleanly past player bumper!
        v.targetLaneOffset = v.overtakeLane;
        targetSpeed = Math.min(targetSpeed, v.baseSpeedMs * 1.12);
        if (aheadDot < -v.length - 8.5 || distP > 40) {
          v.overtaking = false;
          v.targetLaneOffset = v.id % 2 === 0 ? 5.04 : -5.04;
        }
      } else if (aheadDot > 0 && distP < 34 + v.length * 0.7 && latDiff < 5.0 && Math.abs(this.playerSpeedMs) < v.baseSpeedMs * 0.8) {
        const passBlocked = this.traffic.some((other) => {
          if (other.id === v.id || other.direction !== v.direction) return false;
          const dk = (other.km - v.km) * dirSign;
          return dk > -0.16 && dk < 0.34 && Math.abs(other.laneOffset - passingLane) < 3.2;
        });

        if (!passBlocked && distP > 8.5) {
          v.overtaking = true;
          v.overtakeLane = passingLane;
          v.targetLaneOffset = passingLane;
          targetSpeed = Math.max(12, v.baseSpeedMs * 1.05);
        } else {
          // Blocked: brake cleanly to stop ~14m behind bumper & honk politely!
          v.braking = true;
          targetSpeed = distP < 14.0 + v.length * 0.5 ? 0 : Math.max(0, Math.abs(this.playerSpeedMs) * 0.6);
          if (v.hornCooldown <= 0 && this.started && !this.garageMode && distP < 24) {
            v.hornCooldown = 3.2 + Math.random() * 1.8;
            this.audio.playAiHorn(Math.max(0.22, 1 - distP / 32));
          }
        }
      } else if (distP > 36) {
        v.targetLaneOffset = v.id % 2 === 0 ? 5.04 : -5.04;
      }

      // Check realistic spacing with other AI ahead in same lane so traffic spreads smoothly
      for (const other of this.traffic) {
        if (other.id === v.id || other.direction !== v.direction) continue;
        const dk = (other.km - v.km) * dirSign;
        if (dk > 0 && dk < 0.07 && Math.abs(other.laneOffset - v.laneOffset) < 2.9) {
          v.braking = true;
          targetSpeed = Math.min(targetSpeed, dk < 0.03 ? 0 : other.speedMs * 0.85);
        }
      }

      v.speedMs += (targetSpeed - v.speedMs) * Math.min(1, dt * (v.braking ? 7.5 : 3.4));
      v.laneOffset += (v.targetLaneOffset - v.laneOffset) * Math.min(1, dt * 3.0);
      const unitsPerKm = v.km < SHARED_END_KM ? SHARED_UNITS_PER_KM : BRANCH_UNITS_PER_KM;
      v.km += (v.speedMs * dirSign * dt) / unitsPerKm;

      if (v.km <= 0.1) v.direction = 'outbound';
      if (v.km >= TOTAL_CORRIDOR_KM - 0.1) v.direction = 'return';

      v.group.position.set(wx, s.pos.y, wz);
      v.group.rotation.y = Math.atan2(fx, fz);
      v.wheels.forEach((w) => (w.rotation.x += (v.speedMs * dt) / 0.42));
      v.brakeMat.emissiveIntensity = v.braking ? 2.0 : 0.18;

      // Exact 2D OBB (SAT) collision matching real rendered bodies — clear gaps ALWAYS let the bus pass!
      if (this.started && !this.paused && !this.garageMode && distP < 12.5) {
        const pFx = Math.sin(this.playerHeading);
        const pFz = Math.cos(this.playerHeading);
        const pRx = pFz;
        const pRz = -pFx;
        const pHL = 4.95;
        const pHW = 1.18;

        const vRx = fz;
        const vRz = -fx;
        const vHL = Math.max(0.85, v.length * 0.46);
        const vHW = Math.max(0.42, (v.width || 1.8) * 0.46);

        let minOverlap = Infinity;
        let mtvX = 0;
        let mtvZ = 0;
        let separated = false;

        const testAxis = (ax: number, az: number) => {
          const proj = dxP * ax + dzP * az;
          const dist = Math.abs(proj);
          const rP = pHL * Math.abs(pFx * ax + pFz * az) + pHW * Math.abs(pRx * ax + pRz * az);
          const rV = vHL * Math.abs(fx * ax + fz * az) + vHW * Math.abs(vRx * ax + vRz * az);
          const overlap = rP + rV - dist;
          if (overlap <= 0) {
            separated = true;
            return;
          }
          if (overlap < minOverlap) {
            minOverlap = overlap;
            const sign = proj >= 0 ? 1 : -1;
            mtvX = ax * sign;
            mtvZ = az * sign;
          }
        };

        testAxis(pFx, pFz);
        if (!separated) testAxis(pRx, pRz);
        if (!separated) testAxis(fx, fz);
        if (!separated) testAxis(vRx, vRz);

        if (!separated && minOverlap > 0.02) {
          const playerSpeedKmh = Math.abs(this.playerSpeedMs * 3.6);
          if (playerSpeedKmh < 8) {
            // Player is stopped/boarding passengers: push AI gently back and NEVER punish player!
            v.speedMs = 0;
            v.braking = true;
            v.km -= dirSign * 0.012;
            if (v.hornCooldown <= 0) {
              v.hornCooldown = 3.5;
              this.audio.playAiHorn(0.6);
            }
          } else {
            const push = Math.min(minOverlap + 0.03, 0.9);
            this.playerPos.x += mtvX * push;
            this.playerPos.z += mtvZ * push;
            const isSideScrape = Math.abs(mtvX * pRx + mtvZ * pRz) > 0.7;
            const relSpeed = Math.abs(this.playerSpeedMs - v.speedMs * (v.direction === this.direction ? 1 : -1));
            if (isSideScrape) {
              // Real contact on the side: prevent passing through, gentle scrape slowdown without stopping dead
              this.playerSpeedMs *= 0.88;
            } else {
              this.playerSpeedMs *= 0.42;
            }
            if ((!isSideScrape && relSpeed > 5.5) || relSpeed > 11.0) {
              if (this.collisionCooldown <= 0) {
                this.collisionCooldown = 3.5;
                this.audio.playCollision(Math.min(1, relSpeed / 18));
                this.save.health = Math.max(15, this.save.health - Math.round(relSpeed * 0.55));
                this.addPoliceCase('গাড়ির সাথে সংঘর্ষ', 100);
              }
            }
          }
        }
      }
    }
  }

  private updateStopsPassengersAndHelper(dt: number): void {
    const speedKmh = Math.abs(this.playerSpeedMs * 3.6);

    // Route fork prompt near Asad Gate (outbound 31.3..32.0 km)
    if (this.direction === 'outbound' && !this.forkChosen && this.currentKm >= 31.1 && this.currentKm <= 32.15) {
      this.showRouteFork = true;
    } else if (this.currentKm < 30.8 || this.forkChosen) {
      this.showRouteFork = false;
    }

    // Physical U-turn check at Gulistan Bus Stop!
    const distGulistan = Math.hypot(this.playerPos.x - GULISTAN_PT.x, this.playerPos.z - GULISTAN_PT.z);
    if (this.direction === 'outbound' && (this.currentKm >= 39.65 || distGulistan < 32)) {
      this.canUturnAtGulistan = true;
      if (distGulistan < 22 && !this.completedLeg && speedKmh < 12) {
        this.completedLeg = {
          direction: 'outbound',
          passengers: this.passengersLeg,
          fare: this.fareEarnedTrip,
          fines: this.finesLeg,
          distanceKm: Number(this.distanceTraveledLegKm.toFixed(1)),
        };
        this.save.totalTrips += 1;
        this.persist();
      }
    } else {
      this.canUturnAtGulistan = false;
    }

    // Detect player turning around physically at Gulistan onto return carriageway!
    if (this.direction === 'outbound' && distGulistan < 34) {
      const s = this.sampleCorridor(39.7, this.routeId);
      const busFx = Math.sin(this.playerHeading);
      const busFz = Math.cos(this.playerHeading);
      const dotForward = busFx * s.tangent.x + busFz * s.tangent.z;
      if (dotForward < -0.55) {
        this.direction = 'return';
        this.completedLeg = null;
        this.lastCalledStopId = '';
        this.lastAnnouncedDropStopId = '';
      }
    }

    // Detect return arrival at Dhulivita Bus Stop
    if (this.direction === 'return' && this.currentKm <= 0.16 && speedKmh < 10 && !this.completedLeg && this.distanceTraveledLegKm > 2) {
      this.completedLeg = {
        direction: 'return',
        passengers: this.passengersLeg,
        fare: this.fareEarnedTrip,
        fines: this.finesLeg,
        distanceKm: Number(this.distanceTraveledLegKm.toFixed(1)),
      };
      this.save.totalTrips += 1;
      this.persist();
    }

    // Track low fuel state (HUD fuel badge highlights below 30%; no conductor voice)
    const spec = BUS_TIERS.find((t) => t.tier === this.save.activeTier) || BUS_TIERS[0];
    const fuelPct = (this.save.fuel / Math.max(1, spec.tankCapacity)) * 100;
    if (fuelPct <= 30 && !this.fuelLowWarned) {
      this.fuelLowWarned = true;
    }

    // Near Pump prompt ONLY when fuel is getting low (<= 30%) OR player pulls directly inside the pump forecourt!
    this.nearPump = null;
    for (const entry of this.pumpWorldPos) {
      const dist = this.playerPos.distanceTo(entry.pos);
      if (dist < 18.5 || (fuelPct <= 30 && dist < 34)) {
        this.nearPump = entry.pump;
        break;
      }
    }
    this.nearWash = null;
    for (const entry of this.washWorldPos) {
      if (this.playerPos.distanceTo(entry.pos) < 22) {
        this.nearWash = entry.wash;
        break;
      }
    }

    // Auto drop-off callout BEFORE reaching passenger's exact destination stop (strictly once per stop)!
    const nextInfo = this.getNextStopInfo();
    if (this.lastAnnouncedDropStopId && this.lastAnnouncedDropStopId !== nextInfo.stop.id) {
      this.lastAnnouncedDropStopId = '';
    }
    if (nextInfo.distM <= 320 && nextInfo.distM >= 35) {
      const hasDropPassenger = this.boarded.some(
        (p) => p.destStopId === nextInfo.stop.id && !p.announcedDrop,
      );
      if (hasDropPassenger && this.lastAnnouncedDropStopId !== nextInfo.stop.id) {
        this.lastAnnouncedDropStopId = nextInfo.stop.id;
        for (const p of this.boarded) {
          if (p.destStopId === nextInfo.stop.id) p.announcedDrop = true;
        }
        this.audio.speakConductorCallout(getDropoffCallout().id);
      }
    }

    // Check if stopped at a bus stop
    let currentStop: StopDef | null = null;
    for (const st of this.activeStops) {
      const sp = this.stopWorldPos.get(st.id);
      if (sp && this.playerPos.distanceTo(sp) < 32) {
        currentStop = st;
        break;
      }
    }
    this.atStop = currentStop;

    // Reset lastCalledStopId whenever bus drives > 65m away from previously called stop!
    if (this.lastCalledStopId) {
      const cleanId = this.lastCalledStopId.replace('_done', '');
      const prevSp = this.stopWorldPos.get(cleanId);
      if (prevSp && this.playerPos.distanceTo(prevSp) > 65) {
        this.lastCalledStopId = '';
      }
    }

    if (currentStop && speedKmh < 5) {
      // Exact directional Bengali conductor callout at every stop
      if (this.lastCalledStopId !== currentStop.id && this.lastCalledStopId !== `${currentStop.id}_done`) {
        this.lastCalledStopId = currentStop.id;
        const callout = getConductorStopCallout(this.direction, currentStop.km);
        if (callout) {
          this.audio.speakConductorCallout(callout.id);
        }
      }

      if (this.doorsOpen) {
        this.boardingTimer += dt;
        const fx = Math.sin(this.playerHeading);
        const fz = Math.cos(this.playerHeading);
        const leftX = fz; // local +X is true LEFT kerb side!
        const leftZ = -fx;
        const doorWorldPos = new THREE.Vector3(
          this.playerPos.x + leftX * 1.48 + fx * 4.2,
          this.playerPos.y,
          this.playerPos.z + leftZ * 1.48 + fz * 4.2,
        );

        if (this.boardingTimer >= 0.72) {
          this.boardingTimer = 0;

          // 1) Alight passengers for this stop — physically walking out of front left door!
          const dropIdx = this.boarded.findIndex((p) => p.destStopId === currentStop!.id);
          if (dropIdx !== -1) {
            const removed = this.boarded.splice(dropIdx, 1)[0];
            if (this.playerRig) syncSeatedPassengersOnRig(this.playerRig, this.boarded);
            const walkMesh = buildPassengerModel(removed.uniform);
            walkMesh.position.copy(doorWorldPos);
            this.scene.add(walkMesh);
            const curbEnd = new THREE.Vector3(
              doorWorldPos.x + leftX * (3.2 + Math.random() * 1.8) + fx * (Math.random() - 0.5) * 3.0,
              this.playerPos.y,
              doorWorldPos.z + leftZ * (3.2 + Math.random() * 1.8) + fz * (Math.random() - 0.5) * 3.0,
            );
            this.walkingPassengers.push({
              mesh: walkMesh,
              mode: 'alight',
              start: doorWorldPos.clone(),
              end: curbEnd,
              progress: 0,
              duration: 1.55,
              phase: Math.random() * Math.PI * 2,
              uniform: removed.uniform,
              stop: currentStop,
            });
            return;
          }

          // 2) Board waiting crowd members from the active carriageway side (outbound -1 or return +1)!
          const activeSide: -1 | 1 = this.direction === 'outbound' ? -1 : 1;
          const crowd =
            this.crowds.find((c) => c.stopId === currentStop!.id && c.sideSign === activeSide) ||
            this.crowds.find((c) => c.stopId === currentStop!.id);
          const alreadyWalkingBoard = this.walkingPassengers.filter((w) => w.mode === 'board').length;
          if (crowd && this.boarded.length + alreadyWalkingBoard < spec.seatCapacity) {
            const waiting = crowd.actors.find((a) => a.active && a.boardProgress === 0);
            if (waiting) {
              waiting.boardProgress = 0.01;
              const worldStart = new THREE.Vector3();
              waiting.mesh.getWorldPosition(worldStart);
              worldStart.y = Math.max(worldStart.y, this.playerPos.y + 0.24);
              waiting.mesh.visible = false;

              const walkMesh = buildPassengerModel(waiting.uniform);
              walkMesh.position.copy(worldStart);
              this.scene.add(walkMesh);

              this.walkingPassengers.push({
                mesh: walkMesh,
                mode: 'board',
                start: worldStart,
                end: doorWorldPos.clone(),
                progress: 0,
                duration: Math.max(1.15, Math.min(2.6, worldStart.distanceTo(doorWorldPos) / 2.2)),
                phase: Math.random() * Math.PI * 2,
                uniform: waiting.uniform,
                stop: currentStop,
                crowdActor: waiting,
              });
            } else if (alreadyWalkingBoard === 0 && this.lastCalledStopId === currentStop.id) {
              this.lastCalledStopId = `${currentStop.id}_done`;
            }
          }
        }
      }
    }
  }

  private updateWalkingPassengers(dt: number): void {
    const fx = Math.sin(this.playerHeading);
    const fz = Math.cos(this.playerHeading);
    const leftX = fz;
    const leftZ = -fx;

    for (let i = this.walkingPassengers.length - 1; i >= 0; i--) {
      const wp = this.walkingPassengers[i];
      wp.progress += dt / wp.duration;

      // Track moving door target while boarding if bus adjusts slightly
      if (wp.mode === 'board') {
        wp.end.set(
          this.playerPos.x + leftX * 1.42 + fx * 4.15,
          this.playerPos.y,
          this.playerPos.z + leftZ * 1.42 + fz * 4.15,
        );
      }

      const t = Math.min(1, wp.progress);
      wp.mesh.position.lerpVectors(wp.start, wp.end, t);
      const dx = wp.end.x - wp.start.x;
      const dz = wp.end.z - wp.start.z;
      wp.mesh.rotation.y = Math.atan2(dx, dz);

      // Animate swinging legs & arms + natural stride bob!
      wp.phase += dt * 10.5;
      const anim = wp.mesh.userData.anim as
        | { leftLeg?: THREE.Object3D; rightLeg?: THREE.Object3D; leftArm?: THREE.Object3D; rightArm?: THREE.Object3D }
        | undefined;
      if (anim) {
        const swing = Math.sin(wp.phase) * 0.55;
        if (anim.leftLeg) anim.leftLeg.rotation.x = swing;
        if (anim.rightLeg) anim.rightLeg.rotation.x = -swing;
        if (anim.leftArm) anim.leftArm.rotation.x = -swing * 0.7;
        if (anim.rightArm) anim.rightArm.rotation.x = swing * 0.7;
      }
      wp.mesh.position.y += Math.abs(Math.sin(wp.phase)) * 0.06;

      if (t >= 1) {
        this.scene.remove(wp.mesh);
        this.walkingPassengers.splice(i, 1);

        if (wp.mode === 'board') {
          if (wp.crowdActor) {
            wp.crowdActor.active = false;
            wp.crowdActor.boardProgress = 1;
          }
          const ordered = this.direction === 'outbound' ? this.activeStops : [...this.activeStops].reverse();
          const curIdx = ordered.findIndex((s) => s.id === wp.stop.id);
          const futureStops = ordered.slice(curIdx + 1);
          if (futureStops.length > 0) {
            const dest = futureStops[Math.floor(Math.random() * futureStops.length)];
            // Higher, realistic distance-varied fares (Online mode gives +30% bonus fare!)
            const distKm = Math.abs(dest.km - wp.stop.km);
            const baseFare = Math.max(30, Math.round((30 + distKm * 5.2) / 5) * 5);
            const fare = this.networkMode === 'online' ? Math.round((baseFare * 1.3) / 5) * 5 : baseFare;
            this.boarded.push({
              id: `p-${Date.now()}-${Math.random()}`,
              destStopId: dest.id,
              destStopName: dest.calloutName,
              fare,
              uniform: wp.uniform,
              announcedDrop: false,
            });
            if (this.playerRig) syncSeatedPassengersOnRig(this.playerRig, this.boarded);
            this.save.cash += fare;
            this.save.totalEarnings += fare;
            this.save.totalPassengers += 1;
            this.fareEarnedTrip += fare;
            this.passengersLeg += 1;
            this.audio.playCashPing();
          }
        }
      }
    }
  }

  private updateCamera(dt: number): void {
    const fx = Math.sin(this.playerHeading);
    const fz = Math.cos(this.playerHeading);
    const rx = fz; // local +X = true LEFT kerb side
    const rz = -fx;

    if (this.garageMode) {
      // Live 3D BSBD-style interactive Garage Showroom Orbit Camera!
      const lerpG = Math.min(1, dt * 8);
      if (this.garageFocusMode === 'interior') {
        const yOff = this.playerRig?.cockpitCamOffset?.y ?? (this.playerRig?.isCustomGlb ? -0.08 : 0);
        const zOff = this.playerRig?.cockpitCamOffset?.z ?? 0;
        this._camPos.set(
          this.playerPos.x - rx * 0.6 + fx * (3.55 + zOff),
          this.playerPos.y + 2.18 + yOff,
          this.playerPos.z - rz * 0.6 + fz * (3.55 + zOff),
        );
        this._camTarget.set(
          this.playerPos.x - rx * 0.68 + fx * (5.4 + zOff),
          this.playerPos.y + 1.56 + yOff,
          this.playerPos.z - rz * 0.68 + fz * (5.4 + zOff),
        );
      } else {
        this.garageYaw += (this.garageTargetYaw - this.garageYaw) * lerpG;
        this.garagePitch += (this.garageTargetPitch - this.garagePitch) * lerpG;
        this.garageDist += (this.garageTargetDist - this.garageDist) * lerpG;

        const worldAngle = this.playerHeading + this.garageYaw;
        const cosP = Math.cos(this.garagePitch);
        const targetY = this.garageFocusMode === 'wheels' ? 0.95 : 1.75;
        this._camPos.set(
          this.playerPos.x + Math.sin(worldAngle) * this.garageDist * cosP,
          this.playerPos.y + 1.8 + Math.sin(this.garagePitch) * this.garageDist,
          this.playerPos.z + Math.cos(worldAngle) * this.garageDist * cosP,
        );
        this._camTarget.set(this.playerPos.x, this.playerPos.y + targetY, this.playerPos.z);
      }
    } else if (!this.started) {
      // Hero live 3D showcase orbit around D.LINK bus on Dhulivita road!
      const angle = this.elapsed * 0.22;
      this._camPos.set(
        this.playerPos.x + Math.sin(angle) * 14.5,
        this.playerPos.y + 4.4,
        this.playerPos.z + Math.cos(angle) * 14.5,
      );
      this._camTarget.set(this.playerPos.x, this.playerPos.y + 2.0, this.playerPos.z);
    } else if (
      (this.save.gearMode === 'auto' ? this.autoGear === 'R' : this.manualGear === -1) ||
      this.playerSpeedMs < -0.25 ||
      (this.inputs.brake && Math.abs(this.playerSpeedMs * 3.6) < 14)
    ) {
      // Auto Rear-View Backup Camera when braking slowly or reversing!
      this._camPos.set(
        this.playerPos.x + fx * 10.6 + rx * 0.35,
        this.playerPos.y + 4.9,
        this.playerPos.z + fz * 10.6 + rz * 0.35,
      );
      this._camTarget.set(
        this.playerPos.x - fx * 22,
        this.playerPos.y + 1.35,
        this.playerPos.z - fz * 22,
      );
    } else if (this.cameraMode === 'cockpit') {
      // Full driver cockpit view: steering wheel, glowing gauges, windshield DLBS banner & road ahead!
      const yOff = this.playerRig?.cockpitCamOffset?.y ?? (this.playerRig?.isCustomGlb ? -0.08 : 0);
      const zOff = this.playerRig?.cockpitCamOffset?.z ?? 0;
      this._camPos.set(
        this.playerPos.x - rx * 0.68 + fx * (3.55 + zOff),
        this.playerPos.y + 2.16 + yOff,
        this.playerPos.z - rz * 0.68 + fz * (3.55 + zOff),
      );
      this._camTarget.set(
        this.playerPos.x - rx * 0.48 + fx * (22 + zOff),
        this.playerPos.y + 1.84 + yOff,
        this.playerPos.z - rz * 0.48 + fz * (22 + zOff),
      );
    } else if (this.cameraMode === 'side') {
      this._camPos.set(this.playerPos.x + rx * 11.5 - fx * 3.5, this.playerPos.y + 4.1, this.playerPos.z + rz * 11.5 - fz * 3.5);
      this._camTarget.set(this.playerPos.x + fx * 3, this.playerPos.y + 1.8, this.playerPos.z + fz * 3);
    } else {
      // Dynamic chase camera
      const dist = 13.8 + Math.min(3.2, Math.abs(this.playerSpeedMs) * 0.14);
      this._camPos.set(this.playerPos.x - fx * dist, this.playerPos.y + 5.2, this.playerPos.z - fz * dist);
      this._camTarget.set(this.playerPos.x + fx * 10, this.playerPos.y + 2.2, this.playerPos.z + fz * 10);
    }

    const targetFov = this.cameraMode === 'cockpit' && !this.garageMode && this.started ? 68 : 58;
    if (Math.abs(this.camera.fov - targetFov) > 0.2) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
      this.camera.updateProjectionMatrix();
    }

    const lerpRate = Math.min(1, dt * (this.cameraMode === 'cockpit' || this.garageMode ? 12 : 7.5));
    this.camera.position.lerp(this._camPos, lerpRate);
    this.camera.lookAt(this._camTarget);

    // Keep seated driver visible from all exterior views, hide inside 1st-person cockpit camera to avoid clipping
    if (this.playerRig?.driverGroup) {
      const hideDriver =
        (this.garageMode && this.garageFocusMode === 'interior') ||
        (!this.garageMode && this.started && this.cameraMode === 'cockpit');
      this.playerRig.driverGroup.visible = !hideDriver;
    }
  }

  private connectMultiplayer(): void {
    if (typeof window === 'undefined' || this.disposed || this.networkMode !== 'online') return;
    try {
      const url = getWsUrl('/ws/dlbs');
      const ws = new WebSocket(url);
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
                if (p.id !== this.myPlayerId && (p.mode || 'bus') === 'bus') this.upsertRemotePlayer(p);
              }
            }
          } else if (msg.type === 'player:joined' || msg.type === 'player:state') {
            const p = msg.player as RemotePlayerState;
            if (p && p.id !== this.myPlayerId && (p.mode || 'bus') === 'bus') this.upsertRemotePlayer(p);
          } else if (msg.type === 'player:left') {
            const actor = this.remoteBuses.get(msg.playerId);
            if (actor) {
              this.scene.remove(actor.rig.group);
              this.remoteBuses.delete(msg.playerId);
            }
          } else if (msg.type === 'player:horn') {
            const actor = this.remoteBuses.get(msg.playerId);
            if (actor && actor.rig.group.position.distanceTo(this.playerPos) < 65) {
              this.audio.playHorn(msg.style === 'musical' ? 'musical' : msg.style === 'hydraulic' ? 'hydraulic' : 'standard', true);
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
      ws.onerror = () => {
        ws.close();
      };
    } catch {
      this.wsConnected = false;
    }
  }

  private upsertRemotePlayer(p: RemotePlayerState): void {
    let actor = this.remoteBuses.get(p.id);
    if (!actor) {
      const rig = buildBusModel('dlink', this.maxAniso, {
        customName: p.busName || 'D.LINK',
        plateText: p.plateText || 'গুলিস্তান',
        mudLevel: p.mudLevel || 0,
        remoteLabel: p.busName || 'D.LINK',
      });
      rig.group.position.set(p.x, p.y, p.z);
      rig.group.rotation.y = p.heading;
      this.scene.add(rig.group);
      actor = {
        id: p.id,
        rig,
        targetPos: new THREE.Vector3(p.x, p.y, p.z),
        targetHeading: p.heading,
        busName: p.busName,
        tier: p.tier,
        lastUpdated: Date.now(),
      };
      this.remoteBuses.set(p.id, actor);
    } else {
      actor.targetPos.set(p.x, p.y, p.z);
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
        mode: 'bus',
        busName: this.save.customBusName,
        tier: this.save.activeTier,
        x: this.playerPos.x,
        y: this.playerPos.y,
        z: this.playerPos.z,
        heading: this.playerHeading,
        speed: this.playerSpeedMs * 3.6,
        direction: this.direction,
        routeId: this.routeId,
        indicator: this.indicator,
        headlights: this.headlightsMode > 0,
        mudLevel: this.save.mudLevel,
        plateText: this.save.platePrimary,
        earnings: Math.round(this.save.totalEarnings),
        trips: this.save.totalTrips,
      }),
    );
  }

  private updateRemotePlayers(dt: number): void {
    // Distance culling: render nearest 6 remote buses in 3D (ghost/no-block) to avoid crowding; rest stay on minimap!
    const sorted = Array.from(this.remoteBuses.values()).map((actor) => ({
      actor,
      dist: actor.targetPos.distanceTo(this.playerPos),
    }));
    sorted.sort((a, b) => a.dist - b.dist);
    sorted.forEach(({ actor, dist }, idx) => {
      actor.rig.group.position.lerp(actor.targetPos, Math.min(1, dt * 8));
      const diff = normalizeAngle(actor.targetHeading - actor.rig.group.rotation.y);
      actor.rig.group.rotation.y += diff * Math.min(1, dt * 8);
      actor.rig.group.visible = idx < 6 && dist < 850;
    });
  }

  private emitHud(): void {
    const spec = BUS_TIERS.find((t) => t.tier === this.save.activeTier) || BUS_TIERS[0];
    const nextInfo = this.getNextStopInfo();
    const remainingTripKm =
      this.direction === 'outbound'
        ? Math.max(0, Number((TOTAL_CORRIDOR_KM - this.currentKm).toFixed(2)))
        : Math.max(0, Number(this.currentKm.toFixed(2)));
    const activeSide: -1 | 1 = this.direction === 'outbound' ? -1 : 1;
    const crowd = this.atStop
      ? this.crowds.find((c) => c.stopId === this.atStop!.id && c.sideSign === activeSide) ||
        this.crowds.find((c) => c.stopId === this.atStop!.id)
      : null;
    const waitingAtStop = crowd ? crowd.actors.filter((a) => a.active).length : 0;
    const jamAhead = JAM_ZONES.some(
      (j) =>
        (j.branch === 'shared' || j.branch === this.routeId) &&
        this.isJamZoneActive(j) &&
        j.kmStart >= this.currentKm &&
        j.kmStart <= this.currentKm + 1.2,
    );

    const remoteMiniDots = Array.from(this.remoteBuses.values()).map((r) => ({
      x: r.rig.group.position.x,
      z: r.rig.group.position.z,
      name: r.busName,
    }));

    // Detect closest approaching traffic signal within 300m
    let activeSignal: HudSnapshot['activeSignal'] = null;
    let bestSigD = 300;
    const dirSign = this.direction === 'outbound' ? 1 : -1;
    for (const sig of this.trafficSignals) {
      if (sig.branch !== 'shared' && sig.branch !== this.routeId) continue;
      const dk = (sig.km - this.currentKm) * dirSign;
      const dM = dk * 1000;
      if (dM >= -15 && dM < bestSigD) {
        bestSigD = dM;
        activeSignal = { name: sig.name, color: sig.state, distM: Math.max(0, Math.round(dM)) };
      }
    }

    this.onHud({
      started: this.started,
      paused: this.paused,
      speedKmh: Math.round(Math.abs(this.playerSpeedMs * 3.6)),
      rpm: Math.round(this.rpm),
      autoGear: this.autoGear,
      manualGear: this.manualGear,
      gearMode: this.save.gearMode,
      steeringMode: this.save.steeringMode,
      steeringAngle: this.playerSteer,
      engineOn: this.engineOn,
      doorsOpen: this.doorsOpen,
      headlightsMode: this.headlightsMode,
      wiperMode: this.wiperMode,
      indicator: this.indicator,
      cameraMode: this.cameraMode,
      handbrake: this.handbrake || this.inputs.handbrake,
      direction: this.direction,
      routeId: this.routeId,
      activeBranch: this.currentKm > SHARED_END_KM ? this.routeId : 'shared',
      currentKm: Number(this.currentKm.toFixed(2)),
      totalTripKm: TOTAL_CORRIDOR_KM,
      remainingTripKm,
      nextStopName: nextInfo.stop.name,
      nextStopCallout: nextInfo.stop.calloutName,
      nextStopDistM: nextInfo.distM,
      atStopId: this.atStop?.id || null,
      atStopName: this.atStop?.name || null,
      waitingAtStop,
      passengers: this.boarded.length,
      seatCapacity: spec.seatCapacity,
      fareEarnedTrip: this.fareEarnedTrip,
      cash: Math.round(this.save.cash),
      fuel: Math.round(this.save.fuel),
      fuelCapacity: spec.tankCapacity,
      health: Math.round(this.save.health),
      mudLevel: Math.round(this.save.mudLevel * 100),
      casesCount: this.save.cases.length,
      impounded: this.save.impounded,
      cases: this.save.cases,
      bstTimeText: formatBstTime(this.bstNow),
      weatherLabel: this.weatherLabel,
      weatherPreset: this.save.weatherPreset,
      isRaining: this.isRaining,
      studentsActive: isStudentHours(this.bstNow),
      helperText: this.audio.getActiveHelperText(),
      nearPump: this.nearPump,
      nearWash: this.nearWash,
      showRouteFork: this.showRouteFork,
      canUturnAtGulistan: this.canUturnAtGulistan,
      completedLeg: this.completedLeg,
      onlinePlayers: this.remoteBuses.size + 1,
      wsConnected: this.wsConnected,
      networkMode: this.networkMode,
      radioOn: this.audio.isRadioOn(),
      radioTrackName: this.audio.getCurrentTrackName(),
      alertText: this.alertText,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerHeading: this.playerHeading,
      remoteMiniDots,
      jamAhead,
      liveTrafficSource: this.liveTrafficSource,
      plateText: this.save.platePrimary,
      activeSignal,
    });
  }

  private isJamZoneActive(j: { id: string }): boolean {
    if (this.networkMode === 'online' && this.liveTrafficSource === 'live' && j.id in this.liveTrafficZones) {
      return this.liveTrafficZones[j.id] !== 'clear';
    }
    return true;
  }

  private async fetchLiveTraffic(): Promise<void> {
    if (this.disposed || this.liveTrafficHalted || this.networkMode !== 'online') return;
    try {
      const resp = await fetch(getApiUrl('/api/live-traffic'));
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        source?: 'live' | 'fallback';
        quotaExceeded?: boolean;
        zones?: Record<string, 'clear' | 'medium' | 'heavy'>;
        error?: string;
      };
      if (data.quotaExceeded) {
        this.liveTrafficHalted = true;
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      } else if (data.error === 'LIVE_TRAFFIC_HALTED' || data.error?.startsWith('HTTP_')) {
        this.liveTrafficHalted = true;
      }
      if (data.source === 'live' && data.zones && Object.keys(data.zones).length > 0) {
        this.liveTrafficZones = data.zones;
        this.liveTrafficSource = 'live';
      }
    } catch {
      // Gracefully keep BST rush-hour fallback simulation
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush?.();
      const poll = () => {
        if (this.disposed) return;
        if (!sync || gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED) {
          if (sync) gl.deleteSync(sync);
          window.setTimeout(() => this.tick(), 16);
        } else {
          window.setTimeout(poll, 16);
        }
      };
      window.setTimeout(poll, 24);
    } else {
      this.rafId = requestAnimationFrame(() => this.tick());
    }
  }

  private updateChunkCulling(force = false): void {
    if (this.sceneryCullChunks.length === 0) return;
    const px = this.playerPos.x;
    const pz = this.playerPos.z;
    if (!force) {
      const mdx = px - this.lastCullPos.x;
      const mdz = pz - this.lastCullPos.z;
      if (mdx * mdx + mdz * mdz < 144) return;
    }
    this.lastCullPos.set(px, 0, pz);
    const maxR2 = 680 * 680;
    for (const ch of this.sceneryCullChunks) {
      const dx = ch.cx - px;
      const dz = ch.cz - pz;
      ch.group.visible = dx * dx + dz * dz <= maxR2;
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) this.alertText = '';
    }

    if (!this.paused) {
      if (this.started && !this.garageMode) {
        this.updatePlayerPhysics(dt);
        this.updateStopsPassengersAndHelper(dt);
      }
      this.updateWalkingPassengers(dt);
      this.updateTraffic(dt);
      this.updateWeatherAndLighting(dt);
      this.updateParticles(dt);
      this.updateRemotePlayers(dt);
      this.wsSendTimer += dt;
      this.sendPlayerState(false);
    }

    this.updateChunkCulling(false);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.wsReconnectTimer);
    if (this.liveTrafficTimer !== null) clearInterval(this.liveTrafficTimer);
    this.ws?.close();
    this.audio.dispose();
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('pointerdown', this.onUnlockAudioBound);
    window.removeEventListener('touchstart', this.onUnlockAudioBound);
    window.removeEventListener('keydown', this.onUnlockAudioBound);
    this.sceneryDisposableGeos.forEach((g) => g.dispose());
    this.sceneryDisposableMats.forEach((m) => m.dispose());
    this.sceneryDisposableTextures.forEach((t) => t.dispose());
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
