import * as THREE from 'three';
import {
  ALL_STOPS,
  BRANCH_UNITS_PER_KM,
  BRIDGES,
  GULISTAN_PT,
  LANDMARKS,
  OVERBRIDGES,
  PUMPS,
  ROAD_HALF_WIDTH,
  SHARED_END_KM,
  SHARED_UNITS_PER_KM,
  SIDE_ROADS,
  SIDE_ROAD_WIDTH_SCALE,
  TOTAL_CORRIDOR_KM,
  TRAFFIC_SIGNALS,
  WASH_POINTS,
} from './data';
import {
  BILLBOARD_SPECS,
  WALL_POSTER_SPECS,
  createBillboardTexture,
  createBrickFootpathTexture,
  createGroundShopInteriorPair,
  createShopAwningTexture,
  createShopShelfTexture,
  createTownSignTexture,
  createTownUpperFacadePair,
  createYellowBlackCurbTexture,
  posterTexture,
} from './rickshawModels';
import {
  getResolvedCustomBusCityBuildingsGlb,
  preloadCustomBusCityBuildingsGlb,
} from './models';
import type { DhakaRouteId, PumpDef, SideRoadDef, WashDef } from './types';

interface BusCity2PrefabSpec {
  id: string;
  width: number;
  depth: number;
  height: number;
}

// Only solid, complete city.2.glb buildings (removed broken pillar-only/open-frame c2_bldg_4,5,6,7,11,13,14).
// Weighted toward the 3 pristine 4-walled towers (c2_bldg_2, c2_bldg_10, c2_bldg_12);
// partial-wall shells (c2_bldg_1, c2_bldg_3, c2_bldg_8, c2_bldg_9) receive a tight recessed solid backing core in mountCity2Pack.
const BUS_CITY2_SOLID_IDS = new Set(['c2_bldg_2', 'c2_bldg_10', 'c2_bldg_12']);
const BUS_CITY2_NEEDS_CORE_IDS = new Set(['c2_bldg_1', 'c2_bldg_3', 'c2_bldg_8', 'c2_bldg_9']);

const BUS_CITY2_PREFABS: BusCity2PrefabSpec[] = [
  { id: 'c2_bldg_2', width: 13.2, depth: 5.31, height: 17.45 },
  { id: 'c2_bldg_10', width: 10.8, depth: 8.8, height: 12.8 },
  { id: 'c2_bldg_12', width: 13.4, depth: 9.8, height: 24.5 },
  { id: 'c2_bldg_1', width: 11.8, depth: 6.54, height: 7.88 },
  { id: 'c2_bldg_2', width: 13.2, depth: 5.31, height: 17.45 },
  { id: 'c2_bldg_8', width: 11.5, depth: 6.62, height: 9.78 },
  { id: 'c2_bldg_10', width: 10.8, depth: 8.8, height: 12.8 },
  { id: 'c2_bldg_3', width: 12.6, depth: 10.5, height: 10.11 },
  { id: 'c2_bldg_12', width: 13.4, depth: 9.8, height: 24.5 },
  { id: 'c2_bldg_9', width: 12.6, depth: 10.6, height: 19.5 },
];

// Compact solid city.2.glb fallbacks for tighter pockets & side-road corners
const BUS_CITY2_COMPACT_PREFABS: BusCity2PrefabSpec[] = [
  { id: 'c2_bldg_2', width: 13.2, depth: 5.31, height: 17.45 },
  { id: 'c2_bldg_10', width: 10.8, depth: 8.8, height: 12.8 },
  { id: 'c2_bldg_1', width: 11.8, depth: 6.54, height: 7.88 },
  { id: 'c2_bldg_8', width: 11.5, depth: 6.62, height: 9.78 },
  { id: 'c2_bldg_12', width: 13.4, depth: 9.8, height: 24.5 },
];

// Curated vibrant architectural color tints so highway buildings never look all the same color!
const BUS_CITY2_TINTS: number[] = [
  0xffffff, // crisp original
  0xffe4bd, // warm cream sandstone
  0xf2b59b, // terracotta coral
  0xb5d6fa, // vibrant sky blue
  0xc0e8c8, // fresh mint sage
  0xfcdb7e, // Dhaka ochre yellow
  0xd5c4f0, // cool lavender
  0xb4cbe3, // powder slate blue
  0xfac2b6, // peach blush
  0xe8d7ba, // warm limestone
  0xfff0ad, // butter ivory
  0xeab8be, // rose sandstone
];

const BUS_CITY2_TREE_TINTS: number[] = [0xffffff, 0xe8f5df, 0xf2f7db, 0xd8ebd2];
const BUS_CITY2_KIOSK_TINTS: number[] = [0xffffff, 0xfde68a, 0xbae6fd, 0xfecaca, 0xd9f99d, 0xfed7aa];

export interface CorridorSampleLike {
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
}

export interface BuildingOBB {
  x: number;
  z: number;
  hw: number;
  hd: number;
  cos: number;
  sin: number;
}

export interface SceneryPointObstacle {
  x: number;
  z: number;
  radius: number;
}

export interface SceneryChunk {
  cx: number;
  cz: number;
  group: THREE.Group;
}

export interface SideRoadPlacement {
  sr: SideRoadDef;
  sideSign: -1 | 1;
  width: number;
  length: number;
  mouthX: number;
  mouthZ: number;
  y: number;
  outX: number;
  outZ: number;
  perpX: number;
  perpZ: number;
  outYaw: number;
  centerX: number;
  centerZ: number;
}

export function getSideRoadPlacements(
  sampleCorridor: (km: number, routeId: DhakaRouteId) => CorridorSampleLike,
  roadHalfWidth = ROAD_HALF_WIDTH,
): SideRoadPlacement[] {
  const list: SideRoadPlacement[] = [];
  for (const sr of SIDE_ROADS) {
    const rid: DhakaRouteId = sr.branch === 'shared' ? 'farmgate_shahbagh' : sr.branch;
    const s = sampleCorridor(sr.km, rid);
    const width = (sr.width ?? 11) * SIDE_ROAD_WIDTH_SCALE;
    const length = 80;
    const sides: Array<-1 | 1> = sr.side === 'both' ? [-1, 1] : [sr.side === 'left' ? -1 : 1];
    for (const sideSign of sides) {
      const baseOutYaw = Math.atan2(sideSign * s.right.x, sideSign * s.right.z);
      const outYaw = baseOutYaw + (sr.angleOffset ?? 0);
      const outX = Math.sin(outYaw);
      const outZ = Math.cos(outYaw);
      const perpX = Math.cos(outYaw);
      const perpZ = -Math.sin(outYaw);
      const mouthX = s.pos.x + s.right.x * sideSign * roadHalfWidth;
      const mouthZ = s.pos.z + s.right.z * sideSign * roadHalfWidth;
      const centerX = mouthX + outX * (length * 0.5 - 1.0);
      const centerZ = mouthZ + outZ * (length * 0.5 - 1.0);
      list.push({
        sr,
        sideSign,
        width,
        length,
        mouthX,
        mouthZ,
        y: s.pos.y,
        outX,
        outZ,
        perpX,
        perpZ,
        outYaw,
        centerX,
        centerZ,
      });
    }
  }
  return list;
}

export class SpatialChunkCollector {
  private readonly chunkSize: number;
  private readonly worldGroup: THREE.Group;
  private readonly map = new Map<string, SceneryChunk>();
  public readonly chunks: SceneryChunk[] = [];

  constructor(worldGroup: THREE.Group, chunkSize = 220) {
    this.worldGroup = worldGroup;
    this.chunkSize = chunkSize;
  }

  public getChunk(wx: number, wz: number): SceneryChunk {
    const gx = Math.floor(wx / this.chunkSize);
    const gz = Math.floor(wz / this.chunkSize);
    const key = `${gx},${gz}`;
    let ch = this.map.get(key);
    if (!ch) {
      const group = new THREE.Group();
      this.worldGroup.add(group);
      ch = {
        cx: (gx + 0.5) * this.chunkSize,
        cz: (gz + 0.5) * this.chunkSize,
        group,
      };
      this.map.set(key, ch);
      this.chunks.push(ch);
    }
    return ch;
  }

  public addSimpleInst(geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[]): void {
    if (mats.length === 0) return;
    const grouped = new Map<string, { chunk: SceneryChunk; list: THREE.Matrix4[] }>();
    for (const m of mats) {
      const wx = m.elements[12];
      const wz = m.elements[14];
      const gx = Math.floor(wx / this.chunkSize);
      const gz = Math.floor(wz / this.chunkSize);
      const key = `${gx},${gz}`;
      let bucket = grouped.get(key);
      if (!bucket) {
        bucket = { chunk: this.getChunk(wx, wz), list: [] };
        grouped.set(key, bucket);
      }
      bucket.list.push(m);
    }
    grouped.forEach(({ chunk, list }) => {
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((m, idx) => inst.setMatrixAt(idx, m));
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      chunk.group.add(inst);
    });
  }

  public addColoredInst(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    items: Array<{ matrix: THREE.Matrix4; color: number }>,
  ): void {
    if (items.length === 0) return;
    const grouped = new Map<
      string,
      { chunk: SceneryChunk; list: Array<{ matrix: THREE.Matrix4; color: number }> }
    >();
    for (const it of items) {
      const wx = it.matrix.elements[12];
      const wz = it.matrix.elements[14];
      const gx = Math.floor(wx / this.chunkSize);
      const gz = Math.floor(wz / this.chunkSize);
      const key = `${gx},${gz}`;
      let bucket = grouped.get(key);
      if (!bucket) {
        bucket = { chunk: this.getChunk(wx, wz), list: [] };
        grouped.set(key, bucket);
      }
      bucket.list.push(it);
    }
    const tmpColor = new THREE.Color();
    grouped.forEach(({ chunk, list }) => {
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, idx) => {
        inst.setMatrixAt(idx, it.matrix);
        tmpColor.setHex(it.color);
        inst.setColorAt(idx, tmpColor);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      chunk.group.add(inst);
    });
  }
}

export interface BusSceneryResult {
  sceneryGlowMats: THREE.MeshStandardMaterial[];
  buildingOBBs: BuildingOBB[];
  pointObstacles: SceneryPointObstacle[];
  disposableGeos: THREE.BufferGeometry[];
  disposableMats: THREE.Material[];
  disposableTextures: THREE.Texture[];
  chunkCollector: SpatialChunkCollector;
  cullChunks: SceneryChunk[];
  isInsideScenery: (x: number, z: number, pad?: number) => boolean;
}

interface BusShopNameEntry {
  title: string;
  bg: string;
  fg: string;
}

export const BUS_SHOP_NAMES: BusShopNameEntry[] = [
  { title: 'মায়ের দোয়া স্টোর', bg: '#1d4ed8', fg: '#ffffff' },
  { title: 'বিসমিল্লাহ হোটেল', bg: '#15803d', fg: '#fef08a' },
  { title: 'ভাই ভাই টেলিকম', bg: '#0f766e', fg: '#ffffff' },
  { title: 'নিউ ঢাকা টেইলার্স', bg: '#6d28d9', fg: '#ffffff' },
  { title: 'হাইওয়ে চা-নাস্তা কর্ণার', bg: '#b45309', fg: '#fef9c3' },
  { title: 'বংশী মিষ্টান্ন ভাণ্ডার', bg: '#be123c', fg: '#ffffff' },
  { title: 'সাভার ফার্মেসি', bg: '#047857', fg: '#fef9c3' },
  { title: 'জনতা অটো পার্টস', bg: '#1e3a8a', fg: '#fde047' },
  { title: 'আল-মদিনা বেকারি', bg: '#c2410c', fg: '#ffffff' },
  { title: 'তুরাগ ইলেকট্রনিক্স', bg: '#0369a1', fg: '#ffffff' },
  { title: 'নিউ ঢাকা হার্ডওয়্যার', bg: '#334155', fg: '#fef08a' },
  { title: 'ইসলামপুর বস্ত্রালয়', bg: '#7e22ce', fg: '#fef9c3' },
  { title: 'মেসার্স করিম ট্রেডার্স', bg: '#166534', fg: '#ffffff' },
  { title: 'আমানত টায়ার হাউস', bg: '#991b1b', fg: '#fef08a' },
  { title: 'শাপলা স্টেশনারি', bg: '#0284c7', fg: '#ffffff' },
  { title: 'মৌসুমী ফল ভাণ্ডার', bg: '#ca8a04', fg: '#1e293b' },
  { title: 'পদ্মা জুয়েলার্স', bg: '#7f1d1d', fg: '#fde047' },
  { title: 'ধামরাই ফটোকপি', bg: '#c2410c', fg: '#fef9c3' },
  { title: 'ফ্রেশ লন্ড্রি সার্ভিস', bg: '#0f766e', fg: '#fef9c3' },
  { title: 'গাজীপুর টিম্বার মার্ট', bg: '#78350f', fg: '#fef9c3' },
];

export interface BusWallGraffitiSpec {
  id: string;
  main: string;
  accentHex: string;
  bgHex: string;
  borderHex: string;
}

export const BUS_WALL_GRAFFITI_SPECS: BusWallGraffitiSpec[] = [
  {
    id: 'nirapod_sorok',
    main: 'নিরাপদ সড়ক চাই',
    accentHex: '#b91c1c',
    bgHex: '#f1ece1',
    borderHex: '#1e293b',
  },
  {
    id: 'hadi_bichar',
    main: 'হাদি হত্যার বিচার চাই',
    accentHex: '#111827',
    bgHex: '#ede7db',
    borderHex: '#dc2626',
  },
  {
    id: 'pani_lagbe',
    main: 'পানি লাগবে পানি, পানি!',
    accentHex: '#0369a1',
    bgHex: '#f4efe6',
    borderHex: '#b91c1c',
  },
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

function createSmallUpperFacadePair(
  wallHex: string,
  trimHex: string,
  upperFloors: number,
  maxAniso: number,
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const rows = Math.max(1, Math.min(2, upperFloors));
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const ec = document.createElement('canvas');
  ec.width = 256;
  ec.height = 256;
  const ectx = ec.getContext('2d')!;

  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 256, 256);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 256, 256);

  const bandH = 256 / rows;
  const cols = 3;
  const cellW = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const wy = r * bandH;
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, wy, 256, 10);
    for (let col = 0; col < cols; col++) {
      const wx = col * cellW + 14;
      const ww = cellW - 28;
      const wh = bandH * 0.56;
      const py = wy + bandH * 0.24;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(wx - 2, py - 2, ww + 4, wh + 4);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(wx, py, ww, wh);
      ctx.fillStyle = trimHex;
      ctx.fillRect(wx + ww * 0.48, py, 3, wh);
      ctx.fillRect(wx, py + wh * 0.48, ww, 3);
      if ((r + col) % 2 === 0) {
        ectx.fillStyle = '#ffd57e';
        ectx.fillRect(wx + 2, py + 2, ww - 4, wh - 4);
      }
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.max(1, maxAniso);
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(ec);
  emissiveMap.colorSpace = THREE.NoColorSpace;
  emissiveMap.needsUpdate = true;

  return { map, emissiveMap };
}

