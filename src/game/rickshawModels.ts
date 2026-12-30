import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadGlbWithProgress } from './glbProgress';
import type { TownLandmark, WallArtKind } from './dhamraiData';
import {
  attachCustomBicycleModel,
  attachOldCarModel,
  attachRedMotorcycleModel,
  buildPassengerModel,
  getResolvedCustomBicycleGlb,
  getResolvedCustomCarGlb,
  getResolvedRedMotorcycleGlb,
  preloadCustomBicycleGlbByIndex,
  preloadCustomCarGlb,
  preloadRedMotorcycleGlb,
  type PassengerAnimRefs,
} from './models';
import type { UniformType } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalize(c: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

// 1. Classic brick footpath texture
export function createBrickFootpathTexture(repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#3b2e26';
  ctx.fillRect(0, 0, 256, 256);
  const brickColors = ['#9c5a44', '#864936', '#ad674e', '#7a5244', '#6e6a67', '#8f5d4b'];
  const rows = 8;
  const cols = 4;
  const bh = 256 / rows;
  const bw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      ctx.fillStyle = brickColors[(r * 7 + col * 3 + 12) % brickColors.length];
      ctx.fillRect(col * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(col * bw + off + 2, r * bh + 2, bw - 4, 4);
    }
  }
  return finalize(c, repeatX, repeatY);
}

// 2. Yellow & black painted Bangladeshi road curb border texture
export function createYellowBlackCurbTexture(repeatX = 4): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  const stripe = 64;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#111827';
    ctx.fillRect(i * stripe, 0, stripe, 64);
  }
  return finalize(c, repeatX, 1);
}

// 3. Clean warm slate Dhaka avenue asphalt — supports both divided 2-lane boulevards & single-carriageway streets
export function createTownRoadTexture(repeatX = 1, repeatY = 6, divided = false): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  // Cool dark charcoal asphalt tone (stays crisp grey tarmac even under warm sunset!)
  ctx.fillStyle = '#363a40';
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 1800; i++) {
    const shade = 46 + ((i * 37) % 24);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
    ctx.fillRect((i * 97) % 512, (i * 151) % 256, 3, 3);
  }

  if (divided) {
    // Two wide carriageways flanking the raised center median island
    ctx.fillStyle = 'rgba(26, 28, 30, 0.24)';
    ctx.fillRect(58, 0, 62, 256);
    ctx.fillRect(142, 0, 62, 256);
    ctx.fillRect(308, 0, 62, 256);
    ctx.fillRect(392, 0, 62, 256);

    // Outer kerbside solid yellow edge lines
    ctx.fillStyle = 'rgba(250, 204, 21, 0.9)';
    ctx.fillRect(10, 0, 8, 256);
    ctx.fillRect(494, 0, 8, 256);

    // Inner median edge lines (solid yellow)
    ctx.fillRect(226, 0, 7, 256);
    ctx.fillRect(279, 0, 7, 256);

    // Crisp white dashed lane dividers on BOTH carriageways (2 lanes each way!)
    ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    for (const laneX of [118, 386]) {
      ctx.fillRect(laneX, 18, 8, 76);
      ctx.fillRect(laneX, 148, 8, 76);
    }
  } else {
    // Two-way sub-road with crisp dashed white center line & yellow edges
    ctx.fillStyle = 'rgba(26, 28, 30, 0.2)';
    ctx.fillRect(92, 0, 78, 256);
    ctx.fillRect(342, 0, 78, 256);

    ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.fillRect(10, 0, 8, 256);
    ctx.fillRect(494, 0, 8, 256);

    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.fillRect(251, 20, 10, 74);
    ctx.fillRect(251, 148, 10, 74);
  }
  return finalize(c, repeatX, repeatY);
}

// Matching plain charcoal asphalt (zero lane dashes / yellow edges) for seamless flat intersection & bend polygons
export function createPlainAsphaltTexture(repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#363a40';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const shade = 46 + ((i * 37) % 24);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
    ctx.fillRect((i * 97) % 256, (i * 151) % 256, 3, 3);
  }
  return finalize(c, repeatX, repeatY);
}

// 3a. Crisp white pedestrian zebra crosswalk stripes for major intersections
export function createZebraCrosswalkTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.clearRect(0, 0, 512, 128);
  const stripes = 10;
  const step = 512 / stripes;
  ctx.fillStyle = 'rgba(245, 245, 240, 0.82)';
  for (let i = 0; i < stripes; i++) {
    ctx.fillRect(i * step + 8, 14, step * 0.56, 100);
  }
  return finalize(c);
}

// 3b. Smooth atmospheric sky dome gradient texture matching weather preset & horizon haze
export function createSkyDomeTexture(topHex: string, midHex: string, botHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, topHex);
  grad.addColorStop(0.46, midHex);
  grad.addColorStop(0.62, botHex);
  grad.addColorStop(1.0, botHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 256);
  return finalize(c);
}

// 3b. Open-Window Bangladeshi Building Facade with matching night-glow emissiveMap & OPEN ground-floor shops!
const facadePairCache = new Map<string, { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture }>();
export function createTownBuildingFacadePair(
  wallHex: string,
  awningHex: string,
  floors: number,
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const key = `${wallHex}_${awningHex}_${floors}`;
  const hit = facadePairCache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(256, 512);
  const [ec, ectx] = makeCanvas(256, 512);

  // Exterior wall
  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 256, 512);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 256, 512);

  // Ground floor OPEN brightly-lit shops (goods shelves, counters & warm bulbs!)
  ctx.fillStyle = '#2d241c';
  ctx.fillRect(0, 404, 256, 108);
  // Colorful shop awning stripe above open shops
  ctx.fillStyle = awningHex;
  ctx.fillRect(0, 390, 256, 22);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(i * 32, 390, 16, 22);
  }
  for (let s = 0; s < 3; s++) {
    const sx = 12 + s * 82;
    // Open illuminated shop interior
    const g = ctx.createLinearGradient(sx, 418, sx, 508);
    g.addColorStop(0, '#fef3c7');
    g.addColorStop(0.6, '#fde68a');
    g.addColorStop(1, '#d97706');
    ctx.fillStyle = g;
    ctx.fillRect(sx, 418, 68, 88);
    // Goods shelves inside shop
    ctx.fillStyle = '#92400e';
    ctx.fillRect(sx + 6, 444, 56, 5);
    ctx.fillRect(sx + 6, 466, 56, 5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(sx + 10, 434, 12, 10);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(sx + 28, 434, 14, 10);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(sx + 48, 434, 12, 10);
    // Counter table
    ctx.fillStyle = '#78350f';
    ctx.fillRect(sx, 482, 68, 24);
    // Shop glow in emissive map!
    ectx.fillStyle = '#ffdf96';
    ectx.fillRect(sx + 2, 420, 64, 62);
  }

  // Upper residential/office floors: OPEN windows showing warm lit room interiors + curtains + iron grilles!
  const fCount = Math.max(2, Math.min(7, floors));
  const fH = 376 / fCount;
  for (let fl = 0; fl < fCount; fl++) {
    const fy = 12 + fl * fH;
    // Balcony ledge
    ctx.fillStyle = 'rgba(15,23,42,0.18)';
    ctx.fillRect(0, fy + fH - 10, 256, 8);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, fy + fH - 14, 256, 4);

    for (let col = 0; col < 3; col++) {
      const wx = 18 + col * 80;
      const wy = fy + 10;
      const ww = 56;
      const wh = Math.max(22, fH * 0.56);
      const isLit = (fl * 3 + col) % 4 !== 1;

      // Open window room interior
      ctx.fillStyle = isLit ? '#fef3c7' : '#334155';
      ctx.fillRect(wx, wy, ww, wh);
      if (isLit) {
        // Warm glow spot inside open window
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(wx + 8, wy + 5, ww - 16, wh - 10);
        // Side curtains
        ctx.fillStyle = col === 0 ? '#0d9488' : '#e11d48';
        ctx.fillRect(wx + 2, wy + 2, 10, wh - 4);
        ctx.fillRect(wx + ww - 12, wy + 2, 10, wh - 4);
        // Emissive window light for NIGHT!
        ectx.fillStyle = '#ffd57e';
        ectx.fillRect(wx + 6, wy + 4, ww - 12, wh - 8);
      }
      // Window frame & iron security grille
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(wx + ww * 0.5, wy);
      ctx.lineTo(wx + ww * 0.5, wy + wh);
      ctx.moveTo(wx, wy + wh * 0.5);
      ctx.lineTo(wx + ww, wy + wh * 0.5);
      ctx.stroke();
    }
  }

  const pair = { map: finalize(c), emissiveMap: finalize(ec) };
  facadePairCache.set(key, pair);
  return pair;
}

// 3b-ii. Multi-story residential/commercial upper tower texture (3-6 upper stories above open shop ground floor)
const upperFacadeCache = new Map<string, { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture }>();
export function createTownUpperFacadePair(
  wallHex: string,
  trimHex: string,
  upperFloors: number,
  styleKind: 'cream' | 'brick' | 'blue' = 'cream',
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const fCount = Math.max(3, Math.min(6, upperFloors));
  const key = `${wallHex}_${trimHex}_${fCount}_${styleKind}`;
  const hit = upperFacadeCache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(256, 512);
  const [ec, ectx] = makeCanvas(256, 512);

  // Wall base + subtle Bangladeshi brick/plaster texture
  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 256, 512);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 256, 512);

  if (styleKind === 'brick') {
    ctx.fillStyle = 'rgba(70, 22, 14, 0.14)';
    for (let y = 0; y < 512; y += 10) {
      ctx.fillRect(0, y, 256, 2);
      const off = (Math.floor(y / 10) % 2) * 18;
      for (let x = off; x < 256; x += 36) {
        ctx.fillRect(x, y, 2, 10);
      }
    }
  } else {
    // Subtle plaster variation & vertical corner pilasters
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, 0, 12, 512);
    ctx.fillRect(244, 0, 12, 512);
  }

  const fH = 496 / fCount;
  for (let fl = 0; fl < fCount; fl++) {
    const fy = 8 + fl * fH;

    // Horizontal slab cornice & balcony sill band
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, fy + fH - 11, 256, 7);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.fillRect(0, fy + fH - 4, 256, 4);

    for (let col = 0; col < 3; col++) {
      const wx = 18 + col * 80;
      const isCenterDoor = col === 1;
      const wy = fy + 9;
      const ww = 56;
      const wh = isCenterDoor ? Math.max(24, fH * 0.72) : Math.max(20, fH * 0.56);
      const isLit = (fl * 5 + col * 3 + fCount) % 4 !== 1;

      // Trim casing around window / balcony door
      ctx.fillStyle = trimHex;
      ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

      // Room interior
      ctx.fillStyle = isLit ? '#fef3c7' : '#334155';
      ctx.fillRect(wx, wy, ww, wh);
      if (isLit) {
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(wx + 6, wy + 5, ww - 12, wh - 10);
        // Curtains
        ctx.fillStyle = col === 0 ? '#0d9488' : col === 2 ? '#e11d48' : '#2563eb';
        ctx.fillRect(wx + 2, wy + 2, 9, wh - 4);
        ctx.fillRect(wx + ww - 11, wy + 2, 9, wh - 4);
        // Night emissive glow
        ectx.fillStyle = '#ffd57e';
        ectx.fillRect(wx + 4, wy + 3, ww - 8, wh - 6);
      }

      // Iron security grille & frame
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(wx + ww * 0.5, wy);
      ctx.lineTo(wx + ww * 0.5, wy + wh);
      ctx.moveTo(wx, wy + wh * 0.45);
      ctx.lineTo(wx + ww, wy + wh * 0.45);
      ctx.stroke();

      // Painted balcony grille overlay on center bay
      if (isCenterDoor) {
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        const railTop = fy + fH - Math.min(28, fH * 0.34);
        ctx.fillStyle = 'rgba(248,250,252,0.16)';
        ctx.fillRect(wx - 4, railTop, ww + 8, fy + fH - 11 - railTop);
        ctx.beginPath();
        for (let bx = wx - 2; bx <= wx + ww + 2; bx += 9) {
          ctx.moveTo(bx, railTop);
          ctx.lineTo(bx, fy + fH - 11);
        }
        ctx.moveTo(wx - 4, railTop);
        ctx.lineTo(wx + ww + 4, railTop);
        ctx.stroke();
      }
    }
  }

  const pair = { map: finalize(c), emissiveMap: finalize(ec) };
  upperFacadeCache.set(key, pair);
  return pair;
}

// 3b-iii. Brightly lit ground-floor open Bangladeshi shop interior (stocked shelves + fluorescent light + counter backing)
let groundShopPairCache: { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } | null = null;
export function createGroundShopInteriorPair(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  if (groundShopPairCache) return groundShopPairCache;

  const [c, ctx] = makeCanvas(512, 256);
  const [ec, ectx] = makeCanvas(512, 256);

  // Dark ceiling shadow at very top, warm sunlit/lit shop wall below
  ctx.fillStyle = '#3f2e21';
  ctx.fillRect(0, 0, 512, 256);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 512, 256);

  const goodsColors = ['#ef4444', '#facc15', '#22c55e', '#38bdf8', '#f97316', '#ec4899', '#a855f7', '#f8fafc'];

  // Two wide open shop bays across the storefront
  for (let bay = 0; bay < 2; bay++) {
    const bx = 12 + bay * 250;
    const bw = 238;

    // Bright interior gradient
    const g = ctx.createLinearGradient(bx, 14, bx, 248);
    g.addColorStop(0, '#fffbeb');
    g.addColorStop(0.55, '#fde68a');
    g.addColorStop(1, '#d97706');
    ctx.fillStyle = g;
    ctx.fillRect(bx, 14, bw, 234);

    // Ceiling tube light bar
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx + 36, 20, bw - 72, 10);
    ectx.fillStyle = '#fff9db';
    ectx.fillRect(bx + 28, 18, bw - 56, 16);
    ectx.fillStyle = '#ffdf8e';
    ectx.fillRect(bx + 6, 34, bw - 12, 178);

    // 3 Back shelves packed full of colorful goods (jars, boxes, packets, bottles, fabric rolls)
    for (let row = 0; row < 3; row++) {
      const sy = 56 + row * 46;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(bx + 12, sy + 24, bw - 24, 6);
      let gx = bx + 16;
      let idx = bay * 13 + row * 7;
      while (gx < bx + bw - 28) {
        const iw = 12 + ((idx * 5) % 12);
        const ih = 16 + ((idx * 3) % 9);
        ctx.fillStyle = goodsColors[idx % goodsColors.length];
        ctx.fillRect(gx, sy + 24 - ih, iw, ih);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(gx + 2, sy + 24 - ih + 2, Math.max(2, iw - 5), 4);
        gx += iw + 4;
        idx++;
      }
    }

    // Shop interior lower counter apron
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(bx + 8, 198, bw - 16, 48);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(bx + 6, 194, bw - 12, 8);
  }

  groundShopPairCache = { map: finalize(c), emissiveMap: finalize(ec) };
  return groundShopPairCache;
}

// 3b-iv. Stocked 3D interior shelf rack texture
let shelfTexCache: THREE.CanvasTexture | null = null;
export function createShopShelfTexture(): THREE.CanvasTexture {
  if (shelfTexCache) return shelfTexCache;
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(0, 0, 256, 128);
  const items = ['#ef4444', '#22c55e', '#facc15', '#0ea5e9', '#f97316', '#f8fafc', '#ec4899'];
  for (let row = 0; row < 3; row++) {
    const sy = 14 + row * 38;
    ctx.fillStyle = '#451a03';
    ctx.fillRect(6, sy, 244, 28);
    let x = 10;
    let i = row * 5;
    while (x < 236) {
      const w = 12 + (i % 9);
      const h = 16 + (i % 8);
      ctx.fillStyle = items[i % items.length];
      ctx.fillRect(x, sy + 28 - h, w, h);
      x += w + 4;
      i++;
    }
    ctx.fillStyle = '#b45309';
    ctx.fillRect(4, sy + 28, 248, 6);
  }
  shelfTexCache = finalize(c);
  return shelfTexCache;
}

// 3b-v. Striped white-base shop awning texture (tinted cleanly by InstancedMesh instanceColor)
let awningTexCache: THREE.CanvasTexture | null = null;
export function createShopAwningTexture(): THREE.CanvasTexture {
  if (awningTexCache) return awningTexCache;
  const [c, ctx] = makeCanvas(256, 64);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#cbd5e1';
    ctx.fillRect(i * 16, 0, 16, 64);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, 54, 256, 10);
  awningTexCache = finalize(c);
  return awningTexCache;
}

// 3c. Authentic Bengali Face Texture (warm skin, eyes, brows, nose, lips & optional mustache/beard)
const faceCache = new Map<string, THREE.CanvasTexture>();
function getBengaliFaceTexture(skinHex: string, hasBeard: boolean, isFemale: boolean): THREE.CanvasTexture {
  const key = `${skinHex}_${hasBeard ? 1 : 0}_${isFemale ? 1 : 0}`;
  const hit = faceCache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(96, 96);
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 96, 96);
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = isFemale ? 2.5 : 3.5;
  ctx.beginPath();
  ctx.moveTo(24, 34);
  ctx.quadraticCurveTo(34, 30, 42, 34);
  ctx.moveTo(54, 34);
  ctx.quadraticCurveTo(62, 30, 72, 34);
  ctx.stroke();
  for (const ex of [33, 63]) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(ex, 44, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(ex, 44, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = isFemale ? '#9f1239' : '#451a03';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(39, 66);
  ctx.quadraticCurveTo(48, 72, 57, 66);
  ctx.stroke();
  if (hasBeard) {
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(36, 59, 24, 4);
    ctx.beginPath();
    ctx.arc(48, 74, 13, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.fill();
  }
  const tex = finalize(c);
  faceCache.set(key, tex);
  return tex;
}

export type BengaliPersona = 'lungi_man' | 'saree_woman' | 'student' | 'madrasa' | 'shirt_man';

export interface PedestrianRig {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
}

const GENERAL_UNIFORMS: UniformType[] = [
  'civilian_lungi',
  'civilian_panjabi',
  'civilian_shirt',
  'civilian_saree',
  'civilian_salwar',
  'civilian_burqa',
  'hawker',
  'dhamrai_college_boy',
  'dhamrai_college_girl',
  'hardinge_boy',
  'hardinge_girl',
];

const STUDENT_UNIFORMS: UniformType[] = [
  'dhamrai_college_boy',
  'dhamrai_college_girl',
  'hardinge_boy',
  'hardinge_girl',
  'afaz_boy',
  'afaz_girl',
];

// Reuse EXACT realistic sculpted Bengali people from Bus Mode (faces, capsule limbs, saree, lungi, hijab, topi, school bags!)
export function buildWalkingPedestrian(seed: number, forcePersona?: BengaliPersona): PedestrianRig {
  let uniform: UniformType;
  if (forcePersona === 'madrasa') uniform = seed % 4 === 0 ? 'civilian_panjabi' : 'madrasa';
  else if (forcePersona === 'student') uniform = STUDENT_UNIFORMS[Math.abs(seed) % STUDENT_UNIFORMS.length];
  else if (forcePersona === 'saree_woman') uniform = seed % 2 === 0 ? 'civilian_saree' : 'civilian_salwar';
  else if (forcePersona === 'lungi_man') uniform = 'civilian_lungi';
  else if (forcePersona === 'shirt_man') uniform = seed % 2 === 0 ? 'civilian_shirt' : 'civilian_panjabi';
  else uniform = GENERAL_UNIFORMS[Math.abs(seed) % GENERAL_UNIFORMS.length];

  const group = buildPassengerModel(uniform);
  // Keep town pedestrians shadow-free so mobile framerate stays silky smooth like Bus Mode
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) obj.castShadow = false;
  });
  const anim = group.userData.anim as PassengerAnimRefs;
  return {
    group,
    leftLeg: anim.leftLeg,
    rightLeg: anim.rightLeg,
    leftArm: anim.leftArm,
    rightArm: anim.rightArm,
  };
}

// 3d. AI Moving Bicycle + Rider (using the 3 uploaded custom bicycle GLB models!)
export function buildAiBicycle(seed: number): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const resolved = getResolvedCustomBicycleGlb(seed);
  if (resolved) {
    attachCustomBicycleModel(g, resolved, { scale: 1.0, castShadow: false });
  } else {
    void preloadCustomBicycleGlbByIndex(seed).then((proto) => {
      attachCustomBicycleModel(g, proto, { scale: 1.0, castShadow: false });
    });
  }

  const rider = buildWalkingPedestrian(seed, seed % 3 === 0 ? 'student' : 'lungi_man');
  rider.group.scale.setScalar(0.88);
  rider.group.position.set(0, 0.38, -0.06);
  g.add(rider.group);
  return { group: g, wheels };
}

// 3e. AI Town Car (উল্ড মডেলের প্রাইভেট কার) & CNG Auto-rickshaw for bustling town streets!
export function buildTownCar(seed: number): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const resolved = getResolvedCustomCarGlb();
  if (resolved) {
    attachOldCarModel(g, resolved, wheels, {
      colorIndex: seed,
      scale: 0.84,
      castShadow: false,
    });
  } else {
    void preloadCustomCarGlb().then((proto) => {
      attachOldCarModel(g, proto, wheels, {
        colorIndex: seed,
        scale: 0.84,
        castShadow: false,
      });
    });
  }
  return { group: g, wheels };
}

export function buildTownCng(): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.48, metalness: 0.2 });
  const hoodMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.58, 2.35), greenMat);
  base.position.y = 0.56;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.82, 1.95), hoodMat);
  top.position.set(0, 1.24, -0.1);
  g.add(base, top);

  const fw = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10), tireMat);
  fw.rotation.z = Math.PI / 2;
  fw.position.set(0, 0.24, 0.96);
  g.add(fw);
  wheels.push(fw);
  for (const sx of [-0.66, 0.66]) {
    const rw = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10), tireMat);
    rw.rotation.z = Math.PI / 2;
    rw.position.set(sx, 0.24, -0.82);
    g.add(rw);
    wheels.push(rw);
  }
  return { group: g, wheels };
}

// 3f. AI Local Town Bus (ঢাকা–ধামরাই লোকাল বাস)
export function buildTownBus(seed: number): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const liveries = [
    { body: 0x065f46, stripe: 0xfacc15, roof: 0xf8fafc },
    { body: 0x1d4ed8, stripe: 0xf97316, roof: 0xe2e8f0 },
    { body: 0x991b1b, stripe: 0xfef08a, roof: 0xf1f5f9 },
  ];
  const pal = liveries[Math.abs(seed) % liveries.length];
  const bodyMat = new THREE.MeshStandardMaterial({ color: pal.body, roughness: 0.42, metalness: 0.28 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: pal.stripe, roughness: 0.5, metalness: 0.15 });
  const roofMat = new THREE.MeshStandardMaterial({ color: pal.roof, roughness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.16, metalness: 0.72 });
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.65 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.3, metalness: 0.78 });
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.85 });
  const tlMat = new THREE.MeshStandardMaterial({ color: 0xfca5a5, emissive: 0xef4444, emissiveIntensity: 0.8 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.32, 7.6), bodyMat);
  hull.position.set(0, 1.12, 0);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.22, 7.64), stripeMat);
  stripe.position.set(0, 1.18, 0);
  const windowBand = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.96, 7.05), glassMat);
  windowBand.position.set(0, 2.2, 0.1);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.22, 7.42), roofMat);
  roof.position.set(0, 2.78, -0.02);
  const roofCarrier = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 4.4), bumperMat);
  roofCarrier.position.set(0, 2.96, -0.55);
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.26, 0.24), bumperMat);
  frontBumper.position.set(0, 0.54, 3.84);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.26, 0.22), bumperMat);
  rearBumper.position.set(0, 0.54, -3.84);
  g.add(hull, stripe, windowBand, roof, roofCarrier, frontBumper, rearBumper);

  const destTex = createTownSignTexture('ঢাকা–ধামরাই', '#7f1d1d', '#fef08a');
  const destBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(1.68, 0.34),
    new THREE.MeshBasicMaterial({ map: destTex }),
  );
  destBoard.position.set(0, 2.66, 3.63);
  g.add(destBoard);

  for (const sx of [-0.82, 0.82]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), hlMat);
    hl.position.set(sx, 0.86, 3.82);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.08), tlMat);
    tl.position.set(sx, 0.92, -3.82);
    g.add(hl, tl);
  }

  for (const sx of [-1.14, 1.14]) {
    for (const wz of [-2.28, 2.25]) {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.3, 12), tireMat);
      tire.rotation.z = Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.33, 8), rimMat);
      rim.rotation.z = Math.PI / 2;
      wg.add(tire, rim);
      wg.position.set(sx, 0.48, wz);
      g.add(wg);
      wheels.push(wg);
    }
  }
  return { group: g, wheels };
}

// 3g. AI Town Motorbike + Rider (মোটরবাইক)
export function buildTownMotorbike(seed: number): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const resolved = getResolvedRedMotorcycleGlb();
  if (resolved) {
    attachRedMotorcycleModel(g, resolved, { scale: 1.07, castShadow: false });
  } else {
    void preloadRedMotorcycleGlb().then((proto) => {
      attachRedMotorcycleModel(g, proto, { scale: 1.07, castShadow: false });
    });
  }

  const rider = buildWalkingPedestrian(seed + 4, 'shirt_man');
  rider.group.scale.setScalar(0.85);
  rider.group.position.set(0, 0.22, -0.22);
  rider.group.rotation.x = 0.24;
  rider.leftLeg.rotation.set(-0.52, 0, 0.24);
  rider.rightLeg.rotation.set(-0.52, 0, -0.24);
  rider.leftArm.rotation.set(-1.12, 0, -0.14);
  rider.rightArm.rotation.set(-1.12, 0, 0.14);
  g.add(rider.group);
  return { group: g, wheels };
}

// 3h. Snatcher "কালা রাজু" with dark jacket, red headband & bright crimson overhead sign
export function buildKalaRajuActor(): PedestrianRig {
  const rig = buildWalkingPedestrian(99, 'lungi_man');
  const darkShirt = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.72 });
  const redBand = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.62 });

  const jacket = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.28), darkShirt);
  jacket.position.set(0, 1.18, 0);
  const bandana = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.28), redBand);
  bandana.position.set(0, 1.72, 0);
  const lootBag = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.18), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 }));
  lootBag.position.set(0.28, 1.05, -0.08);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.92, 20),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.12;

  const signTex = createTownSignTexture('কালা রাজু! ধরুন', '#991b1b', '#fef08a');
  const sign = new THREE.Group();
  const signBack = new THREE.Mesh(
    new THREE.BoxGeometry(3.26, 0.86, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x334155 }),
  );
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.8),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide }),
  );
  signFace.position.z = 0.036;
  sign.add(signBack, signFace);
  sign.position.y = 2.65;
  sign.name = 'floatingSign';

  rig.group.add(jacket, bandana, lootBag, ring, sign);
  rig.group.scale.setScalar(1.06);
  return rig;
}

// 3h-b. Kala Raju's black/crimson bandit motorcycle (used for overtake + block + slap + escape ambush!)
export function buildKalaRajuMotorbike(): {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  riderGroup: THREE.Group;
  riderLeftArm: THREE.Object3D;
  riderRightArm: THREE.Object3D;
} {
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const resolved = getResolvedRedMotorcycleGlb();
  if (resolved) {
    attachRedMotorcycleModel(g, resolved, { scale: 1.1, castShadow: false });
  } else {
    void preloadRedMotorcycleGlb().then((proto) => {
      attachRedMotorcycleModel(g, proto, { scale: 1.1, castShadow: false });
    });
  }

  // Rider silhouette mounted on the bike (stays seated during overtake, slap, and escape!)
  const rider = buildWalkingPedestrian(99, 'lungi_man');
  const darkJacket = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.54, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.65 }),
  );
  darkJacket.position.set(0, 1.18, 0);
  const redBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.1, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }),
  );
  redBand.position.set(0, 1.72, 0);
  rider.group.add(darkJacket, redBand);
  rider.group.scale.setScalar(0.86);
  rider.group.position.set(0, 0.23, -0.22);
  rider.group.rotation.x = 0.24;
  rider.leftLeg.rotation.set(-0.52, 0, 0.24);
  rider.rightLeg.rotation.set(-0.52, 0, -0.24);
  rider.leftArm.rotation.x = -1.05;
  rider.rightArm.rotation.x = -1.05;
  g.add(rider.group);

  const signTex = createTownSignTexture('কালা রাজু!', '#991b1b', '#fef08a');
  const sign = new THREE.Group();
  const signBack = new THREE.Mesh(
    new THREE.BoxGeometry(2.86, 0.78, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x1e293b }),
  );
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 0.72),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide }),
  );
  signFace.position.z = 0.036;
  sign.add(signBack, signFace);
  sign.position.y = 2.68;
  sign.name = 'floatingSign';
  g.add(sign);

  return { group: g, wheels, riderGroup: rider.group, riderLeftArm: rider.leftArm, riderRightArm: rider.rightArm };
}

// 3i. Angry townsperson chasing player after too many pedestrian hits
export function buildAngryChaserActor(seed: number): PedestrianRig {
  const rig = buildWalkingPedestrian(seed + 17, seed % 2 === 0 ? 'lungi_man' : 'shirt_man');
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.78, 16),
    new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide, transparent: true, opacity: 0.88 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.1;
  rig.group.add(ring);
  return rig;
}

// 3j. Broken-down towable vehicle on road shoulder (টেনে গ্যারেজে দিলে ৳১০০)
export function buildBrokenTowVehicle(seed: number): {
  group: THREE.Group;
  hazardMats: THREE.MeshStandardMaterial[];
  smokeMesh: THREE.Mesh;
} {
  const built = seed % 2 === 0 ? buildTownCar(seed + 3) : buildTownCng();
  const g = built.group;
  const hazardMats: THREE.MeshStandardMaterial[] = [];

  for (const sx of [-0.62, 0.62]) {
    const hMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
    });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.12), hMat);
    bulb.position.set(sx, 0.82, 1.35);
    g.add(bulb);
    hazardMats.push(hMat);
  }

  const smokeMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.55 }),
  );
  smokeMesh.position.set(0, 1.65, 1.15);
  g.add(smokeMesh);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.9, 2.35, 24),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.14;
  g.add(ring);

  const signTex = createTownSignTexture('অচল গাড়ি · গ্যারেজে দিন ৳১০০', '#b45309', '#fef08a');
  const sign = new THREE.Group();
  const sBack = new THREE.Mesh(
    new THREE.BoxGeometry(4.48, 1.12, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x334155 }),
  );
  const sFace = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.05),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide }),
  );
  sFace.position.z = 0.036;
  sign.add(sBack, sFace);
  sign.position.y = 3.1;
  sign.name = 'floatingSign';
  g.add(sign);

  return { group: g, hazardMats, smokeMesh };
}

// 4. Authentic Bengali boundary-wall art, posters & 2024 জুলাই-আগস্ট স্বাধীনতার গ্রাফিতি
export function createWallArtTexture(kind: WallArtKind): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#f1ece1';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(110, 96, 80, 0.16)';
  ctx.fillRect(0, 206, 512, 50);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (kind === 'no_urinate') {
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, 488, 232);
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 46px "Hind Siliguri", sans-serif';
    ctx.fillText('এখানে পেশাব করিবেন না', 256, 86);
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 30px "Hind Siliguri", sans-serif';
    ctx.fillText('করিলে ৫০০ টাকা জরিমানা', 256, 146);
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 26px "Hind Siliguri", sans-serif';
    ctx.fillText('— আদেশক্রমে এলাকাবাসী —', 256, 198);
  } else if (kind === 'jiner_badsha') {
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(108, 16, 296, 224);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 7;
    ctx.strokeRect(108, 16, 296, 224);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(118, 24, 276, 56);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 38px "Hind Siliguri", sans-serif';
    ctx.fillText('জীনের বাদশা', 256, 53);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 23px "Hind Siliguri", sans-serif';
    ctx.fillText('হারানো জিনিস, ভাগ্য গণনা,', 256, 108);
    ctx.fillText('ব্যবসা ও ভালোবাসায় সমাধান!', 256, 140);
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 21px "Hind Siliguri", sans-serif';
    ctx.fillText('*(পুরোটাই মজার পোস্টার!)*', 256, 178);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('017XX-000000', 256, 214);
  } else if (kind === 'tantrik') {
    ctx.fillStyle = '#dcfce7';
    ctx.fillRect(92, 16, 328, 224);
    ctx.strokeStyle = '#166534';
    ctx.lineWidth = 8;
    ctx.strokeRect(92, 16, 328, 224);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(102, 24, 308, 56);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 34px "Hind Siliguri", sans-serif';
    ctx.fillText('তান্ত্রিক কবিরাজ', 256, 53);
    ctx.fillStyle = '#14532d';
    ctx.font = 'bold 23px "Hind Siliguri", sans-serif';
    ctx.fillText('আধ্যাত্মিক ঝাড়ফুঁক ও তদবির', 256, 108);
    ctx.fillText('১০০% গ্যারান্টি (সতর্ক থাকুন)', 256, 142);
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 24px "Hind Siliguri", sans-serif';
    ctx.fillText('গোপন সমস্যার পরামর্শ কেন্দ্র', 256, 180);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('মোবা: 019XX-000000', 256, 214);
  } else if (kind === 'july_2024_a') {
    const bg = ctx.createLinearGradient(0, 0, 512, 256);
    bg.addColorStop(0, '#fef3c7');
    bg.addColorStop(0.55, '#ffffff');
    bg.addColorStop(1, '#dcfce7');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(105, 132, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 198, 512, 58);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 50px "Hind Siliguri", sans-serif';
    ctx.fillText('স্বাধীন বাংলা ২০২৪', 310, 96);
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 34px "Hind Siliguri", sans-serif';
    ctx.fillText('নতুন বাংলাদেশ · তারুণ্যের বিজয়', 300, 154);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 26px "Hind Siliguri", sans-serif';
    ctx.fillText('জুলাই–আগস্ট ২০২৪ · একতা ও স্বাধীনতা', 256, 228);
  } else if (kind === 'july_2024_b') {
    ctx.fillStyle = '#065f46';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(92, 82, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 188, 512, 22);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 46px "Hind Siliguri", sans-serif';
    ctx.fillText('একতা ও স্বাধীনতা', 280, 96);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 34px "Hind Siliguri", sans-serif';
    ctx.fillText('নতুন সূর্যোদয় · ২০২৪', 278, 152);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px "Hind Siliguri", sans-serif';
    ctx.fillText('গড়ে তুলি ভালোবাসার বাংলাদেশ', 256, 230);
  } else {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(24, 24, 464, 16);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(24, 216, 464, 16);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 48px "Hind Siliguri", sans-serif';
    ctx.fillText('৩৬ জুলাই ২০২৪', 256, 98);
    ctx.fillStyle = '#15803d';
    ctx.font = 'bold 38px "Hind Siliguri", sans-serif';
    ctx.fillText('জয় হোক মানবতার', 256, 158);
  }
  return finalize(c);
}