export function createWallGraffitiTexture(spec: BusWallGraffitiSpec, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);

  const paint = (withText: boolean) => {
    if (!ctx) return;
    ctx.clearRect(0, 0, 512, 384);

    ctx.fillStyle = spec.bgHex;
    ctx.fillRect(0, 0, 512, 384);

    ctx.fillStyle = 'rgba(110, 96, 80, 0.14)';
    ctx.fillRect(0, 312, 512, 72);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.05)';
    for (let x = 28; x < 500; x += 64) {
      ctx.fillRect(x, 0, 6, 384);
    }

    ctx.strokeStyle = spec.borderHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 484, 356);

    ctx.fillStyle = spec.borderHex;
    ctx.fillRect(28, 32, 456, 12);
    ctx.fillRect(28, 340, 456, 12);

    if (withText) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = spec.accentHex;
      ctx.shadowColor = 'rgba(0,0,0,0.18)';
      ctx.shadowBlur = 3;
      ctx.shadowOffsetY = 2;

      const words = spec.main.split(' ');
      if (words.length >= 4) {
        const mid = Math.ceil(words.length / 2);
        const line1 = words.slice(0, mid).join(' ');
        const line2 = words.slice(mid).join(' ');
        ctx.font = '700 58px "Hind Siliguri", sans-serif';
        ctx.fillText(line1, 256, 142, 452);
        ctx.fillText(line2, 256, 244, 452);
      } else {
        ctx.font = '700 62px "Hind Siliguri", sans-serif';
        ctx.fillText(spec.main, 256, 192, 456);
      }

      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.fillStyle = spec.accentHex;
      ctx.globalAlpha = 0.72;
      for (const [dx, dy, h] of [
        [118, 282, 24],
        [244, 286, 30],
        [374, 278, 20],
      ]) {
        ctx.fillRect(dx, dy, 4, h);
      }
      ctx.globalAlpha = 1;
    }

    tex.needsUpdate = true;
  };

  paint(false);
  if (typeof document !== 'undefined' && 'fonts' in document) {
    if (document.fonts.check('700 58px "Hind Siliguri"', spec.main)) {
      paint(true);
    } else {
      void document.fonts
        .load('700 58px "Hind Siliguri"', spec.main)
        .catch(() => undefined)
        .then(() => document.fonts.ready)
        .then(() => paint(true));
    }
  } else {
    paint(true);
  }

  return tex;
}

interface Segment2D {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfWidth: number;
  kind: 'main' | 'side';
}

interface ExclusionZone {
  x: number;
  z: number;
  r: number;
}

interface LowRiseRoofSlot {
  x: number;
  z: number;
  bw: number;
  bd: number;
  roofY: number;
  faceRotY: number;
  segAngle: number;
  tankSide: number;
}

const SIDEWALK_CURB_W = 0.46;
const SIDEWALK_FP_W = 2.96;
const SIDEWALK_TOTAL_W = 3.4; // Curb [0..0.46] + Footpath [0.44..3.40]
const CURB_CENTER_OFF = ROAD_HALF_WIDTH + 0.23;
const FP_CENTER_OFF = ROAD_HALF_WIDTH + 1.92;
const WALL_CENTER_OFF = ROAD_HALF_WIDTH + SIDEWALK_TOTAL_W + 0.24; // Flush behind sidewalk!