// 5. Signboard texture for town shops, banners, mosques, schools & market stalls
// Draws signboard frame immediately and renders Bengali text ONLY after Hind Siliguri Bengali font loads!
export function createTownSignTexture(title: string, bgColor = '#c2410c', textColor = '#fef9c3'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  const paintBoard = (withText: boolean) => {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, 0, 512, 34);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 480, 96);
    if (withText) {
      ctx.fillStyle = textColor;
      ctx.font = '700 40px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.4)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;
      ctx.fillText(title, 256, 66, 464);
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    }
  };

  paintBoard(false);
  const tex = finalize(c);

  if (typeof document !== 'undefined' && 'fonts' in document) {
    const sample = title || 'মায়ের দোয়া স্টোর';
    if (document.fonts.check('700 40px "Hind Siliguri"', sample)) {
      paintBoard(true);
      tex.needsUpdate = true;
    } else {
      void document.fonts
        .load('700 40px "Hind Siliguri"', sample)
        .catch(() => undefined)
        .then(() => document.fonts.ready)
        .then(() => {
          paintBoard(true);
          tex.needsUpdate = true;
        });
    }
  } else {
    paintBoard(true);
    tex.needsUpdate = true;
  }

  return tex;
}

export interface WallPosterSpec {
  title: string;
  sub: string;
  small: string;
  bg: string;
  fg: string;
}

export const WALL_POSTER_SPECS: WallPosterSpec[] = [
  { title: 'পোস্টার নিষেধ', sub: 'লাগালে জরিমানা', small: 'আদেশক্রমে কর্তৃপক্ষ', bg: '#d9d2c0', fg: '#a5121f' },
  { title: 'পড়াই', sub: '১ম–১০ম শ্রেণি', small: 'ভর্তি চলছে', bg: '#f5d94a', fg: '#10306b' },
  { title: 'টু-লেট', sub: 'বাসা ভাড়া', small: '২ রুম, বারান্দা', bg: '#ece9e1', fg: '#111111' },
  { title: 'সাবধান!', sub: 'কালা রাজু', small: 'টাকা সামলে রাখুন', bg: '#17181a', fg: '#ff4b3e' },
  { title: 'পরিচ্ছন্নতা', sub: 'শহর পরিষ্কার রাখুন', small: 'ময়লা ঠিক জায়গায় ফেলুন', bg: '#17603f', fg: '#ffffff' },
  { title: 'রথমেলা', sub: 'ধামরাই', small: 'সবাইকে আমন্ত্রণ', bg: '#c92463', fg: '#ffffff' },
];

export function posterTexture(title: string, sub: string, small: string, bg: string, fg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 384;
  const t = new THREE.CanvasTexture(c);
  const draw = () => {
    const x = c.getContext('2d');
    if (!x) return;
    x.fillStyle = bg; x.fillRect(0, 0, 512, 384);
    x.textAlign = 'center'; x.fillStyle = fg;
    x.font = '700 100px sans-serif'; x.fillText(title, 256, 150, 470);
    x.font = '700 50px sans-serif'; x.fillText(sub, 256, 240, 450);
    x.font = '400 30px sans-serif'; x.fillText(small, 256, 320, 450);
    x.fillStyle = 'rgba(232,225,204,0.85)';
    x.fillRect(20, 0, 100, 30); x.fillRect(392, 0, 100, 30);
    x.clearRect(0, 354, 40, 30); x.clearRect(478, 0, 34, 40);
    t.needsUpdate = true;
  };
  draw();
  document.fonts.ready.then(draw);
  return t;
}


import type {
  RickshawBatteryType,
  RickshawDecorStyle,
  RickshawDriverStyle,
  RickshawHandleStyle,
} from './rickshawCatalog';

// 6. Rickshaw art hood, checkered lungi & painted backplate textures (original folk artwork, Tier 1-4 + decor styles!)
function createRickshawBackplateTexture(
  tier: 1 | 2 | 3 | 4 = 2,
  decorStyle: RickshawDecorStyle = 'floral',
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 192);
  if (tier === 1 && decorStyle === 'simple') {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, 256, 192);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 180);
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(14, 140, 228, 36);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 26px "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ধামরাই ১২', 128, 92);
    return finalize(c);
  }

  const isRoyal = tier === 4 || decorStyle === 'led_festoon' || decorStyle === 'royal_plate';
  ctx.fillStyle = isRoyal ? '#7f1d1d' : '#facc15';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = isRoyal ? '#fbbf24' : '#0284c7';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 244, 180);

  // Folk flower rosettes in corners
  const drawFlower = (fx: number, fy: number, r: number, petalHex: string) => {
    for (let p = 0; p < 6; p++) {
      const a = (p * Math.PI) / 3;
      ctx.fillStyle = petalHex;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * r, fy + Math.sin(a) * r, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(fx, fy, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
  };
  drawFlower(34, 34, 10, '#f43f5e');
  drawFlower(222, 34, 10, '#22c55e');
  drawFlower(34, 158, 10, '#38bdf8');
  drawFlower(222, 158, 10, '#ec4899');

  ctx.fillStyle = isRoyal ? '#b45309' : '#e11d48';
  ctx.fillRect(34, 28, 188, 42);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 24px "Hind Siliguri", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isRoyal ? 'ধামরাই রত্ন' : 'ধামরাই রিক্সা', 128, 50);
  ctx.fillStyle = isRoyal ? '#fef08a' : '#1e293b';
  ctx.font = 'bold 25px "Hind Siliguri", sans-serif';
  ctx.fillText(tier === 3 ? 'নিরাপদ যাত্রা' : tier === 4 ? 'স্বপ্ন সওয়ারী' : 'মায়ের দোয়া!', 128, 118);
  ctx.fillStyle = isRoyal ? '#fde68a' : '#be123c';
  ctx.font = 'bold 14px "Hind Siliguri", sans-serif';
  ctx.fillText('ধামরাই পৌরসভা সার্ভিস', 128, 156);
  return finalize(c);
}

function createRickshawHoodTexture(
  baseHex = '#e11d48',
  tier: 1 | 2 | 3 | 4 = 2,
  decorStyle: RickshawDecorStyle = 'floral',
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle canvas pleat ribs so folding canopy looks stitched
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 5, 0, 3, 256);
  }

  if (tier === 1 && decorStyle === 'simple') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 500, 244);
    return finalize(c);
  }

  // Vibrant folk scalloped borders & green vine bands
  const borderColor = tier === 4 || decorStyle === 'led_festoon' ? '#fbbf24' : '#facc15';
  ctx.fillStyle = borderColor;
  ctx.fillRect(0, 0, 512, 24);
  ctx.fillRect(0, 232, 512, 24);

  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 24, 512, 16);
  ctx.fillRect(0, 216, 512, 16);

  // Floral marigold & lotus patterns painted across the folding hood
  const drawFolkFlower = (cx: number, cy: number, radius: number, petalA: string, petalB: string) => {
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - radius * 1.4, cy + radius * 0.45);
    ctx.quadraticCurveTo(cx, cy - radius * 0.6, cx + radius * 1.4, cy + radius * 0.45);
    ctx.stroke();
    // Green leaves flanking flower
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(cx + dir * radius * 1.2, cy + 4, radius * 0.48, radius * 0.24, dir * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    const petals = 8;
    for (let i = 0; i < petals; i++) {
      const a = (i * Math.PI * 2) / petals;
      ctx.fillStyle = i % 2 === 0 ? petalA : petalB;
      ctx.beginPath();
      ctx.ellipse(
        cx + Math.cos(a) * radius * 0.65,
        cy + Math.sin(a) * radius * 0.65,
        radius * 0.42,
        radius * 0.26,
        a,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.16, 0, Math.PI * 2);
    ctx.fill();
  };

  for (let i = 0; i < 4; i++) {
    const cx = 64 + i * 128;
    drawFolkFlower(cx, 128, 30, '#fef08a', '#38bdf8');
    drawFolkFlower(cx, 66, 17, '#f472b6', '#fbbf24');
    drawFolkFlower(cx, 190, 17, '#fb923c', '#f8fafc');
  }

  if (tier === 4 || decorStyle === 'led_festoon' || decorStyle === 'royal_plate') {
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 44, 496, 168);
  }

  return finalize(c);
}

const lungiTexCache = new Map<RickshawDriverStyle, THREE.CanvasTexture>();
function createCheckeredLungiTexture(style: RickshawDriverStyle): THREE.CanvasTexture {
  const hit = lungiTexCache.get(style);
  if (hit) return hit;

  const palettes: Record<RickshawDriverStyle, { base: string; stripeA: string; stripeB: string; fine: string }> = {
    classic_blue: { base: '#1e3a8a', stripeA: '#3b82f6', stripeB: '#f8fafc', fine: '#0f172a' },
    red_lungi: { base: '#991b1b', stripeA: '#ef4444', stripeB: '#fef3c7', fine: '#450a0a' },
    gamcha_green: { base: '#14532d', stripeA: '#22c55e', stripeB: '#fef08a', fine: '#052e16' },
    stylish_cap: { base: '#312e81', stripeA: '#0d9488', stripeB: '#fde047', fine: '#1e1b4b' },
  };
  const pal = palettes[style];
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, 256, 256);

  ctx.globalAlpha = 0.65;
  for (let i = 0; i < 256; i += 32) {
    ctx.fillStyle = pal.stripeA;
    ctx.fillRect(i, 0, 14, 256);
    ctx.fillRect(0, i, 256, 14);
    ctx.fillStyle = pal.stripeB;
    ctx.fillRect(i + 18, 0, 4, 256);
    ctx.fillRect(0, i + 18, 256, 4);
    ctx.fillStyle = pal.fine;
    ctx.fillRect(i + 24, 0, 3, 256);
    ctx.fillRect(0, i + 24, 256, 3);
  }
  ctx.globalAlpha = 1;
  // Classic woven lungi border hem
  ctx.fillStyle = pal.fine;
  ctx.fillRect(0, 234, 256, 22);
  ctx.fillStyle = pal.stripeB;
  ctx.fillRect(0, 236, 256, 4);

  const tex = finalize(c, 2, 1);
  lungiTexCache.set(style, tex);
  return tex;
}

let gamchaTexCache: THREE.CanvasTexture | null = null;
function createGamchaTexture(): THREE.CanvasTexture {
  if (gamchaTexCache) return gamchaTexCache;
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 128; i += 16) {
    ctx.fillRect(i, 0, 5, 128);
    ctx.fillRect(0, i, 128, 5);
  }
  ctx.fillStyle = '#15803d';
  for (let i = 8; i < 128; i += 32) {
    ctx.fillRect(i, 0, 4, 128);
    ctx.fillRect(0, i, 128, 4);
  }
  gamchaTexCache = finalize(c, 1, 2);
  return gamchaTexCache;
}

const _ikV1 = new THREE.Vector3();
const _ikV2 = new THREE.Vector3();
const _ikU = new THREE.Vector3();
const _ikPerp = new THREE.Vector3();
const _ikKnee = new THREE.Vector3();
const _ikAxisZ = new THREE.Vector3(0, 0, 1);

function solve2BoneIK(
  hip: THREE.Vector3,
  target: THREE.Vector3,
  len1: number,
  len2: number,
  bendHint: THREE.Vector3,
  upperGroup: THREE.Object3D,
  lowerGroup: THREE.Object3D,
  endTip: THREE.Object3D | null,
): void {
  _ikU.subVectors(target, hip);
  const rawDist = _ikU.length();
  const minD = Math.abs(len1 - len2) + 0.04;
  const maxD = len1 + len2 - 0.012;
  const dist = Math.max(minD, Math.min(maxD, rawDist));
  if (rawDist > 1e-5) _ikU.multiplyScalar(1 / rawDist);
  else _ikU.set(0, -1, 0);

  // Orthogonalize bendHint against _ikU
  _ikPerp.copy(bendHint).addScaledVector(_ikU, -bendHint.dot(_ikU));
  if (_ikPerp.lengthSq() < 1e-5) {
    _ikPerp.set(0, 0, 1).addScaledVector(_ikU, -_ikU.z);
  }
  _ikPerp.normalize();

  const a = (len1 * len1 - len2 * len2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, len1 * len1 - a * a));
  _ikKnee.copy(hip).addScaledVector(_ikU, a).addScaledVector(_ikPerp, h);

  upperGroup.position.copy(hip);
  _ikV1.subVectors(_ikKnee, hip).normalize();
  upperGroup.quaternion.setFromUnitVectors(_ikAxisZ, _ikV1);

  lowerGroup.position.copy(_ikKnee);
  _ikV2.subVectors(target, _ikKnee).normalize();
  lowerGroup.quaternion.setFromUnitVectors(_ikAxisZ, _ikV2);

  if (endTip) {
    endTip.position.copy(target);
  }
}

export interface RickshawBuildOptions {
  isPlayer?: boolean;
  tier?: 1 | 2 | 3 | 4;
  driverStyle?: RickshawDriverStyle;
  decorStyle?: RickshawDecorStyle;
  handleStyle?: RickshawHandleStyle;
  batteryType?: RickshawBatteryType;
}

export interface RickshawDriverAnim {
  hipL: THREE.Vector3;
  hipR: THREE.Vector3;
  shoulderL: THREE.Vector3;
  shoulderR: THREE.Vector3;
  thighLen: number;
  shinLen: number;
  upperArmLen: number;
  foreArmLen: number;
  leftThighGroup: THREE.Group;
  leftShinGroup: THREE.Group;
  leftFoot: THREE.Object3D;
  rightThighGroup: THREE.Group;
  rightShinGroup: THREE.Group;
  rightFoot: THREE.Object3D;
  leftUpperArmGroup: THREE.Group;
  leftForeArmGroup: THREE.Group;
  leftHand: THREE.Object3D;
  rightUpperArmGroup: THREE.Group;
  rightForeArmGroup: THREE.Group;
  rightHand: THREE.Object3D;
}

export interface RickshawRig {
  group: THREE.Group;
  tier: 1 | 2 | 3 | 4;
  driverStyle: RickshawDriverStyle;
  decorStyle: RickshawDecorStyle;
  handleStyle: RickshawHandleStyle;
  batteryType: RickshawBatteryType;
  wheels: THREE.Object3D[];
  frontSteerGroup: THREE.Group | null;
  crankGroup: THREE.Group | null;
  leftPedalPad: THREE.Object3D | null;
  rightPedalPad: THREE.Object3D | null;
  crankRadius: number;
  pedalX: number;
  crankPivotY: number;
  crankPivotZ: number;
  steerPivotZ: number;
  gripLocalL: THREE.Vector3;
  gripLocalR: THREE.Vector3;
  driverAnim: RickshawDriverAnim | null;
  passengerMesh: THREE.Group;
  headlightMat: THREE.MeshStandardMaterial;
  ledMats: THREE.MeshStandardMaterial[];
  spotLight: THREE.SpotLight | null;
  frameMat: THREE.MeshStandardMaterial;
  hoodMat: THREE.MeshStandardMaterial;
  passengerSlots: THREE.Group[];
  isCustomGlb?: boolean;
  passengerSeatYOffset?: number;
  passengerSeatZOffset?: number;
  pedalVecL?: { y: number; z: number };
  restFootL?: THREE.Vector3;
  restFootR?: THREE.Vector3;
  driverOffset?: THREE.Vector3;
  lastAnim?: { w: number; c: number; s: number };
}

const customRickshawGlbPromiseCache = new Map<string, Promise<THREE.Group>>();
const customRickshawGlbResolvedCache = new Map<string, THREE.Group>();

export function preloadCustomRickshawGlbs(): Promise<void> {
  const urls = ['/assets/custom_rickshaw_1.glb', '/assets/custom_rickshaw_2.glb', '/assets/custom_rickshaw_3.glb', '/assets/custom_rickshaw_4.glb'];
  return Promise.all(
    urls.map((url) => {
      if (customRickshawGlbResolvedCache.has(url)) return Promise.resolve();
      const existing = customRickshawGlbPromiseCache.get(url);
      if (existing) return existing.then(() => undefined);
      const loader = new GLTFLoader();
      const p = loadGlbWithProgress(loader, url)
        .then((gltf) => {
          customRickshawGlbResolvedCache.set(url, gltf.scene);
          return gltf.scene;
        })
        .catch((err) => {
          customRickshawGlbPromiseCache.delete(url);
          throw err;
        });
      customRickshawGlbPromiseCache.set(url, p);
      return p.then(() => undefined);
    }),
  )
    .then(() => undefined)
    .catch(() => undefined);
}

if (typeof window !== 'undefined') {
  void preloadCustomRickshawGlbs();
}

let customRickshawBuildingsPromise: Promise<THREE.Group> | null = null;
let customRickshawBuildingsResolved: THREE.Group | null = null;

export function getResolvedCustomRickshawBuildingsGlb(): THREE.Group | null {
  return customRickshawBuildingsResolved;
}

export function preloadCustomRickshawBuildingsGlb(): Promise<THREE.Group> {
  if (customRickshawBuildingsResolved) return Promise.resolve(customRickshawBuildingsResolved);
  if (customRickshawBuildingsPromise) return customRickshawBuildingsPromise;
  const loader = new GLTFLoader();
  customRickshawBuildingsPromise = loader
    .loadAsync('/assets/custom_rickshaw_buildings.glb')
    .then((gltf) => {
      customRickshawBuildingsResolved = gltf.scene;
      return gltf.scene;
    })
    .catch((err) => {
      customRickshawBuildingsPromise = null;
      throw err;
    });
  return customRickshawBuildingsPromise;
}

const rickFrameMatCache = new Map<string, THREE.MeshStandardMaterial>();
const rickHoodMatCache = new Map<string, THREE.MeshStandardMaterial>();