export function buildBusCorridorScenery(params: {
  worldGroup: THREE.Group;
  sampleCorridor: (km: number, routeId: DhakaRouteId) => CorridorSampleLike;
  sharedCurve: THREE.CatmullRomCurve3;
  maxAniso: number;
  pumpWorldPos: Array<{ pump: PumpDef; pos: THREE.Vector3 }>;
  washWorldPos: Array<{ wash: WashDef; pos: THREE.Vector3 }>;
  onAsyncMounted?: () => void;
}): BusSceneryResult {
  const { worldGroup, sampleCorridor, sharedCurve, maxAniso, pumpWorldPos, washWorldPos, onAsyncMounted } = params;

  const sceneryGlowMats: THREE.MeshStandardMaterial[] = [];
  const buildingOBBs: BuildingOBB[] = [];
  const pointObstacles: SceneryPointObstacle[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTextures: THREE.Texture[] = [];
  const chunkCollector = new SpatialChunkCollector(worldGroup, 220);

  const sideRoadPlacements = getSideRoadPlacements(sampleCorridor, ROAD_HALF_WIDTH);

  // ---------------------------------------------------------------------------
  // 1. Spatial Hash of ALL Roads (Main + 3 Branches + Back Extension + Side Roads)
  // ---------------------------------------------------------------------------
  const roadSegs: Segment2D[] = [];
  const segGrid = new Map<string, number[]>();
  const CELL_SIZE = 44;

  const registerSeg = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    halfWidth: number,
    kind: 'main' | 'side',
  ) => {
    const idx = roadSegs.length;
    roadSegs.push({ ax, az, bx, bz, halfWidth, kind });
    const minGx = Math.floor((Math.min(ax, bx) - halfWidth - 18) / CELL_SIZE);
    const maxGx = Math.floor((Math.max(ax, bx) + halfWidth + 18) / CELL_SIZE);
    const minGz = Math.floor((Math.min(az, bz) - halfWidth - 18) / CELL_SIZE);
    const maxGz = Math.floor((Math.max(az, bz) + halfWidth + 18) / CELL_SIZE);
    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        const k = `${gx},${gz}`;
        let bucket = segGrid.get(k);
        if (!bucket) {
          bucket = [];
          segGrid.set(k, bucket);
        }
        bucket.push(idx);
      }
    }
  };

  const sampleCurveToSegs = (kmStart: number, kmEnd: number, rid: DhakaRouteId, stepKm = 0.04) => {
    let prev = sampleCorridor(kmStart, rid);
    for (let km = kmStart + stepKm; km <= kmEnd + 0.001; km += stepKm) {
      const kClamped = Math.min(kmEnd, km);
      const cur = sampleCorridor(kClamped, rid);
      registerSeg(prev.pos.x, prev.pos.z, cur.pos.x, cur.pos.z, ROAD_HALF_WIDTH, 'main');
      prev = cur;
    }
  };

  sampleCurveToSegs(0, SHARED_END_KM, 'farmgate_shahbagh');
  sampleCurveToSegs(SHARED_END_KM, TOTAL_CORRIDOR_KM, 'bijoy_sarani');
  sampleCurveToSegs(SHARED_END_KM, TOTAL_CORRIDOR_KM, 'farmgate_shahbagh');
  sampleCurveToSegs(SHARED_END_KM, TOTAL_CORRIDOR_KM, 'minto_kakrail');

  const startPt = sharedCurve.getPointAt(0);
  const startTan = sharedCurve.getTangentAt(0).setY(0).normalize();
  const startRight = new THREE.Vector3(-startTan.z, 0, startTan.x).normalize();
  const backRoadLen = 400;
  {
    const endX = startPt.x - startTan.x * (backRoadLen + 10);
    const endZ = startPt.z - startTan.z * (backRoadLen + 10);
    registerSeg(startPt.x, startPt.z, endX, endZ, ROAD_HALF_WIDTH, 'main');
  }

  for (const srp of sideRoadPlacements) {
    // Register starting at mouthX/mouthZ so side-road mouth overlaps cleanly without falsely clipping the highway far inside!
    const endX = srp.mouthX + srp.outX * (srp.length - 1.0);
    const endZ = srp.mouthZ + srp.outZ * (srp.length - 1.0);
    registerSeg(srp.mouthX, srp.mouthZ, endX, endZ, srp.width * 0.5, 'side');
  }

  const pointToSegDistSq = (px: number, pz: number, ax: number, az: number, bx: number, bz: number): number => {
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz;
    if (len2 < 0.0001) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
    const qx = ax + t * dx;
    const qz = az + t * dz;
    return (px - qx) * (px - qx) + (pz - qz) * (pz - qz);
  };

  const GULISTAN_PLAZA_R = 59.5;

  const isNearAnyRoad = (
    x: number,
    z: number,
    extraMargin: number,
    filterKind?: 'main' | 'side',
  ): boolean => {
    if (!filterKind || filterKind === 'main') {
      const gd = Math.hypot(x - GULISTAN_PT.x, z - GULISTAN_PT.z);
      if (gd < GULISTAN_PLAZA_R + extraMargin) return true;
    }

    const gx = Math.floor(x / CELL_SIZE);
    const gz = Math.floor(z / CELL_SIZE);
    const tested = new Set<number>();
    for (let ix = gx - 1; ix <= gx + 1; ix++) {
      for (let iz = gz - 1; iz <= gz + 1; iz++) {
        const list = segGrid.get(`${ix},${iz}`);
        if (!list) continue;
        for (const sIdx of list) {
          if (tested.has(sIdx)) continue;
          tested.add(sIdx);
          const seg = roadSegs[sIdx];
          if (filterKind && seg.kind !== filterKind) continue;
          const lim = seg.halfWidth + extraMargin;
          if (pointToSegDistSq(x, z, seg.ax, seg.az, seg.bx, seg.bz) < lim * lim) {
            return true;
          }
        }
      }
    }
    return false;
  };

  const isInsideSideRoadMouth = (x: number, z: number, extraPerpPad = 0.06, outMax = 3.6): boolean => {
    for (const srp of sideRoadPlacements) {
      const dx = x - srp.mouthX;
      const dz = z - srp.mouthZ;
      const alongOut = dx * srp.outX + dz * srp.outZ;
      if (alongOut < -2.2 || alongOut > outMax) continue;
      const alongPerp = Math.abs(dx * srp.perpX + dz * srp.perpZ);
      if (alongPerp < srp.width * 0.5 + extraPerpPad) return true;
    }
    return false;
  };

  // ---------------------------------------------------------------------------
  // 2. Exclusions: Building Exclusions vs Driveway/Signal Mouth Skips
  // ---------------------------------------------------------------------------
  const buildingExclusions: ExclusionZone[] = [];
  const exGrid = new Map<string, number[]>();
  const EX_CELL = 60;

  const addBuildingExclusion = (x: number, z: number, r: number) => {
    const idx = buildingExclusions.length;
    buildingExclusions.push({ x, z, r });
    const minGx = Math.floor((x - r) / EX_CELL);
    const maxGx = Math.floor((x + r) / EX_CELL);
    const minGz = Math.floor((z - r) / EX_CELL);
    const maxGz = Math.floor((z + r) / EX_CELL);
    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        const k = `${gx},${gz}`;
        let arr = exGrid.get(k);
        if (!arr) {
          arr = [];
          exGrid.set(k, arr);
        }
        arr.push(idx);
      }
    }
  };

  const isBuildingExcluded = (x: number, z: number, extraPad = 0): boolean => {
    const gx = Math.floor(x / EX_CELL);
    const gz = Math.floor(z / EX_CELL);
    for (let ix = gx - 1; ix <= gx + 1; ix++) {
      for (let iz = gz - 1; iz <= gz + 1; iz++) {
        const list = exGrid.get(`${ix},${iz}`);
        if (!list) continue;
        for (const idx of list) {
          const ex = buildingExclusions[idx];
          const lim = ex.r + extraPad;
          const dx = x - ex.x;
          const dz = z - ex.z;
          if (dx * dx + dz * dz < lim * lim) return true;
        }
      }
    }
    return false;
  };

  const drivewayZones: ExclusionZone[] = [];
  const isInDrivewayMouth = (x: number, z: number, pad = 0): boolean => {
    for (const dzZone of drivewayZones) {
      const dx = x - dzZone.x;
      const dz = z - dzZone.z;
      const lim = dzZone.r + pad;
      if (dx * dx + dz * dz < lim * lim) return true;
    }
    return false;
  };

  const stopShelterZones: Array<{ x: number; z: number; r: number }> = [];
  const isNearBusShelter = (x: number, z: number): boolean => {
    for (const sz of stopShelterZones) {
      const dx = x - sz.x;
      const dz = z - sz.z;
      if (dx * dx + dz * dz < sz.r * sz.r) return true;
    }
    return false;
  };

  for (const lm of LANDMARKS) {
    const rid: DhakaRouteId = lm.branch === 'shared' ? 'farmgate_shahbagh' : lm.branch;
    const s = sampleCorridor(lm.km, rid);
    const sideSign = lm.side === 'left' ? -1 : lm.side === 'right' ? 1 : 0;
    const offsetDist =
      sideSign === 0
        ? 0
        : ROAD_HALF_WIDTH +
          (lm.kind === 'monument' || lm.id === 'l_songsod' ? 40 : lm.kind === 'lake' ? 34 : 24);
    const lx = s.pos.x + s.right.x * sideSign * offsetDist;
    const lz = s.pos.z + s.right.z * sideSign * offsetDist;
    const sc = lm.scale ?? 1;
    let exR = 16.5 * Math.min(1.5, sc);
    if (lm.id === 'l_songsod' || lm.kind === 'monument') exR = 36;
    else if (lm.kind === 'lake' || lm.kind === 'pond') exR = 32;
    else if (lm.kind === 'park') exR = 25;
    else if (lm.kind === 'stadium') exR = 26 * sc;
    else if (lm.kind === 'factory' || lm.kind === 'hospital' || lm.kind === 'depot') exR = 21 * sc;
    else if (lm.kind === 'army_gate' || lm.kind === 'metro_station') exR = 20;
    addBuildingExclusion(lx, lz, exR);
  }

  for (const stop of ALL_STOPS) {
    const rid: DhakaRouteId = stop.branch === 'shared' ? 'farmgate_shahbagh' : stop.branch;
    const shelterKm = stop.km === 0 ? 0.022 : stop.km;
    const s = sampleCorridor(shelterKm, rid);
    const sides: Array<-1 | 1> = stop.side === 'both' ? [-1, 1] : [stop.side === 'right' ? 1 : -1];
    for (const sideSign of sides) {
      const sx = s.pos.x + s.right.x * sideSign * (ROAD_HALF_WIDTH + 2.35);
      const sz = s.pos.z + s.right.z * sideSign * (ROAD_HALF_WIDTH + 2.35);
      stopShelterZones.push({ x: sx, z: sz, r: 6.2 });
      addBuildingExclusion(sx, sz, 5.2);
    }
  }

  for (const { pump, pos } of pumpWorldPos) {
    addBuildingExclusion(pos.x, pos.z, 26);
    const s = sampleCorridor(pump.km, pump.branch === 'shared' ? 'farmgate_shahbagh' : pump.branch);
    const sideSign = pump.side === 'left' ? -1 : 1;
    // Open sidewalk/wall mouth right in front of pump forecourt
    drivewayZones.push({
      x: s.pos.x + s.right.x * sideSign * (ROAD_HALF_WIDTH + 2.5),
      z: s.pos.z + s.right.z * sideSign * (ROAD_HALF_WIDTH + 2.5),
      r: 12.0,
    });
  }
  for (const { wash, pos } of washWorldPos) {
    addBuildingExclusion(pos.x, pos.z, 20);
    const s = sampleCorridor(wash.km, wash.branch === 'shared' ? 'farmgate_shahbagh' : wash.branch);
    const sideSign = wash.side === 'left' ? -1 : 1;
    drivewayZones.push({
      x: s.pos.x + s.right.x * sideSign * (ROAD_HALF_WIDTH + 2.5),
      z: s.pos.z + s.right.z * sideSign * (ROAD_HALF_WIDTH + 2.5),
      r: 10.0,
    });
  }

  for (const sig of TRAFFIC_SIGNALS) {
    const rid: DhakaRouteId = sig.branch === 'shared' ? 'farmgate_shahbagh' : sig.branch;
    const s = sampleCorridor(sig.km, rid);
    addBuildingExclusion(s.pos.x, s.pos.z, ROAD_HALF_WIDTH + 10);
  }

  {
    const fork = sampleCorridor(SHARED_END_KM, 'farmgate_shahbagh');
    addBuildingExclusion(fork.pos.x, fork.pos.z, 62);
  }

  const isKmInBridge = (km: number, routeKey: 'shared' | DhakaRouteId): boolean => {
    for (const b of BRIDGES) {
      if (b.branch !== 'shared' && b.branch !== routeKey) continue;
      if (km >= b.kmStart - 0.04 && km <= b.kmEnd + 0.04) return true;
    }
    return false;
  };

  const isKmBlockedByBridgeOrOverbridge = (km: number, routeKey: 'shared' | DhakaRouteId): boolean => {
    if (isKmInBridge(km, routeKey)) return true;
    for (const ob of OVERBRIDGES) {
      if (ob.branch !== 'shared' && ob.branch !== routeKey) continue;
      const halfSpan = ob.lengthKm ? Math.max(0.14, ob.lengthKm * 0.3) : 0.1;
      if (km >= ob.km - halfSpan && km <= ob.km + halfSpan) return true;
    }
    return false;
  };

  const getTurnCurvature = (km: number, rid: DhakaRouteId): number => {
    const sPrev = sampleCorridor(Math.max(0, km - 0.07), rid);
    const sNext = sampleCorridor(Math.min(TOTAL_CORRIDOR_KM, km + 0.07), rid);
    let dyaw =
      Math.atan2(sNext.tangent.x, sNext.tangent.z) - Math.atan2(sPrev.tangent.x, sPrev.tangent.z);
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    return Math.abs(dyaw);
  };

  // Spatial grid for placed buildings so OBB overlap tests are O(1)
  const placedBuildingBoxes: BuildingOBB[] = [];
  const bldgGrid = new Map<string, number[]>();
  const BLDG_CELL = 36;

  const registerPlacedBuilding = (obb: BuildingOBB) => {
    const idx = placedBuildingBoxes.length;
    placedBuildingBoxes.push(obb);
    buildingOBBs.push(obb);
    const r = Math.hypot(obb.hw, obb.hd) + 4;
    const minGx = Math.floor((obb.x - r) / BLDG_CELL);
    const maxGx = Math.floor((obb.x + r) / BLDG_CELL);
    const minGz = Math.floor((obb.z - r) / BLDG_CELL);
    const maxGz = Math.floor((obb.z + r) / BLDG_CELL);
    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        const k = `${gx},${gz}`;
        let arr = bldgGrid.get(k);
        if (!arr) {
          arr = [];
          bldgGrid.set(k, arr);
        }
        arr.push(idx);
      }
    }
  };

  const isNearPlacedBuilding = (x: number, z: number, pad: number): boolean => {
    const gx = Math.floor(x / BLDG_CELL);
    const gz = Math.floor(z / BLDG_CELL);
    for (let ix = gx - 1; ix <= gx + 1; ix++) {
      for (let iz = gz - 1; iz <= gz + 1; iz++) {
        const list = bldgGrid.get(`${ix},${iz}`);
        if (!list) continue;
        for (const idx of list) {
          const b = placedBuildingBoxes[idx];
          const dx = x - b.x;
          const dz = z - b.z;
          const maxR = b.hw + b.hd + pad;
          if (dx * dx + dz * dz > maxR * maxR) continue;
          const lx = dx * b.cos - dz * b.sin;
          const lz = dx * b.sin + dz * b.cos;
          if (Math.abs(lx) < b.hw + pad && Math.abs(lz) < b.hd + pad) return true;
        }
      }
    }
    return false;
  };

  const dummy = new THREE.Object3D();

  // ---------------------------------------------------------------------------
  // 3. Continuous Brick Footpaths & Yellow-Black Curbs (Highway + Side Roads + Corners)
  // ---------------------------------------------------------------------------
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  disposableGeos.push(unitBoxGeo);

  const brickTex = createBrickFootpathTexture(2, 1.5);
  brickTex.anisotropy = Math.max(1, maxAniso);
  const curbTex = createYellowBlackCurbTexture(3);
  curbTex.anisotropy = Math.max(1, maxAniso);
  disposableTextures.push(brickTex, curbTex);

  const footpathMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.9 });
  const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.72 });
  disposableMats.push(footpathMat, curbMat);

  const curbMatrices: THREE.Matrix4[] = [];
  const fpMatrices: THREE.Matrix4[] = [];

  const pushSidewalkChunk = (
    cx: number,
    cz: number,
    y: number,
    rotY: number,
    len: number,
    includeCurb = true,
    includeFp = true,
  ) => {
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    if (includeCurb) {
      // Shift from sidewalk centerline if we passed sidewalk center vs curb center cleanly:
      // Caller passes exact center of each piece or we provide dedicated helpers.
      dummy.position.set(cx, y + 0.13, cz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(len, 0.26, SIDEWALK_CURB_W);
      dummy.updateMatrix();
      curbMatrices.push(dummy.matrix.clone());
    }
    if (includeFp) {
      const fpOff = includeCurb ? 0 : 0;
      void fpOff;
      dummy.position.set(cx + fpOff * sinR, y + 0.12, cz + fpOff * cosR);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(len, 0.24, SIDEWALK_FP_W);
      dummy.updateMatrix();
      fpMatrices.push(dummy.matrix.clone());
    }
  };
  void pushSidewalkChunk;

  const emitPairAlongEdge = (
    baseX: number,
    baseZ: number,
    y: number,
    inX: number,
    inZ: number,
    curbDistFromEdge: number,
    fpDistFromEdge: number,
    len: number,
  ) => {
    const rotY = Math.atan2(inX, inZ);
    // Outward normal is (-inX, -inZ)
    const outX = -inX;
    const outZ = -inZ;

    dummy.position.set(baseX + outX * curbDistFromEdge, y + 0.13, baseZ + outZ * curbDistFromEdge);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(len, 0.26, SIDEWALK_CURB_W);
    dummy.updateMatrix();
    curbMatrices.push(dummy.matrix.clone());

    dummy.position.set(baseX + outX * fpDistFromEdge, y + 0.12, baseZ + outZ * fpDistFromEdge);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(len, 0.24, SIDEWALK_FP_W);
    dummy.updateMatrix();
    fpMatrices.push(dummy.matrix.clone());
  };

  // 3a. Main highway & branch sidewalks + yellow-black curbs
  const emitSidewalksAlongCorridor = (
    kmStart: number,
    kmEnd: number,
    rid: DhakaRouteId,
    routeKey: 'shared' | DhakaRouteId,
  ) => {
    const stepKm = 0.022; // ~14.8m per chunk along 4.2x scaled corridor
    for (let km = kmStart; km <= kmEnd; km += stepKm) {
      if (isKmInBridge(km, routeKey)) continue;
      const s = sampleCorridor(km, rid);
      const sNext = sampleCorridor(Math.min(TOTAL_CORRIDOR_KM, km + stepKm), rid);
      for (const sideSign of [-1, 1] as const) {
        const edgeX = s.pos.x + s.right.x * sideSign * ROAD_HALF_WIDTH;
        const edgeZ = s.pos.z + s.right.z * sideSign * ROAD_HALF_WIDTH;
        const nextEdgeX = sNext.pos.x + sNext.right.x * sideSign * ROAD_HALF_WIDTH;
        const nextEdgeZ = sNext.pos.z + sNext.right.z * sideSign * ROAD_HALF_WIDTH;
        const segLen = Math.hypot(nextEdgeX - edgeX, nextEdgeZ - edgeZ);
        if (segLen < 1.2) continue;

        const outX = sideSign * s.right.x;
        const outZ = sideSign * s.right.z;
        const fpMidX = edgeX + outX * 1.7;
        const fpMidZ = edgeZ + outZ * 1.7;

        // Cut ONLY at Gulistan plaza, intersecting highway fork asphalt, side road mouths, or pump/wash driveways
        if (Math.hypot(fpMidX - GULISTAN_PT.x, fpMidZ - GULISTAN_PT.z) < GULISTAN_PLAZA_R + 0.5) continue;
        if (isInsideSideRoadMouth(fpMidX, fpMidZ, 0.05, 3.8)) continue;
        if (isInDrivewayMouth(fpMidX, fpMidZ, 0)) continue;
        if (isNearAnyRoad(edgeX + outX * 0.65, edgeZ + outZ * 0.65, 0.02)) continue;

        emitPairAlongEdge(edgeX, edgeZ, s.pos.y, -outX, -outZ, 0.23, 1.92, segLen + 0.22);
      }
    }
  };

  emitSidewalksAlongCorridor(0, SHARED_END_KM, 'farmgate_shahbagh', 'shared');
  emitSidewalksAlongCorridor(SHARED_END_KM, TOTAL_CORRIDOR_KM - 0.15, 'bijoy_sarani', 'bijoy_sarani');
  emitSidewalksAlongCorridor(SHARED_END_KM, TOTAL_CORRIDOR_KM - 0.15, 'farmgate_shahbagh', 'farmgate_shahbagh');
  emitSidewalksAlongCorridor(SHARED_END_KM, TOTAL_CORRIDOR_KM - 0.15, 'minto_kakrail', 'minto_kakrail');

  // Back extension (-395m..0) sidewalks + curbs
  {
    const chunkLen = 4.5;
    for (let d = 2.0; d < backRoadLen - 6; d += chunkLen) {
      const cx = startPt.x - startTan.x * d;
      const cz = startPt.z - startTan.z * d;
      for (const sideSign of [-1, 1] as const) {
        const edgeX = cx + startRight.x * sideSign * ROAD_HALF_WIDTH;
        const edgeZ = cz + startRight.z * sideSign * ROAD_HALF_WIDTH;
        const outX = sideSign * startRight.x;
        const outZ = sideSign * startRight.z;
        emitPairAlongEdge(edgeX, edgeZ, 0, -outX, -outZ, 0.23, 1.92, chunkLen + 0.2);
      }
    }
  }

  // 3b. Side-road sidewalks, curbs & seamless corner joins!
  for (const srp of sideRoadPlacements) {
    for (const flank of [-1, 1] as const) {
      // Corner pad & curb corner cap bridging highway sidewalk [0..3.4] into side road [3.4..76]
      const cornerEdgeX = srp.mouthX + srp.perpX * flank * (srp.width * 0.5);
      const cornerEdgeZ = srp.mouthZ + srp.perpZ * flank * (srp.width * 0.5);
      const rotSide = Math.atan2(-flank * srp.perpX, -flank * srp.perpZ);

      // Corner yellow-black curb L-cap at (d = 0.23)
      const capX = cornerEdgeX + srp.outX * 0.23 + srp.perpX * flank * 0.23;
      const capZ = cornerEdgeZ + srp.outZ * 0.23 + srp.perpZ * flank * 0.23;
      if (!isNearAnyRoad(capX, capZ, -0.05)) {
        dummy.position.set(capX, srp.y + 0.132, capZ);
        dummy.rotation.set(0, rotSide, 0);
        dummy.scale.set(0.5, 0.262, 0.5);
        dummy.updateMatrix();
        curbMatrices.push(dummy.matrix.clone());
      }

      // Corner brick footpath block [d = 0..3.4] turning cleanly from main sidewalk onto side-road flank
      const padX = cornerEdgeX + srp.outX * 1.72 + srp.perpX * flank * 1.92;
      const padZ = cornerEdgeZ + srp.outZ * 1.72 + srp.perpZ * flank * 1.92;
      if (!isNearAnyRoad(padX, padZ, 0.02)) {
        dummy.position.set(padX, srp.y + 0.121, padZ);
        dummy.rotation.set(0, rotSide, 0);
        dummy.scale.set(3.46, 0.242, SIDEWALK_FP_W);
        dummy.updateMatrix();
        fpMatrices.push(dummy.matrix.clone());
      }

      // Side-road continuous curb from d = 0.23 outward, footpath from d = 3.4 outward
      const stepD = 4.4;
      for (let d = 2.4; d <= 75.5; d += stepD) {
        const ex = cornerEdgeX + srp.outX * d;
        const ez = cornerEdgeZ + srp.outZ * d;
        const testX = ex + srp.perpX * flank * 1.6;
        const testZ = ez + srp.perpZ * flank * 1.6;
        if (isNearAnyRoad(testX, testZ, 0.02, 'main')) continue;
        if (isInDrivewayMouth(testX, testZ, 0)) continue;

        const includeFp = d >= 3.4;
        dummy.position.set(ex + srp.perpX * flank * 0.23, srp.y + 0.13, ez + srp.perpZ * flank * 0.23);
        dummy.rotation.set(0, rotSide, 0);
        dummy.scale.set(stepD + 0.2, 0.26, SIDEWALK_CURB_W);
        dummy.updateMatrix();
        curbMatrices.push(dummy.matrix.clone());

        if (includeFp) {
          dummy.position.set(ex + srp.perpX * flank * 1.92, srp.y + 0.12, ez + srp.perpZ * flank * 1.92);
          dummy.rotation.set(0, rotSide, 0);
          dummy.scale.set(stepD + 0.2, 0.24, SIDEWALK_FP_W);
          dummy.updateMatrix();
          fpMatrices.push(dummy.matrix.clone());
        }
      }
    }
  }

  // 3c. Gulistan circular plaza outer sidewalk + yellow-black curb ring
  {
    const ringSteps = 84;
    const curbR = GULISTAN_PLAZA_R + 0.23;
    const fpR = GULISTAN_PLAZA_R + 1.92;
    const chord = (2 * Math.PI * curbR) / ringSteps + 0.26;
    for (let i = 0; i < ringSteps; i++) {
      const a = (i / ringSteps) * Math.PI * 2;
      const inX = -Math.sin(a);
      const inZ = -Math.cos(a);
      const edgeX = GULISTAN_PT.x + Math.sin(a) * GULISTAN_PLAZA_R;
      const edgeZ = GULISTAN_PT.z + Math.cos(a) * GULISTAN_PLAZA_R;
      // Cut ONLY where an incoming highway/branch or Gulistan side road enters the plaza
      let touchesRoad = false;
      const gx = Math.floor(edgeX / CELL_SIZE);
      const gz = Math.floor(edgeZ / CELL_SIZE);
      for (let ix = gx - 1; ix <= gx + 1 && !touchesRoad; ix++) {
        for (let iz = gz - 1; iz <= gz + 1 && !touchesRoad; iz++) {
          const list = segGrid.get(`${ix},${iz}`);
          if (!list) continue;
          for (const sIdx of list) {
            const seg = roadSegs[sIdx];
            if (pointToSegDistSq(edgeX, edgeZ, seg.ax, seg.az, seg.bx, seg.bz) < (seg.halfWidth + 0.3) ** 2) {
              touchesRoad = true;
              break;
            }
          }
        }
      }
      if (touchesRoad) continue;
      void curbR;
      void fpR;
      emitPairAlongEdge(edgeX, edgeZ, 0, inX, inZ, 0.23, 1.92, chord);
    }
  }

  chunkCollector.addSimpleInst(unitBoxGeo, curbMat, curbMatrices);
  chunkCollector.addSimpleInst(unitBoxGeo, footpathMat, fpMatrices);

  // ---------------------------------------------------------------------------
  // 4. Dense Buildings (4-7 Story + Small 2-3 Story Fallback + Corner Buildings)
  // ---------------------------------------------------------------------------
  const upperBuckets = new Map<
    string,
    { palIdx: number; upperFloors: number; isSmall: boolean; matrices: THREE.Matrix4[] }
  >();
  const roofCapItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
  const balconySlabItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
  const balconyRailItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
  const tankBaseMatrices: THREE.Matrix4[] = [];
  const tankBodyItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
  const tankLidItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
  const shopInteriorMatrices: THREE.Matrix4[] = [];
  const shopPillarItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
  const shopCounterItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
  const shopShelfMatrices: THREE.Matrix4[] = [];
  const shopAwningItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];

  const shopSignTextures = BUS_SHOP_NAMES.map((sn) => createTownSignTexture(sn.title, sn.bg, sn.fg));
  const shopSignMats = shopSignTextures.map(
    (tex) =>
      new THREE.MeshBasicMaterial({
        map: tex,
        side: THREE.FrontSide,
      }),
  );
  disposableTextures.push(...shopSignTextures);
  disposableMats.push(...shopSignMats);

  const signBuckets: THREE.Matrix4[][] = BUS_SHOP_NAMES.map(() => []);
  const lowRiseBuildings: LowRiseRoofSlot[] = [];

  const STD_BD = 11.4;
  const STD_BW = 10.6;
  const SMALL_BD = 6.4;
  const SMALL_BW = 6.4;
  const groundH = 3.85;
  const floorH = 3.25;
  const SMALL_GROUND_H = 3.45;
  const SMALL_FLOOR_H = 3.0;

  // Setback so front face sits cleanly behind the 3.4m sidewalk
  const STD_SETBACK = ROAD_HALF_WIDTH + SIDEWALK_TOTAL_W + 0.65 + STD_BW * 0.5;
  const SMALL_SETBACK = ROAD_HALF_WIDTH + SIDEWALK_TOTAL_W + 0.65 + SMALL_BW * 0.5;

  let shopCounter = 0;
  let shopSlotCounter = 0;
  let city2Counter = 0;
  const city2Slots: Array<{
    prefab: BusCity2PrefabSpec;
    x: number;
    y: number;
    z: number;
    rotY: number;
    tintIdx: number;
    scaleX: number;
    scaleY: number;
    scaleZ: number;
  }> = [];

  const isFootprintClearForBuilding = (
    bx: number,
    bz: number,
    cosF: number,
    sinF: number,
    halfAlongX: number,
    halfDepthZ: number,
    allowExclusions = false,
  ): boolean => {
    const checkPts: Array<[number, number]> = [
      [0, 0],
      [-halfAlongX, halfDepthZ],
      [halfAlongX, halfDepthZ],
      [-halfAlongX, -halfDepthZ],
      [halfAlongX, -halfDepthZ],
      [-halfAlongX, 0],
      [halfAlongX, 0],
      [0, halfDepthZ],
      [0, -halfDepthZ],
    ];
    for (const [lx, lz] of checkPts) {
      const wx = bx + lx * cosF + lz * sinF;
      const wz = bz - lx * sinF + lz * cosF;
      // Clear BOTH asphalt AND entire 3.4m sidewalk cleanly
      if (isNearAnyRoad(wx, wz, SIDEWALK_TOTAL_W + 0.14)) return false;
      if (isInDrivewayMouth(wx, wz, 1.0)) return false;
      if (!allowExclusions && isBuildingExcluded(wx, wz, 0.7)) return false;
    }
    if (isNearPlacedBuilding(bx, bz, 0.4)) {
      // Check actual OBB overlap cleanly with tighter tolerance
      const corners: Array<[number, number]> = [
        [0, 0],
        [-halfAlongX * 0.92, halfDepthZ * 0.92],
        [halfAlongX * 0.92, halfDepthZ * 0.92],
        [-halfAlongX * 0.92, -halfDepthZ * 0.92],
        [halfAlongX * 0.92, -halfDepthZ * 0.92],
      ];
      for (const [lx, lz] of corners) {
        const wx = bx + lx * cosF + lz * sinF;
        const wz = bz - lx * sinF + lz * cosF;
        if (isNearPlacedBuilding(wx, wz, 0.35)) return false;
      }
    }
    return true;
  };

  const emitStandardBuilding = (
    bx: number,
    bz: number,
    baseY: number,
    faceRotY: number,
    segAngle: number,
    hash: number,
  ) => {
    const cosF = Math.cos(faceRotY);
    const sinF = Math.sin(faceRotY);
    const palIdx =
      Math.floor(Math.abs(bx * 0.05 + bz * 0.07 + 900)) % BUILDING_PALETTES.length;
    const pal = BUILDING_PALETTES[palIdx];
    const wallColorNum = parseInt(pal.wall.slice(1), 16);
    const trimColorNum = parseInt(pal.trim.slice(1), 16);
    const railColorNum = parseInt(pal.rail.slice(1), 16);

    const floors = 4 + (Math.floor(hash * 100) % 4); // 4-7 stories
    const upperFloors = floors - 1;
    const upperH = upperFloors * floorH;
    const bh = groundH + upperH;

    const pushLocal = (
      lx: number,
      ly: number,
      lz: number,
      sx: number,
      sy: number,
      sz: number,
      tiltX = 0,
    ): THREE.Matrix4 => {
      dummy.position.set(bx + lx * cosF + lz * sinF, baseY + ly, bz - lx * sinF + lz * cosF);
      dummy.rotation.order = tiltX !== 0 ? 'YXZ' : 'XYZ';
      dummy.rotation.set(tiltX, faceRotY, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      dummy.rotation.order = 'XYZ';
      return dummy.matrix.clone();
    };

    const bKey = `std_${palIdx}_${upperFloors}`;
    let bucket = upperBuckets.get(bKey);
    if (!bucket) {
      bucket = { palIdx, upperFloors, isSmall: false, matrices: [] };
      upperBuckets.set(bKey, bucket);
    }
    bucket.matrices.push(pushLocal(0, groundH + upperH * 0.5, 0, STD_BD, upperH, STD_BW));

    roofCapItems.push({
      matrix: pushLocal(0, bh + 0.22, 0, STD_BD + 0.3, 0.44, STD_BW + 0.3),
      color: trimColorNum,
    });

    const tankSide = hash > 0.5 ? 1 : -1;
    const tankLx = tankSide * STD_BD * 0.24;
    const tankLz = STD_BW * 0.16;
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

    for (let fl = 1; fl < upperFloors; fl++) {
      const fy = groundH + fl * floorH;
      balconySlabItems.push({
        matrix: pushLocal(0, fy + 0.08, STD_BW * 0.5 + 0.24, STD_BD * 0.34, 0.16, 0.5),
        color: trimColorNum,
      });
      balconyRailItems.push({
        matrix: pushLocal(0, fy + 0.54, STD_BW * 0.5 + 0.46, STD_BD * 0.34, 0.76, 0.08),
        color: railColorNum,
      });
    }

    shopInteriorMatrices.push(pushLocal(0, groundH * 0.5, -1.2, STD_BD - 0.6, groundH, STD_BW - 2.4));

    for (const colX of [-STD_BD * 0.46, 0, STD_BD * 0.46]) {
      shopPillarItems.push({
        matrix: pushLocal(colX, groundH * 0.5, STD_BW * 0.5 - 1.2, 0.52, groundH, 2.4),
        color: wallColorNum,
      });
    }

    shopAwningItems.push({
      matrix: pushLocal(0, 3.22, STD_BW * 0.5 + 0.14, STD_BD * 0.82, 0.1, 0.36, 0.24),
      color: AWNING_COLORS[shopSlotCounter % AWNING_COLORS.length],
    });

    roofCapItems.push({
      matrix: pushLocal(0, 4.18, STD_BW * 0.5 + 0.34, 5.74, 1.4, 0.06),
      color: 0x1e293b,
    });
    const signIdx = shopCounter++ % BUS_SHOP_NAMES.length;
    signBuckets[signIdx].push(pushLocal(0, 4.18, STD_BW * 0.5 + 0.39, 1, 1, 1));

    for (let bayIdx = 0; bayIdx < 2; bayIdx++) {
      const bayX = bayIdx === 0 ? -STD_BD * 0.23 : STD_BD * 0.23;
      shopCounterItems.push({
        matrix: pushLocal(bayX, 0.48, STD_BW * 0.5 - 0.66, STD_BD * 0.32, 0.96, 0.46),
        color: (shopSlotCounter + bayIdx) % 2 === 0 ? 0x78350f : 0x92400e,
      });
      shopShelfMatrices.push(pushLocal(bayX, 1.92, STD_BW * 0.5 - 2.26, STD_BD * 0.34, 1.45, 0.24));
    }

    registerPlacedBuilding({
      x: bx,
      z: bz,
      hw: STD_BD * 0.5,
      hd: STD_BW * 0.5,
      cos: cosF,
      sin: sinF,
    });

    if (floors <= 4) {
      lowRiseBuildings.push({
        x: bx,
        z: bz,
        bw: STD_BW,
        bd: STD_BD,
        roofY: baseY + bh + 0.44,
        faceRotY,
        segAngle,
        tankSide,
      });
    }
    shopSlotCounter++;
  };

  const emitSmallBuilding = (
    bx: number,
    bz: number,
    baseY: number,
    faceRotY: number,
    hash: number,
  ) => {
    const cosF = Math.cos(faceRotY);
    const sinF = Math.sin(faceRotY);
    const palIdx =
      Math.floor(Math.abs(bx * 0.08 + bz * 0.04 + 300)) % BUILDING_PALETTES.length;
    const pal = BUILDING_PALETTES[palIdx];
    const wallColorNum = parseInt(pal.wall.slice(1), 16);
    const trimColorNum = parseInt(pal.trim.slice(1), 16);

    const upperFloors = 1 + (Math.floor(hash * 50) % 2); // 2 or 3 stories total
    const upperH = upperFloors * SMALL_FLOOR_H;
    const bh = SMALL_GROUND_H + upperH;

    const pushLocal = (
      lx: number,
      ly: number,
      lz: number,
      sx: number,
      sy: number,
      sz: number,
      tiltX = 0,
    ): THREE.Matrix4 => {
      dummy.position.set(bx + lx * cosF + lz * sinF, baseY + ly, bz - lx * sinF + lz * cosF);
      dummy.rotation.order = tiltX !== 0 ? 'YXZ' : 'XYZ';
      dummy.rotation.set(tiltX, faceRotY, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      dummy.rotation.order = 'XYZ';
      return dummy.matrix.clone();
    };

    const bKey = `sml_${palIdx}_${upperFloors}`;
    let bucket = upperBuckets.get(bKey);
    if (!bucket) {
      bucket = { palIdx, upperFloors, isSmall: true, matrices: [] };
      upperBuckets.set(bKey, bucket);
    }
    bucket.matrices.push(pushLocal(0, SMALL_GROUND_H + upperH * 0.5, 0, SMALL_BD, upperH, SMALL_BW));

    roofCapItems.push({
      matrix: pushLocal(0, bh + 0.18, 0, SMALL_BD + 0.24, 0.36, SMALL_BW + 0.24),
      color: trimColorNum,
    });

    shopInteriorMatrices.push(
      pushLocal(0, SMALL_GROUND_H * 0.5, -0.8, SMALL_BD - 0.5, SMALL_GROUND_H, SMALL_BW - 1.6),
    );
    for (const colX of [-SMALL_BD * 0.44, SMALL_BD * 0.44]) {
      shopPillarItems.push({
        matrix: pushLocal(colX, SMALL_GROUND_H * 0.5, SMALL_BW * 0.5 - 0.8, 0.46, SMALL_GROUND_H, 1.6),
        color: wallColorNum,
      });
    }

    shopAwningItems.push({
      matrix: pushLocal(0, 2.95, SMALL_BW * 0.5 + 0.14, SMALL_BD * 0.84, 0.1, 0.34, 0.24),
      color: AWNING_COLORS[shopSlotCounter % AWNING_COLORS.length],
    });

    roofCapItems.push({
      matrix: pushLocal(0, 3.72, SMALL_BW * 0.5 + 0.32, 4.9, 1.15, 0.06),
      color: 0x1e293b,
    });
    const signIdx = shopCounter++ % BUS_SHOP_NAMES.length;
    dummy.position.set(
      bx + (SMALL_BW * 0.5 + 0.37) * sinF,
      baseY + 3.72,
      bz + (SMALL_BW * 0.5 + 0.37) * cosF,
    );
    dummy.rotation.set(0, faceRotY, 0);
    dummy.scale.set(0.84, 0.84, 1);
    dummy.updateMatrix();
    signBuckets[signIdx].push(dummy.matrix.clone());

    shopCounterItems.push({
      matrix: pushLocal(0, 0.46, SMALL_BW * 0.5 - 0.55, SMALL_BD * 0.55, 0.92, 0.44),
      color: shopSlotCounter % 2 === 0 ? 0x78350f : 0x92400e,
    });
    shopShelfMatrices.push(pushLocal(0, 1.75, SMALL_BW * 0.5 - 1.55, SMALL_BD * 0.6, 1.35, 0.22));

    registerPlacedBuilding({
      x: bx,
      z: bz,
      hw: SMALL_BD * 0.5,
      hd: SMALL_BW * 0.5,
      cos: cosF,
      sin: sinF,
    });
    shopSlotCounter++;
  };

  // 4a. Corner Buildings at EVERY Side-Road Junction (96%+ color-varied city.2.glb!)
  for (const srp of sideRoadPlacements) {
    for (const flank of [-1, 1] as const) {
      const faceX = -srp.outX;
      const faceZ = -srp.outZ;
      const faceRotY = Math.atan2(faceX, faceZ);
      const cosF = Math.cos(faceRotY);
      const sinF = Math.sin(faceRotY);
      const rawSin = Math.sin(srp.mouthX * 0.13 + srp.mouthZ * 0.19 + flank * 3.1);
      const hash = Math.abs(rawSin * 43758.5453) % 1;

      let placedCorner = false;
      const tryCornerCity2 = (prefab: BusCity2PrefabSpec, sXZ = 1.0) => {
        const w = prefab.width * sXZ;
        const d = prefab.depth * sXZ;
        const cOut = SIDEWALK_TOTAL_W + 0.62 + d * 0.5;
        const cPerp = srp.width * 0.5 + SIDEWALK_TOTAL_W + 0.62 + w * 0.5;
        const cbx = srp.mouthX + srp.outX * cOut + srp.perpX * flank * cPerp;
        const cbz = srp.mouthZ + srp.outZ * cOut + srp.perpZ * flank * cPerp;
        if (isFootprintClearForBuilding(cbx, cbz, cosF, sinF, w * 0.5 + 0.14, d * 0.5 + 0.18)) {
          const tintIdx = Math.floor(Math.abs(cbx * 0.09 + cbz * 0.11 + city2Counter * 3)) % BUS_CITY2_TINTS.length;
          const scaleY = 0.88 + ((city2Counter * 29) % 9) * 0.04;
          city2Slots.push({ prefab, x: cbx, y: srp.y, z: cbz, rotY: faceRotY, tintIdx, scaleX: sXZ, scaleY, scaleZ: sXZ });
          registerPlacedBuilding({ x: cbx, z: cbz, hw: w * 0.5, hd: d * 0.5, cos: cosF, sin: sinF });
          city2Counter++;
          return true;
        }
        return false;
      };

      if (hash < 0.97) {
        placedCorner =
          tryCornerCity2(BUS_CITY2_PREFABS[city2Counter % BUS_CITY2_PREFABS.length], 1.0) ||
          tryCornerCity2(BUS_CITY2_COMPACT_PREFABS[city2Counter % BUS_CITY2_COMPACT_PREFABS.length], 0.9) ||
          tryCornerCity2(BUS_CITY2_COMPACT_PREFABS[(city2Counter + 1) % BUS_CITY2_COMPACT_PREFABS.length], 0.72);
      }
      if (placedCorner) continue;

      if (hash >= 0.97) {
        const smlOut = SIDEWALK_TOTAL_W + 0.65 + SMALL_BW * 0.5;
        const smlPerp = srp.width * 0.5 + SIDEWALK_TOTAL_W + 0.65 + SMALL_BD * 0.5;
        const mbx = srp.mouthX + srp.outX * smlOut + srp.perpX * flank * smlPerp;
        const mbz = srp.mouthZ + srp.outZ * smlOut + srp.perpZ * flank * smlPerp;
        if (isFootprintClearForBuilding(mbx, mbz, cosF, sinF, SMALL_BD * 0.5 + 0.14, SMALL_BW * 0.5 + 0.18)) {
          emitSmallBuilding(mbx, mbz, srp.y, faceRotY, hash);
        }
      }
    }
  }

  // 4b. Step-by-step Dense Corridor Building Packer (~97% color-varied city.2.glb, ~3% old accents!)
  const populateBuildingsAlongCorridor = (
    kmStart: number,
    kmEnd: number,
    rid: DhakaRouteId,
    routeKey: 'shared' | DhakaRouteId,
  ) => {
    const unitsPerKm = routeKey === 'shared' ? SHARED_UNITS_PER_KM : BRANCH_UNITS_PER_KM;
    const stepKm = 0.015; // ~10m fine step along 4.2x scaled straight & curved highway
    for (const sideSign of [-1, 1] as const) {
      let km = kmStart;
      while (km <= kmEnd) {
        if (km < 0.05 || km > 39.8) {
          km += stepKm;
          continue;
        }
        if (km > 31.82 && km < 32.16) {
          km += stepKm;
          continue;
        }
        if (isKmBlockedByBridgeOrOverbridge(km, routeKey)) {
          km += stepKm;
          continue;
        }

        const curvature = getTurnCurvature(km, rid);
        if (curvature > 0.48) {
          km += stepKm;
          continue;
        }

        const s = sampleCorridor(km, rid);
        const segAngle = Math.atan2(s.tangent.x, s.tangent.z);
        const inX = -sideSign * s.right.x;
        const inZ = -sideSign * s.right.z;
        const faceRotY = Math.atan2(inX, inZ);
        const cosF = Math.cos(faceRotY);
        const sinF = Math.sin(faceRotY);
        const hash = Math.abs(Math.sin(km * 19.37 + sideSign * 7.13 + (routeKey === 'shared' ? 1 : 3)) * 43758.5453) % 1;
        const curvePad = curvature > 0.14 ? 2.1 : 0;

        let placed = false;
        const tryCity2 = (prefab: BusCity2PrefabSpec, sXZ = 1.0) => {
          const w = prefab.width * sXZ;
          const d = prefab.depth * sXZ;
          const cSetback = ROAD_HALF_WIDTH + SIDEWALK_TOTAL_W + 0.62 + d * 0.5 + curvePad;
          const bx = s.pos.x + s.right.x * sideSign * cSetback;
          const bz = s.pos.z + s.right.z * sideSign * cSetback;
          if (isFootprintClearForBuilding(bx, bz, cosF, sinF, w * 0.5 + 0.12, d * 0.5 + 0.16)) {
            const tintIdx = Math.floor(Math.abs(km * 11.7 + sideSign * 2.9 + city2Counter * 5)) % BUS_CITY2_TINTS.length;
            const scaleY = (prefab.height > 18 ? 0.62 + ((city2Counter * 37) % 9) * 0.06 : 0.86 + ((city2Counter * 37) % 10) * 0.04) * (sXZ < 0.85 ? 0.94 : 1.0);
            const flipYaw = BUS_CITY2_SOLID_IDS.has(prefab.id) && (city2Counter % 2 === 1) ? Math.PI : 0;
            city2Slots.push({ prefab, x: bx, y: s.pos.y, z: bz, rotY: faceRotY + flipYaw, tintIdx, scaleX: sXZ, scaleY, scaleZ: sXZ });
            registerPlacedBuilding({ x: bx, z: bz, hw: w * 0.5, hd: d * 0.5, cos: cosF, sin: sinF });
            city2Counter++;
            km += (w + 1.1) / unitsPerKm;
            return true;
          }
          return false;
        };

        // Rare ~1.5% old procedural Bangladeshi building accent
        if (curvature <= 0.32 && hash >= 0.985) {
          const bx = s.pos.x + s.right.x * sideSign * (STD_SETBACK + curvePad);
          const bz = s.pos.z + s.right.z * sideSign * (STD_SETBACK + curvePad);
          if (isFootprintClearForBuilding(bx, bz, cosF, sinF, STD_BD * 0.5 + 0.18, STD_BW * 0.5 + 0.22)) {
            emitStandardBuilding(bx, bz, s.pos.y, faceRotY, segAngle, hash);
            km += (STD_BD + 1.2) / unitsPerKm;
            placed = true;
          }
        }

        // Primary ~98.5% solid colorful city.2.glb buildings (full size -> compact -> scaled pocket fits)
        if (!placed) {
          placed =
            tryCity2(BUS_CITY2_PREFABS[city2Counter % BUS_CITY2_PREFABS.length], 1.0) ||
            tryCity2(BUS_CITY2_COMPACT_PREFABS[city2Counter % BUS_CITY2_COMPACT_PREFABS.length], 0.92) ||
            tryCity2(BUS_CITY2_COMPACT_PREFABS[(city2Counter + 1) % BUS_CITY2_COMPACT_PREFABS.length], 0.78) ||
            tryCity2(BUS_CITY2_COMPACT_PREFABS[(city2Counter + 2) % BUS_CITY2_COMPACT_PREFABS.length], 0.64);
        }

        if (!placed) {
          km += stepKm;
        }
      }
    }
  };

  populateBuildingsAlongCorridor(0.22, SHARED_END_KM - 0.45, 'farmgate_shahbagh', 'shared');
  populateBuildingsAlongCorridor(SHARED_END_KM + 0.48, TOTAL_CORRIDOR_KM - 0.7, 'bijoy_sarani', 'bijoy_sarani');
  populateBuildingsAlongCorridor(SHARED_END_KM + 0.48, TOTAL_CORRIDOR_KM - 0.7, 'farmgate_shahbagh', 'farmgate_shahbagh');
  populateBuildingsAlongCorridor(SHARED_END_KM + 0.48, TOTAL_CORRIDOR_KM - 0.7, 'minto_kakrail', 'minto_kakrail');

  // 4c. Buildings along Back Extension (-385m..0) — mostly color-varied city.2.glb!
  {
    const segAngle = Math.atan2(startTan.x, startTan.z);
    for (const sideSign of [-1, 1] as const) {
      const inX = -sideSign * startRight.x;
      const inZ = -sideSign * startRight.z;
      const faceRotY = Math.atan2(inX, inZ);
      const cosF = Math.cos(faceRotY);
      const sinF = Math.sin(faceRotY);
      let d = 14;
      while (d < backRoadLen - 18) {
        const hash = Math.abs(Math.sin(d * 0.17 + sideSign * 3.1) * 43758.5453) % 1;
        if (hash < 0.985) {
          const prefab = BUS_CITY2_PREFABS[city2Counter % BUS_CITY2_PREFABS.length];
          const cSetback = ROAD_HALF_WIDTH + SIDEWALK_TOTAL_W + 0.62 + prefab.depth * 0.5;
          const bx = startPt.x - startTan.x * d + startRight.x * sideSign * cSetback;
          const bz = startPt.z - startTan.z * d + startRight.z * sideSign * cSetback;
          if (isFootprintClearForBuilding(bx, bz, cosF, sinF, prefab.width * 0.5 + 0.14, prefab.depth * 0.5 + 0.18)) {
            const tintIdx = (city2Counter * 3 + (sideSign > 0 ? 1 : 4)) % BUS_CITY2_TINTS.length;
            const flipYaw = BUS_CITY2_SOLID_IDS.has(prefab.id) && (city2Counter % 2 === 1) ? Math.PI : 0;
            city2Slots.push({ prefab, x: bx, y: 0, z: bz, rotY: faceRotY + flipYaw, tintIdx, scaleX: 1.0, scaleY: prefab.height > 18 ? 0.68 + (city2Counter % 5) * 0.08 : 0.92 + (city2Counter % 5) * 0.05, scaleZ: 1.0 });
            registerPlacedBuilding({ x: bx, z: bz, hw: prefab.width * 0.5, hd: prefab.depth * 0.5, cos: cosF, sin: sinF });
            city2Counter++;
            d += prefab.width + 0.4;
            continue;
          }
        }
        if (hash >= 0.985) {
          const bx = startPt.x - startTan.x * d + startRight.x * sideSign * STD_SETBACK;
          const bz = startPt.z - startTan.z * d + startRight.z * sideSign * STD_SETBACK;
          if (isFootprintClearForBuilding(bx, bz, cosF, sinF, STD_BD * 0.5 + 0.18, STD_BW * 0.5 + 0.22)) {
            emitStandardBuilding(bx, bz, 0, faceRotY, segAngle, hash);
            d += STD_BD + 0.6;
            continue;
          }
        }
        d += 4.5;
      }
    }
  }

  // 4d. Dense Buildings along Side Roads too (~97% color-varied city.2.glb!)
  for (const srp of sideRoadPlacements) {
    for (const flank of [-1, 1] as const) {
      const inX = -flank * srp.perpX;
      const inZ = -flank * srp.perpZ;
      const faceRotY = Math.atan2(inX, inZ);
      const cosF = Math.cos(faceRotY);
      const sinF = Math.sin(faceRotY);
      const sideSmlOff = srp.width * 0.5 + SIDEWALK_TOTAL_W + 0.65 + SMALL_BW * 0.5;

      let d = 18;
      while (d <= 68) {
        const hash = Math.abs(Math.sin(d * 0.31 + srp.mouthX * 0.05 + flank) * 43758.5453) % 1;
        const trySideC2 = (prefab: BusCity2PrefabSpec, sXZ = 1.0) => {
          const w = prefab.width * sXZ;
          const depth = prefab.depth * sXZ;
          const sideC2Off = srp.width * 0.5 + SIDEWALK_TOTAL_W + 0.62 + depth * 0.5;
          const bx = srp.mouthX + srp.outX * d + srp.perpX * flank * sideC2Off;
          const bz = srp.mouthZ + srp.outZ * d + srp.perpZ * flank * sideC2Off;
          if (isFootprintClearForBuilding(bx, bz, cosF, sinF, w * 0.5 + 0.14, depth * 0.5 + 0.18)) {
            const tintIdx = (city2Counter * 5 + Math.abs(Math.round(srp.mouthX))) % BUS_CITY2_TINTS.length;
            city2Slots.push({ prefab, x: bx, y: srp.y, z: bz, rotY: faceRotY, tintIdx, scaleX: sXZ, scaleY: 0.88 + (city2Counter % 4) * 0.06, scaleZ: sXZ });
            registerPlacedBuilding({ x: bx, z: bz, hw: w * 0.5, hd: depth * 0.5, cos: cosF, sin: sinF });
            city2Counter++;
            d += w + 0.5;
            return true;
          }
          return false;
        };

        if (hash < 0.985 && (
          trySideC2(BUS_CITY2_PREFABS[city2Counter % BUS_CITY2_PREFABS.length], 1.0) ||
          trySideC2(BUS_CITY2_COMPACT_PREFABS[city2Counter % BUS_CITY2_COMPACT_PREFABS.length], 0.88) ||
          trySideC2(BUS_CITY2_COMPACT_PREFABS[(city2Counter + 1) % BUS_CITY2_COMPACT_PREFABS.length], 0.72) ||
          trySideC2(BUS_CITY2_COMPACT_PREFABS[(city2Counter + 2) % BUS_CITY2_COMPACT_PREFABS.length], 0.62)
        )) {
          continue;
        }
        if (hash >= 0.985) {
          const sbx = srp.mouthX + srp.outX * d + srp.perpX * flank * sideSmlOff;
          const sbz = srp.mouthZ + srp.outZ * d + srp.perpZ * flank * sideSmlOff;
          if (isFootprintClearForBuilding(sbx, sbz, cosF, sinF, SMALL_BD * 0.5 + 0.18, SMALL_BW * 0.5 + 0.22)) {
            emitSmallBuilding(sbx, sbz, srp.y, faceRotY, hash);
            d += SMALL_BD + 0.5;
            continue;
          }
        }
        d += 4.0;
      }
    }
  }

  // Scatter real city.2.glb trees, shrubs, street lamps & roadside kiosks along the corridor!
  const city2PropSlots: Array<{
    id: 'c2_tree_tall' | 'c2_tree_2' | 'c2_tree_bush' | 'c2_lamp' | 'c2_kiosk';
    x: number;
    y: number;
    z: number;
    rotY: number;
    scale: number;
    color: number;
  }> = [];

  const collectCity2Props = (kmStart: number, kmEnd: number, rid: DhakaRouteId, routeKey: 'shared' | DhakaRouteId) => {
    let tIdx = 0;
    for (let km = kmStart; km <= kmEnd; km += 0.11) {
      if (isKmBlockedByBridgeOrOverbridge(km, routeKey)) continue;
      const s = sampleCorridor(km, rid);
      const yaw = Math.atan2(s.tangent.x, s.tangent.z);
      for (const sideSign of [-1, 1] as const) {
        // 1) Street lamps cleanly behind curb/wall edge
        if (tIdx % 2 === (sideSign > 0 ? 0 : 1)) {
          const lx = s.pos.x + s.right.x * sideSign * (ROAD_HALF_WIDTH + SIDEWALK_TOTAL_W + 0.12);
          const lz = s.pos.z + s.right.z * sideSign * (ROAD_HALF_WIDTH + SIDEWALK_TOTAL_W + 0.12);
          if (
            !isNearAnyRoad(lx, lz, SIDEWALK_TOTAL_W - 0.1) &&
            !isInsideSideRoadMouth(lx, lz, 0.2, 4.2) &&
            !isInDrivewayMouth(lx, lz, 1.0) &&
            !isNearBusShelter(lx, lz) &&
            !isNearPlacedBuilding(lx, lz, 0.1)
          ) {
            city2PropSlots.push({
              id: 'c2_lamp',
              x: lx,
              y: s.pos.y,
              z: lz,
              rotY: yaw + (sideSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5),
              scale: 1.0,
              color: 0xffffff,
            });
          }
        }

        // 2) Kiosks in clear pockets behind sidewalks
        if (tIdx % 5 === 2) {
          const kx = s.pos.x + s.right.x * sideSign * (ROAD_HALF_WIDTH + SIDEWALK_TOTAL_W + 2.4);
          const kz = s.pos.z + s.right.z * sideSign * (ROAD_HALF_WIDTH + SIDEWALK_TOTAL_W + 2.4);
          if (
            !isNearAnyRoad(kx, kz, SIDEWALK_TOTAL_W + 0.25) &&
            !isNearPlacedBuilding(kx, kz, 1.2) &&
            !isBuildingExcluded(kx, kz, 1.5) &&
            !isInDrivewayMouth(kx, kz, 1.5)
          ) {
            city2PropSlots.push({
              id: 'c2_kiosk',
              x: kx,
              y: s.pos.y,
              z: kz,
              rotY: Math.atan2(-sideSign * s.right.x, -sideSign * s.right.z),
              scale: 1.05,
              color: BUS_CITY2_KIOSK_TINTS[tIdx % BUS_CITY2_KIOSK_TINTS.length],
            });
          }
        }

        // 3) Varied trees & bushes behind sidewalks / clear green lots
        const off = ROAD_HALF_WIDTH + SIDEWALK_TOTAL_W + 3.2 + ((tIdx * 7) % 10);
        const tx = s.pos.x + s.right.x * sideSign * off;
        const tz = s.pos.z + s.right.z * sideSign * off;
        if (
          !isNearAnyRoad(tx, tz, SIDEWALK_TOTAL_W + 1.2) &&
          !isNearPlacedBuilding(tx, tz, 1.6) &&
          !isBuildingExcluded(tx, tz, 1.4)
        ) {
          const kindMod = tIdx % 4;
          const id = kindMod === 0 ? 'c2_tree_bush' : kindMod === 1 ? 'c2_tree_2' : 'c2_tree_tall';
          city2PropSlots.push({
            id,
            x: tx,
            y: s.pos.y,
            z: tz,
            rotY: (tIdx * 1.97) % (Math.PI * 2),
            scale: id === 'c2_tree_bush' ? 0.9 + (tIdx % 3) * 0.16 : 0.88 + (tIdx % 4) * 0.14,
            color: BUS_CITY2_TREE_TINTS[tIdx % BUS_CITY2_TREE_TINTS.length],
          });
        }
        tIdx++;
      }
    }
  };
  collectCity2Props(0.25, SHARED_END_KM - 0.45, 'farmgate_shahbagh', 'shared');
  collectCity2Props(SHARED_END_KM + 0.5, TOTAL_CORRIDOR_KM - 0.75, 'bijoy_sarani', 'bijoy_sarani');
  collectCity2Props(SHARED_END_KM + 0.5, TOTAL_CORRIDOR_KM - 0.75, 'farmgate_shahbagh', 'farmgate_shahbagh');
  collectCity2Props(SHARED_END_KM + 0.5, TOTAL_CORRIDOR_KM - 0.75, 'minto_kakrail', 'minto_kakrail');

  // Mount GPU-instanced, color-varied city.2.glb buildings & props into spatial chunk culling groups!
  if (city2Slots.length > 0 || city2PropSlots.length > 0) {
    const mountCity2Pack = (protoRoot: THREE.Group) => {
      const grouped = new Map<
        string,
        { mesh: THREE.Mesh; isAlphaTree: boolean; items: Array<{ matrix: THREE.Matrix4; color: number }> }
      >();

      const getMesh = (id: string): THREE.Mesh | null => {
        const obj = protoRoot.getObjectByName(id);
        if (!obj) return null;
        if (obj instanceof THREE.Mesh) return obj;
        let found: THREE.Mesh | null = null;
        obj.traverse((c) => {
          if (!found && c instanceof THREE.Mesh) found = c;
        });
        return found;
      };

      const tmpObj = new THREE.Object3D();
      for (const slot of city2Slots) {
        const srcMesh = getMesh(slot.prefab.id);
        if (!srcMesh) continue;
        let bucket = grouped.get(slot.prefab.id);
        if (!bucket) {
          bucket = { mesh: srcMesh, isAlphaTree: false, items: [] };
          grouped.set(slot.prefab.id, bucket);
        }
        tmpObj.position.set(slot.x, slot.y, slot.z);
        tmpObj.rotation.set(0, slot.rotY, 0);
        tmpObj.scale.set(slot.scaleX, slot.scaleY, slot.scaleZ);
        tmpObj.updateMatrix();
        bucket.items.push({
          matrix: tmpObj.matrix.clone(),
          color: BUS_CITY2_TINTS[slot.tintIdx % BUS_CITY2_TINTS.length],
        });
      }

      for (const t of city2PropSlots) {
        const srcMesh = getMesh(t.id);
        if (!srcMesh) continue;
        let bucket = grouped.get(t.id);
        if (!bucket) {
          bucket = {
            mesh: srcMesh,
            isAlphaTree: t.id === 'c2_tree_2' || t.id === 'c2_tree_tall' || t.id === 'c2_tree_bush',
            items: [],
          };
          grouped.set(t.id, bucket);
        }
        tmpObj.position.set(t.x, t.y, t.z);
        tmpObj.rotation.set(0, t.rotY, 0);
        tmpObj.scale.setScalar(t.scale);
        tmpObj.updateMatrix();
        bucket.items.push({ matrix: tmpObj.matrix.clone(), color: t.color });
      }

      grouped.forEach(({ mesh, isAlphaTree, items }) => {
        const baseMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const instMat = baseMat.clone();
        if (instMat instanceof THREE.MeshStandardMaterial) {
          instMat.color.setHex(0xffffff);
          instMat.roughness = isAlphaTree ? 0.9 : 0.84;
          instMat.metalness = isAlphaTree ? 0.0 : 0.04;
          instMat.side = THREE.DoubleSide;
          if (isAlphaTree) {
            instMat.alphaTest = Math.max(instMat.alphaTest || 0, 0.4);
          }
        }
        disposableMats.push(instMat);
        chunkCollector.addColoredInst(mesh.geometry, instMat, items);
      });

      // Seal partial-wall city.2.glb shells with a recessed textured solid inner core so zero walls look hollow or see-through
      const coreItems: Array<{ matrix: THREE.Matrix4; color: number }> = [];
      for (const slot of city2Slots) {
        if (!BUS_CITY2_NEEDS_CORE_IDS.has(slot.prefab.id)) continue;
        const cw = slot.prefab.width * slot.scaleX * 0.92;
        const cd = slot.prefab.depth * slot.scaleZ * 0.90;
        const ch = slot.prefab.height * slot.scaleY * 0.96;
        tmpObj.position.set(slot.x, slot.y + ch * 0.5, slot.z);
        tmpObj.rotation.set(0, slot.rotY, 0);
        tmpObj.scale.set(cw, ch, cd);
        tmpObj.updateMatrix();
        const baseTint = BUS_CITY2_TINTS[slot.tintIdx % BUS_CITY2_TINTS.length];
        const shadeColor = new THREE.Color(baseTint).multiplyScalar(0.82).getHex();
        coreItems.push({ matrix: tmpObj.matrix.clone(), color: shadeColor });
      }
      if (coreItems.length > 0) {
        const corePair = createTownUpperFacadePair('#cbd5e1', '#94a3b8', 4, 'cream');
        const coreMat = new THREE.MeshStandardMaterial({
          map: corePair.map,
          emissive: 0xffd57e,
          emissiveMap: corePair.emissiveMap,
          emissiveIntensity: 0.35,
          roughness: 0.86,
        });
        disposableMats.push(coreMat);
        sceneryGlowMats.push(coreMat);
        chunkCollector.addColoredInst(unitBoxGeo, coreMat, coreItems);
      }
      onAsyncMounted?.();
    };

    const cachedCity2 = getResolvedCustomBusCityBuildingsGlb();
    if (cachedCity2) {
      mountCity2Pack(cachedCity2);
    } else {
      void preloadCustomBusCityBuildingsGlb()
        .then(mountCity2Pack)
        .catch((err) => {
          console.warn('Bus city.2.glb buildings failed to load:', err);
        });
    }
  }

  // Emit Chunked Building InstancedMeshes
  upperBuckets.forEach((b) => {
    if (b.matrices.length === 0) return;
    const pal = BUILDING_PALETTES[b.palIdx];
    const pair = b.isSmall
      ? createSmallUpperFacadePair(pal.wall, pal.trim, b.upperFloors, maxAniso)
      : createTownUpperFacadePair(pal.wall, pal.trim, b.upperFloors, pal.kind);
    const fMat = new THREE.MeshStandardMaterial({
      map: pair.map,
      emissive: 0xffd57e,
      emissiveMap: pair.emissiveMap,
      emissiveIntensity: 0.45,
      roughness: 0.78,
    });
    if (b.isSmall) {
      disposableTextures.push(pair.map, pair.emissiveMap);
    }
    disposableMats.push(fMat);
    sceneryGlowMats.push(fMat);
    chunkCollector.addSimpleInst(unitBoxGeo, fMat, b.matrices);
  });

  const roofCapMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const balcSlabMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
  const balcRailMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0.25 });
  const tankBaseMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
  const tankBodyGeo = new THREE.CylinderGeometry(0.62, 0.62, 1.56, 10);
  const tankBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.12 });
  const tankLidGeo = new THREE.CylinderGeometry(0.32, 0.42, 0.2, 8);
  const tankLidMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
  const shopPillarMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const shopCounterMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68 });
  const shopAwningMat = new THREE.MeshStandardMaterial({
    map: createShopAwningTexture(),
    color: 0xffffff,
    roughness: 0.78,
  });
  const signGeo = new THREE.PlaneGeometry(5.6, 1.32);

  disposableMats.push(
    roofCapMat,
    balcSlabMat,
    balcRailMat,
    tankBaseMat,
    tankBodyMat,
    tankLidMat,
    shopPillarMat,
    shopCounterMat,
    shopAwningMat,
  );
  disposableGeos.push(tankBodyGeo, tankLidGeo, signGeo);

  chunkCollector.addColoredInst(unitBoxGeo, roofCapMat, roofCapItems);
  chunkCollector.addColoredInst(unitBoxGeo, balcSlabMat, balconySlabItems);
  chunkCollector.addColoredInst(unitBoxGeo, balcRailMat, balconyRailItems);
  chunkCollector.addSimpleInst(unitBoxGeo, tankBaseMat, tankBaseMatrices);
  chunkCollector.addColoredInst(tankBodyGeo, tankBodyMat, tankBodyItems);
  chunkCollector.addColoredInst(tankLidGeo, tankLidMat, tankLidItems);

  if (shopInteriorMatrices.length > 0) {
    const shopPair = createGroundShopInteriorPair();
    const shopInteriorMat = new THREE.MeshStandardMaterial({
      map: shopPair.map,
      emissive: 0xfff0b8,
      emissiveMap: shopPair.emissiveMap,
      emissiveIntensity: 0.55,
      roughness: 0.62,
    });
    disposableMats.push(shopInteriorMat);
    sceneryGlowMats.push(shopInteriorMat);
    chunkCollector.addSimpleInst(unitBoxGeo, shopInteriorMat, shopInteriorMatrices);
  }

  chunkCollector.addColoredInst(unitBoxGeo, shopPillarMat, shopPillarItems);
  chunkCollector.addColoredInst(unitBoxGeo, shopCounterMat, shopCounterItems);

  if (shopShelfMatrices.length > 0) {
    const shelfTex = createShopShelfTexture();
    const shelfMat = new THREE.MeshStandardMaterial({
      map: shelfTex,
      emissive: 0xffe4a0,
      emissiveMap: shelfTex,
      emissiveIntensity: 0.22,
      roughness: 0.72,
    });
    disposableMats.push(shelfMat);
    sceneryGlowMats.push(shelfMat);
    chunkCollector.addSimpleInst(unitBoxGeo, shelfMat, shopShelfMatrices);
  }

  chunkCollector.addColoredInst(unitBoxGeo, shopAwningMat, shopAwningItems);

  signBuckets.forEach((mats, idx) => {
    chunkCollector.addSimpleInst(signGeo, shopSignMats[idx], mats);
  });

  // ---------------------------------------------------------------------------
  // 5. Continuous Gap-Free Boundary Walls + All 6 Posters + 3 Graffiti
  //    (Behind EVERY sidewalk stretch that does not have a building in front!)
  // ---------------------------------------------------------------------------
  const posterTextures = WALL_POSTER_SPECS.map((spec) => {
    const tex = posterTexture(spec.title, spec.sub, spec.small, spec.bg, spec.fg);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.max(1, maxAniso);
    return tex;
  });
  const graffitiTextures = BUS_WALL_GRAFFITI_SPECS.map((spec) => createWallGraffitiTexture(spec, maxAniso));
  const allWallArtTextures = [...posterTextures, ...graffitiTextures];
  const wallArtMaterials = allWallArtTextures.map(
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
  disposableTextures.push(...allWallArtTextures);
  disposableMats.push(...wallArtMaterials);

  const wallH = 2.8;
  const bodyH = 2.62;
  const capH = 0.18;
  const plinthH = 0.34;
  const wallD = 0.44;

  const wallBodyMatrices: THREE.Matrix4[] = [];
  const wallPlinthMatrices: THREE.Matrix4[] = [];
  const wallCapMatrices: THREE.Matrix4[] = [];
  const wallPillarMatrices: THREE.Matrix4[] = [];
  const wallArtBuckets: THREE.Matrix4[][] = wallArtMaterials.map(() => []);

  let artSeq = 0;

  interface WallChunk {
    wx: number;
    wz: number;
    y: number;
    rotY: number;
    cosR: number;
    sinR: number;
    segLen: number;
    valid: boolean;
  }

  const emitWallRuns = (chunks: WallChunk[]) => {
    let c = 0;
    while (c < chunks.length) {
      if (!chunks[c].valid) {
        c++;
        continue;
      }
      const runStart = c;
      while (c + 1 < chunks.length && chunks[c + 1].valid) {
        let dAngle = chunks[c + 1].rotY - chunks[c].rotY;
        while (dAngle > Math.PI) dAngle -= Math.PI * 2;
        while (dAngle < -Math.PI) dAngle += Math.PI * 2;
        if (Math.abs(dAngle) > 0.48) break;
        c++;
      }
      const runEnd = c;

      for (let k = runStart; k <= runEnd; k++) {
        const ch = chunks[k];
        const overlapLen = ch.segLen + 0.34;

        const pushWallLocal = (lx: number, ly: number, lz: number, sx: number, sy: number, sz: number) => {
          dummy.position.set(ch.wx + lx * ch.cosR + lz * ch.sinR, ch.y + ly, ch.wz - lx * ch.sinR + lz * ch.cosR);
          dummy.rotation.set(0, ch.rotY, 0);
          dummy.scale.set(sx, sy, sz);
          dummy.updateMatrix();
          return dummy.matrix.clone();
        };

        wallBodyMatrices.push(pushWallLocal(0, bodyH * 0.5, 0, overlapLen, bodyH, wallD));
        wallPlinthMatrices.push(pushWallLocal(0, plinthH * 0.5, 0, overlapLen + 0.08, plinthH, wallD + 0.14));
        wallCapMatrices.push(pushWallLocal(0, bodyH + capH * 0.5, 0, overlapLen + 0.12, capH, wallD + 0.18));

        if (k === runStart || k === runEnd || (k - runStart) % 4 === 0) {
          wallPillarMatrices.push(pushWallLocal(0, (wallH + 0.06) * 0.5, 0, 0.52, wallH + 0.06, 0.56));
        }

        if (ch.segLen >= 3.2) {
          const slots = ch.segLen >= 4.4 ? [-1.1, 1.1] : [0];
          for (let slotIdx = 0; slotIdx < slots.length; slotIdx++) {
            let bIdx: number;
            if (artSeq % 4 === 1) {
              bIdx = posterTextures.length + (Math.floor(artSeq / 4) % graffitiTextures.length);
            } else {
              bIdx = artSeq % posterTextures.length;
            }
            const rand01 =
              Math.abs(Math.sin((artSeq + 1) * 12.9898 + ch.wx * 0.13 + ch.wz * 0.17) * 43758.5453) % 1;
            const isGraffiti = bIdx >= posterTextures.length;
            const tiltRad = isGraffiti ? 0 : (rand01 * 4 - 2) * (Math.PI / 180);
            const lx = slots[slotIdx];
            const ly = 1.46 + (isGraffiti ? 0 : (rand01 - 0.5) * 0.08);
            const lz = wallD * 0.5 + 0.036 + slotIdx * 0.004;

            dummy.position.set(
              ch.wx + lx * ch.cosR + lz * ch.sinR,
              ch.y + ly,
              ch.wz - lx * ch.sinR + lz * ch.cosR,
            );
            dummy.rotation.set(0, ch.rotY, tiltRad);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            wallArtBuckets[bIdx].push(dummy.matrix.clone());
            artSeq++;
          }
        }

        buildingOBBs.push({
          x: ch.wx,
          z: ch.wz,
          hw: ch.segLen * 0.5 + 0.15,
          hd: wallD * 0.5 + 0.12,
          cos: ch.cosR,
          sin: ch.sinR,
        });
      }
      c++;
    }
  };

  const isWallChunkValid = (
    wx: number,
    wz: number,
    cosR: number,
    sinR: number,
    segLen: number,
    skipMainCheck = false,
  ): boolean => {
    const halfL = segLen * 0.44;
    const ends: Array<[number, number]> = [
      [wx, wz],
      [wx - halfL * cosR, wz + halfL * sinR],
      [wx + halfL * cosR, wz - halfL * sinR],
    ];
    for (const [ex, ez] of ends) {
      if (isNearAnyRoad(ex, ez, SIDEWALK_TOTAL_W + 0.02, skipMainCheck ? 'side' : undefined)) return false;
      if (isInDrivewayMouth(ex, ez, 0.5)) return false;
      if (isNearPlacedBuilding(ex, ez, 0.15)) return false;
    }
    return true;
  };

  // 5a. Main corridor & branch walls
  const populateWallsAlongCorridor = (
    kmStart: number,
    kmEnd: number,
    rid: DhakaRouteId,
    routeKey: 'shared' | DhakaRouteId,
  ) => {
    const stepKm = 0.026; // ~17m per chunk along 4.2x scaled corridor
    const kmList: number[] = [];
    for (let km = kmStart; km <= kmEnd; km += stepKm) {
      kmList.push(km);
    }

    for (const sideSign of [-1, 1] as const) {
      const chunks: WallChunk[] = [];
      for (const km of kmList) {
        const s = sampleCorridor(km, rid);
        const sNext = sampleCorridor(Math.min(TOTAL_CORRIDOR_KM, km + stepKm), rid);
        const baseWOff = isNearBusShelter(
          s.pos.x + s.right.x * sideSign * (ROAD_HALF_WIDTH + 2.2),
          s.pos.z + s.right.z * sideSign * (ROAD_HALF_WIDTH + 2.2),
        )
          ? WALL_CENTER_OFF + 0.48
          : WALL_CENTER_OFF;

        const wx = s.pos.x + s.right.x * sideSign * baseWOff;
        const wz = s.pos.z + s.right.z * sideSign * baseWOff;
        const segLen = Math.hypot(
          sNext.pos.x + sNext.right.x * sideSign * baseWOff - wx,
          sNext.pos.z + sNext.right.z * sideSign * baseWOff - wz,
        );
        const inX = -sideSign * s.right.x;
        const inZ = -sideSign * s.right.z;
        const rotY = Math.atan2(inX, inZ);
        const cosR = Math.cos(rotY);
        const sinR = Math.sin(rotY);

        let valid = !isKmInBridge(km, routeKey);
        if (valid && Math.hypot(wx - GULISTAN_PT.x, wz - GULISTAN_PT.z) < GULISTAN_PLAZA_R + SIDEWALK_TOTAL_W) {
          valid = false;
        }
        if (valid && isInsideSideRoadMouth(wx, wz, 0.08, 4.2)) valid = false;
        if (valid && segLen < 1.8) valid = false;
        if (valid) {
          valid = isWallChunkValid(wx, wz, cosR, sinR, segLen);
        }

        chunks.push({ wx, wz, y: s.pos.y, rotY, cosR, sinR, segLen: Math.max(3.3, segLen), valid });
      }
      emitWallRuns(chunks);
    }
  };

  populateWallsAlongCorridor(0.08, SHARED_END_KM, 'farmgate_shahbagh', 'shared');
  populateWallsAlongCorridor(SHARED_END_KM + 0.12, TOTAL_CORRIDOR_KM - 0.15, 'bijoy_sarani', 'bijoy_sarani');
  populateWallsAlongCorridor(SHARED_END_KM + 0.12, TOTAL_CORRIDOR_KM - 0.15, 'farmgate_shahbagh', 'farmgate_shahbagh');
  populateWallsAlongCorridor(SHARED_END_KM + 0.12, TOTAL_CORRIDOR_KM - 0.15, 'minto_kakrail', 'minto_kakrail');

  // 5b. Back extension walls behind 0 km
  {
    const stepD = 4.6;
    for (const sideSign of [-1, 1] as const) {
      const chunks: WallChunk[] = [];
      const inX = -sideSign * startRight.x;
      const inZ = -sideSign * startRight.z;
      const rotY = Math.atan2(inX, inZ);
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      for (let d = 2.0; d < backRoadLen - 8; d += stepD) {
        const wx = startPt.x - startTan.x * d + startRight.x * sideSign * WALL_CENTER_OFF;
        const wz = startPt.z - startTan.z * d + startRight.z * sideSign * WALL_CENTER_OFF;
        const valid = isWallChunkValid(wx, wz, cosR, sinR, stepD);
        chunks.push({ wx, wz, y: 0, rotY, cosR, sinR, segLen: stepD, valid });
      }
      emitWallRuns(chunks);
    }
  }

  // 5c. Side-road continuous walls behind every side-road sidewalk gap
  for (const srp of sideRoadPlacements) {
    const stepD = 4.4;
    for (const flank of [-1, 1] as const) {
      const chunks: WallChunk[] = [];
      const rotY = Math.atan2(-flank * srp.perpX, -flank * srp.perpZ);
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const wallOff = srp.width * 0.5 + SIDEWALK_TOTAL_W + 0.24;
      for (let d = 4.2; d <= 74; d += stepD) {
        const wx = srp.mouthX + srp.outX * d + srp.perpX * flank * wallOff;
        const wz = srp.mouthZ + srp.outZ * d + srp.perpZ * flank * wallOff;
        const valid = isWallChunkValid(wx, wz, cosR, sinR, stepD);
        chunks.push({ wx, wz, y: srp.y, rotY, cosR, sinR, segLen: stepD, valid });
      }
      emitWallRuns(chunks);
    }
  }

  // 5d. Gulistan plaza outer boundary wall ring
  {
    const wallR = GULISTAN_PLAZA_R + SIDEWALK_TOTAL_W + 0.24;
    const steps = 84;
    const chord = (2 * Math.PI * wallR) / steps;
    const chunks: WallChunk[] = [];
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const wx = GULISTAN_PT.x + Math.sin(a) * wallR;
      const wz = GULISTAN_PT.z + Math.cos(a) * wallR;
      const rotY = Math.atan2(-Math.sin(a), -Math.cos(a));
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const valid = isWallChunkValid(wx, wz, cosR, sinR, chord);
      chunks.push({ wx, wz, y: 0, rotY, cosR, sinR, segLen: chord, valid });
    }
    emitWallRuns(chunks);
  }

  if (wallBodyMatrices.length > 0) {
    const plasterMat = new THREE.MeshStandardMaterial({ color: 0xede5d6, roughness: 0.92, metalness: 0.0 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x8f887d, roughness: 0.94, metalness: 0.02 });
    const wallArtGeo = new THREE.PlaneGeometry(2.08, 1.56);
    disposableMats.push(plasterMat, concreteMat);
    disposableGeos.push(wallArtGeo);

    chunkCollector.addSimpleInst(unitBoxGeo, plasterMat, wallBodyMatrices);
    chunkCollector.addSimpleInst(unitBoxGeo, concreteMat, wallPlinthMatrices);
    chunkCollector.addSimpleInst(unitBoxGeo, concreteMat, wallCapMatrices);
    chunkCollector.addSimpleInst(unitBoxGeo, concreteMat, wallPillarMatrices);
    wallArtBuckets.forEach((mats, bIdx) => {
      chunkCollector.addSimpleInst(wallArtGeo, wallArtMaterials[bIdx], mats);
    });
  }

  // ---------------------------------------------------------------------------
  // 6. Double-Sided Billboards (Sidewalk-Edge Monopoles + 4-Story Rooftop)
  // ---------------------------------------------------------------------------
  const billboardTextures = BILLBOARD_SPECS.map((spec) => createBillboardTexture(spec, maxAniso));
  const billboardMaterials = billboardTextures.map(
    (tex) => new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide }),
  );
  disposableTextures.push(...billboardTextures);
  disposableMats.push(...billboardMaterials);

  const bbBackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.45 });
  const bbPoleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.65 });
  disposableMats.push(bbBackMat, bbPoleMat);

  const bbW = 6.6;
  const bbH = 3.3;
  const bbBottomY = 4.9; // High enough for tall buses & footpath clearance!
  const bbCenterY = bbBottomY + bbH * 0.5;
  const bbFrameGeo = new THREE.BoxGeometry(bbW, bbH, 0.16);
  const bbFaceGeo = new THREE.PlaneGeometry(bbW - 0.2, bbH - 0.18);
  const bbPoleGeo = new THREE.CylinderGeometry(0.18, 0.26, bbBottomY, 8);
  const bbBaseGeo = new THREE.CylinderGeometry(0.38, 0.44, 0.28, 8);
  const bbBeamGeo = new THREE.BoxGeometry(bbW - 0.36, 0.18, 0.26);
  disposableGeos.push(bbFrameGeo, bbFaceGeo, bbPoleGeo, bbBaseGeo, bbBeamGeo);

  const gFrameMats: THREE.Matrix4[] = [];
  const gPoleMats: THREE.Matrix4[] = [];
  const gBaseMats: THREE.Matrix4[] = [];
  const gBeamMats: THREE.Matrix4[] = [];
  const gFaceBuckets: THREE.Matrix4[][] = BILLBOARD_SPECS.map(() => []);

  const placedBillboards: Array<{ x: number; z: number }> = [];
  let bbIdx = 0;

  const populateGroundBillboards = (
    kmStart: number,
    kmEnd: number,
    rid: DhakaRouteId,
    routeKey: 'shared' | DhakaRouteId,
    stepKm: number,
  ) => {
    for (let km = kmStart; km <= kmEnd; km += stepKm) {
      if (km < 0.45 || km > 39.15) continue;
      if (km > 31.35 && km < 32.65) continue;
      if (isKmBlockedByBridgeOrOverbridge(km, routeKey)) continue;
      if (getTurnCurvature(km, rid) > 0.24) continue;

      const s = sampleCorridor(km, rid);
      const rotY = Math.atan2(s.tangent.x, s.tangent.z);
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const firstSide: 1 | -1 = bbIdx % 2 === 0 ? 1 : -1;

      for (const sideSign of [firstSide, (-firstSide) as 1 | -1]) {
        // Pole placed strictly behind sidewalk/curb edge so board clears asphalt AND footpath traffic
        const poleOff = ROAD_HALF_WIDTH + SIDEWALK_TOTAL_W + 0.65;
        const bx = s.pos.x + s.right.x * sideSign * poleOff;
        const bz = s.pos.z + s.right.z * sideSign * poleOff;

        if (placedBillboards.some((p) => Math.hypot(bx - p.x, bz - p.z) < 64)) continue;
        if (isNearAnyRoad(bx, bz, SIDEWALK_TOTAL_W + 0.4)) continue;
        if (isBuildingExcluded(bx, bz, 3.5)) continue;
        if (isInDrivewayMouth(bx, bz, 2.0)) continue;
        if (isNearPlacedBuilding(bx, bz, 0.4)) continue;

        let boardClear = true;
        for (const lx of [-3.3, -1.65, 0, 1.65, 3.3]) {
          const wx = bx + lx * cosY;
          const wz = bz - lx * sinY;
          if (
            isNearAnyRoad(wx, wz, 0.5) ||
            isBuildingExcluded(wx, wz, 1.0) ||
            isNearPlacedBuilding(wx, wz, 0.3)
          ) {
            boardClear = false;
            break;
          }
        }
        if (!boardClear) continue;

        const baseY = s.pos.y;
        const fSin = Math.sin(rotY);
        const fCos = Math.cos(rotY);

        dummy.position.set(bx, baseY + bbCenterY, bz);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        gFrameMats.push(dummy.matrix.clone());

        dummy.position.set(bx, baseY + bbBottomY - 0.09, bz);
        dummy.rotation.set(0, rotY, 0);
        dummy.updateMatrix();
        gBeamMats.push(dummy.matrix.clone());

        dummy.position.set(bx, baseY + bbBottomY * 0.5, bz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        gPoleMats.push(dummy.matrix.clone());

        dummy.position.set(bx, baseY + 0.14, bz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        gBaseMats.push(dummy.matrix.clone());

        const designIdx = bbIdx % BILLBOARD_SPECS.length;
        dummy.position.set(bx + fSin * 0.088, baseY + bbCenterY, bz + fCos * 0.088);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        gFaceBuckets[designIdx].push(dummy.matrix.clone());

        dummy.position.set(bx - fSin * 0.088, baseY + bbCenterY, bz - fCos * 0.088);
        dummy.rotation.set(0, rotY + Math.PI, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        gFaceBuckets[designIdx].push(dummy.matrix.clone());

        pointObstacles.push({ x: bx, z: bz, radius: 0.45 });
        placedBillboards.push({ x: bx, z: bz });
        bbIdx++;
        break;
      }
    }
  };

  populateGroundBillboards(0.55, SHARED_END_KM - 0.55, 'farmgate_shahbagh', 'shared', 0.72);
  populateGroundBillboards(SHARED_END_KM + 0.65, TOTAL_CORRIDOR_KM - 0.8, 'bijoy_sarani', 'bijoy_sarani', 0.85);
  populateGroundBillboards(SHARED_END_KM + 0.65, TOTAL_CORRIDOR_KM - 0.8, 'farmgate_shahbagh', 'farmgate_shahbagh', 0.85);
  populateGroundBillboards(SHARED_END_KM + 0.65, TOTAL_CORRIDOR_KM - 0.8, 'minto_kakrail', 'minto_kakrail', 0.85);

  chunkCollector.addSimpleInst(bbFrameGeo, bbBackMat, gFrameMats);
  chunkCollector.addSimpleInst(bbBeamGeo, bbPoleMat, gBeamMats);
  chunkCollector.addSimpleInst(bbPoleGeo, bbPoleMat, gPoleMats);
  chunkCollector.addSimpleInst(bbBaseGeo, bbBackMat, gBaseMats);
  gFaceBuckets.forEach((mats, dIdx) => {
    chunkCollector.addSimpleInst(bbFaceGeo, billboardMaterials[dIdx], mats);
  });

  // Rooftop billboards on 4-story buildings
  const roofW = 6.2;
  const roofH = 3.1;
  const roofLegH = 0.85;
  const rFrameGeo = new THREE.BoxGeometry(roofW, roofH, 0.16);
  const rFaceGeo = new THREE.PlaneGeometry(roofW - 0.2, roofH - 0.18);
  const rPoleGeo = new THREE.CylinderGeometry(0.18, 0.24, roofLegH, 8);
  const rBeamGeo = new THREE.BoxGeometry(roofW - 0.36, 0.16, 0.24);
  disposableGeos.push(rFrameGeo, rFaceGeo, rPoleGeo, rBeamGeo);

  const rFrameMats: THREE.Matrix4[] = [];
  const rPoleMats: THREE.Matrix4[] = [];
  const rBeamMats: THREE.Matrix4[] = [];
  const rFaceBuckets: THREE.Matrix4[][] = BILLBOARD_SPECS.map(() => []);

  for (const bld of lowRiseBuildings) {
    if (placedBillboards.some((p) => Math.hypot(bld.x - p.x, bld.z - p.z) < 72)) continue;
    const cosF = Math.cos(bld.faceRotY);
    const sinF = Math.sin(bld.faceRotY);
    const lx = -bld.tankSide * Math.min(1.6, bld.bd * 0.2);
    const lz = bld.bw * 0.5 - 1.1;
    const rx = bld.x + lx * cosF + lz * sinF;
    const rz = bld.z - lx * sinF + lz * cosF;
    const rotY = bld.segAngle;
    const fSin = Math.sin(rotY);
    const fCos = Math.cos(rotY);
    const boardY = bld.roofY + roofLegH + roofH * 0.5;

    dummy.position.set(rx, boardY, rz);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    rFrameMats.push(dummy.matrix.clone());

    dummy.position.set(rx, bld.roofY + roofLegH - 0.08, rz);
    dummy.rotation.set(0, rotY, 0);
    dummy.updateMatrix();
    rBeamMats.push(dummy.matrix.clone());

    dummy.position.set(rx, bld.roofY + roofLegH * 0.5, rz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    rPoleMats.push(dummy.matrix.clone());

    const designIdx = bbIdx % BILLBOARD_SPECS.length;
    dummy.position.set(rx + fSin * 0.088, boardY, rz + fCos * 0.088);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    rFaceBuckets[designIdx].push(dummy.matrix.clone());

    dummy.position.set(rx - fSin * 0.088, boardY, rz - fCos * 0.088);
    dummy.rotation.set(0, rotY + Math.PI, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    rFaceBuckets[designIdx].push(dummy.matrix.clone());

    placedBillboards.push({ x: rx, z: rz });
    bbIdx++;
  }

  chunkCollector.addSimpleInst(rFrameGeo, bbBackMat, rFrameMats);
  chunkCollector.addSimpleInst(rBeamGeo, bbPoleMat, rBeamMats);
  chunkCollector.addSimpleInst(rPoleGeo, bbPoleMat, rPoleMats);
  rFaceBuckets.forEach((mats, dIdx) => {
    chunkCollector.addSimpleInst(rFaceGeo, billboardMaterials[dIdx], mats);
  });

  // ---------------------------------------------------------------------------
  // 7. Fast Spatial Lookup for Trees / Props (Strictly Clear of Roads, Sidewalks, Buildings & Walls!)
  // ---------------------------------------------------------------------------
  const obbGrid = new Map<string, number[]>();
  const OBB_CELL = 40;
  buildingOBBs.forEach((b, idx) => {
    const r = Math.hypot(b.hw, b.hd) + 5;
    const minGx = Math.floor((b.x - r) / OBB_CELL);
    const maxGx = Math.floor((b.x + r) / OBB_CELL);
    const minGz = Math.floor((b.z - r) / OBB_CELL);
    const maxGz = Math.floor((b.z + r) / OBB_CELL);
    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        const k = `${gx},${gz}`;
        let arr = obbGrid.get(k);
        if (!arr) {
          arr = [];
          obbGrid.set(k, arr);
        }
        arr.push(idx);
      }
    }
  });

  const isInsideScenery = (x: number, z: number, pad = 2.5): boolean => {
    if (isNearAnyRoad(x, z, SIDEWALK_TOTAL_W + pad * 0.5)) return true;
    const gx = Math.floor(x / OBB_CELL);
    const gz = Math.floor(z / OBB_CELL);
    const list = obbGrid.get(`${gx},${gz}`);
    if (list) {
      for (const idx of list) {
        const b = buildingOBBs[idx];
        const dx = x - b.x;
        const dz = z - b.z;
        const maxR = b.hw + b.hd + pad;
        if (dx * dx + dz * dz > maxR * maxR) continue;
        const lx = dx * b.cos - dz * b.sin;
        const lz = dx * b.sin + dz * b.cos;
        if (Math.abs(lx) < b.hw + pad && Math.abs(lz) < b.hd + pad) return true;
      }
    }
    for (const p of pointObstacles) {
      const dx = x - p.x;
      const dz = z - p.z;
      const r = p.radius + pad;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  };

  return {
    sceneryGlowMats,
    buildingOBBs,
    pointObstacles,
    disposableGeos,
    disposableMats,
    disposableTextures,
    chunkCollector,
    cullChunks: chunkCollector.chunks,
    isInsideScenery,
  };
}