let rickSharedAssets: {
  tireMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  darkSteelMat: THREE.MeshStandardMaterial;
  woodDeckMat: THREE.MeshStandardMaterial;
  leatherMat: THREE.MeshStandardMaterial;
  seatMatPlain: THREE.MeshStandardMaterial;
  seatMatGaddi: THREE.MeshStandardMaterial;
  seatMatRoyal: THREE.MeshStandardMaterial;
  batteryMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  genjiMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  sandalMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  fwTireGeo: THREE.TorusGeometry;
  rwTireGeo: THREE.TorusGeometry;
  fwRimGeo: THREE.TorusGeometry;
  rwRimGeo: THREE.TorusGeometry;
  hubGeo: THREE.CylinderGeometry;
  fwSpokeGeo: THREE.CylinderGeometry;
  rwSpokeGeo: THREE.CylinderGeometry;
  hlGeo: THREE.CylinderGeometry;
} | null = null;

function getRickSharedAssets() {
  if (!rickSharedAssets) {
    rickSharedAssets = {
      tireMat: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 }),
      rimMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.86, roughness: 0.2 }),
      goldMat: new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.78, roughness: 0.24 }),
      darkSteelMat: new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.4 }),
      woodDeckMat: new THREE.MeshStandardMaterial({ color: 0x7c4a24, roughness: 0.82 }),
      leatherMat: new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.7 }),
      seatMatPlain: new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.85 }),
      seatMatGaddi: new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.48 }),
      seatMatRoyal: new THREE.MeshStandardMaterial({ color: 0x6b21a8, roughness: 0.38 }),
      batteryMat: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48, metalness: 0.28 }),
      skinMat: new THREE.MeshStandardMaterial({ color: 0x9f6b47, roughness: 0.74 }),
      genjiMat: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.86 }),
      hairMat: new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.85 }),
      sandalMat: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }),
      headlightMat: new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.45 }),
      fwTireGeo: new THREE.TorusGeometry(0.4, 0.025, 8, 22),
      rwTireGeo: new THREE.TorusGeometry(0.44, 0.026, 8, 24),
      fwRimGeo: new THREE.TorusGeometry(0.376, 0.012, 6, 22),
      rwRimGeo: new THREE.TorusGeometry(0.416, 0.012, 6, 24),
      hubGeo: new THREE.CylinderGeometry(0.046, 0.046, 0.085, 8),
      fwSpokeGeo: new THREE.CylinderGeometry(0.0055, 0.0055, 0.74, 4),
      rwSpokeGeo: new THREE.CylinderGeometry(0.0055, 0.0055, 0.82, 4),
      hlGeo: new THREE.CylinderGeometry(0.08, 0.06, 0.1, 10),
    };
  }
  return rickSharedAssets;
}

function addTubeSeg(
  parent: THREE.Object3D,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  segs = 6,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = Math.max(0.01, dir.length());
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, segs), mat);
  mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
  return mesh;
}

function buildRickshawDriver(
  driverStyle: RickshawDriverStyle,
  shared: ReturnType<typeof getRickSharedAssets>,
): { root: THREE.Group; anim: RickshawDriverAnim } {
  const root = new THREE.Group();
  const lungiMat = new THREE.MeshStandardMaterial({
    map: createCheckeredLungiTexture(driverStyle),
    roughness: 0.84,
  });

  // Pelvis / check lungi waist drape seated cleanly on saddle (0, 0.96, 0.18)
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.175, 0.24, 12), lungiMat);
  pelvis.position.set(0, 0.99, 0.19);
  root.add(pelvis);

  // Upper torso in crisp white sleeveless/half-sleeve genji (সাদা গেঞ্জি), leaning slightly forward toward handle
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 1.07, 0.2);
  torsoPivot.rotation.x = 0.26;
  root.add(torsoPivot);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.13, 0.42, 12), shared.genjiMat);
  torso.scale.set(1.12, 1, 0.72);
  torso.position.y = 0.2;
  torsoPivot.add(torso);

  // Neck scoop skin cutout & head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.11, 8), shared.skinMat);
  neck.position.set(0, 0.44, 0.01);
  torsoPivot.add(neck);

  // White genji strap shoulders
  for (const sx of [-0.145, 0.145]) {
    const capSleeve = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), shared.genjiMat);
    capSleeve.position.set(sx, 0.36, 0);
    torsoPivot.add(capSleeve);
  }

  // Optional red/green checkered shoulder গামছা for gamcha_green & stylish_cap driver styles
  if (driverStyle === 'gamcha_green' || driverStyle === 'stylish_cap') {
    const gamchaMat = new THREE.MeshStandardMaterial({ map: createGamchaTexture(), roughness: 0.88 });
    const gFront = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.36, 0.03), gamchaMat);
    gFront.position.set(-0.08, 0.24, 0.115);
    gFront.rotation.z = -0.1;
    const gTop = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.04, 0.23), gamchaMat);
    gTop.position.set(-0.09, 0.425, 0.01);
    const gBack = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.03), gamchaMat);
    gBack.position.set(-0.09, 0.28, -0.105);
    torsoPivot.add(gFront, gTop, gBack);
  }

  // Head with authentic Bengali face texture
  const faceMat = new THREE.MeshStandardMaterial({
    map: getBengaliFaceTexture('#9f6b47', driverStyle === 'stylish_cap' || driverStyle === 'classic_blue', false),
    roughness: 0.72,
  });
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.21, 0.19), [
    shared.skinMat,
    shared.skinMat,
    shared.hairMat,
    shared.skinMat,
    faceMat,
    shared.hairMat,
  ]);
  head.position.set(0, 0.56, 0.02);
  torsoPivot.add(head);

  if (driverStyle === 'stylish_cap') {
    const topi = new THREE.Mesh(
      new THREE.CylinderGeometry(0.098, 0.104, 0.09, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 }),
    );
    topi.position.set(0, 0.67, 0.02);
    torsoPivot.add(topi);
  } else {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.075, 0.2), shared.hairMat);
    hair.position.set(0, 0.665, 0.015);
    torsoPivot.add(hair);
  }

  // Exact shoulder world coordinates in rickshaw local space (matching torsoPivot rot.x = 0.26)
  // At torso local (sx, 0.36, 0): y = 1.07 + 0.36*cos(0.26) = 1.418, z = 0.20 + 0.36*sin(0.26) = 0.292
  const shoulderL = new THREE.Vector3(-0.175, 1.41, 0.29);
  const shoulderR = new THREE.Vector3(0.175, 1.41, 0.29);
  const hipL = new THREE.Vector3(-0.105, 0.96, 0.21);
  const hipR = new THREE.Vector3(0.105, 0.96, 0.21);

  const thighLen = 0.36;
  const shinLen = 0.36;
  const upperArmLen = 0.34;
  const foreArmLen = 0.34;

  const makeLimbSeg = (rTop: number, rBot: number, len: number, mat: THREE.Material) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 8), mat);
    m.rotation.x = Math.PI / 2; // align cylinder along local +Z!
    m.position.z = len * 0.5;
    g.add(m);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(rBot * 1.02, 7, 7), mat);
    joint.position.z = len;
    g.add(joint);
    root.add(g);
    return g;
  };

  // Thighs in checkered lungi, shins in warm skin, sandal feet
  const leftThighGroup = makeLimbSeg(0.088, 0.072, thighLen, lungiMat);
  const rightThighGroup = makeLimbSeg(0.088, 0.072, thighLen, lungiMat);
  const leftShinGroup = makeLimbSeg(0.056, 0.04, shinLen, shared.skinMat);
  const rightShinGroup = makeLimbSeg(0.056, 0.04, shinLen, shared.skinMat);

  const makeFoot = () => {
    const fg = new THREE.Group();
    const sandal = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.036, 0.16), shared.sandalMat);
    sandal.position.set(0, 0.018, 0.03);
    const skinTop = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.032, 0.12), shared.skinMat);
    skinTop.position.set(0, 0.042, 0.02);
    fg.add(sandal, skinTop);
    root.add(fg);
    return fg;
  };
  const leftFoot = makeFoot();
  const rightFoot = makeFoot();

  const leftUpperArmGroup = makeLimbSeg(0.052, 0.044, upperArmLen, shared.skinMat);
  const rightUpperArmGroup = makeLimbSeg(0.052, 0.044, upperArmLen, shared.skinMat);
  const leftForeArmGroup = makeLimbSeg(0.042, 0.034, foreArmLen, shared.skinMat);
  const rightForeArmGroup = makeLimbSeg(0.042, 0.034, foreArmLen, shared.skinMat);

  const makeHand = () => {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), shared.skinMat);
    root.add(h);
    return h;
  };
  const leftHand = makeHand();
  const rightHand = makeHand();

  return {
    root,
    anim: {
      hipL,
      hipR,
      shoulderL,
      shoulderR,
      thighLen,
      shinLen,
      upperArmLen,
      foreArmLen,
      leftThighGroup,
      leftShinGroup,
      leftFoot,
      rightThighGroup,
      rightShinGroup,
      rightFoot,
      leftUpperArmGroup,
      leftForeArmGroup,
      leftHand,
      rightUpperArmGroup,
      rightForeArmGroup,
      rightHand,
    },
  };
}

const _pTargetL = new THREE.Vector3();
const _pTargetR = new THREE.Vector3();
const _gTargetL = new THREE.Vector3();
const _gTargetR = new THREE.Vector3();
const _kneeHint = new THREE.Vector3(0, 0.25, 1.0);
const _elbowHintL = new THREE.Vector3(-0.35, -0.75, 0.15);
const _elbowHintR = new THREE.Vector3(0.35, -0.75, 0.15);

export function animateRickshawRig(
  rig: RickshawRig,
  wheelAngle: number,
  crankAngle: number,
  steerAngle: number,
): void {
  rig.lastAnim = { w: wheelAngle, c: crankAngle, s: steerAngle };

  rig.wheels.forEach((w) => {
    w.rotation.x = wheelAngle;
  });

  if (rig.frontSteerGroup) {
    rig.frontSteerGroup.rotation.y = steerAngle;
  }

  if (rig.crankGroup) {
    rig.crankGroup.rotation.x = crankAngle;
  }
  if (rig.leftPedalPad) rig.leftPedalPad.rotation.x = -crankAngle;
  if (rig.rightPedalPad) rig.rightPedalPad.rotation.x = -crankAngle;

  if (!rig.driverAnim) return;
  const da = rig.driverAnim;

  if (rig.restFootL && rig.restFootR) {
    _pTargetL.copy(rig.restFootL);
    _pTargetR.copy(rig.restFootR);
  } else if (rig.pedalVecL) {
    const cosC = Math.cos(crankAngle);
    const sinC = Math.sin(crankAngle);
    const dy = rig.pedalVecL.y;
    const dz = rig.pedalVecL.z;
    const cy = rig.crankPivotY;
    const cz = rig.crankPivotZ;
    // Note: in custom_rickshaw_2.glb, -pedalX side aligns with hipL and has initial offset (-dy, -dz)
    _pTargetL.set(-rig.pedalX, cy - (dy * cosC - dz * sinC), cz - (dy * sinC + dz * cosC) + 0.015);
    _pTargetR.set(rig.pedalX, cy + (dy * cosC - dz * sinC), cz + (dy * sinC + dz * cosC) + 0.015);
  } else {
    // Left pedal at angle crankAngle, right pedal 180 deg opposite
    const cr = rig.crankRadius;
    const cy = rig.crankPivotY;
    const cz = rig.crankPivotZ;
    _pTargetL.set(-rig.pedalX, cy - cr * Math.sin(crankAngle), cz + cr * Math.cos(crankAngle) + 0.015);
    _pTargetR.set(rig.pedalX, cy + cr * Math.sin(crankAngle), cz - cr * Math.cos(crankAngle) + 0.015);
  }

  if (rig.driverOffset) {
    _pTargetL.sub(rig.driverOffset);
    _pTargetR.sub(rig.driverOffset);
  }

  solve2BoneIK(da.hipL, _pTargetL, da.thighLen, da.shinLen, _kneeHint, da.leftThighGroup, da.leftShinGroup, da.leftFoot);
  solve2BoneIK(da.hipR, _pTargetR, da.thighLen, da.shinLen, _kneeHint, da.rightThighGroup, da.rightShinGroup, da.rightFoot);

  // Transform handlebar grips from frontSteerGroup space into rickshaw local space
  const cosS = Math.cos(steerAngle);
  const sinS = Math.sin(steerAngle);
  _gTargetL.set(
    rig.gripLocalL.x * cosS + rig.gripLocalL.z * sinS,
    rig.gripLocalL.y,
    rig.steerPivotZ - rig.gripLocalL.x * sinS + rig.gripLocalL.z * cosS,
  );
  _gTargetR.set(
    rig.gripLocalR.x * cosS + rig.gripLocalR.z * sinS,
    rig.gripLocalR.y,
    rig.steerPivotZ - rig.gripLocalR.x * sinS + rig.gripLocalR.z * cosS,
  );
  if (rig.driverOffset) {
    _gTargetL.sub(rig.driverOffset);
    _gTargetR.sub(rig.driverOffset);
  }

  solve2BoneIK(
    da.shoulderL,
    _gTargetL,
    da.upperArmLen,
    da.foreArmLen,
    _elbowHintL,
    da.leftUpperArmGroup,
    da.leftForeArmGroup,
    da.leftHand,
  );
  solve2BoneIK(
    da.shoulderR,
    _gTargetR,
    da.upperArmLen,
    da.foreArmLen,
    _elbowHintR,
    da.rightUpperArmGroup,
    da.rightForeArmGroup,
    da.rightHand,
  );
}

export function buildRickshawModel(
  frameColor = '#0ea5e9',
  hoodColor = '#e11d48',
  opts?: RickshawBuildOptions,
): RickshawRig {
  const isPlayer = Boolean(opts?.isPlayer);
  const tier: 1 | 2 | 3 | 4 = opts?.tier ?? 2;
  const driverStyle: RickshawDriverStyle = opts?.driverStyle ?? 'classic_blue';
  const decorStyle: RickshawDecorStyle = opts?.decorStyle ?? (tier === 1 ? 'simple' : 'floral');
  const handleStyle: RickshawHandleStyle = opts?.handleStyle ?? 'standard';
  const batteryType: RickshawBatteryType = opts?.batteryType ?? (tier === 4 ? 'lithium' : tier === 3 ? '5batt' : '4batt');

  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const ledMats: THREE.MeshStandardMaterial[] = [];
  const shared = getRickSharedAssets();

  let frameMat: THREE.MeshStandardMaterial;
  let hoodMat: THREE.MeshStandardMaterial;
  let headlightMat: THREE.MeshStandardMaterial;

  const effectiveFrame = frameColor;
  const effectiveHood = hoodColor;

  if (isPlayer && (tier === 1 || tier === 2 || tier === 3 || tier === 4)) {
    const isTier1 = tier === 1;
    const isTier2 = tier === 2;
    const isTier3 = tier === 3;
    const isTier4 = tier === 4;
    const glbUrl = isTier4
      ? '/assets/custom_rickshaw_3.glb'
      : isTier3
        ? '/assets/custom_rickshaw_4.glb'
        : isTier2
          ? '/assets/custom_rickshaw_2.glb'
          : '/assets/custom_rickshaw_1.glb';

    frameMat = new THREE.MeshStandardMaterial({
      color: effectiveFrame,
      roughness: isTier1 ? 0.34 : 0.34,
      metalness: isTier1 ? 0.56 : 0.45,
    });
    hoodMat = new THREE.MeshStandardMaterial({
      color: effectiveHood,
      roughness: isTier1 ? 0.52 : 0.46,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: isTier4 ? 0.72 : isTier3 ? 0.65 : isTier2 ? 0.6 : 0.55,
    });

    const spotLight = new THREE.SpotLight(
      isTier3 || isTier4 ? 0xfff8dc : 0xfff4c2,
      0,
      isTier4 ? 62 : isTier3 ? 56 : isTier2 ? 48 : 44,
      isTier4 ? Math.PI / 3.2 : isTier3 ? Math.PI / 3.4 : Math.PI / 3.8,
      0.45,
      1.3,
    );
    spotLight.position.set(0, isTier2 ? 0.92 : isTier3 ? 0.9 : 1.0, isTier3 || isTier4 ? 0.91 : isTier2 ? 0.78 : 0.95);
    spotLight.target.position.set(0, 0.1, 14);
    group.add(spotLight, spotLight.target);

    const builtDriver = buildRickshawDriver(driverStyle, shared);
    const driverOffset = isTier4
      ? new THREE.Vector3(0, 0.025, 0.065)
      : isTier3
        ? new THREE.Vector3(0, -0.015, -0.03)
        : isTier2
          ? new THREE.Vector3(0, 0.035, -0.09)
          : new THREE.Vector3(0, 0.11, -0.2);
    builtDriver.root.position.copy(driverOffset);
    group.add(builtDriver.root);

    const passengerMesh = new THREE.Group();
    const passengerSlots: THREE.Group[] = [];
    const personas: BengaliPersona[] = ['shirt_man', 'saree_woman', 'student', 'lungi_man'];
    for (let i = 0; i < 4; i++) {
      const seated = buildWalkingPedestrian(3 + i * 5, personas[i % personas.length]);
      seated.leftLeg.rotation.x = -1.3;
      seated.rightLeg.rotation.x = -1.3;
      seated.leftArm.rotation.x = -0.42;
      seated.rightArm.rotation.x = -0.42;
      seated.group.scale.setScalar(0.78);
      seated.group.visible = false;
      passengerMesh.add(seated.group);
      passengerSlots.push(seated.group);
    }
    passengerMesh.visible = false;
    group.add(passengerMesh);

    const rig: RickshawRig = {
      group,
      tier,
      driverStyle,
      decorStyle,
      handleStyle,
      batteryType,
      wheels,
      frontSteerGroup: null,
      crankGroup: null,
      leftPedalPad: null,
      rightPedalPad: null,
      crankRadius: isTier4 ? 0.173 : isTier3 ? 0.156 : isTier2 ? 0.184 : 0.242,
      pedalX: isTier4 ? 0.1223 : isTier3 ? 0.104 : isTier2 ? 0.1098 : 0.1344,
      crankPivotY: isTier4 ? 0.357 : isTier3 ? 0.4445 : isTier2 ? 0.3637 : 0.381,
      crankPivotZ: isTier4 ? 0.399 : isTier3 ? 0.4381 : isTier2 ? 0.2343 : 0.179,
      steerPivotZ: isTier4 ? 0.861 : isTier3 ? 0.8172 : isTier2 ? 0.6863 : 0.654,
      gripLocalL: isTier4
        ? new THREE.Vector3(-0.309, 1.054, -0.222)
        : isTier3
          ? new THREE.Vector3(-0.248, 0.958, -0.0685)
          : isTier2
            ? new THREE.Vector3(-0.145, 1.01, -0.076)
            : new THREE.Vector3(-0.2, 1.059, -0.18),
      gripLocalR: isTier4
        ? new THREE.Vector3(0.309, 1.054, -0.222)
        : isTier3
          ? new THREE.Vector3(0.249, 0.958, -0.0685)
          : isTier2
            ? new THREE.Vector3(0.145, 1.01, -0.076)
            : new THREE.Vector3(0.2, 1.059, -0.18),
      driverAnim: builtDriver.anim,
      passengerMesh,
      passengerSlots,
      headlightMat,
      ledMats,
      spotLight,
      frameMat,
      hoodMat,
      isCustomGlb: true,
      passengerSeatYOffset: isTier4 ? 0.01 : isTier3 ? 0.01 : isTier2 ? -0.07 : 0.12,
      passengerSeatZOffset: isTier4 ? 0.24 : isTier3 ? 0.05 : isTier2 ? 0.02 : -0.08,
      pedalVecL: isTier4
        ? { y: 0.153, z: -0.0813 }
        : isTier3
          ? { y: 0.1394, z: -0.073 }
          : isTier2
            ? { y: 0.175, z: -0.048 }
            : { y: 0.1472, z: -0.192 },
      driverOffset,
    };

    const attachCustomRickshaw = (proto: THREE.Group) => {
      const modelRoot = proto.clone(true);
      if (isTier2) modelRoot.position.y = -0.012;
      let hasHeadlightMesh = false;
      modelRoot.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const mat = obj.material;
          if (mat instanceof THREE.MeshStandardMaterial) {
            if (mat.name === 'Mat_Glass') {
              const glassMat = mat.clone();
              glassMat.transparent = true;
              glassMat.opacity = 0.26;
              glassMat.depthWrite = false;
              glassMat.roughness = 0.08;
              obj.material = glassMat;
              obj.renderOrder = 4;
            } else {
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (mat.name === 'Mat_Frame') {
                obj.material = frameMat;
              } else if (mat.name === 'Mat_Hood') {
                obj.material = hoodMat;
              } else if (mat.name === 'Mat_Headlight') {
                obj.material = headlightMat;
                hasHeadlightMesh = true;
              } else if (mat.name === 'Mat_TailLight') {
                const tailMat = mat.clone();
                tailMat.emissive.setHex(0xef4444);
                tailMat.emissiveIntensity = headlightMat.emissiveIntensity > 1 ? 2.0 : 0.95;
                obj.material = tailMat;
                ledMats.push(tailMat);
              }
            }
          }
        }
      });

      const wf = modelRoot.getObjectByName('Wheel_F');
      const wrl = modelRoot.getObjectByName('Wheel_RL');
      const wrr = modelRoot.getObjectByName('Wheel_RR');
      if (wf) wheels.push(wf);
      if (wrl) wheels.push(wrl);
      if (wrr) wheels.push(wrr);

      const steerNode = modelRoot.getObjectByName('FrontSteer');
      if (steerNode instanceof THREE.Group) {
        rig.frontSteerGroup = steerNode;
      } else if (steerNode) {
        const sg = new THREE.Group();
        sg.position.copy(steerNode.position);
        steerNode.position.set(0, 0, 0);
        steerNode.parent?.add(sg);
        sg.add(steerNode);
        rig.frontSteerGroup = sg;
      }

      if (!hasHeadlightMesh && rig.frontSteerGroup) {
        const hlY = isTier3 ? 0.845 : 0.89;
        const hlZ = isTier3 ? 0.055 : 0.07;
        const hlShell = new THREE.Mesh(
          new THREE.CylinderGeometry(0.044, 0.036, 0.075, 12),
          shared.rimMat,
        );
        hlShell.rotation.x = Math.PI / 2;
        hlShell.position.set(0, hlY, hlZ);
        const hlLens = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), headlightMat);
        hlLens.position.set(0, hlY, hlZ + 0.04);
        rig.frontSteerGroup.add(hlShell, hlLens);
      }

      const crankNode = modelRoot.getObjectByName('Crank');
      if (crankNode instanceof THREE.Group) {
        rig.crankGroup = crankNode;
      } else if (crankNode) {
        const cg = new THREE.Group();
        cg.position.copy(crankNode.position);
        crankNode.position.set(0, 0, 0);
        crankNode.parent?.add(cg);
        cg.add(crankNode);
        rig.crankGroup = cg;
      }
      rig.leftPedalPad = modelRoot.getObjectByName('LeftPedal') || null;
      rig.rightPedalPad = modelRoot.getObjectByName('RightPedal') || null;

      group.add(modelRoot);
      const a = rig.lastAnim || { w: 0, c: 0.55, s: 0 };
      animateRickshawRig(rig, a.w, a.c, a.s);
    };

    const cached = customRickshawGlbResolvedCache.get(glbUrl);
    if (cached) {
      attachCustomRickshaw(cached);
    } else {
      animateRickshawRig(rig, 0, 0.55, 0);
      const existingPromise = customRickshawGlbPromiseCache.get(glbUrl);
      if (existingPromise) {
        void existingPromise.then(attachCustomRickshaw);
      } else {
        void preloadCustomRickshawGlbs().then(() => {
          const loaded = customRickshawGlbResolvedCache.get(glbUrl);
          if (loaded) attachCustomRickshaw(loaded);
        });
      }
    }

    return rig;
  }

  if (isPlayer) {
    frameMat = new THREE.MeshStandardMaterial({
      color: effectiveFrame,
      roughness: tier === 1 ? 0.72 : tier === 4 ? 0.25 : 0.38,
      metalness: tier === 1 ? 0.25 : tier === 4 ? 0.75 : 0.58,
    });
    hoodMat = new THREE.MeshStandardMaterial({
      map: createRickshawHoodTexture(effectiveHood, tier, decorStyle),
      roughness: 0.52,
      side: THREE.DoubleSide,
    });
    headlightMat = new THREE.MeshStandardMaterial({
      color: tier === 4 ? 0xe0f2fe : 0xfef9c3,
      emissive: tier === 4 ? 0xbae6fd : 0xfef08a,
      emissiveIntensity: tier === 1 ? 0.25 : 0.55,
    });
  } else {
    const fKey = `${effectiveFrame}_${tier}`;
    let fm = rickFrameMatCache.get(fKey);
    if (!fm) {
      fm = new THREE.MeshStandardMaterial({
        color: effectiveFrame,
        roughness: tier === 1 ? 0.75 : 0.42,
        metalness: tier === 1 ? 0.2 : 0.55,
      });
      rickFrameMatCache.set(fKey, fm);
    }
    frameMat = fm;
    const hKey = `${effectiveHood}_${tier}_${decorStyle}`;
    let hm = rickHoodMatCache.get(hKey);
    if (!hm) {
      hm = new THREE.MeshStandardMaterial({
        map: createRickshawHoodTexture(effectiveHood, tier, decorStyle),
        roughness: 0.55,
        side: THREE.DoubleSide,
      });
      rickHoodMatCache.set(hKey, hm);
    }
    hoodMat = hm;
    headlightMat = shared.headlightMat;
  }

  const wheelRimMat = tier === 4 ? shared.goldMat : shared.rimMat;
  const makeRickWheel = (isFront: boolean) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(isFront ? shared.fwTireGeo : shared.rwTireGeo, shared.tireMat);
    tire.rotation.y = Math.PI / 2;
    wg.add(tire);
    const rim = new THREE.Mesh(isFront ? shared.fwRimGeo : shared.rwRimGeo, wheelRimMat);
    rim.rotation.y = Math.PI / 2;
    wg.add(rim);
    const hub = new THREE.Mesh(shared.hubGeo, wheelRimMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);

    const spokeCount = isPlayer ? (isFront ? 14 : 16) : 5;
    const spGeo = isFront ? shared.fwSpokeGeo : shared.rwSpokeGeo;
    for (let s = 0; s < spokeCount; s++) {
      const spoke = new THREE.Mesh(spGeo, wheelRimMat);
      spoke.rotation.x = (s * Math.PI) / spokeCount;
      spoke.position.x = s % 2 === 0 ? 0.012 : -0.012;
      wg.add(spoke);
    }
    return wg;
  };

  // Front Steerable Fork + Front Thin Spoked Wheel + Handlebar
  const steerPivotZ = 0.84;
  const frontSteerGroup = new THREE.Group();
  frontSteerGroup.position.set(0, 0, steerPivotZ);
  group.add(frontSteerGroup);

  const fw = makeRickWheel(true);
  fw.position.set(0, 0.42, 0.18); // local -> (0, 0.42, 1.02)
  frontSteerGroup.add(fw);
  wheels.push(fw);

  const forkCrown = new THREE.Vector3(0, 0.82, 0.03);
  addTubeSeg(frontSteerGroup, forkCrown, new THREE.Vector3(-0.055, 0.42, 0.18), 0.018, frameMat);
  addTubeSeg(frontSteerGroup, forkCrown, new THREE.Vector3(0.055, 0.42, 0.18), 0.018, frameMat);
  addTubeSeg(frontSteerGroup, new THREE.Vector3(0, 0.8, 0.02), new THREE.Vector3(0, 1.24, -0.03), 0.022, shared.rimMat);

  // Curved metal front fender arch over front spoked wheel
  const fender = new THREE.Mesh(
    new THREE.TorusGeometry(0.435, 0.022, 6, 16, Math.PI * 0.72),
    frameMat,
  );
  fender.rotation.y = Math.PI / 2;
  fender.rotation.z = Math.PI * 0.14;
  fender.position.set(0, 0.42, 0.18);
  frontSteerGroup.add(fender);

  // Handlebar geometry & grip coordinates by handleStyle
  const barMetalMat = handleStyle === 'golden_bell' || tier === 4 ? shared.goldMat : shared.rimMat;
  const gripMat = new THREE.MeshStandardMaterial({
    color: handleStyle === 'golden_bell' ? 0xb91c1c : handleStyle === 'sport_mirror' ? 0x0284c7 : 0x111827,
    roughness: 0.72,
  });
  let gripLocalL = new THREE.Vector3(-0.29, 1.25, -0.06);
  let gripLocalR = new THREE.Vector3(0.29, 1.25, -0.06);

  const stemTop = new THREE.Vector3(0, 1.24, -0.03);
  if (handleStyle === 'standard') {
    gripLocalL = new THREE.Vector3(-0.28, 1.24, -0.05);
    gripLocalR = new THREE.Vector3(0.28, 1.24, -0.05);
    addTubeSeg(frontSteerGroup, stemTop, gripLocalL, 0.016, barMetalMat);
    addTubeSeg(frontSteerGroup, stemTop, gripLocalR, 0.016, barMetalMat);
  } else {
    const midL = new THREE.Vector3(-0.14, 1.28, -0.01);
    const midR = new THREE.Vector3(0.14, 1.28, -0.01);
    const backSweep = handleStyle === 'chrome_curve' ? -0.11 : -0.09;
    const widthX = handleStyle === 'sport_mirror' ? 0.32 : 0.3;
    const barY = handleStyle === 'golden_bell' ? 1.27 : 1.25;
    gripLocalL = new THREE.Vector3(-widthX, barY, backSweep);
    gripLocalR = new THREE.Vector3(widthX, barY, backSweep);
    addTubeSeg(frontSteerGroup, stemTop, midL, 0.016, barMetalMat);
    addTubeSeg(frontSteerGroup, stemTop, midR, 0.016, barMetalMat);
    addTubeSeg(frontSteerGroup, midL, gripLocalL, 0.016, barMetalMat);
    addTubeSeg(frontSteerGroup, midR, gripLocalR, 0.016, barMetalMat);
  }

  for (const gp of [gripLocalL, gripLocalR]) {
    const gripSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.11, 8), gripMat);
    gripSleeve.rotation.z = Math.PI / 2;
    gripSleeve.position.copy(gp);
    frontSteerGroup.add(gripSleeve);
  }

  // Brass rickshaw bell on right/center handlebar
  const bellCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
    shared.goldMat,
  );
  bellCap.position.set(0.12, 1.28, -0.04);
  frontSteerGroup.add(bellCap);
  if (handleStyle === 'golden_bell') {
    const bellCap2 = bellCap.clone();
    bellCap2.position.set(-0.12, 1.28, -0.04);
    frontSteerGroup.add(bellCap2);
  }
  if (handleStyle === 'sport_mirror') {
    for (const sx of [-1, 1]) {
      const stalkStart = new THREE.Vector3(sx * 0.24, 1.27, -0.06);
      const stalkEnd = new THREE.Vector3(sx * 0.33, 1.4, -0.03);
      addTubeSeg(frontSteerGroup, stalkStart, stalkEnd, 0.009, shared.darkSteelMat);
      const mHousing = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.055, 0.025), shared.darkSteelMat);
      mHousing.position.copy(stalkEnd);
      const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.042), shared.rimMat);
      mGlass.position.set(stalkEnd.x, stalkEnd.y, stalkEnd.z - 0.015);
      mGlass.rotation.y = Math.PI;
      frontSteerGroup.add(mHousing, mGlass);
    }
  }

  // Headlight mounted cleanly on front fork crown
  if (tier === 4 || decorStyle === 'led_festoon') {
    const ledHousing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.09), shared.goldMat);
    ledHousing.position.set(0, 1.04, 0.09);
    const ledBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.05), headlightMat);
    ledBar.position.set(0, 1.04, 0.12);
    frontSteerGroup.add(ledHousing, ledBar);
  } else {
    const hlScale = tier === 1 ? 0.78 : tier === 3 ? 1.38 : 1.0;
    const hl = new THREE.Mesh(shared.hlGeo, headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.scale.setScalar(hlScale);
    hl.position.set(0, 0.96, 0.11);
    frontSteerGroup.add(hl);
    if (tier >= 3) {
      const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 10), shared.rimMat);
      visor.rotation.x = Math.PI / 2;
      visor.position.set(0, 0.96, 0.075);
      frontSteerGroup.add(visor);
    }
  }

  // Rear Thin Spoked Wheels (Left & Right) + Rear Axle & Mudguards
  for (const sx of [-0.62, 0.62]) {
    const rw = makeRickWheel(false);
    rw.position.set(sx, 0.46, -0.58);
    group.add(rw);
    wheels.push(rw);

    const rFender = new THREE.Mesh(
      new THREE.TorusGeometry(0.475, 0.026, 6, 14, Math.PI * 0.68),
      frameMat,
    );
    rFender.rotation.y = Math.PI / 2;
    rFender.rotation.z = Math.PI * 0.16;
    rFender.position.set(sx, 0.46, -0.58);
    group.add(rFender);
  }

  // Tubular Metal Frame Truss (ধাতব ফ্রেম) connecting Front Head Tube, Driver Saddle, Crank, Rear Axle & Bed
  const crankPivotY = 0.44;
  const crankPivotZ = 0.34;
  const crankRadius = 0.145;
  const pedalX = 0.155;

  const pHeadTop = new THREE.Vector3(0, 1.02, 0.8);
  const pHeadBot = new THREE.Vector3(0, 0.8, 0.84);
  const pSeatTop = new THREE.Vector3(0, 0.91, 0.18);
  const pCrank = new THREE.Vector3(0, crankPivotY, crankPivotZ);
  const pFrontCrossL = new THREE.Vector3(-0.46, 0.54, -0.04);
  const pFrontCrossR = new THREE.Vector3(0.46, 0.54, -0.04);
  const pRearAxleL = new THREE.Vector3(-0.62, 0.46, -0.58);
  const pRearAxleR = new THREE.Vector3(0.62, 0.46, -0.58);
  const pRearCornerL = new THREE.Vector3(-0.48, 0.54, -0.98);
  const pRearCornerR = new THREE.Vector3(0.48, 0.54, -0.98);

  addTubeSeg(group, pHeadBot, pHeadTop, 0.028, frameMat);
  addTubeSeg(group, pHeadTop, pSeatTop, 0.022, frameMat);
  addTubeSeg(group, pHeadBot, pCrank, 0.024, frameMat);
  addTubeSeg(group, pCrank, pSeatTop, 0.022, frameMat);
  addTubeSeg(group, pFrontCrossL, pFrontCrossR, 0.022, frameMat);
  addTubeSeg(group, pSeatTop, pFrontCrossL, 0.018, frameMat);
  addTubeSeg(group, pSeatTop, pFrontCrossR, 0.018, frameMat);
  addTubeSeg(group, pCrank, new THREE.Vector3(0, 0.54, -0.04), 0.022, frameMat);
  addTubeSeg(group, pRearAxleL, pRearAxleR, 0.022, shared.darkSteelMat);
  addTubeSeg(group, pFrontCrossL, pRearCornerL, 0.022, frameMat);
  addTubeSeg(group, pFrontCrossR, pRearCornerR, 0.022, frameMat);
  addTubeSeg(group, pRearCornerL, pRearCornerR, 0.022, frameMat);
  addTubeSeg(group, new THREE.Vector3(-0.48, 0.54, -0.58), pRearAxleL, 0.018, shared.darkSteelMat);
  addTubeSeg(group, new THREE.Vector3(0.48, 0.54, -0.58), pRearAxleR, 0.018, shared.darkSteelMat);

  // Driver leather saddle
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.25), shared.leatherMat);
  saddle.position.set(0, 0.94, 0.18);
  group.add(saddle);

  // Chain, Front Chainring, Rear Cog & Rotating Crank Pedals (চেইন ও প্যাডেল)
  const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.016, 16), shared.rimMat);
  chainring.rotation.z = Math.PI / 2;
  chainring.position.set(0.085, crankPivotY, crankPivotZ);
  const rearCog = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.016, 12), shared.rimMat);
  rearCog.rotation.z = Math.PI / 2;
  rearCog.position.set(0.085, 0.46, -0.58);
  group.add(chainring, rearCog);
  addTubeSeg(group, new THREE.Vector3(0.085, crankPivotY + 0.095, crankPivotZ), new THREE.Vector3(0.085, 0.505, -0.58), 0.008, shared.darkSteelMat);
  addTubeSeg(group, new THREE.Vector3(0.085, crankPivotY - 0.095, crankPivotZ), new THREE.Vector3(0.085, 0.415, -0.58), 0.008, shared.darkSteelMat);

  const crankGroup = new THREE.Group();
  crankGroup.position.set(0, crankPivotY, crankPivotZ);
  group.add(crankGroup);
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 6), shared.darkSteelMat);
  spindle.rotation.z = Math.PI / 2;
  crankGroup.add(spindle);
  addTubeSeg(crankGroup, new THREE.Vector3(-0.11, 0, 0), new THREE.Vector3(-0.11, 0, crankRadius), 0.012, shared.rimMat);
  addTubeSeg(crankGroup, new THREE.Vector3(0.11, 0, 0), new THREE.Vector3(0.11, 0, -crankRadius), 0.012, shared.rimMat);

  const leftPedalPad = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.024, 0.065), shared.tireMat);
  leftPedalPad.position.set(-pedalX, 0, crankRadius);
  const rightPedalPad = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.024, 0.065), shared.tireMat);
  rightPedalPad.position.set(pedalX, 0, -crankRadius);
  crankGroup.add(leftPedalPad, rightPedalPad);

  // Battery Box under seat (সিটের নিচে ব্যাটারি বক্স — reflects 4-battery / 5-battery / Lithium upgrade!)
  const battGroup = new THREE.Group();
  battGroup.position.set(0, 0.41, -0.56);
  group.add(battGroup);
  if (batteryType === 'lithium') {
    const liCase = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.22, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x0369a1, metalness: 0.65, roughness: 0.28 }),
    );
    const liBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.045, 0.4),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 1.4 }),
    );
    liBar.position.y = 0.05;
    ledMats.push(liBar.material as THREE.MeshStandardMaterial);
    battGroup.add(liCase, liBar);
  } else {
    const is5 = batteryType === '5batt';
    const battW = is5 ? 0.68 : 0.54;
    const battCase = new THREE.Mesh(new THREE.BoxGeometry(battW, 0.22, 0.38), shared.batteryMat);
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(battW + 0.02, 0.045, 0.4),
      new THREE.MeshStandardMaterial({ color: is5 ? 0x16a34a : 0xdc2626, roughness: 0.5 }),
    );
    strap.position.y = 0.06;
    battGroup.add(battCase, strap);
    const cellCount = is5 ? 5 : 4;
    for (let c = 0; c < cellCount; c++) {
      const cellCap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 6), is5 ? shared.goldMat : shared.rimMat);
      cellCap.position.set(-battW * 0.34 + c * ((battW * 0.68) / Math.max(1, cellCount - 1)), 0.12, 0);
      battGroup.add(cellCap);
    }
  }

  // Passenger Deck, Wooden Footrest (পা-দানি), Tufted Gaddi Seat (পেছনে গদি সিট) & Painted Backplate
  const footDeck = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.06, 0.54), shared.woodDeckMat);
  footDeck.position.set(0, 0.56, -0.26);
  const seatBox = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.2, 0.54), frameMat);
  seatBox.position.set(0, 0.68, -0.66);
  group.add(footDeck, seatBox);

  const cushionMat = tier === 4 ? shared.seatMatRoyal : tier === 1 && decorStyle === 'simple' ? shared.seatMatPlain : shared.seatMatGaddi;
  const gaddiSeat = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.16, 0.54), cushionMat);
  gaddiSeat.position.set(0, 0.86, -0.66);
  const gaddiBack = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.52, 0.14), cushionMat);
  gaddiBack.position.set(0, 1.18, -0.89);
  group.add(gaddiSeat, gaddiBack);

  // Tufted stitched bolster rolls on gaddi seat & backrest
  for (let r = 0; r < 4; r++) {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.98, 8), cushionMat);
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 0.94, -0.84 + r * 0.125);
    group.add(roll);
  }
  for (const sx of [-0.51, 0.51]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.18, 0.52), cushionMat);
    arm.position.set(sx, 1.06, -0.66);
    const sideRail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 6), tier === 4 ? shared.goldMat : shared.rimMat);
    sideRail.rotation.x = Math.PI / 2;
    sideRail.position.set(sx, 1.17, -0.66);
    group.add(arm, sideRail);
  }

  const backMatToUse = new THREE.MeshStandardMaterial({
    map: createRickshawBackplateTexture(tier, decorStyle),
    roughness: 0.45,
  });
  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.64, 0.05), backMatToUse);
  backPlate.position.set(0, 0.94, -1.0);
  group.add(backPlate);

  // Folding Floral Hood (ফুলের নকশা করা ভাঁজ হওয়া হুড) — 3 curved pleated arch segments + 4 folding metal ribs!
  const hoodArchCenterY = 1.42;
  const hoodRadius = 0.58;
  const hoodSlices = [
    { z: -0.84, len: 0.34, rotX: -0.14, yOff: -0.02 },
    { z: -0.52, len: 0.35, rotX: -0.03, yOff: 0.01 },
    { z: -0.2, len: 0.34, rotX: 0.08, yOff: 0.0 },
  ];
  for (const sl of hoodSlices) {
    const archGeo = new THREE.CylinderGeometry(
      hoodRadius,
      hoodRadius,
      sl.len,
      16,
      1,
      true,
      Math.PI * 0.49,
      Math.PI * 1.02,
    );
    const arch = new THREE.Mesh(archGeo, hoodMat);
    arch.rotation.x = Math.PI / 2 + sl.rotX;
    arch.position.set(0, hoodArchCenterY + sl.yOff, sl.z);
    group.add(arch);
  }
  // Curved rear hood cloth closing down behind seat backrest
  const rearCloth = new THREE.Mesh(
    new THREE.CylinderGeometry(hoodRadius - 0.01, hoodRadius - 0.01, 0.36, 14, 1, true, Math.PI * 0.5, Math.PI),
    hoodMat,
  );
  rearCloth.rotation.x = Math.PI * 0.16;
  rearCloth.position.set(0, 1.38, -0.92);
  group.add(rearCloth);

  // 4 Folding steel/gold ribs supporting the folding hood
  const ribMat = tier === 4 || decorStyle === 'led_festoon' ? shared.goldMat : shared.rimMat;
  for (const rz of [-0.95, -0.68, -0.36, -0.05]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(hoodRadius + 0.008, 0.013, 6, 18, Math.PI), ribMat);
    rib.position.set(0, hoodArchCenterY, rz);
    group.add(rib);
  }

  // Side & Front Colorful Tassels (পাশে রঙিন ঝালর)
  const hasTassels = tier >= 2 || decorStyle !== 'simple';
  if (hasTassels) {
    const tasselColors =
      tier === 4 || decorStyle === 'led_festoon'
        ? [0xfbbf24, 0xef4444, 0xfef08a, 0x38bdf8]
        : [0xfacc15, 0xef4444, 0x22c55e, 0xec4899];
    const fringeCount = decorStyle === 'royal_plate' || decorStyle === 'led_festoon' || tier >= 3 ? 9 : 6;
    const fringeGeo = new THREE.ConeGeometry(0.044, tier === 4 ? 0.17 : 0.135, 4);

    // Side tassels hanging cleanly along BOTH sides of the folding hood
    for (const sx of [-0.575, 0.575]) {
      for (let t = 0; t < fringeCount; t++) {
        const mat = new THREE.MeshStandardMaterial({ color: tasselColors[t % tasselColors.length], roughness: 0.5 });
        const cone = new THREE.Mesh(fringeGeo, mat);
        cone.rotation.x = Math.PI;
        cone.position.set(sx, 1.35, -0.9 + (t / Math.max(1, fringeCount - 1)) * 0.82);
        group.add(cone);
      }
    }
    // Front curved arch tassels along hood brow
    for (let t = 0; t < 7; t++) {
      const ang = Math.PI * (0.16 + (t / 6) * 0.68);
      const tx = Math.cos(ang) * (hoodRadius - 0.02);
      const ty = hoodArchCenterY + Math.sin(ang) * (hoodRadius - 0.02) - 0.07;
      const mat = new THREE.MeshStandardMaterial({ color: tasselColors[(t + 1) % tasselColors.length], roughness: 0.5 });
      const cone = new THREE.Mesh(fringeGeo, mat);
      cone.rotation.x = Math.PI;
      cone.position.set(tx, ty, -0.04);
      group.add(cone);
    }
  }

  // LED trim for Tier 4 or led_festoon decor
  if (tier === 4 || decorStyle === 'led_festoon') {
    const cyanLedMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 1.4 });
    const tailLedMat = new THREE.MeshStandardMaterial({ color: 0xfecaca, emissive: 0xef4444, emissiveIntensity: 1.4 });
    ledMats.push(cyanLedMat, tailLedMat);

    const hoodLedArch = new THREE.Mesh(new THREE.TorusGeometry(hoodRadius + 0.02, 0.018, 6, 18, Math.PI), cyanLedMat);
    hoodLedArch.position.set(0, hoodArchCenterY, -0.04);
    group.add(hoodLedArch);

    for (const sx of [-0.52, 0.52]) {
      const sideLed = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.92), cyanLedMat);
      sideLed.position.set(sx, 0.54, -0.52);
      const tailLed = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.04), tailLedMat);
      tailLed.position.set(sx * 0.85, 0.68, -1.03);
      group.add(sideLed, tailLed);
    }
  }

  // SpotLight ONLY for player rickshaw
  let spotLight: THREE.SpotLight | null = null;
  if (isPlayer) {
    const range = tier === 4 ? 64 : tier === 3 ? 52 : 40;
    const angle = tier === 4 ? Math.PI / 3.3 : tier === 3 ? Math.PI / 3.6 : Math.PI / 4.0;
    spotLight = new THREE.SpotLight(tier === 4 ? 0xe0f2fe : 0xfff4c2, 0, range, angle, 0.45, 1.3);
    spotLight.position.set(0, 1.1, 1.05);
    spotLight.target.position.set(0, 0.1, 14);
    group.add(spotLight, spotLight.target);
  }

  // Realistic Bengali driver (সাদা গেঞ্জি, চেক লুঙ্গি, হাত হ্যান্ডেলে, পা প্যাডেলে)
  let driverAnim: RickshawDriverAnim | null = null;
  if (isPlayer) {
    const builtDriver = buildRickshawDriver(driverStyle, shared);
    driverAnim = builtDriver.anim;
    group.add(builtDriver.root);
  } else {
    // Lightweight standing/seated silhouette for distant AI rickshaws
    const aiDriver = buildWalkingPedestrian(1, 'lungi_man');
    aiDriver.group.scale.setScalar(0.82);
    aiDriver.group.position.set(0, 0.52, 0.24);
    aiDriver.group.rotation.x = 0.24;
    aiDriver.leftArm.rotation.x = -1.1;
    aiDriver.rightArm.rotation.x = -1.1;
    group.add(aiDriver.group);
  }

  // 4 realistic seated passenger slots inside the folding hood on the gaddi seat
  const passengerMesh = new THREE.Group();
  const passengerSlots: THREE.Group[] = [];
  if (isPlayer) {
    const personas: BengaliPersona[] = ['shirt_man', 'saree_woman', 'student', 'lungi_man'];
    for (let i = 0; i < 4; i++) {
      const seated = buildWalkingPedestrian(3 + i * 5, personas[i % personas.length]);
      seated.leftLeg.rotation.x = -1.3;
      seated.rightLeg.rotation.x = -1.3;
      seated.leftArm.rotation.x = -0.42;
      seated.rightArm.rotation.x = -0.42;
      seated.group.scale.setScalar(0.78);
      seated.group.visible = false;
      passengerMesh.add(seated.group);
      passengerSlots.push(seated.group);
    }
  }
  passengerMesh.visible = false;
  group.add(passengerMesh);

  const rig: RickshawRig = {
    group,
    tier,
    driverStyle,
    decorStyle,
    handleStyle,
    batteryType,
    wheels,
    frontSteerGroup,
    crankGroup,
    leftPedalPad,
    rightPedalPad,
    crankRadius,
    pedalX,
    crankPivotY,
    crankPivotZ,
    steerPivotZ,
    gripLocalL,
    gripLocalR,
    driverAnim,
    passengerMesh,
    passengerSlots,
    headlightMat,
    ledMats,
    spotLight,
    frameMat,
    hoodMat,
  };

  animateRickshawRig(rig, 0, 0.55, 0);
  return rig;
}

export function setRickshawPassengers(rig: RickshawRig, count: number): void {
  const n = Math.max(0, Math.min(4, count));
  rig.passengerMesh.visible = n > 0;
  const seatLift = 0.06 + (rig.passengerSeatYOffset ?? 0);
  const zOff = rig.passengerSeatZOffset ?? 0;
  const layouts: Record<number, Array<{ x: number; y: number; z: number; s: number }>> = {
    1: [{ x: 0, y: 0.36 + seatLift, z: -0.62 + zOff, s: 0.8 }],
    2: [
      { x: -0.22, y: 0.36 + seatLift, z: -0.62 + zOff, s: 0.78 },
      { x: 0.22, y: 0.36 + seatLift, z: -0.62 + zOff, s: 0.78 },
    ],
    3: [
      { x: -0.25, y: 0.36 + seatLift, z: -0.63 + zOff, s: 0.76 },
      { x: 0.25, y: 0.36 + seatLift, z: -0.63 + zOff, s: 0.76 },
      { x: 0, y: 0.29 + (rig.passengerSeatYOffset ?? 0) * 0.5, z: -0.34 + zOff * 0.5, s: 0.74 },
    ],
    4: [
      { x: -0.29, y: 0.36 + seatLift, z: -0.63 + zOff, s: 0.74 },
      { x: 0, y: 0.38 + seatLift, z: -0.63 + zOff, s: 0.74 },
      { x: 0.29, y: 0.36 + seatLift, z: -0.63 + zOff, s: 0.74 },
      { x: 0, y: 0.27 + (rig.passengerSeatYOffset ?? 0) * 0.5, z: -0.32 + zOff * 0.5, s: 0.72 },
    ],
  };
  const active = layouts[n] || [];
  rig.passengerSlots.forEach((slot, idx) => {
    const pos = active[idx];
    if (pos) {
      slot.visible = true;
      slot.position.set(pos.x, pos.y, pos.z);
      slot.scale.setScalar(pos.s);
    } else {
      slot.visible = false;
    }
  });
}

export function applyRickshawPaint(rig: RickshawRig, frameHex: string, hoodHex: string): void {
  rig.frameMat.color.set(frameHex);
  if (rig.isCustomGlb) {
    rig.hoodMat.color.set(hoodHex);
    rig.hoodMat.needsUpdate = true;
    return;
  }
  rig.hoodMat.map?.dispose();
  rig.hoodMat.map = createRickshawHoodTexture(hoodHex, rig.tier, rig.decorStyle);
  rig.hoodMat.needsUpdate = true;
}

// Build group of 1–4 waiting Bengali passengers standing together on footpath edge under a green "যাত্রী উঠবে" banner!
export function buildWaitingGroupMarker(count: number, personaHint?: BengaliPersona): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const p = buildWalkingPedestrian(i * 5 + Math.floor(Math.random() * 9), personaHint);
    const ox = (i - (count - 1) * 0.5) * 0.75;
    const oz = (i % 2) * 0.36;
    p.group.position.set(ox, 0, oz);
    p.group.rotation.y = (i % 2 === 0 ? 0.25 : -0.28);
    g.add(p.group);
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.35, 2.05, 24),
    new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.14;
  g.add(ring);

  const signTex = createTownSignTexture(`যাত্রী উঠবে (${count} জন) ▼`, '#15803d', '#fef08a');
  const sign = new THREE.Group();
  const wBack = new THREE.Mesh(
    new THREE.BoxGeometry(5.08, 1.26, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x1e293b }),
  );
  const wFace = new THREE.Mesh(
    new THREE.PlaneGeometry(5.0, 1.2),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide }),
  );
  wFace.position.z = 0.036;
  sign.add(wBack, wFace);
  sign.position.y = 3.25;
  sign.name = 'floatingSign';
  g.add(sign);
  return g;
}

export function buildDropoffBeacon(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.6, 32),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.16;
  g.add(ring);

  const inner = new THREE.Mesh(
    new THREE.CircleGeometry(2.5, 24),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.25 }),
  );
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.13;
  g.add(inner);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.24, 9, 12),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.45 }),
  );
  pillar.position.y = 4.5;
  g.add(pillar);

  const signTex = createTownSignTexture('এখানে নামবে ▼', '#b91c1c', '#fef08a');
  const sign = new THREE.Group();
  const dBack = new THREE.Mesh(
    new THREE.BoxGeometry(5.68, 1.52, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x1e293b }),
  );
  const dFace = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.45),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide }),
  );
  dFace.position.z = 0.036;
  sign.add(dBack, dFace);
  sign.position.y = 5.4;
  sign.name = 'dropSign';
  g.add(sign);
  return g;
}

// Colorful Bangladeshi Bazaar stall canopy (for Dhamrai Bazar crowd zone!)
export function buildBazarStall(seed: number): THREE.Group {
  const g = new THREE.Group();
  const tarpColors = [0xdc2626, 0x0284c7, 0xfacc15, 0x16a34a, 0xea580c, 0x9333ea];
  const tarp = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.14, 3.4),
    new THREE.MeshStandardMaterial({ color: tarpColors[seed % tarpColors.length], roughness: 0.85 }),
  );
  tarp.position.y = 2.7;
  tarp.rotation.x = 0.12;
  g.add(tarp);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  for (const sx of [-1.95, 1.95]) {
    for (const sz of [-1.45, 1.45]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 6), poleMat);
      p.position.set(sx, 1.35, sz);
      g.add(p);
    }
  }
  const table = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.72, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 }),
  );
  table.position.set(0, 0.36, 0);
  g.add(table);

  // Produce piles (red/green/yellow vegetables & fruits)
  const basketColors = [0xef4444, 0x22c55e, 0xfacc15, 0xf97316];
  for (let b = 0; b < 4; b++) {
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 6),
      new THREE.MeshStandardMaterial({ color: basketColors[(seed + b) % basketColors.length], roughness: 0.8 }),
    );
    mound.position.set(-1.3 + b * 0.88, 0.82, 0);
    g.add(mound);
  }
  // Glowing bare market bulb hanging under tarp
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 2.2 }),
  );
  bulb.position.set(0, 2.38, 0.2);
  g.add(bulb);
  return g;
}

// Build named Dhamrai town landmark (including পাঁচ পীর মসজিদ, মাদ্রাসা ও মাজার + night-glowing buildings!)
export function buildTownLandmark(lm: TownLandmark): THREE.Group {
  const g = new THREE.Group();
  const w = lm.w || 14;
  const d = lm.d || 12;
  const h = lm.h || 10;

  if (lm.kind === 'panchpir_complex') {
    const courtyard = new THREE.Mesh(
      new THREE.BoxGeometry(w + 10, 0.24, d + 10),
      new THREE.MeshStandardMaterial({ color: 0xd6cfc0, roughness: 0.92 }),
    );
    courtyard.position.set(0, 0.12, 0);
    g.add(courtyard);
    const mosque = new THREE.Mesh(
      new THREE.BoxGeometry(11, 7.5, 11),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 }),
    );
    mosque.position.set(-5.5, 3.85, -4);
    g.add(mosque);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.8, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42 }),
    );
    dome.position.set(-5.5, 7.5, -4);
    g.add(dome);
    const minaret = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.72, 16, 10),
      new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.5 }),
    );
    minaret.position.set(-10.2, 8, -8.5);
    g.add(minaret);
    const mazar = new THREE.Mesh(
      new THREE.BoxGeometry(8, 5.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xdcfce7, roughness: 0.55 }),
    );
    mazar.position.set(6.5, 2.7, -5.5);
    g.add(mazar);
    const mDome = new THREE.Mesh(
      new THREE.SphereGeometry(2.8, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.35 }),
    );
    mDome.position.set(6.5, 5.2, -5.5);
    g.add(mDome);
    const madrasa = new THREE.Mesh(
      new THREE.BoxGeometry(16, 9, 8.5),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 }),
    );
    madrasa.position.set(2, 4.6, 8.5);
    g.add(madrasa);
    const signTex = createTownSignTexture('পাঁচ পীর মসজিদ, মাদ্রাসা ও মাজার', '#14532d', '#fef08a');
    const signBack = new THREE.Mesh(
      new THREE.BoxGeometry(14.2, 2.75, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 }),
    );
    signBack.position.set(-2, 7.2, 13.12);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 2.6),
      new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide }),
    );
    sign.position.set(-2, 7.2, 13.21);
    g.add(signBack, sign);
    return g;
  }

  if (lm.kind === 'charging') {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.22, d),
      new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.85 }),
    );
    pad.position.y = 0.11;
    g.add(pad);
    const shed = new THREE.Mesh(
      new THREE.BoxGeometry(w - 1.5, 0.4, d - 1),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.35 }),
    );
    shed.position.y = 4.6;
    g.add(shed);
    for (const sx of [-w * 0.4, w * 0.4]) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 4.5, 8),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5 }),
      );
      pole.position.set(sx, 2.25, 0);
      g.add(pole);
    }
    const signTex = createTownSignTexture('⚡ চার্জিং স্টেশন', '#047857', '#fef08a');
    const cBack = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 2.35, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 }),
    );
    cBack.position.set(0, 6.1, d * 0.5 - 0.08);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 2.2),
      new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide }),
    );
    sign.position.set(0, 6.1, d * 0.5 + 0.01);
    g.add(cBack, sign);
    return g;
  }

  if (lm.kind === 'park' || lm.kind === 'cemetery') {
    const field = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.2, d),
      new THREE.MeshStandardMaterial({ color: lm.kind === 'park' ? 0x2d6a2e : 0x3b5240, roughness: 0.95 }),
    );
    field.position.y = 0.1;
    g.add(field);
    const signTex = createTownSignTexture(lm.name, lm.kind === 'park' ? '#166534' : '#334155');
    const pBack = new THREE.Mesh(
      new THREE.BoxGeometry(8.7, 2.05, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 }),
    );
    pBack.position.set(0, 4.2, d * 0.5 - 0.07);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 1.9),
      new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide }),
    );
    sign.position.set(0, 4.2, d * 0.5 + 0.01);
    g.add(pBack, sign);
    return g;
  }

  const pair = createTownBuildingFacadePair(
    lm.color || (lm.kind === 'mosque' ? '#f8fafc' : lm.kind === 'temple' ? '#fed7aa' : lm.kind === 'hospital' ? '#fee2e2' : '#e5dcc8'),
    lm.kind === 'hospital' ? '#b91c1c' : lm.kind === 'mosque' ? '#15803d' : '#c2410c',
    Math.max(2, Math.floor(h / 3.4)),
  );
  const sideMat = new THREE.MeshStandardMaterial({
    map: pair.map,
    emissive: 0xffd57e,
    emissiveMap: pair.emissiveMap,
    emissiveIntensity: 0.18,
    roughness: 0.72,
  });
  sideMat.userData.isBuildingGlow = true;
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat]);
  main.position.y = h * 0.5;
  g.add(main);

  if (lm.kind === 'mosque') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(Math.min(w, d) * 0.28, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42 }),
    );
    dome.position.y = h;
    g.add(dome);
  } else if (lm.kind === 'temple') {
    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(Math.min(w, d) * 0.26, 6.5, 6),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 }),
    );
    spire.position.y = h + 3.25;
    g.add(spire);
  } else if (lm.kind === 'monument') {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 1.6, 9, 8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }),
    );
    col.position.y = h;
    g.add(col);
  }

  const signBg =
    lm.kind === 'mosque' || lm.kind === 'madrasa'
      ? '#166534'
      : lm.kind === 'hospital'
        ? '#b91c1c'
        : lm.kind === 'temple'
          ? '#c2410c'
          : lm.kind === 'school' || lm.kind === 'college'
            ? '#1d4ed8'
            : '#c2410c';
  const signTex = createTownSignTexture(lm.name, signBg);
  const sw = Math.min(12, Math.max(6.5, w * 0.78));
  const lmBack = new THREE.Mesh(
    new THREE.BoxGeometry(sw + 0.22, 2.25, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 }),
  );
  lmBack.position.set(0, Math.min(h + 1.4, 7.6), d * 0.5 + 0.28);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(sw, 2.1),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide }),
  );
  sign.position.set(0, Math.min(h + 1.4, 7.6), d * 0.5 + 0.36);
  g.add(lmBack, sign);
  return g;
}

// 7. Radial soft street lamp ground glow texture (soft light-yellow radial gradient, fades smoothly at edges!)
let lampGlowTexCache: THREE.CanvasTexture | null = null;
export function createLampGroundGlowTexture(): THREE.CanvasTexture {
  if (lampGlowTexCache) return lampGlowTexCache;
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 124);
  grad.addColorStop(0.0, 'rgba(255, 245, 180, 0.58)');
  grad.addColorStop(0.28, 'rgba(255, 228, 128, 0.32)');
  grad.addColorStop(0.62, 'rgba(248, 202, 82, 0.1)');
  grad.addColorStop(0.88, 'rgba(245, 190, 60, 0.02)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  lampGlowTexCache = finalize(c);
  return lampGlowTexCache;
}

// 7b. Large tall roadside billboards (front-side ONLY, plain metal back so ZERO mirrored text!)
export interface BillboardSpec {
  id: string;
  brand: string;
  tagline: string;
  bgTop: string;
  bgBot: string;
  accent: string;
  textColor: string;
  imageUrl?: string;
  layout: 'phone_right' | 'bg_banner' | 'cartoon_badge' | 'vector_icon';
  iconKind?: 'detergent' | 'bulb' | 'cracked_phone' | 'rath';
  cropTopRatio?: number;
  headlineFont?: number;
  taglineFont?: number;
}

export const BILLBOARD_SPECS: BillboardSpec[] = [
  {
    id: 'scorefy',
    brand: 'Scorefy, খেলা দেখার আস্থার ঠিকানা',
    tagline: 'Scorefy অ্যাপ নামিয়ে যেকোনো খেলা দেখুন ফ্রিতে',
    bgTop: '#062038',
    bgBot: '#0f172a',
    accent: '#38bdf8',
    textColor: '#ffffff',
    imageUrl: '/assets/ads/scorefy_banner.png',
    layout: 'phone_right',
    headlineFont: 36,
  },
  {
    id: 'ufootball',
    brand: 'আমার মতো গালি শিখতে চাইলে',
    tagline: 'UFootball গেম খেলুন',
    bgTop: '#1e1b4b',
    bgBot: '#09090b',
    accent: '#f43f5e',
    textColor: '#ffffff',
    imageUrl: '/assets/ads/ufootball_bg.jpg',
    layout: 'bg_banner',
    headlineFont: 34,
  },
  {
    id: 'komol_cement',
    brand: 'আমি তুমি মিলে, দেশ ভাঙায় ১ নম্বর',
    tagline: 'কমল সিমেন্ট',
    bgTop: '#0b1730',
    bgBot: '#1e293b',
    accent: '#ef4444',
    textColor: '#fef08a',
    imageUrl: '/assets/ads/cement_cartoon.jpg',
    layout: 'cartoon_badge',
    cropTopRatio: 0.78, // Show cartoon face, afro & beard cleanly without jersey text
    headlineFont: 36,
  },
  {
    id: 'moonsilk_shampoo',
    brand: 'অনুজ্জ্বল করবো মন খুলে',
    tagline: 'মুনসিল্ক শ্যাম্পু',
    bgTop: '#2e2107',
    bgBot: '#181104',
    accent: '#facc15',
    textColor: '#fef9c3',
    imageUrl: '/assets/ads/shampoo_cartoon.jpg',
    layout: 'cartoon_badge',
    cropTopRatio: 1.0,
    headlineFont: 38,
  },
  {
    id: 'gopal_sweets',
    brand: 'গোপাল মিষ্টান্ন',
    tagline: 'খেয়ে দেখুন আর খাবেন না',
    bgTop: '#7f1d1d',
    bgBot: '#b45309',
    accent: '#fde047',
    textColor: '#ffffff',
    imageUrl: '/assets/ads/gopal_sweets.jpg',
    layout: 'cartoon_badge',
    cropTopRatio: 1.0,
    headlineFont: 44,
    taglineFont: 23,
  },
  {
    id: 'jhokjhoke_detergent',
    brand: 'ঝকঝকে ডিটারজেন্ট',
    tagline: 'এক ঘষাতেই পরিষ্কার জামা ময়লা!',
    bgTop: '#0369a1',
    bgBot: '#1e3a8a',
    accent: '#fef08a',
    textColor: '#ffffff',
    layout: 'vector_icon',
    iconKind: 'detergent',
    headlineFont: 39,
    taglineFont: 21,
  },
  {
    id: 'alo_coaching',
    brand: 'আলো কোচিং',
    tagline: 'শিক্ষার আলো নিভিয়ে দেই',
    bgTop: '#064e3b',
    bgBot: '#0f172a',
    accent: '#fbbf24',
    textColor: '#fef9c3',
    layout: 'vector_icon',
    iconKind: 'bulb',
    headlineFont: 46,
    taglineFont: 23,
  },
  {
    id: 'tara_mobile',
    brand: 'তারা মোবাইল',
    tagline: 'ফোন নষ্টের কারিগর',
    bgTop: '#4c1d95',
    bgBot: '#1e1b4b',
    accent: '#38bdf8',
    textColor: '#ffffff',
    layout: 'vector_icon',
    iconKind: 'cracked_phone',
    headlineFont: 46,
    taglineFont: 24,
  },
  {
    id: 'dhamrai_rathomela',
    brand: 'ধামরাই রথমেলা',
    tagline: 'ঐতিহ্যবাহী উৎসব • সবাইকে আমন্ত্রণ',
    bgTop: '#9d174d',
    bgBot: '#b45309',
    accent: '#fde047',
    textColor: '#ffffff',
    layout: 'vector_icon',
    iconKind: 'rath',
    headlineFont: 42,
    taglineFont: 20,
  },
];

function drawBillboardVectorIcon(
  ctx: CanvasRenderingContext2D,
  kind: 'detergent' | 'bulb' | 'cracked_phone' | 'rath',
  cx: number,
  cy: number,
  rad: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.clip();

  if (kind === 'detergent') {
    const bg = ctx.createRadialGradient(cx, cy - 16, 10, cx, cy, rad);
    bg.addColorStop(0, '#38bdf8');
    bg.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = bg;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    // Shirt silhouette with funny mud splash
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy - 42);
    ctx.lineTo(cx - 56, cy - 18);
    ctx.lineTo(cx - 42, cy + 4);
    ctx.lineTo(cx - 26, cy - 4);
    ctx.lineTo(cx - 26, cy + 46);
    ctx.lineTo(cx + 26, cy + 46);
    ctx.lineTo(cx + 26, cy - 4);
    ctx.lineTo(cx + 42, cy + 4);
    ctx.lineTo(cx + 56, cy - 18);
    ctx.lineTo(cx + 26, cy - 42);
    ctx.quadraticCurveTo(cx, cy - 26, cx - 26, cy - 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Big brown mud splats on clean shirt!
    ctx.fillStyle = '#78350f';
    for (const [ox, oy, rr] of [[-4, 10, 14], [12, 22, 10], [-14, 24, 9], [8, 2, 7]]) {
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Soap bubbles
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [bx, by, br] of [[-38, -42, 11], [34, -44, 13], [46, 26, 9], [-42, 34, 8]]) {
      ctx.beginPath();
      ctx.arc(cx + bx, cy + by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'bulb') {
    const bg = ctx.createRadialGradient(cx, cy, 8, cx, cy, rad);
    bg.addColorStop(0, '#334155');
    bg.addColorStop(1, '#020617');
    ctx.fillStyle = bg;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    // Dead/extinguished bulb
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy - 14, 34, Math.PI * 0.78, Math.PI * 2.22);
    ctx.lineTo(cx + 16, cy + 28);
    ctx.lineTo(cx - 16, cy + 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Base screw
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(cx - 15, cy + 28, 30, 18);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - 15, cy + 34, 30, 4);
    ctx.fillRect(cx - 15, cy + 41, 30, 4);

    // Dark smoke curl + red X slash
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx - 42, cy - 46);
    ctx.lineTo(cx + 42, cy + 34);
    ctx.stroke();
    ctx.fillStyle = 'rgba(203,213,225,0.45)';
    ctx.beginPath();
    ctx.arc(cx + 18, cy - 52, 11, 0, Math.PI * 2);
    ctx.arc(cx + 30, cy - 60, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'cracked_phone') {
    const bg = ctx.createRadialGradient(cx, cy, 8, cx, cy, rad);
    bg.addColorStop(0, '#7c3aed');
    bg.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = bg;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    // Smartphone body
    ctx.save();
    ctx.translate(cx - 6, cy + 2);
    ctx.rotate(-0.16);
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-28, -48, 56, 96, 10);
    ctx.fill();
    ctx.stroke();

    // Screen
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-22, -38, 44, 72);

    // Big white crack zigzag across screen
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, -36);
    ctx.lineTo(4, -12);
    ctx.lineTo(-10, 6);
    ctx.lineTo(14, 28);
    ctx.moveTo(4, -12);
    ctx.lineTo(20, -24);
    ctx.moveTo(-10, 6);
    ctx.lineTo(-22, 18);
    ctx.stroke();
    ctx.restore();

    // Cartoon red wrench beside phone
    ctx.save();
    ctx.translate(cx + 32, cy + 8);
    ctx.rotate(0.45);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-6, -34, 12, 68);
    ctx.beginPath();
    ctx.arc(0, -36, 14, 0.3, Math.PI * 1.9);
    ctx.fill();
    ctx.restore();
  } else {
    // Festive Dhamrai Rathamela dome & pennants
    const bg = ctx.createLinearGradient(cx, cy - rad, cx, cy + rad);
    bg.addColorStop(0, '#be185d');
    bg.addColorStop(1, '#d97706');
    ctx.fillStyle = bg;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    // Golden tiered chariot silhouette
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 3;
    ctx.fillRect(cx - 44, cy + 16, 88, 22);
    ctx.strokeRect(cx - 44, cy + 16, 88, 22);
    ctx.fillRect(cx - 32, cy - 8, 64, 24);
    ctx.strokeRect(cx - 32, cy - 8, 64, 24);
    ctx.fillRect(cx - 20, cy - 28, 40, 20);
    ctx.strokeRect(cx - 20, cy - 28, 40, 20);
    // Dome spire
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy - 28);
    ctx.lineTo(cx, cy - 58);
    ctx.lineTo(cx + 14, cy - 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Big chariot wheels
    for (const wx of [-26, 26]) {
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.arc(cx + wx, cy + 40, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx + wx, cy + 40, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Red flag on top
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 58);
    ctx.lineTo(cx + 22, cy - 50);
    ctx.lineTo(cx, cy - 42);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2,
): void {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = words[i];
      if (lines.length === maxLines - 1) {
        if (i < words.length - 1) {
          line = `${line} ${words.slice(i + 1).join(' ')}`;
        }
        break;
      }
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  const startY = y - ((lines.length - 1) * lineHeight) * 0.5;
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, x, startY + idx * lineHeight, maxWidth);
  });
}

export function createBillboardTexture(spec: BillboardSpec, maxAniso = 4): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  let loadedImg: HTMLImageElement | null = null;

  const paint = (withText: boolean) => {
    ctx.clearRect(0, 0, 512, 256);
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, spec.bgTop);
    grad.addColorStop(1, spec.bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    if (spec.layout === 'bg_banner') {
      if (loadedImg && loadedImg.naturalWidth > 0) {
        // Cover-fit image slightly dimmed behind bold text overlay
        const iw = loadedImg.naturalWidth;
        const ih = loadedImg.naturalHeight;
        const scale = Math.max(512 / iw, 256 / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        ctx.drawImage(loadedImg, (512 - dw) * 0.5, (256 - dh) * 0.5, dw, dh);
      }
      // Dark readability band across center/bottom
      const scrim = ctx.createLinearGradient(0, 0, 0, 256);
      scrim.addColorStop(0, 'rgba(9, 9, 11, 0.25)');
      scrim.addColorStop(0.45, 'rgba(9, 9, 11, 0.72)');
      scrim.addColorStop(1, 'rgba(9, 9, 11, 0.92)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, 512, 256);

      ctx.strokeStyle = spec.accent;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 502, 246);

      ctx.fillStyle = spec.accent;
      ctx.fillRect(96, 178, 320, 52);

      if (withText) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = spec.textColor;
        ctx.font = `700 ${spec.headlineFont ?? 34}px "Hind Siliguri", sans-serif`;
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        drawWrappedText(ctx, spec.brand, 256, 134, 464, 40, 2);
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 32px "Hind Siliguri", sans-serif';
        ctx.fillText(spec.tagline, 256, 205, 304);
      }
    } else if (spec.layout === 'phone_right') {
      // Decorative bright accent glow on left
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.beginPath();
      ctx.arc(140, 128, 150, 0, Math.PI * 2);
      ctx.fill();

      // Right-side rounded phone screen card showing Scorefy screenshot
      const px = 342;
      const py = 18;
      const pw = 148;
      const ph = 220;
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.roundRect(px - 6, py - 4, pw + 12, ph + 8, 16);
      ctx.fill();
      ctx.strokeStyle = spec.accent;
      ctx.lineWidth = 3;
      ctx.stroke();

      if (loadedImg && loadedImg.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 12);
        ctx.clip();
        const iw = loadedImg.naturalWidth;
        const srcH = Math.min(loadedImg.naturalHeight, iw * 1.48);
        ctx.drawImage(loadedImg, 0, 0, iw, srcH, px, py, pw, ph);
        ctx.restore();
      }

      ctx.strokeStyle = spec.accent;
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 504, 248);

      ctx.fillStyle = spec.accent;
      ctx.fillRect(20, 168, 304, 62);

      if (withText) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = spec.textColor;
        ctx.font = `700 ${spec.headlineFont ?? 36}px "Hind Siliguri", sans-serif`;
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 6;
        drawWrappedText(ctx, spec.brand, 172, 92, 294, 44, 2);
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#020617';
        ctx.font = '700 22px "Hind Siliguri", sans-serif';
        drawWrappedText(ctx, spec.tagline, 172, 199, 286, 26, 2);
      }
    } else {
      // cartoon_badge & vector_icon share the clean high-contrast side-by-side layout
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(290, 0);
      ctx.lineTo(220, 256);
      ctx.lineTo(0, 256);
      ctx.closePath();
      ctx.fill();

      const cx = 402;
      const cy = 128;
      const rad = 92;

      if (spec.layout === 'vector_icon' && spec.iconKind) {
        drawBillboardVectorIcon(ctx, spec.iconKind, cx, cy, rad);
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = spec.bgTop;
        ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
        if (loadedImg && loadedImg.naturalWidth > 0) {
          const iw = loadedImg.naturalWidth;
          const ih = loadedImg.naturalHeight * (spec.cropTopRatio ?? 1.0);
          const side = Math.min(iw, ih);
          const sx = (iw - side) * 0.5;
          const sy = Math.max(0, (ih - side) * 0.3);
          ctx.drawImage(loadedImg, sx, sy, side, side, cx - rad, cy - rad, rad * 2, rad * 2);
        }
        ctx.restore();
      }

      ctx.strokeStyle = spec.accent;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, rad + 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = spec.accent;
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 504, 248);

      // Brand/tagline accent bar at bottom-left
      ctx.fillStyle = spec.accent;
      ctx.fillRect(20, 174, 274, 56);

      if (withText) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = spec.textColor;
        ctx.font = `700 ${spec.headlineFont ?? 36}px "Hind Siliguri", sans-serif`;
        ctx.shadowColor = 'rgba(0,0,0,0.68)';
        ctx.shadowBlur = 7;
        ctx.shadowOffsetY = 2;
        drawWrappedText(ctx, spec.brand, 157, 94, 266, 44, 2);
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        ctx.fillStyle = spec.id === 'komol_cement' ? '#ffffff' : '#0f172a';
        ctx.font = `800 ${spec.taglineFont ?? 30}px "Hind Siliguri", sans-serif`;
        drawWrappedText(ctx, spec.tagline, 157, 203, 258, 26, 2);
      }
    }
  };

  paint(true);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  tex.needsUpdate = true;

  if (spec.imageUrl && typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImg = img;
      paint(true);
      tex.needsUpdate = true;
    };
    img.src = spec.imageUrl;
  }

  if (typeof document !== 'undefined' && 'fonts' in document) {
    if (!document.fonts.check('700 36px "Hind Siliguri"', spec.brand)) {
      void document.fonts
        .load('700 36px "Hind Siliguri"', spec.brand)
        .catch(() => undefined)
        .then(() => document.fonts.ready)
        .then(() => {
          paint(true);
          tex.needsUpdate = true;
        });
    }
  }
  return tex;
}

// 7c. Composite footpath street vendors: vegetable van, fuchka-chotpoti cart & jhalmuri stall with customers!
export function buildStreetVendorStall(kind: 'veg' | 'fuchka' | 'jhalmuri', seed: number): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 });

  // Van / cart wheels
  for (const wx of [-0.72, 0.72]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 6, 12), tireMat);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(wx, 0.3, 0);
    g.add(wheel);
  }

  // Cart platform & side rails
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 1.18), woodMat);
  deck.position.set(0, 0.66, 0);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.36, 0.95), metalMat);
  frame.position.set(0, 0.42, 0);
  g.add(deck, frame);

  // Corner umbrella/awning poles & canopy
  const canopyColor = kind === 'veg' ? 0x15803d : kind === 'fuchka' ? 0xdc2626 : 0xd97706;
  const canopyMat = new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.78 });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.12, 1.48), canopyMat);
  roof.position.set(0, 2.24, 0);
  roof.rotation.x = 0.09;
  g.add(roof);
  for (const [px, pz] of [[-0.95, -0.5], [0.95, -0.5], [-0.95, 0.5], [0.95, 0.5]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.62, 6), metalMat);
    pole.position.set(px, 1.45, pz);
    g.add(pole);
  }

  if (kind === 'veg') {
    // Colorful vegetable baskets (potato, tomato, brinjal, leafy greens, pumpkin)
    const basketColors = [0x16a34a, 0xdc2626, 0xfacc15, 0x6b21a8, 0xea580c];
    for (let i = 0; i < 5; i++) {
      const bx = -0.78 + i * 0.39;
      const basket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.15, 0.16, 8),
        new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.9 }),
      );
      basket.position.set(bx, 0.8, 0.14);
      const mound = new THREE.Mesh(
        new THREE.SphereGeometry(0.17, 7, 6),
        new THREE.MeshStandardMaterial({ color: basketColors[i], roughness: 0.76 }),
      );
      mound.scale.set(1, 0.65, 1);
      mound.position.set(bx, 0.92, 0.14);
      g.add(basket, mound);
    }
  } else if (kind === 'fuchka') {
    // Glass fuchka box + steel chotpoti pot + tamarind jar!
    const glassBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.42, 0.52),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.25, transparent: true, opacity: 0.8 }),
    );
    glassBox.position.set(-0.42, 0.94, 0.08);
    const steelPot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.24, 0.32, 10),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.82, roughness: 0.22 }),
    );
    steelPot.position.set(0.5, 0.88, 0.08);
    const tokJar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.28, 8),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.4 }),
    );
    tokJar.position.set(0.14, 0.87, 0.24);
    g.add(glassBox, steelPot, tokJar);
  } else {
    // Jhalmuri tin canister + spice jars + paper cone tray
    const tin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.44, 10),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.28 }),
    );
    tin.position.set(-0.42, 0.95, 0.04);
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.12, 0.56),
      new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.65 }),
    );
    tray.position.set(0.45, 0.79, 0.06);
    for (let j = 0; j < 3; j++) {
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.22, 8),
        new THREE.MeshStandardMaterial({ color: [0xef4444, 0x16a34a, 0xf59e0b][j], roughness: 0.45 }),
      );
      jar.position.set(0.24 + j * 0.21, 0.95, 0.06);
      g.add(jar);
    }
    g.add(tin, tray);
  }

  // Front-only small shop tag facing road (+Z) with plain dark back
  const label = kind === 'veg' ? 'তাজা সবজি' : kind === 'fuchka' ? 'ফুচকা-চটপটি' : 'ঝালমুড়ি';
  const tagBg = kind === 'veg' ? '#15803d' : kind === 'fuchka' ? '#b91c1c' : '#b45309';
  const tagTex = createTownSignTexture(label, tagBg, '#fef08a');
  const tagBack = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.42, 0.05), metalMat);
  tagBack.position.set(0, 2.08, 0.72);
  const tagFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.66, 0.38),
    new THREE.MeshBasicMaterial({ map: tagTex, side: THREE.FrontSide }),
  );
  tagFace.position.set(0, 2.08, 0.75);
  g.add(tagBack, tagFace);

  // Vendor standing behind the cart (-Z)
  const vendor = buildWalkingPedestrian(seed + 13, 'lungi_man');
  vendor.group.position.set(0, 0.04, -0.88);
  vendor.group.rotation.y = 0;
  g.add(vendor.group);

  // 1-2 customers standing in front (+Z) facing the cart!
  const custCount = seed % 2 === 0 ? 2 : 1;
  for (let c = 0; c < custCount; c++) {
    const cust = buildWalkingPedestrian(seed * 3 + c + 5);
    cust.group.position.set(custCount === 1 ? 0.12 : c === 0 ? -0.45 : 0.48, 0.04, 1.02 + (c % 2) * 0.14);
    cust.group.rotation.y = Math.PI + (c === 0 ? 0.14 : -0.14);
    g.add(cust.group);
  }

  return g;
}

// 8. Intersection directional signboard texture using real TOWN_ROADS names & arrows
export function createDirectionBoardTexture(
  rows: Array<{ arrow: string; roadName: string }>,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 224);
  const paint = (withText: boolean) => {
    ctx.fillStyle = '#065f46';
    ctx.fillRect(0, 0, 512, 224);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 208);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(20, 112);
    ctx.lineTo(492, 112);
    ctx.stroke();

    if (withText) {
      rows.slice(0, 2).forEach((row, idx) => {
        const cy = idx === 0 ? 60 : 164;
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 52px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(row.arrow, 26, cy);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 42px "Hind Siliguri", sans-serif';
        ctx.fillText(row.roadName, 84, cy, 404);
      });
    }
  };
  paint(false);
  const tex = finalize(c);
  const sample = rows.map((r) => r.roadName).join(' ') || 'কলেজ রোড';
  if (typeof document !== 'undefined' && 'fonts' in document) {
    if (document.fonts.check('700 30px "Hind Siliguri"', sample)) {
      paint(true);
      tex.needsUpdate = true;
    } else {
      void document.fonts
        .load('700 30px "Hind Siliguri"', sample)
        .catch(() => undefined)
        .then(() => document.fonts.ready)
        .then(() => {
          paint(true);
          tex.needsUpdate = true;
        });
    }
  } else {
    paint(true);
    tex.needsUpdate = true;
  }
  return tex;
}

// 9. Warning & place signboard textures ("সামনে মোড়", "সামনে স্কুল", "মসজিদ", "বাজার", "হাসপাতাল")
export type RoadAlertSignKind = 'turn' | 'school' | 'mosque' | 'market' | 'hospital';
const alertSignCache = new Map<RoadAlertSignKind, THREE.CanvasTexture>();
export function createRoadAlertSignTexture(kind: RoadAlertSignKind): THREE.CanvasTexture {
  const hit = alertSignCache.get(kind);
  if (hit) return hit;

  const cfg: Record<RoadAlertSignKind, { label: string; bg: string; border: string; fg: string; badge: string }> = {
    turn: { label: 'সামনে মোড়', bg: '#facc15', border: '#111827', fg: '#111827', badge: '↪' },
    school: { label: 'সামনে স্কুল', bg: '#1d4ed8', border: '#ffffff', fg: '#fef08a', badge: '🏫' },
    mosque: { label: 'মসজিদ', bg: '#15803d', border: '#ffffff', fg: '#fef08a', badge: '☪' },
    market: { label: 'বাজার', bg: '#c2410c', border: '#ffffff', fg: '#ffffff', badge: '★' },
    hospital: { label: 'হাসপাতাল', bg: '#dc2626', border: '#ffffff', fg: '#ffffff', badge: '+' },
  };
  const spec = cfg[kind];
  const [c, ctx] = makeCanvas(256, 200);
  const paint = (withText: boolean) => {
    ctx.fillStyle = spec.bg;
    ctx.fillRect(0, 0, 256, 200);
    ctx.strokeStyle = spec.border;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 184);
    if (withText) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = spec.fg;
      ctx.font = 'bold 62px "Hind Siliguri", sans-serif';
      ctx.fillText(spec.badge, 128, 66);
      ctx.font = '700 46px "Hind Siliguri", sans-serif';
      ctx.fillText(spec.label, 128, 142, 222);
    }
  };
  paint(false);
  const tex = finalize(c);
  if (typeof document !== 'undefined' && 'fonts' in document) {
    if (document.fonts.check('700 38px "Hind Siliguri"', spec.label)) {
      paint(true);
      tex.needsUpdate = true;
    } else {
      void document.fonts
        .load('700 38px "Hind Siliguri"', spec.label)
        .catch(() => undefined)
        .then(() => document.fonts.ready)
        .then(() => {
          paint(true);
          tex.needsUpdate = true;
        });
    }
  } else {
    paint(true);
    tex.needsUpdate = true;
  }
  alertSignCache.set(kind, tex);
  return tex;
}

// 10. Yellow & black speed breaker stripe texture
let speedBreakerTexCache: THREE.CanvasTexture | null = null;
export function createSpeedBreakerTexture(): THREE.CanvasTexture {
  if (speedBreakerTexCache) return speedBreakerTexCache;
  const [c, ctx] = makeCanvas(512, 64);
  const stripes = 12;
  const w = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#111827';
    ctx.fillRect(i * w, 0, w, 64);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 54, 512, 10);
  speedBreakerTexCache = finalize(c);
  return speedBreakerTexCache;
}

// 11. Broken open manhole with leafy tree branches sticking up as a warning!
export function buildBrokenManhole(): THREE.Group {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 1.05, 14),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.95, side: THREE.DoubleSide }),
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.03;
  g.add(rim);

  const hole = new THREE.Mesh(
    new THREE.CircleGeometry(0.7, 14),
    new THREE.MeshBasicMaterial({ color: 0x05070a, side: THREE.DoubleSide }),
  );
  hole.rotation.x = -Math.PI / 2;
  hole.position.y = 0.04;
  g.add(hole);

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });

  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 1.75, 5), barkMat);
  b1.position.set(0.05, 0.82, 0.04);
  b1.rotation.set(0.18, 0.3, -0.22);
  g.add(b1);

  const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.045, 1.35, 5), barkMat);
  b2.position.set(-0.12, 0.65, -0.06);
  b2.rotation.set(-0.24, 0.1, 0.28);
  g.add(b2);

  for (const [lx, ly, lz, s] of [
    [0.24, 1.56, 0.16, 0.28],
    [0.08, 1.7, 0.08, 0.24],
    [-0.28, 1.24, -0.2, 0.22],
  ]) {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), leafMat);
    leaf.position.set(lx, ly, lz);
    g.add(leaf);
  }
  return g;
}
