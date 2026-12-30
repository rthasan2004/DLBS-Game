import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadGlbWithProgress } from './glbProgress';
import {
  INTERIOR_THEME_OPTIONS,
  STEERING_COVER_OPTIONS,
  WHEEL_COLOR_OPTIONS,
  getUniformPalette,
} from './data';
import {
  createBuildingFacadeTexture,
  createBusTextureSet,
  createContactShadowTexture,
  createSignTexture,
} from './textures';
import type {
  BusCompanyId,
  InteriorThemeId,
  LandmarkDef,
  PumpDef,
  SteeringCoverId,
  UniformType,
  VehicleKind,
  WashDef,
  WheelColorId,
} from './types';

export interface BusMeshRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontDoor: THREE.Object3D | null;
  steeringWheel: THREE.Object3D | null;
  brakeLights: THREE.MeshStandardMaterial[];
  leftIndicators: THREE.MeshStandardMaterial[];
  rightIndicators: THREE.MeshStandardMaterial[];
  headlightMats: THREE.MeshStandardMaterial[];
  spotLights: THREE.SpotLight[];
  headlightBeamMats: THREE.MeshBasicMaterial[];
  headlightBeams: THREE.Object3D[];
  bodyMaterials: THREE.MeshStandardMaterial[];
  sideMesh: THREE.Mesh;
  frontMesh: THREE.Mesh;
  rearMesh: THREE.Mesh;
  roofMesh: THREE.Mesh;
  wipers: THREE.Object3D[];
  damageOverlay: THREE.Mesh;
  frontWheelSteerPivots?: THREE.Object3D[];
  seatedPassengersGroup?: THREE.Group;
  driverGroup?: THREE.Group;
  driverArmsPivot?: THREE.Group;
  seatYOffset?: number;
  cockpitCamOffset?: { y: number; z: number };
  isCustomGlb?: boolean;
}

export interface PassengerAnimRefs {
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  phase: number;
}

const shadowTexCache: { tex: THREE.CanvasTexture | null } = { tex: null };
function getShadowTex(): THREE.CanvasTexture {
  if (!shadowTexCache.tex) shadowTexCache.tex = createContactShadowTexture();
  return shadowTexCache.tex;
}

const headlightGlowCache: { tex: THREE.CanvasTexture | null } = { tex: null };
function getHeadlightGlowTex(): THREE.CanvasTexture {
  if (headlightGlowCache.tex) return headlightGlowCache.tex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 495, 8, 128, 280, 320);
  grad.addColorStop(0, 'rgba(255, 250, 210, 0.92)');
  grad.addColorStop(0.28, 'rgba(255, 240, 175, 0.55)');
  grad.addColorStop(0.65, 'rgba(255, 232, 150, 0.16)');
  grad.addColorStop(1, 'rgba(255, 230, 140, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(96, 512);
  ctx.lineTo(160, 512);
  ctx.lineTo(256, 0);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  headlightGlowCache.tex = tex;
  return tex;
}

const faceTexCache = new Map<string, THREE.CanvasTexture>();
function getFaceTexture(skinHex: string, hasBeard: boolean, isFemale: boolean): THREE.CanvasTexture {
  const key = `${skinHex}_${hasBeard ? 1 : 0}_${isFemale ? 1 : 0}`;
  const existing = faceTexCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 128, 128);

  // Soft facial shading
  const shade = ctx.createRadialGradient(64, 58, 14, 64, 64, 62);
  shade.addColorStop(0, 'rgba(255,235,215,0.12)');
  shade.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle natural eyebrows
  ctx.strokeStyle = '#1c1613';
  ctx.lineWidth = isFemale ? 2.4 : 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(39, 50);
  ctx.quadraticCurveTo(47, 47, 55, 50);
  ctx.moveTo(73, 50);
  ctx.quadraticCurveTo(81, 47, 89, 50);
  ctx.stroke();

  // Natural dark South Asian eyes (smaller, subtle whites — never cartoonish!)
  for (const ex of [47, 81]) {
    ctx.fillStyle = '#edeae4';
    ctx.beginPath();
    ctx.ellipse(ex, 58, 5.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1310';
    ctx.beginPath();
    ctx.arc(ex, 58, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle nose bridge & nostril shadow
  ctx.strokeStyle = 'rgba(42,24,14,0.34)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(64, 57);
  ctx.lineTo(62.5, 73);
  ctx.lineTo(68, 74.5);
  ctx.stroke();

  // Natural muted lips
  ctx.strokeStyle = isFemale ? '#7a343b' : '#57332b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(54, 87);
  ctx.quadraticCurveTo(64, 90.5, 74, 87);
  ctx.stroke();

  // Mustache / beard for traditional Bengali men & madrasa elders
  if (hasBeard) {
    ctx.fillStyle = '#1f1a17';
    ctx.beginPath();
    ctx.arc(64, 99, 17, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.fill();
    ctx.fillRect(49, 82, 30, 5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  faceTexCache.set(key, tex);
  return tex;
}

function makeWheel(radius: number, width: number, rimColor = '#cbd5e1'): THREE.Group {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.9, metalness: 0.05 });
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  g.add(tire);

  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.28, metalness: 0.8 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.04, 12), rimMat);
  rim.rotation.z = Math.PI / 2;
  g.add(rim);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.08, 8),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.65 }),
  );
  hub.rotation.z = Math.PI / 2;
  g.add(hub);
  return g;
}

function resolveWheelRimHex(wheelColor?: WheelColorId, wheelCoverUpgrade?: 1 | 2): string {
  if (wheelColor) {
    const found = WHEEL_COLOR_OPTIONS.find((w) => w.id === wheelColor);
    if (found) return found.hex;
  }
  return wheelCoverUpgrade === 2 ? '#f1f5f9' : '#94a3b8';
}

function resolveInteriorColors(theme?: InteriorThemeId): { dashHex: number; seatHex: number } {
  const found = INTERIOR_THEME_OPTIONS.find((t) => t.id === theme) || INTERIOR_THEME_OPTIONS[0];
  return { dashHex: found.dashHex, seatHex: found.seatHex };
}

function resolveSteerHex(cover?: SteeringCoverId): number {
  const found = STEERING_COVER_OPTIONS.find((s) => s.id === cover) || STEERING_COVER_OPTIONS[0];
  return found.hex;
}

function buildSeatedDriver(
  seatHex: number,
  wheelY: number,
  wheelZ: number,
  seatX = -0.68,
  includeSeat = true,
): { seatGroup: THREE.Group; driverGroup: THREE.Group; armsPivot: THREE.Group } {
  const seatGroup = new THREE.Group();
  const seatZ = wheelZ - 0.52;
  const cushionY = wheelY - 0.52;

  if (includeSeat) {
    const seatMat = new THREE.MeshStandardMaterial({ color: seatHex, roughness: 0.72, metalness: 0.08 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.42, 8), darkMat);
    pedestal.position.set(seatX, cushionY - 0.22, seatZ);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.46), seatMat);
    cushion.position.set(seatX, cushionY, seatZ);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.64, 0.11), seatMat);
    backrest.position.set(seatX, cushionY + 0.34, seatZ - 0.2);
    backrest.rotation.x = -0.08;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.09), darkMat);
    headrest.position.set(seatX, cushionY + 0.74, seatZ - 0.24);
    seatGroup.add(pedestal, cushion, backrest, headrest);
  }

  // Seated Bangladeshi D.LINK Bus Driver holding the steering wheel!
  const driverGroup = new THREE.Group();
  const geos = getPaxGeos();
  const skinMat = getPaxMat('#9a6946', 0.88);
  const faceMat = getPaxFaceMat('#9a6946', false, false);
  const shirtMat = getPaxMat(0x0284c7, 0.86);
  const pantMat = getPaxMat(0x0f172a, 0.9);
  const shoeMat = getPaxMat(0x1c1917, 0.78);
  const hairMat = getPaxMat(0x181412, 0.94);

  for (const sx of [-0.095, 0.095]) {
    const legPivot = new THREE.Group();
    legPivot.position.set(sx, 0.86, 0);
    legPivot.rotation.x = -Math.PI * 0.44;
    const thigh = new THREE.Mesh(geos.leg, pantMat);
    thigh.position.y = -0.39;
    const shoe = new THREE.Mesh(geos.shoe, shoeMat);
    shoe.scale.set(0.88, 0.52, 1.58);
    shoe.position.set(0, -0.8, 0.045);
    legPivot.add(thigh, shoe);
    driverGroup.add(legPivot);
  }

  const torso = new THREE.Mesh(geos.torso, shirtMat);
  torso.scale.set(1.12, 1.0, 0.72);
  torso.position.y = 1.12;
  driverGroup.add(torso);

  const neck = new THREE.Mesh(geos.neck, skinMat);
  neck.position.y = 1.43;
  driverGroup.add(neck);

  // Arms pivot at shoulder level reaching cleanly forward onto the steering wheel!
  const armsPivot = new THREE.Group();
  armsPivot.position.set(0, 1.32, 0.04);
  for (const sx of [-0.22, 0.22]) {
    const arm = new THREE.Mesh(geos.arm, shirtMat);
    arm.position.set(sx, -0.1, 0.22);
    arm.rotation.x = -1.25;
    arm.rotation.z = sx > 0 ? 0.16 : -0.16;
    const hand = new THREE.Mesh(geos.hand, skinMat);
    hand.position.set(sx * 0.92, -0.18, 0.43);
    armsPivot.add(arm, hand);
  }
  driverGroup.add(armsPivot);

  const head = new THREE.Mesh(geos.head, skinMat);
  head.scale.set(0.94, 1.06, 0.98);
  head.position.y = 1.59;
  const face = new THREE.Mesh(geos.face, faceMat);
  face.scale.set(0.9, 1.02, 1.0);
  face.position.set(0, 1.585, 0.106);
  const hair = new THREE.Mesh(geos.hair, hairMat);
  hair.scale.set(0.96, 1.06, 0.98);
  hair.position.set(0, 1.615, -0.012);
  driverGroup.add(face, head, hair);

  driverGroup.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.renderOrder = 1;
    }
  });

  driverGroup.scale.setScalar(0.88);
  driverGroup.position.set(seatX, cushionY - 0.64, seatZ);
  return { seatGroup, driverGroup, armsPivot };
}

export function buildBusModel(
  company: BusCompanyId,
  maxAniso: number,
  options?: {
    customName?: string;
    plateText?: string;
    mudLevel?: number;
    bumperUpgrade?: 1 | 2;
    wheelCoverUpgrade?: 1 | 2;
    wheelColor?: WheelColorId;
    interiorTheme?: InteriorThemeId;
    steeringCover?: SteeringCoverId;
    stickerPack?: 'classic' | 'royal' | 'sport';
    tier?: 1 | 2 | 3 | 4;
    isPlayer?: boolean;
    remoteLabel?: string;
  },
): BusMeshRig {
  const group = new THREE.Group();
  const tex = createBusTextureSet(company, maxAniso, options);

  const W = 2.52;
  const H = 3.05;
  const L = 10.6;
  const chassisY = 0.64;

  const sideMat = new THREE.MeshStandardMaterial({ map: tex.side, roughness: 0.42, metalness: 0.16 });
  const frontMat = new THREE.MeshStandardMaterial({ map: tex.front, roughness: 0.4, metalness: 0.18 });
  const rearMat = new THREE.MeshStandardMaterial({ map: tex.rear, roughness: 0.42, metalness: 0.16 });
  const roofMat = new THREE.MeshStandardMaterial({ color: tex.roofColor, roughness: 0.5, metalness: 0.12 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.55, metalness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: options?.bumperUpgrade === 2 ? 0xe5e7eb : 0x1e293b,
    roughness: options?.bumperUpgrade === 2 ? 0.22 : 0.65,
    metalness: options?.bumperUpgrade === 2 ? 0.88 : 0.35,
  });

  // Main chassis underbody
  const underbody = new THREE.Mesh(new THREE.BoxGeometry(W - 0.16, 0.36, L - 0.3), darkMetal);
  underbody.position.set(0, chassisY + 0.16, 0);
  underbody.castShadow = true;
  group.add(underbody);

  // Main body shell (+Z forward)
  const bodyGeo = new THREE.BoxGeometry(W, H, L);
  const bodyMaterials = [sideMat, sideMat, roofMat, darkMetal, frontMat, rearMat];
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMaterials);
  bodyMesh.position.set(0, chassisY + H * 0.5, 0);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Sculpted rounded side pillars & continuous smooth beveled corner rails
  const cornerGeo = new THREE.CylinderGeometry(0.18, 0.18, H - 0.04, 12);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const c = new THREE.Mesh(cornerGeo, roofMat);
      c.position.set(sx * (W * 0.5 - 0.08), chassisY + H * 0.5, sz * (L * 0.5 - 0.08));
      group.add(c);
    }
  }

  // Clean flat Hino coach roof with Tier-specific AC pods & luxury spoilers
  const tier = options?.tier ?? 1;
  const roofPodColor = tier === 4 ? 0xfef08a : tier === 3 ? 0x0f172a : 0xe2e8f0;
  const roofMesh = new THREE.Mesh(
    new THREE.BoxGeometry(tier >= 3 ? 1.78 : 1.62, tier >= 3 ? 0.28 : 0.22, L - 4.2),
    new THREE.MeshStandardMaterial({ color: roofPodColor, roughness: 0.32, metalness: tier >= 3 ? 0.45 : 0.28 }),
  );
  roofMesh.position.set(0, chassisY + H + 0.12, -0.35);
  roofMesh.castShadow = true;
  group.add(roofMesh);

  if (tier >= 2) {
    // Chrome side trim molding strips along coach body
    const chromeStripMat = new THREE.MeshStandardMaterial({
      color: tier === 4 ? 0xfacc15 : 0xe2e8f0,
      roughness: 0.18,
      metalness: 0.88,
    });
    for (const sx of [-1, 1]) {
      const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, L - 0.5), chromeStripMat);
      sideRail.position.set(sx * (W * 0.5 + 0.01), chassisY + 0.55, 0);
      group.add(sideRail);
    }
  }
  if (tier >= 4) {
    // Royal Flagship aerodynamic rear wing + cyan/gold LED roof light bar
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.12, 0.14, 0.58),
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.25, metalness: 0.6 }),
    );
    wing.position.set(0, chassisY + H + 0.34, -L * 0.5 + 0.45);
    group.add(wing);
    const ledBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.08, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xfacc15, emissiveIntensity: 1.6 }),
    );
    ledBar.position.set(0, chassisY + H + 0.18, L * 0.5 - 0.25);
    group.add(ledBar);
  }

  // Subtle front flat brow strip above windshield
  const brow = new THREE.Mesh(new THREE.BoxGeometry(W + 0.02, 0.12, 0.28), roofMat);
  brow.position.set(0, chassisY + H - 0.02, L * 0.5 - 0.08);
  group.add(brow);

  for (const hz of [-3.3, 0.3, 3.1]) {
    const hatch = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.08, 0.66),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.18 }),
    );
    hatch.position.set(0, chassisY + H + 0.05, hz);
    group.add(hatch);
  }

  // Curved wheel-arch flares so wheels sit cleanly tucked into rounded arches
  const archMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.22 });
  for (const sx of [-1, 1]) {
    for (const wz of [3.15, -2.55]) {
      const flare = new THREE.Mesh(
        new THREE.TorusGeometry(0.6, 0.09, 8, 16, Math.PI),
        archMat,
      );
      flare.rotation.y = Math.PI / 2;
      flare.position.set(sx * (W * 0.5 - 0.02), 0.54, wz);
      group.add(flare);
    }
  }

  // Wraparound beveled front & rear steel bumpers (upgradable chrome bull-bar!)
  const makeBumper = (zPos: number, depth: number) => {
    const bShape = new THREE.Shape();
    bShape.moveTo(-W * 0.5, -0.14);
    bShape.lineTo(W * 0.5, -0.14);
    bShape.quadraticCurveTo(W * 0.5 + 0.1, 0, W * 0.5, 0.14);
    bShape.lineTo(-W * 0.5, 0.14);
    bShape.quadraticCurveTo(-W * 0.5 - 0.1, 0, -W * 0.5, -0.14);
    const geo = new THREE.ExtrudeGeometry(bShape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    geo.center();
    const m = new THREE.Mesh(geo, trimMat);
    m.position.set(0, chassisY + 0.18, zPos);
    return m;
  };
  group.add(makeBumper(L * 0.5 + 0.09, 0.26));
  if (options?.bumperUpgrade === 2) {
    const bullBar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, W - 0.45, 10), trimMat);
    bullBar.rotation.z = Math.PI / 2;
    bullBar.position.set(0, chassisY + 0.6, L * 0.5 + 0.26);
    group.add(bullBar);
    for (const sx of [-0.65, 0.65]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.48, 8), trimMat);
      post.position.set(sx, chassisY + 0.38, L * 0.5 + 0.25);
      group.add(post);
    }
  }
  group.add(makeBumper(-L * 0.5 - 0.06, 0.2));

  // Twin curved BD wing mirrors
  const mirrorArmColor = company === 'rajdhani' || company === 'sb_link' ? 0xe11d48 : company === 'dlink' ? 0x059669 : 0x1e293b;
  const mirrorPodColor = company === 'rajdhani' || company === 'sb_link' || company === 'dlink' ? 0xf97316 : 0x1e293b;
  const armMat = new THREE.MeshStandardMaterial({ color: mirrorArmColor, roughness: 0.38, metalness: 0.25 });
  const podMat = new THREE.MeshStandardMaterial({ color: mirrorPodColor, roughness: 0.35, metalness: 0.2 });

  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.5, 8), armMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(s * (W * 0.5 + 0.2), chassisY + H - 0.42, L * 0.5 + 0.18);
    group.add(arm);
    const armForward = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.52, 8), armMat);
    armForward.rotation.x = Math.PI / 2;
    armForward.position.set(s * (W * 0.5 + 0.39), chassisY + H - 0.42, L * 0.5 + 0.38);
    group.add(armForward);
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.34, 6, 10), podMat);
    pod.position.set(s * (W * 0.5 + 0.4), chassisY + H - 0.72, L * 0.5 + 0.6);
    pod.castShadow = true;
    group.add(pod);
  }

  // Headlights + Real Spreading SpotLights + Volumetric Cones + Bright Road Glow Pool!
  const headlightMats: THREE.MeshStandardMaterial[] = [];
  const spotLights: THREE.SpotLight[] = [];
  const headlightBeamMats: THREE.MeshBasicMaterial[] = [];
  const headlightBeams: THREE.Object3D[] = [];
  const glowTex = options?.isPlayer ? getHeadlightGlowTex() : null;

  for (const s of [-1, 1]) {
    const hm = new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xfff2b2,
      emissiveIntensity: options?.isPlayer ? 0.6 : 0.3,
      roughness: 0.1,
      metalness: 0.2,
    });
    headlightMats.push(hm);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), hm);
    hl.scale.set(1.25, 0.58, 0.35);
    hl.position.set(s * 0.86, chassisY + 0.58, L * 0.5 + 0.05);
    group.add(hl);

    if (options?.isPlayer) {
      const sp = new THREE.SpotLight(0xfff1c4, 0, 120, Math.PI * 0.32, 0.55, 1.0);
      sp.position.set(s * 0.86, chassisY + 0.72, L * 0.5 + 0.22);
      sp.target.position.set(s * 0.5, 0, L * 0.5 + 32);
      group.add(sp);
      group.add(sp.target);
      spotLights.push(sp);

      // Soft volumetric light beam cone spreading forward from headlight lens
      const coneGeo = new THREE.ConeGeometry(4.2, 26, 16, 1, true);
      coneGeo.translate(0, -13, 0);
      coneGeo.rotateX(Math.PI / 2 - 0.06);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xfff3c4,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(s * 0.86, chassisY + 0.58, L * 0.5 + 0.18);
      cone.visible = false;
      group.add(cone);
      headlightBeamMats.push(coneMat);
      headlightBeams.push(cone);
    }
  }

  if (options?.isPlayer && glowTex) {
    // Wide bright ground light-pool projected onto asphalt ahead of the bus
    const poolMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(18, 42), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.16, L * 0.5 + 21.5);
    pool.visible = false;
    group.add(pool);
    headlightBeamMats.push(poolMat);
    headlightBeams.push(pool);
  }

  // Brake lights & Blinking Indicators
  const brakeLights: THREE.MeshStandardMaterial[] = [];
  const leftIndicators: THREE.MeshStandardMaterial[] = [];
  const rightIndicators: THREE.MeshStandardMaterial[] = [];

  for (const s of [-1, 1]) {
    const bm = new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xef4444, emissiveIntensity: 0.25, roughness: 0.25 });
    brakeLights.push(bm);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.24, 0.08), bm);
    tl.position.set(s * 0.92, chassisY + 0.72, -L * 0.5 - 0.04);
    group.add(tl);

    const im = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0.0, roughness: 0.25 });
    if (s === 1) leftIndicators.push(im);
    else rightIndicators.push(im);

    const indF = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.09), im);
    indF.position.set(s * 1.12, chassisY + 0.62, L * 0.5 + 0.05);
    group.add(indF);
    const indR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.09), im);
    indR.position.set(s * 1.12, chassisY + 0.98, -L * 0.5 - 0.04);
    group.add(indR);
  }

  // Wipers (twin front windshield wiper blades)
  const wipers: THREE.Object3D[] = [];
  for (const wx of [-0.52, 0.48]) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, chassisY + 1.24, L * 0.5 + 0.06);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.86, 0.045), darkMetal);
    blade.position.y = 0.4;
    pivot.add(blade);
    group.add(pivot);
    wipers.push(pivot);
  }

  // Rotating Wheels (respecting chosen rim color!)
  const rimHex = resolveWheelRimHex(options?.wheelColor, options?.wheelCoverUpgrade);
  const wheelPositions: Array<[number, number]> = [
    [-W * 0.49, 2.85],
    [W * 0.49, 2.85],
    [-W * 0.49, -2.55],
    [W * 0.49, -2.55],
  ];
  const wheels: THREE.Object3D[] = [];
  for (const [wx, wz] of wheelPositions) {
    const wh = makeWheel(0.54, 0.34, rimHex);
    wh.position.set(wx, 0.54, wz);
    group.add(wh);
    wheels.push(wh);
  }

  // Openable passenger door (+X true LEFT kerb side!) & Right-hand-drive steering (-X true RIGHT!)
  let frontDoor: THREE.Object3D | null = null;
  let steeringWheel: THREE.Object3D | null = null;
  let driverGroup: THREE.Group | undefined;
  let driverArmsPivot: THREE.Group | undefined;

  if (options?.isPlayer) {
    const doorPivot = new THREE.Group();
    doorPivot.position.set(W * 0.5 + 0.02, chassisY + 0.1, L * 0.5 - 1.25);
    const doorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 2.15, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.4, metalness: 0.2 }),
    );
    doorLeaf.position.set(0, 1.08, 0.5);
    doorPivot.add(doorLeaf);
    group.add(doorPivot);
    frontDoor = doorPivot;

    const { dashHex, seatHex } = resolveInteriorColors(options?.interiorTheme);
    const dashMat = new THREE.MeshStandardMaterial({ color: dashHex, roughness: 0.68, metalness: 0.14 });
    // Full curved driver cockpit dashboard across bus nose
    const dash = new THREE.Mesh(new THREE.BoxGeometry(W - 0.16, 0.56, 0.88), dashMat);
    dash.position.set(0, chassisY + 1.02, L * 0.5 - 0.58);
    group.add(dash);
    const dashLip = new THREE.Mesh(new THREE.BoxGeometry(W - 0.18, 0.1, 0.96), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 }));
    dashLip.position.set(0, chassisY + 1.32, L * 0.5 - 0.56);
    group.add(dashLip);

    // Raised instrument cluster hood on RIGHT side (RHD driver seat at x = -0.68)
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.36), new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.45 }));
    hood.position.set(-0.68, chassisY + 1.44, L * 0.5 - 0.68);
    hood.rotation.x = 0.22;
    group.add(hood);

    // Glowing Speedometer & RPM gauges facing driver (-Z)
    for (const [gx, col] of [[-0.5, 0x22d3ee], [-0.84, 0xfacc15]] as Array<[number, number]>) {
      const dial = new THREE.Mesh(
        new THREE.CircleGeometry(0.105, 16),
        new THREE.MeshBasicMaterial({ color: col }),
      );
      dial.position.set(gx, chassisY + 1.42, L * 0.5 - 0.87);
      dial.rotation.y = Math.PI;
      group.add(dial);
    }

    // Center console switches + tall Hino gear lever beside driver
    const gearStick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.62, 6), darkMetal);
    gearStick.position.set(-0.18, chassisY + 0.92, L * 0.5 - 1.15);
    gearStick.rotation.x = -0.18;
    group.add(gearStick);
    const gearKnob = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 }));
    gearKnob.position.set(-0.18, chassisY + 1.24, L * 0.5 - 1.21);
    group.add(gearKnob);

    // Driver seat back, A-pillars, overhead sun visor & interior mirror
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    for (const sx of [-1, 1]) {
      const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, H - 0.9, 0.14), pillarMat);
      aPillar.position.set(sx * (W * 0.5 - 0.08), chassisY + 1.95, L * 0.5 - 0.16);
      group.add(aPillar);
    }
    const sunVisor = new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.18, 0.34), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 }));
    sunVisor.position.set(0, chassisY + H - 0.25, L * 0.5 - 0.3);
    sunVisor.rotation.x = 0.25;
    group.add(sunVisor);
    const innerMirror = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.04), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.1, metalness: 0.9 }));
    innerMirror.position.set(-0.12, chassisY + H - 0.44, L * 0.5 - 0.42);
    group.add(innerMirror);

    // Steering column & customizable steering wheel
    const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.5, 8), darkMetal);
    colShaft.position.set(-0.68, chassisY + 1.32, L * 0.5 - 0.92);
    colShaft.rotation.x = -0.95;
    group.add(colShaft);

    const steerColor = resolveSteerHex(options?.steeringCover);
    const swGroup = new THREE.Group();
    swGroup.position.set(-0.68, chassisY + 1.48, L * 0.5 - 1.12);
    swGroup.rotation.x = 0.58;
    const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.036, 10, 22), new THREE.MeshStandardMaterial({ color: steerColor, roughness: 0.45 }));
    swGroup.add(swRim);
    const swSpokeH = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.055, 0.04), darkMetal);
    swGroup.add(swSpokeH);
    const swSpokeV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.04), darkMetal);
    swSpokeV.position.y = -0.14;
    swGroup.add(swSpokeV);
    const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));
    swHub.rotation.x = Math.PI / 2;
    swGroup.add(swHub);
    group.add(swGroup);
    steeringWheel = swGroup;

    // Driver captain seat + seated driver holding the steering wheel
    const driverRig = buildSeatedDriver(seatHex, chassisY + 1.48, L * 0.5 - 1.12);
    group.add(driverRig.seatGroup, driverRig.driverGroup);
    driverGroup = driverRig.driverGroup;
    driverArmsPivot = driverRig.armsPivot;
  }

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 1.4, L + 1.8),
    new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, depthWrite: false, opacity: 0.68 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  group.add(shadow);

  // Damage dent overlay
  const damageOverlay = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.04, 0.55, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x3f2d21, roughness: 0.95, metalness: 0.1, transparent: true, opacity: 0 }),
  );
  damageOverlay.position.set(0, chassisY + 0.72, L * 0.5 - 0.18);
  group.add(damageOverlay);

  // Remote multiplayer nameplate banner
  if (options?.remoteLabel) {
    const labelTex = createSignTexture(options.remoteLabel, 'লাইভ প্লেয়ার · D.LINK', '#5b21b6', '#ffffff', maxAniso, '#fde047');
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex, depthTest: false }));
    sprite.scale.set(4.8, 1.5, 1);
    sprite.position.set(0, chassisY + H + 1.55, 0);
    group.add(sprite);
  }

  let seatedPassengersGroup: THREE.Group | undefined;
  if (options?.isPlayer) {
    seatedPassengersGroup = new THREE.Group();
    group.add(seatedPassengersGroup);
  }

  return {
    group,
    wheels,
    frontDoor,
    steeringWheel,
    brakeLights,
    leftIndicators,
    rightIndicators,
    headlightMats,
    spotLights,
    headlightBeamMats,
    headlightBeams,
    bodyMaterials,
    sideMesh: bodyMesh,
    frontMesh: bodyMesh,
    rearMesh: bodyMesh,
    roofMesh,
    wipers,
    damageOverlay,
    seatedPassengersGroup,
    driverGroup,
    driverArmsPivot,
  };
}

export interface CustomPlayerBusOptions {
  modelUrl?: string;
  interiorTheme?: InteriorThemeId;
  steeringCover?: SteeringCoverId;
  wheelColor?: WheelColorId;
  wheelCoverUpgrade?: 1 | 2;
}

const customBusGlbCache = new Map<string, Promise<THREE.Group>>();
const customBusGlbResolved = new Map<string, THREE.Group>();

export function getResolvedCustomBusGlbPrototype(modelUrl: string): THREE.Group | null {
  return customBusGlbResolved.get(modelUrl) ?? null;
}

function getCustomBusGlbPrototype(modelUrl: string): Promise<THREE.Group> {
  const resolved = customBusGlbResolved.get(modelUrl);
  if (resolved) return Promise.resolve(resolved);
  const existing = customBusGlbCache.get(modelUrl);
  if (existing) return existing;
  const loader = new GLTFLoader();
  const p = loadGlbWithProgress(loader, modelUrl)
    .then((gltf) => {
      customBusGlbResolved.set(modelUrl, gltf.scene);
      return gltf.scene;
    })
    .catch((err) => {
      customBusGlbCache.delete(modelUrl);
      throw err;
    });
  customBusGlbCache.set(modelUrl, p);
  return p;
}

export function preloadCustomBusGlbs(): Promise<void> {
  return Promise.all([
    getCustomBusGlbPrototype('/assets/custom_bus.glb'),
    getCustomBusGlbPrototype('/assets/custom_bus_2.glb'),
    preloadCustomBusCityBuildingsGlb(),
    preloadCustomBusStopGlb(),
  ])
    .then(() => undefined)
    .catch(() => undefined);
}

let customBusCityBuildingsPromise: Promise<THREE.Group> | null = null;
let customBusCityBuildingsResolved: THREE.Group | null = null;

export function getResolvedCustomBusCityBuildingsGlb(): THREE.Group | null {
  return customBusCityBuildingsResolved;
}

export function preloadCustomBusCityBuildingsGlb(): Promise<THREE.Group> {
  if (customBusCityBuildingsResolved) return Promise.resolve(customBusCityBuildingsResolved);
  if (customBusCityBuildingsPromise) return customBusCityBuildingsPromise;
  const loader = new GLTFLoader();
  customBusCityBuildingsPromise = loadGlbWithProgress(loader, '/assets/custom_bus_city_buildings.glb')
    .then((gltf) => {
      customBusCityBuildingsResolved = gltf.scene;
      return gltf.scene;
    })
    .catch((err) => {
      customBusCityBuildingsPromise = null;
      throw err;
    });
  return customBusCityBuildingsPromise;
}

let customTruckGlbPromise: Promise<THREE.Group> | null = null;
let customTruckGlbResolved: THREE.Group | null = null;

export function preloadCustomTruckGlb(): Promise<THREE.Group> {
  if (customTruckGlbResolved) return Promise.resolve(customTruckGlbResolved);
  if (customTruckGlbPromise) return customTruckGlbPromise;
  const loader = new GLTFLoader();
  customTruckGlbPromise = loader
    .loadAsync('/assets/tata1615_truck.glb')
    .then((gltf) => {
      customTruckGlbResolved = gltf.scene;
      return gltf.scene;
    })
    .catch((err) => {
      customTruckGlbPromise = null;
      throw err;
    });
  return customTruckGlbPromise;
}

let customCarGlbPromise: Promise<THREE.Group> | null = null;
let customCarGlbResolved: THREE.Group | null = null;

export function getResolvedCustomCarGlb(): THREE.Group | null {
  return customCarGlbResolved;
}

export function preloadCustomCarGlb(): Promise<THREE.Group> {
  if (customCarGlbResolved) return Promise.resolve(customCarGlbResolved);
  if (customCarGlbPromise) return customCarGlbPromise;
  const loader = new GLTFLoader();
  customCarGlbPromise = loader
    .loadAsync('/assets/custom_car.glb')
    .then((gltf) => {
      customCarGlbResolved = gltf.scene;
      return gltf.scene;
    })
    .catch((err) => {
      customCarGlbPromise = null;
      throw err;
    });
  return customCarGlbPromise;
}

let redMotorcycleGlbPromise: Promise<THREE.Group> | null = null;
let redMotorcycleGlbResolved: THREE.Group | null = null;

export function getResolvedRedMotorcycleGlb(): THREE.Group | null {
  return redMotorcycleGlbResolved;
}

export function preloadRedMotorcycleGlb(): Promise<THREE.Group> {
  if (redMotorcycleGlbResolved) return Promise.resolve(redMotorcycleGlbResolved);
  if (redMotorcycleGlbPromise) return redMotorcycleGlbPromise;
  const loader = new GLTFLoader();
  redMotorcycleGlbPromise = loader
    .loadAsync('/assets/red_motorcycle.glb')
    .then((gltf) => {
      redMotorcycleGlbResolved = gltf.scene;
      return gltf.scene;
    })
    .catch((err) => {
      redMotorcycleGlbPromise = null;
      throw err;
    });
  return redMotorcycleGlbPromise;
}

export function attachRedMotorcycleModel(
  targetGroup: THREE.Group,
  proto: THREE.Group,
  options?: {
    scale?: number;
    castShadow?: boolean;
  },
): void {
  const modelRoot = proto.clone(true);
  const s = options?.scale ?? 1.07;
  if (s !== 1) {
    modelRoot.scale.setScalar(s);
  }
  const shadowEnabled = options?.castShadow ?? true;
  modelRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = shadowEnabled;
      obj.receiveShadow = shadowEnabled;
    }
  });
  targetGroup.add(modelRoot);
}

const CUSTOM_BICYCLE_URLS = [
  '/assets/custom_bicycle_1.glb',
  '/assets/custom_bicycle_2.glb',
  '/assets/custom_bicycle_3.glb',
];
const customBicyclePromises = new Map<string, Promise<THREE.Group>>();
const customBicycleResolved = new Map<string, THREE.Group>();

export function getResolvedCustomBicycleGlb(seed: number): THREE.Group | null {
  const url = CUSTOM_BICYCLE_URLS[Math.abs(seed) % CUSTOM_BICYCLE_URLS.length];
  return customBicycleResolved.get(url) ?? null;
}

export function preloadCustomBicycleGlbByIndex(seed: number): Promise<THREE.Group> {
  const url = CUSTOM_BICYCLE_URLS[Math.abs(seed) % CUSTOM_BICYCLE_URLS.length];
  const resolved = customBicycleResolved.get(url);
  if (resolved) return Promise.resolve(resolved);
  const existing = customBicyclePromises.get(url);
  if (existing) return existing;
  const loader = new GLTFLoader();
  const p = loader
    .loadAsync(url)
    .then((gltf) => {
      customBicycleResolved.set(url, gltf.scene);
      return gltf.scene;
    })
    .catch((err) => {
      customBicyclePromises.delete(url);
      throw err;
    });
  customBicyclePromises.set(url, p);
  return p;
}

export function preloadCustomBicycleGlbs(): Promise<void> {
  return Promise.all(CUSTOM_BICYCLE_URLS.map((_, idx) => preloadCustomBicycleGlbByIndex(idx)))
    .then(() => undefined)
    .catch(() => undefined);
}

export function attachCustomBicycleModel(
  targetGroup: THREE.Group,
  proto: THREE.Group,
  options?: {
    scale?: number;
    castShadow?: boolean;
  },
): void {
  const modelRoot = proto.clone(true);
  const s = options?.scale ?? 1.0;
  if (s !== 1) {
    modelRoot.scale.setScalar(s);
  }
  const shadowEnabled = options?.castShadow ?? false;
  modelRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = shadowEnabled;
      obj.receiveShadow = false;
    }
  });
  targetGroup.add(modelRoot);
}

let customBusStopGlbPromise: Promise<THREE.Group> | null = null;
let customBusStopGlbResolved: THREE.Group | null = null;

export function getResolvedCustomBusStopGlb(): THREE.Group | null {
  return customBusStopGlbResolved;
}

export function preloadCustomBusStopGlb(): Promise<THREE.Group> {
  if (customBusStopGlbResolved) return Promise.resolve(customBusStopGlbResolved);
  if (customBusStopGlbPromise) return customBusStopGlbPromise;
  const loader = new GLTFLoader();
  customBusStopGlbPromise = loadGlbWithProgress(loader, '/assets/custom_bus_stop.glb')
    .then((gltf) => {
      customBusStopGlbResolved = gltf.scene;
      return gltf.scene;
    })
    .catch((err) => {
      customBusStopGlbPromise = null;
      throw err;
    });
  return customBusStopGlbPromise;
}

if (typeof window !== 'undefined') {
  queueMicrotask(() => {
    void preloadCustomBusGlbs();
  });
}

export function attachCustomBusStopModel(
  targetGroup: THREE.Group,
  proto: THREE.Group,
  options?: {
    castShadow?: boolean;
    variant?: 'green_tin' | 'soviet_blue';
  },
): void {
  const modelRoot = proto.clone(true);
  const variant = options?.variant ?? 'green_tin';
  const green = modelRoot.getObjectByName('ShelterGreenTin');
  const soviet = modelRoot.getObjectByName('ShelterSovietSign');

  if (variant === 'green_tin') {
    if (soviet) soviet.parent?.remove(soviet);
    if (green) {
      const wrap = new THREE.Group();
      // Raw ShelterGreenTin open front is +X; rotate PI so open front faces -X (toward highway)
      wrap.rotation.y = Math.PI;
      green.parent?.add(wrap);
      wrap.add(green);
      wrap.scale.setScalar(1.15);
      wrap.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(wrap);
      const ctr = box.getCenter(new THREE.Vector3());
      wrap.position.set(-ctr.x, -box.min.y, -ctr.z);
    }
  } else {
    if (green) green.parent?.remove(green);
    if (soviet) {
      const wrap = new THREE.Group();
      // Raw ShelterSovietSign back wall is -X and open front is +X; rotate PI so open front faces -X (toward highway)
      wrap.rotation.y = Math.PI;
      soviet.parent?.add(wrap);
      wrap.add(soviet);
      wrap.scale.setScalar(1.18);
      wrap.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(wrap);
      const ctr = box.getCenter(new THREE.Vector3());
      wrap.position.set(-ctr.x, -box.min.y, -ctr.z);
    }
  }

  const shadowEnabled = options?.castShadow ?? true;
  modelRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = shadowEnabled;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const fixed = mats.map((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          const cloned = m.clone();
          // Clamp metallicFactor so metallicRoughnessTexture without scalar never renders pitch-black
          cloned.metalness = Math.min(cloned.metalness ?? 0.25, 0.22);
          cloned.roughness = Math.max(cloned.roughness ?? 0.65, 0.58);
          cloned.side = THREE.DoubleSide;
          return cloned;
        }
        return m;
      });
      obj.material = Array.isArray(obj.material) ? fixed : fixed[0];
    }
  });
  targetGroup.add(modelRoot);
}

const OLD_CAR_COLORS = [0xd92626, 0xb91c1c, 0x1e3a8a, 0x334155, 0x0f766e, 0x78350f, 0xe7e5e4];

export function attachOldCarModel(
  targetGroup: THREE.Group,
  proto: THREE.Group,
  wheelsOut: THREE.Object3D[],
  options?: {
    colorIndex?: number;
    brakeMat?: THREE.MeshStandardMaterial;
    scale?: number;
    castShadow?: boolean;
  },
): void {
  const modelRoot = proto.clone(true);
  if (options?.scale && options.scale !== 1) {
    modelRoot.scale.setScalar(options.scale);
  }
  const colorIdx =
    options?.colorIndex !== undefined
      ? Math.abs(options.colorIndex) % OLD_CAR_COLORS.length
      : Math.floor(Math.random() * OLD_CAR_COLORS.length);
  const bodyColor = OLD_CAR_COLORS[colorIdx];
  const shadowEnabled = options?.castShadow ?? true;

  modelRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = shadowEnabled;
      obj.receiveShadow = shadowEnabled;
      const mat = obj.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (mat.name === 'Mat_BrakeLight' && options?.brakeMat) {
          obj.material = options.brakeMat;
        } else if (mat.name === 'Mat_Body') {
          const bodyMat = mat.clone();
          bodyMat.color.setHex(bodyColor);
          bodyMat.roughness = 0.28;
          bodyMat.metalness = 0.36;
          obj.material = bodyMat;
        } else if (mat.name === 'Mat_Glass') {
          const gm = mat.clone();
          gm.depthWrite = false;
          gm.transparent = true;
          gm.opacity = 0.42;
          obj.material = gm;
          obj.renderOrder = 3;
        }
      }
    }
  });
  for (const wName of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) {
    const wh = modelRoot.getObjectByName(wName);
    if (wh) wheelsOut.push(wh);
  }
  targetGroup.add(modelRoot);
}

export async function loadCustomPlayerBusRig(options?: CustomPlayerBusOptions): Promise<BusMeshRig> {
  const modelUrl = options?.modelUrl || '/assets/custom_bus.glb';
  const proto = await getCustomBusGlbPrototype(modelUrl);
  return buildCustomPlayerBusRigFromProto(proto, options);
}

export function buildCustomPlayerBusRigFromProto(
  proto: THREE.Group,
  options?: CustomPlayerBusOptions,
): BusMeshRig {
  const modelUrl = options?.modelUrl || '/assets/custom_bus.glb';
  const isEcoline = modelUrl.includes('custom_bus_2');
  const group = new THREE.Group();
  const modelRoot = proto.clone(true);

  const { dashHex, seatHex } = resolveInteriorColors(options?.interiorTheme);
  const rimHex = resolveWheelRimHex(options?.wheelColor, options?.wheelCoverUpgrade);

  const wheels: THREE.Object3D[] = [];
  const frontWheelSteerPivots: THREE.Object3D[] = [];
  const brakeLights: THREE.MeshStandardMaterial[] = [];
  const leftIndicators: THREE.MeshStandardMaterial[] = [];
  const rightIndicators: THREE.MeshStandardMaterial[] = [];
  const headlightMats: THREE.MeshStandardMaterial[] = [];
  const wipers: THREE.Object3D[] = [];
  const bodyMaterials: THREE.MeshStandardMaterial[] = [];

  let fallbackMesh: THREE.Mesh | null = null;

  modelRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (!fallbackMesh) fallbackMesh = obj;
      const mat = obj.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (mat.name === 'glass') {
          const glassMat = mat.clone();
          glassMat.depthWrite = false;
          glassMat.transparent = true;
          glassMat.opacity = isEcoline ? 0.24 : 0.22;
          glassMat.roughness = 0.08;
          obj.material = glassMat;
          obj.renderOrder = 5;
        } else {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }

        if (mat.name === 'rim') {
          const rimMat = mat.clone();
          rimMat.color.set(rimHex);
          rimMat.roughness = 0.24;
          rimMat.metalness = 0.78;
          rimMat.needsUpdate = true;
          obj.material = rimMat;
        } else if (mat.name === 'Mat_Headlight') {
          const hlMat = mat.clone();
          hlMat.emissive.setHex(0xfff2b2);
          hlMat.emissiveIntensity = 0.6;
          obj.material = hlMat;
          headlightMats.push(hlMat);
        } else if (mat.name === 'Mat_BrakeLights' || mat.name === 'Mat_BrakeLight' || obj.name === 'BrakeLights') {
          const cloned = mat.clone();
          cloned.emissive.setHex(0xef4444);
          cloned.emissiveIntensity = 0.25;
          obj.material = cloned;
          brakeLights.push(cloned);
        } else if (mat.name === 'Mat_Indicator_L' || obj.name === 'Indicator_L') {
          const cloned = mat.clone();
          cloned.emissive.setHex(0xf59e0b);
          cloned.emissiveIntensity = 0;
          obj.material = cloned;
          leftIndicators.push(cloned);
        } else if (mat.name === 'Mat_Indicator_R' || obj.name === 'Indicator_R') {
          const cloned = mat.clone();
          cloned.emissive.setHex(0xf59e0b);
          cloned.emissiveIntensity = 0;
          obj.material = cloned;
          rightIndicators.push(cloned);
        } else if (mat.name === 'seat') {
          const clonedSeat = mat.clone();
          clonedSeat.color.setHex(seatHex);
          clonedSeat.roughness = 0.62;
          obj.material = clonedSeat;
        } else if (mat.name === 'wood') {
          const clonedWood = mat.clone();
          clonedWood.color.setHex(dashHex);
          obj.material = clonedWood;
        } else if (mat.name === 'standard' || mat.name.startsWith('m_bodi')) {
          const clonedBody = mat.clone();
          obj.material = clonedBody;
          bodyMaterials.push(clonedBody);
        }
      }
    }
  });

  // Colored alloy rim rings & hubcaps on custom_bus.glb (custom_bus_2.glb recolors full rim mesh directly!)
  const alloyMat = !isEcoline ? new THREE.MeshStandardMaterial({ color: rimHex, roughness: 0.24, metalness: 0.78 }) : null;
  const centerHubMat = !isEcoline ? new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4, metalness: 0.7 }) : null;
  const rimRingGeo = !isEcoline ? new THREE.TorusGeometry(0.225, 0.026, 8, 20) : null;
  const rimCapGeo = !isEcoline ? new THREE.CylinderGeometry(0.11, 0.11, 0.024, 14) : null;
  if (rimCapGeo) rimCapGeo.rotateZ(Math.PI / 2);

  // Extract & rig wheels cleanly (front wheels get a steering Y-pivot wrapper around their X-spin wheel)
  for (const wName of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) {
    const wheelObj = modelRoot.getObjectByName(wName);
    if (!wheelObj) continue;

    const isLeftSide = wName === 'Wheel_FL' || wName === 'Wheel_RL';
    const isFront = wName === 'Wheel_FL' || wName === 'Wheel_FR';

    if (alloyMat && centerHubMat && rimRingGeo && rimCapGeo) {
      const faceX = (isLeftSide ? 1 : -1) * (isFront ? 0.186 : 0.308);
      const rimRing = new THREE.Mesh(rimRingGeo, alloyMat);
      rimRing.rotation.y = Math.PI / 2;
      rimRing.position.set(faceX, 0, 0);
      const rimCap = new THREE.Mesh(rimCapGeo, alloyMat);
      rimCap.position.set(faceX, 0, 0);
      const centerDot = new THREE.Mesh(rimCapGeo, centerHubMat);
      centerDot.scale.set(1.1, 0.45, 0.45);
      centerDot.position.set(faceX + (isLeftSide ? 0.008 : -0.008), 0, 0);
      wheelObj.add(rimRing, rimCap, centerDot);
    }

    if (isFront) {
      const steerPivot = new THREE.Group();
      steerPivot.position.copy(wheelObj.position);
      wheelObj.position.set(0, 0, 0);
      steerPivot.add(wheelObj);
      modelRoot.add(steerPivot);
      frontWheelSteerPivots.push(steerPivot);
      wheels.push(wheelObj);
    } else {
      wheels.push(wheelObj);
    }
  }

  const wiperMetalMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.65 });
  if (isEcoline) {
    for (const wx of [-0.52, 0.52]) {
      const wp = new THREE.Group();
      wp.position.set(wx, 1.38, 5.79);
      wp.rotation.x = -0.18;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.88, 0.036), wiperMetalMat);
      arm.position.y = 0.43;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.58, 0.045), wiperMetalMat);
      blade.position.set(0, 0.58, -0.015);
      wp.add(arm, blade);
      modelRoot.add(wp);
      wipers.push(wp);
    }
  } else {
    const wiperObj = modelRoot.getObjectByName('Wipers');
    if (wiperObj) wipers.push(wiperObj);

    const leftWiperPivot = new THREE.Group();
    leftWiperPivot.position.set(0.5, 1.24, 5.29);
    leftWiperPivot.rotation.x = -0.15;
    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.86, 0.036), wiperMetalMat);
    leftArm.position.y = 0.42;
    const leftBlade = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.56, 0.045), wiperMetalMat);
    leftBlade.position.set(0, 0.56, -0.015);
    leftWiperPivot.add(leftArm, leftBlade);
    modelRoot.add(leftWiperPivot);
    wipers.push(leftWiperPivot);
  }

  group.add(modelRoot);

  // Headlights: emissive lenses + spreading SpotLights + volumetric beams + ground glow pool
  const spotLights: THREE.SpotLight[] = [];
  const headlightBeamMats: THREE.MeshBasicMaterial[] = [];
  const headlightBeams: THREE.Object3D[] = [];
  const glowTex = getHeadlightGlowTex();

  const hlX = isEcoline ? 0.92 : 0.85;
  const hlY = isEcoline ? 0.91 : 0.79;
  const hlZ = isEcoline ? 5.74 : 5.27;

  for (const sx of [-hlX, hlX]) {
    if (!isEcoline) {
      const hm = new THREE.MeshStandardMaterial({
        color: 0xfff8dc,
        emissive: 0xfff2b2,
        emissiveIntensity: 0.6,
        roughness: 0.1,
        metalness: 0.2,
      });
      headlightMats.push(hm);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), hm);
      hl.scale.set(1.3, 0.62, 0.35);
      hl.position.set(sx, hlY, hlZ);
      group.add(hl);
    }

    const sp = new THREE.SpotLight(0xfff1c4, 0, 120, Math.PI * 0.32, 0.55, 1.0);
    sp.position.set(sx, hlY + 0.04, hlZ + 0.07);
    sp.target.position.set(sx * 0.6, 0, 36.0);
    group.add(sp);
    group.add(sp.target);
    spotLights.push(sp);

    const coneGeo = new THREE.ConeGeometry(4.2, 26, 16, 1, true);
    coneGeo.translate(0, -13, 0);
    coneGeo.rotateX(Math.PI / 2 - 0.06);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(sx, hlY, hlZ + 0.05);
    cone.visible = false;
    group.add(cone);
    headlightBeamMats.push(coneMat);
    headlightBeams.push(cone);
  }

  const poolMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xfff3c4,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(18, 42), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.16, 26.8);
  pool.visible = false;
  group.add(pool);
  headlightBeamMats.push(poolMat);
  headlightBeams.push(pool);

  // Openable passenger door on +X LEFT kerb doorway
  const doorPivot = new THREE.Group();
  doorPivot.position.set(isEcoline ? 1.26 : 1.35, isEcoline ? 0.44 : 0.35, isEcoline ? 4.22 : 3.82);
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, isEcoline ? 2.08 : 1.88, 0.84),
    new THREE.MeshStandardMaterial({ color: isEcoline ? 0x6b21a8 : 0x0f766e, roughness: 0.38, metalness: 0.22 }),
  );
  doorFrame.position.set(0, isEcoline ? 1.04 : 0.94, 0.42);
  const doorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, isEcoline ? 1.1 : 0.92, 0.66),
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.18 }),
  );
  doorGlass.position.set(0, isEcoline ? 1.42 : 1.24, 0.42);
  doorPivot.add(doorFrame, doorGlass);
  group.add(doorPivot);
  const frontDoor: THREE.Object3D = doorPivot;

  // Interactive RHD Cockpit Steering Wheel & Instrument Cluster inside -X cab
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.55, metalness: 0.65 });
  const steerX = isEcoline ? -0.7 : -0.68;
  const steerY = isEcoline ? 1.62 : 1.43;
  const steerZ = isEcoline ? 5.02 : 4.42;

  if (!isEcoline) {
    const dashPod = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.34, 0.46),
      new THREE.MeshStandardMaterial({ color: dashHex, roughness: 0.65, metalness: 0.15 }),
    );
    dashPod.position.set(steerX, 1.17, 4.76);
    group.add(dashPod);
  }

  for (const [gx, col] of [[steerX + 0.14, 0x22d3ee], [steerX - 0.14, 0xfacc15]] as Array<[number, number]>) {
    const dial = new THREE.Mesh(
      new THREE.CircleGeometry(0.085, 16),
      new THREE.MeshBasicMaterial({ color: col }),
    );
    dial.position.set(gx, steerY - 0.14, steerZ + 0.12);
    dial.rotation.y = Math.PI;
    group.add(dial);
  }

  const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.44, 8), darkMetal);
  colShaft.position.set(steerX, steerY - 0.16, steerZ + 0.16);
  colShaft.rotation.x = -0.92;
  group.add(colShaft);

  const steerColor = resolveSteerHex(options?.steeringCover);
  const swGroup = new THREE.Group();
  swGroup.position.set(steerX, steerY, steerZ);
  swGroup.rotation.x = 0.58;
  const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 10, 22), new THREE.MeshStandardMaterial({ color: steerColor, roughness: 0.45 }));
  const swSpokeH = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.048, 0.035), darkMetal);
  const swSpokeV = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.24, 0.035), darkMetal);
  swSpokeV.position.y = -0.12;
  const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));
  swHub.rotation.x = Math.PI / 2;
  swGroup.add(swRim, swSpokeH, swSpokeV, swHub);
  group.add(swGroup);

  // Driver captain seat + seated driver holding the steering wheel inside GLB cab
  const driverRig = buildSeatedDriver(seatHex, steerY, steerZ, steerX, !isEcoline);
  if (!isEcoline) group.add(driverRig.seatGroup);
  group.add(driverRig.driverGroup);

  // Ground contact shadow + front collision dent overlay
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.9, 12.6),
    new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, depthWrite: false, opacity: 0.68 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  const damageOverlay = new THREE.Mesh(
    new THREE.BoxGeometry(2.58, 0.52, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x3f2d21, roughness: 0.95, metalness: 0.1, transparent: true, opacity: 0 }),
  );
  damageOverlay.position.set(0, 0.59, isEcoline ? 5.65 : 5.15);
  group.add(damageOverlay);

  const seatedPassengersGroup = new THREE.Group();
  group.add(seatedPassengersGroup);

  const refMesh = fallbackMesh ?? doorFrame;

  return {
    group,
    wheels,
    frontWheelSteerPivots,
    frontDoor,
    steeringWheel: swGroup,
    brakeLights,
    leftIndicators,
    rightIndicators,
    headlightMats,
    spotLights,
    headlightBeamMats,
    headlightBeams,
    bodyMaterials,
    sideMesh: refMesh,
    frontMesh: refMesh,
    rearMesh: refMesh,
    roofMesh: refMesh,
    wipers,
    damageOverlay,
    seatedPassengersGroup,
    driverGroup: driverRig.driverGroup,
    driverArmsPivot: driverRig.armsPivot,
    seatYOffset: isEcoline ? 0.68 : 0,
    cockpitCamOffset: isEcoline ? { y: 0.16, z: 0.66 } : { y: -0.08, z: 0 },
    isCustomGlb: true,
  };
}

interface SeatSlotDef {
  x: number;
  z: number;
  yGlb: number;
  yProc: number;
  standing?: boolean;
}

const PASSENGER_SEAT_SLOTS: SeatSlotDef[] = (() => {
  const slots: SeatSlotDef[] = [];
  // Window columns first so boarding passengers immediately appear clearly through side windows!
  const midRowsZ = [1.42, 0.8, 0.18, -0.44, -1.04];
  const rearRowsZ = [-1.66, -2.28, -2.9, -3.52];

  // Window seats (alternate left & right front-to-back)
  slots.push({ x: -0.98, z: 2.05, yGlb: 0.92, yProc: 1.04 });
  for (const z of midRowsZ) {
    slots.push({ x: 0.98, z, yGlb: 0.92, yProc: 1.04 });
    slots.push({ x: -0.98, z, yGlb: 0.92, yProc: 1.04 });
  }
  for (const z of rearRowsZ) {
    slots.push({ x: 0.98, z, yGlb: 1.2, yProc: 1.04 });
    slots.push({ x: -0.98, z, yGlb: 1.2, yProc: 1.04 });
  }

  // Aisle seats
  slots.push({ x: -0.58, z: 2.05, yGlb: 0.92, yProc: 1.04 });
  for (const z of midRowsZ) {
    slots.push({ x: 0.58, z, yGlb: 0.92, yProc: 1.04 });
    slots.push({ x: -0.58, z, yGlb: 0.92, yProc: 1.04 });
  }
  for (const z of rearRowsZ) {
    slots.push({ x: 0.58, z, yGlb: 1.2, yProc: 1.04 });
    slots.push({ x: -0.58, z, yGlb: 1.2, yProc: 1.04 });
  }

  // Rear 5-seat bench
  for (const rx of [0.96, -0.96, 0.48, -0.48, 0.0]) {
    slots.push({ x: rx, z: -4.08, yGlb: 1.22, yProc: 1.04 });
  }

  // Center aisle standing positions for high-capacity trips
  for (const sz of [0.95, 0.25, -0.45, -1.15, -1.85, -2.55, -3.25]) {
    slots.push({ x: 0, z: sz, yGlb: sz <= -1.3 ? 1.0 : 0.72, yProc: 0.76, standing: true });
  }
  return slots;
})();

export function syncSeatedPassengersOnRig(
  rig: BusMeshRig,
  boarded: Array<{ id: string; uniform: UniformType }>,
): void {
  const container = rig.seatedPassengersGroup;
  if (!container) return;

  let slotOfId = container.userData.slotOfId as Map<string, number> | undefined;
  let meshOfId = container.userData.meshOfId as Map<string, THREE.Group> | undefined;
  if (!slotOfId || !meshOfId) {
    slotOfId = new Map<string, number>();
    meshOfId = new Map<string, THREE.Group>();
    container.userData.slotOfId = slotOfId;
    container.userData.meshOfId = meshOfId;
  }

  const activeIds = new Set(boarded.map((b) => b.id));
  for (const [id, mesh] of Array.from(meshOfId.entries())) {
    if (!activeIds.has(id)) {
      container.remove(mesh);
      meshOfId.delete(id);
      slotOfId.delete(id);
    }
  }

  const usedSlots = new Set<number>(slotOfId.values());
  for (const paxData of boarded) {
    if (meshOfId.has(paxData.id)) continue;

    let chosenSlot = -1;
    for (let s = 0; s < PASSENGER_SEAT_SLOTS.length; s++) {
      if (!usedSlots.has(s)) {
        chosenSlot = s;
        break;
      }
    }
    if (chosenSlot === -1) break;
    usedSlots.add(chosenSlot);
    slotOfId.set(paxData.id, chosenSlot);

    const slot = PASSENGER_SEAT_SLOTS[chosenSlot];
    const pax = buildPassengerModel(paxData.uniform);
    pax.scale.setScalar(0.86);

    const anim = pax.userData.anim as PassengerAnimRefs | undefined;
    if (!slot.standing && anim) {
      anim.leftLeg.rotation.x = -Math.PI * 0.46;
      anim.rightLeg.rotation.x = -Math.PI * 0.46;
      anim.leftArm.rotation.x = -0.35;
      anim.rightArm.rotation.x = -0.35;
    }

    pax.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
        obj.renderOrder = 1;
      }
    });

    const baseY = (rig.isCustomGlb ? slot.yGlb : slot.yProc) + (rig.seatYOffset ?? 0);
    pax.position.set(slot.x, slot.standing ? baseY : baseY - 0.62, slot.z);
    pax.rotation.y = 0;
    container.add(pax);
    meshOfId.set(paxData.id, pax);
  }
}

export function buildTrafficVehicle(kind: VehicleKind): {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  brakeMat: THREE.MeshStandardMaterial;
  length: number;
  width: number;
} {
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 0.18, roughness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x102030, roughness: 0.12, metalness: 0.55 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.25, metalness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.8 });
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xfde68a, emissiveIntensity: 0.45 });

  let length = 4.2;
  let width = 1.75;

  if (kind === 'auto') {
    // Realistic rounded BD Green CNG Auto-rickshaw with curved hood, windshield, safety grill & driver!
    length = 2.65;
    width = 1.32;
    const green = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.38, metalness: 0.3 });
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 2.0, 12, 1, false, 0, Math.PI), green);
    tub.rotation.z = Math.PI / 2;
    tub.rotation.y = Math.PI / 2;
    tub.scale.set(1.0, 0.72, 1.0);
    tub.position.set(0, 0.72, -0.1);
    g.add(tub);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.22, 2.2), dark);
    floor.position.set(0, 0.42, -0.05);
    g.add(floor);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), green);
    nose.scale.set(1.0, 0.85, 0.9);
    nose.position.set(0, 0.56, 0.95);
    g.add(nose);

    const ws = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.52), glassMat);
    ws.position.set(0, 1.18, 0.92);
    ws.rotation.x = -0.25;
    g.add(ws);

    // Curved canvas hood canopy
    const hood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.64, 0.64, 1.85, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.9 }),
    );
    hood.rotation.z = Math.PI / 2;
    hood.rotation.y = Math.PI / 2;
    hood.scale.set(1, 0.48, 1);
    hood.position.set(0, 1.46, -0.1);
    g.add(hood);

    // Safety metal bars + driver silhouette
    for (const [px, pz] of [[-0.56, 0.78], [0.56, 0.78], [-0.56, -0.88], [0.56, -0.88]]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), chromeMat);
      p.position.set(px, 1.05, pz);
      g.add(p);
    }
    const driverTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.34, 4, 8), new THREE.MeshStandardMaterial({ color: 0x334155 }));
    driverTorso.position.set(0, 0.96, 0.3);
    g.add(driverTorso);
    const driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshStandardMaterial({ color: 0x8d5f3e }));
    driverHead.position.set(0, 1.32, 0.32);
    g.add(driverHead);

    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), hlMat);
    hl.position.set(0, 0.64, 1.42);
    g.add(hl);

    const wF = makeWheel(0.24, 0.14, '#e5e7eb');
    wF.position.set(0, 0.24, 1.02);
    const wRL = makeWheel(0.24, 0.14, '#e5e7eb');
    wRL.position.set(-0.58, 0.24, -0.82);
    const wRR = makeWheel(0.24, 0.14, '#e5e7eb');
    wRR.position.set(0.58, 0.24, -0.82);
    g.add(wF, wRL, wRR);
    wheels.push(wF, wRL, wRR);
  } else if (kind === 'leguna') {
    length = 4.35;
    width = 1.68;
    const blue = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32, metalness: 0.38 });
    // Smooth beveled cab & hood profile
    const legProf = new THREE.Shape();
    legProf.moveTo(-2.12, 0.42);
    legProf.lineTo(2.12, 0.42);
    legProf.quadraticCurveTo(2.22, 0.66, 2.02, 0.96);
    legProf.lineTo(1.38, 1.06);
    legProf.lineTo(1.06, 1.72);
    legProf.quadraticCurveTo(0.82, 1.88, 0.42, 1.84);
    legProf.lineTo(0.4, 1.08);
    legProf.lineTo(-2.12, 1.08);
    legProf.closePath();
    const legGeo = new THREE.ExtrudeGeometry(legProf, {
      depth: 1.46,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    legGeo.center();
    legGeo.rotateY(Math.PI / 2);
    const legBody = new THREE.Mesh(legGeo, blue);
    legBody.position.y = 1.12;
    legBody.castShadow = true;
    g.add(legBody);

    const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.56), glassMat);
    ws.position.set(0, 1.46, 1.24);
    ws.rotation.x = -0.34;
    g.add(ws);

    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.84, 2.65, 16, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.72 }),
    );
    canopy.rotation.z = Math.PI / 2;
    canopy.rotation.y = Math.PI / 2;
    canopy.scale.set(1, 0.9, 1);
    canopy.position.set(0, 1.28, -0.82);
    g.add(canopy);

    for (const sx of [-0.52, 0.52]) {
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), hlMat);
      hl.scale.set(1.2, 0.75, 0.5);
      hl.position.set(sx, 0.76, 2.1);
      g.add(hl);
    }
    for (const [wx, wz] of [[-0.78, 1.38], [0.78, 1.38], [-0.78, -1.18], [0.78, -1.18]]) {
      const wh = makeWheel(0.32, 0.2);
      wh.position.set(wx, 0.32, wz);
      g.add(wh);
      wheels.push(wh);
    }
  } else if (kind === 'mini_highway') {
    length = 6.95;
    width = 2.18;
    const yellow = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.3, metalness: 0.28 });
    // Rounded aerodynamic coaster/minibus silhouette
    const mbProf = new THREE.Shape();
    mbProf.moveTo(-3.36, 0.45);
    mbProf.lineTo(3.3, 0.45);
    mbProf.quadraticCurveTo(3.52, 0.68, 3.44, 1.18);
    mbProf.lineTo(3.16, 2.52);
    mbProf.quadraticCurveTo(2.96, 2.86, 2.35, 2.88);
    mbProf.lineTo(-2.98, 2.88);
    mbProf.quadraticCurveTo(-3.46, 2.84, -3.46, 2.3);
    mbProf.lineTo(-3.46, 0.72);
    mbProf.closePath();
    const mbGeo = new THREE.ExtrudeGeometry(mbProf, {
      depth: width - 0.16,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 3,
    });
    mbGeo.center();
    mbGeo.rotateY(Math.PI / 2);
    const body = new THREE.Mesh(mbGeo, yellow);
    body.position.y = 1.66;
    body.castShadow = true;
    g.add(body);

    const ws = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.3, 0.92), glassMat);
    ws.position.set(0, 2.02, 3.32);
    ws.rotation.x = -0.22;
    g.add(ws);
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(width + 0.02, 0.64, length - 1.25), glassMat);
    sideGlass.position.set(0, 2.06, -0.18);
    g.add(sideGlass);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(width + 0.03, 0.32, length - 0.35), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }));
    stripe.position.set(0, 1.22, -0.04);
    g.add(stripe);
    for (const sx of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), hlMat);
      hl.scale.set(1.4, 0.68, 0.45);
      hl.position.set(sx, 0.88, 3.44);
      g.add(hl);
    }
    for (const [wx, wz] of [[-1.02, 2.05], [1.02, 2.05], [-1.02, -1.95], [1.02, -1.95]]) {
      const wh = makeWheel(0.42, 0.26);
      wh.position.set(wx, 0.42, wz);
      g.add(wh);
      wheels.push(wh);
    }
  } else if (kind === 'motorcycle') {
    length = 2.05;
    width = 0.82;
    if (redMotorcycleGlbResolved) {
      attachRedMotorcycleModel(g, redMotorcycleGlbResolved, { scale: 1.07, castShadow: true });
    } else {
      void preloadRedMotorcycleGlb().then((proto) => {
        attachRedMotorcycleModel(g, proto, { scale: 1.07, castShadow: true });
      });
    }
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.04), brakeMat);
    tl.position.set(0, 0.84, -0.92);
    g.add(tl);
    // Sculpted leaned rider with legs & arms gripping handlebars cleanly on top of the 3D bike
    const riderCloth = new THREE.MeshStandardMaterial({ color: [0x1e293b, 0x0f766e, 0x374151][Math.floor(Math.random() * 3)], roughness: 0.85 });
    const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.88 });
    for (const sx of [-0.21, 0.21]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.4, 4, 8), jeansMat);
      leg.position.set(sx, 0.65, -0.06);
      leg.rotation.x = 0.46;
      g.add(leg);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.36, 4, 8), riderCloth);
      arm.position.set(sx * 1.38, 1.18, 0.09);
      arm.rotation.x = -0.92;
      g.add(arm);
    }
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.37, 6, 10), riderCloth);
    torso.position.set(0, 1.19, -0.14);
    torso.rotation.x = 0.38;
    g.add(torso);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 10), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.4 }));
    helmet.position.set(0, 1.59, 0.04);
    g.add(helmet);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI, 0.35, 0.65), glassMat);
    visor.position.set(0, 1.59, 0.1);
    g.add(visor);
  } else if (kind === 'hiace') {
    length = 4.95;
    width = 1.92;
    const vanColor = Math.random() > 0.3 ? 0xe5e7eb : 0x94a3b8;
    const white = new THREE.MeshStandardMaterial({ color: vanColor, roughness: 0.22, metalness: 0.48 });
    // Sleek beveled Toyota HiAce van profile with sloped windshield & curved roof
    const vanProf = new THREE.Shape();
    vanProf.moveTo(-2.42, 0.4);
    vanProf.lineTo(2.38, 0.4);
    vanProf.quadraticCurveTo(2.54, 0.58, 2.48, 0.94);
    vanProf.lineTo(2.26, 1.18);
    vanProf.lineTo(1.74, 1.96);
    vanProf.quadraticCurveTo(1.48, 2.08, 1.0, 2.08);
    vanProf.lineTo(-2.06, 2.06);
    vanProf.quadraticCurveTo(-2.46, 2.0, -2.48, 1.56);
    vanProf.lineTo(-2.48, 0.68);
    vanProf.closePath();
    const vanGeo = new THREE.ExtrudeGeometry(vanProf, {
      depth: width - 0.14,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.07,
      bevelSegments: 3,
    });
    vanGeo.center();
    vanGeo.rotateY(Math.PI / 2);
    const vanBody = new THREE.Mesh(vanGeo, white);
    vanBody.position.y = 1.24;
    vanBody.castShadow = true;
    g.add(vanBody);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(width + 0.02, 0.54, length - 1.12), glassMat);
    glass.position.set(0, 1.56, -0.22);
    g.add(glass);
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.24, 0.78), glassMat);
    ws.position.set(0, 1.54, 2.02);
    ws.rotation.x = -0.58;
    g.add(ws);
    for (const sx of [-0.68, 0.68]) {
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), hlMat);
      hl.scale.set(1.5, 0.65, 0.45);
      hl.position.set(sx, 0.84, 2.46);
      g.add(hl);
    }
    for (const [wx, wz] of [[-0.92, 1.48], [0.92, 1.48], [-0.92, -1.48], [0.92, -1.48]]) {
      const wh = makeWheel(0.36, 0.22);
      wh.position.set(wx, 0.36, wz);
      g.add(wh);
      wheels.push(wh);
    }
  } else if (kind === 'truck') {
    length = 8.05;
    width = 2.52;
    const cabPalette = [0xe5861b, 0xd97706, 0x047857, 0xb91c1c];
    const cabColor = cabPalette[Math.floor(Math.random() * cabPalette.length)];
    const crownPalette = [0xb91c1c, 0xd97706, 0x0f766e];
    const crownColor = crownPalette[Math.floor(Math.random() * crownPalette.length)];

    const attachTataTruck = (proto: THREE.Group) => {
      const modelRoot = proto.clone(true);
      modelRoot.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          const mat = obj.material;
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.side = THREE.DoubleSide;
            if (mat.name === 'Mat_BrakeLight') {
              obj.material = brakeMat;
            } else if (mat.name === 'Mat_Cab') {
              const cabMat = mat.clone();
              cabMat.color.setHex(cabColor);
              cabMat.side = THREE.DoubleSide;
              obj.material = cabMat;
            } else if (mat.name === 'Mat_CabCrown') {
              const crownMat = mat.clone();
              crownMat.color.setHex(crownColor);
              crownMat.side = THREE.DoubleSide;
              obj.material = crownMat;
            }
          }
        }
      });
      for (const wName of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) {
        const wh = modelRoot.getObjectByName(wName);
        if (wh) wheels.push(wh);
      }
      g.add(modelRoot);
    };

    if (customTruckGlbResolved) {
      attachTataTruck(customTruckGlbResolved);
    } else {
      void preloadCustomTruckGlb().then((proto) => {
        attachTataTruck(proto);
      });
    }
  } else if (kind === 'mini_truck') {
    length = 5.4;
    width = 2.02;
    const cabColors = [0xd97706, 0x059669, 0xdc2626, 0x1d4ed8];
    const cabMat = new THREE.MeshStandardMaterial({ color: cabColors[Math.floor(Math.random() * cabColors.length)], roughness: 0.32, metalness: 0.36 });
    const cabLen = 1.6;
    const cabH = 1.78;
    const cabProf = new THREE.Shape();
    cabProf.moveTo(-cabLen * 0.5, 0);
    cabProf.lineTo(cabLen * 0.48, 0);
    cabProf.quadraticCurveTo(cabLen * 0.56, cabH * 0.25, cabLen * 0.46, cabH * 0.52);
    cabProf.lineTo(cabLen * 0.3, cabH * 0.94);
    cabProf.quadraticCurveTo(cabLen * 0.16, cabH, -cabLen * 0.46, cabH);
    cabProf.lineTo(-cabLen * 0.5, cabH * 0.85);
    cabProf.closePath();
    const cabGeo = new THREE.ExtrudeGeometry(cabProf, {
      depth: width - 0.16,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    cabGeo.center();
    cabGeo.rotateY(Math.PI / 2);
    const cab = new THREE.Mesh(cabGeo, cabMat);
    cab.position.set(0, 1.38, length * 0.5 - 0.84);
    cab.castShadow = true;
    g.add(cab);

    const ws = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.34, 0.66), glassMat);
    ws.position.set(0, 1.66, length * 0.5 - 0.14);
    ws.rotation.x = -0.18;
    g.add(ws);
    // Curved Bangladeshi truck ornamental crown
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(width * 0.46, width * 0.46, 0.36, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }),
    );
    crown.rotation.z = Math.PI / 2;
    crown.rotation.y = Math.PI / 2;
    crown.scale.set(1, 0.32, 1);
    crown.position.set(0, 2.3, length * 0.5 - 0.88);
    g.add(crown);

    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.04, 1.35, length - 1.85),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 }),
    );
    cargo.position.set(0, 1.28, -0.8);
    cargo.castShadow = true;
    g.add(cargo);
    // Rounded canvas tarpaulin cover on top
    const tarp = new THREE.Mesh(
      new THREE.CylinderGeometry(width * 0.52, width * 0.52, length - 1.83, 16, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.88 }),
    );
    tarp.rotation.z = Math.PI / 2;
    tarp.rotation.y = Math.PI / 2;
    tarp.scale.set(1, 0.44, 1);
    tarp.position.set(0, 1.95, -0.8);
    g.add(tarp);

    for (const sx of [-width * 0.34, width * 0.34]) {
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), hlMat);
      hl.scale.set(1.25, 0.7, 0.45);
      hl.position.set(sx, 0.82, length * 0.5 + 0.02);
      g.add(hl);
    }
    for (const wz of [1.65, -1.55]) {
      for (const s of [-1, 1]) {
        const wh = makeWheel(0.38, 0.28);
        wh.position.set(s * (width * 0.48), 0.38, wz);
        g.add(wh);
        wheels.push(wh);
      }
    }
  } else {
    // Classic old-model private car (New Project 18.prisma -> custom_car.glb)
    length = 4.6;
    width = 1.82;
    if (customCarGlbResolved) {
      attachOldCarModel(g, customCarGlbResolved, wheels, { brakeMat, castShadow: true });
    } else {
      void preloadCustomCarGlb().then((proto) => {
        attachOldCarModel(g, proto, wheels, { brakeMat, castShadow: true });
      });
    }
  }

  // Brake lights on rear (-Z) for procedural traffic vehicles (truck, car & motorcycle have custom/compact lights)
  if (kind !== 'truck' && kind !== 'car' && kind !== 'motorcycle') {
    for (const s of [-1, 1]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), brakeMat);
      tl.position.set(s * (width * 0.34), 0.78, -length * 0.5 - 0.02);
      g.add(tl);
    }
  }

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.8, length + 0.9),
    new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, depthWrite: false, opacity: 0.58 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  g.add(shadow);

  return { group: g, wheels, brakeMat, length, width };
}

// Shared caches so hundreds of Bengali pedestrians/passengers share GPU materials & geometries!
const paxStdMatCache = new Map<string, THREE.MeshStandardMaterial>();
const paxFaceMatCache = new Map<string, THREE.MeshStandardMaterial>();
let paxGeos: {
  leg: THREE.CapsuleGeometry;
  shoe: THREE.SphereGeometry;
  skirt: THREE.CylinderGeometry;
  torso: THREE.CapsuleGeometry;
  neck: THREE.CylinderGeometry;
  arm: THREE.CapsuleGeometry;
  hand: THREE.SphereGeometry;
  scarf: THREE.TorusGeometry;
  strap: THREE.BoxGeometry;
  drape: THREE.CylinderGeometry;
  head: THREE.SphereGeometry;
  face: THREE.CircleGeometry;
  hijab: THREE.SphereGeometry;
  topi: THREE.CylinderGeometry;
  hair: THREE.SphereGeometry;
  bag: THREE.CapsuleGeometry;
} | null = null;

function getPaxMat(color: number | string, roughness = 0.9): THREE.MeshStandardMaterial {
  const key = `${String(color)}_${roughness}`;
  let m = paxStdMatCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
    paxStdMatCache.set(key, m);
  }
  return m;
}

function getPaxFaceMat(skinHex: string, hasBeard: boolean, isFemale: boolean): THREE.MeshStandardMaterial {
  const key = `${skinHex}_${hasBeard ? 1 : 0}_${isFemale ? 1 : 0}`;
  let m = paxFaceMatCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      map: getFaceTexture(skinHex, hasBeard, isFemale),
      roughness: 0.88,
      metalness: 0.0,
    });
    paxFaceMatCache.set(key, m);
  }
  return m;
}

function getPaxGeos() {
  if (!paxGeos) {
    paxGeos = {
      leg: new THREE.CapsuleGeometry(0.062, 0.62, 4, 7),
      shoe: new THREE.SphereGeometry(0.074, 7, 5),
      skirt: new THREE.CylinderGeometry(0.145, 0.225, 0.66, 10),
      torso: new THREE.CapsuleGeometry(0.162, 0.36, 5, 10),
      neck: new THREE.CylinderGeometry(0.052, 0.062, 0.14, 8),
      arm: new THREE.CapsuleGeometry(0.044, 0.39, 4, 7),
      hand: new THREE.SphereGeometry(0.042, 6, 5),
      scarf: new THREE.TorusGeometry(0.16, 0.052, 5, 10),
      strap: new THREE.BoxGeometry(0.055, 0.44, 0.22),
      drape: new THREE.CylinderGeometry(0.17, 0.2, 0.34, 8, 1, false, -Math.PI * 0.4, Math.PI * 0.8),
      head: new THREE.SphereGeometry(0.116, 10, 8),
      face: new THREE.CircleGeometry(0.092, 10),
      hijab: new THREE.SphereGeometry(0.132, 10, 8),
      topi: new THREE.CylinderGeometry(0.108, 0.114, 0.082, 10),
      hair: new THREE.SphereGeometry(0.122, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      bag: new THREE.CapsuleGeometry(0.1, 0.18, 4, 6),
    };
  }
  return paxGeos;
}

export function buildPassengerModel(uniform: UniformType): THREE.Group {
  const g = new THREE.Group();
  const p = getUniformPalette(uniform);
  const geos = getPaxGeos();
  const scale = 0.96 + Math.random() * 0.11;
  g.scale.setScalar(scale);

  const skinMat = getPaxMat(p.skin, 0.88);
  const faceMat = getPaxFaceMat(p.skin, uniform === 'madrasa' || uniform === 'civilian_panjabi', Boolean(p.isFemale));
  const topMat = getPaxMat(p.top, 0.92);
  const botMat = getPaxMat(p.bottom, 0.92);
  const shoeMat = getPaxMat(p.shoe, 0.78);

  // Articulated Left & Right Legs (natural adult human proportions!)
  const makeLeg = (sx: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.86, 0);
    const thigh = new THREE.Mesh(geos.leg, botMat);
    thigh.position.y = -0.39;
    thigh.castShadow = true;
    pivot.add(thigh);
    const shoe = new THREE.Mesh(geos.shoe, shoeMat);
    shoe.scale.set(0.88, 0.52, 1.58);
    shoe.position.set(0, -0.8, 0.045);
    pivot.add(shoe);
    return pivot;
  };
  const leftLeg = makeLeg(0.088);
  const rightLeg = makeLeg(-0.088);
  g.add(leftLeg, rightLeg);

  // Draped saree / kameez / panjabi lower skirt flare
  if (p.isLongDress) {
    const skirt = new THREE.Mesh(geos.skirt, botMat);
    skirt.position.y = 0.62;
    skirt.castShadow = true;
    g.add(skirt);
  }

  // Natural adult torso & shoulders (slimmer, realistic silhouette)
  const torso = new THREE.Mesh(geos.torso, topMat);
  torso.scale.set(1.08, 1.0, 0.68);
  torso.position.y = 1.12;
  torso.castShadow = true;
  g.add(torso);

  // Neck
  const neck = new THREE.Mesh(geos.neck, skinMat);
  neck.position.y = 1.43;
  g.add(neck);

  // Articulated Left & Right Arms
  const makeArm = (sx: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 1.32, 0);
    const arm = new THREE.Mesh(geos.arm, topMat);
    arm.position.y = -0.24;
    pivot.add(arm);
    const hand = new THREE.Mesh(geos.hand, skinMat);
    hand.position.y = -0.49;
    pivot.add(hand);
    return pivot;
  };
  const leftArm = makeArm(0.22);
  const rightArm = makeArm(-0.22);
  g.add(leftArm, rightArm);

  // Draped scarf / orona / navy Dhamrai College cross strap!
  if (p.scarf) {
    const scMat = getPaxMat(p.scarf, 0.92);
    const scarf = new THREE.Mesh(geos.scarf, scMat);
    scarf.rotation.x = Math.PI * 0.42;
    scarf.position.set(0, 1.32, 0.02);
    g.add(scarf);
    if (uniform === 'dhamrai_college_girl') {
      for (const s of [-0.09, 0.09]) {
        const strap = new THREE.Mesh(geos.strap, scMat);
        strap.position.set(s, 1.17, 0.01);
        strap.rotation.z = s > 0 ? 0.22 : -0.22;
        g.add(strap);
      }
    } else {
      const drape = new THREE.Mesh(geos.drape, scMat);
      drape.position.set(0, 1.16, 0.035);
      g.add(drape);
    }
  }

  // Realistic adult-proportioned head (smaller than chibi cartoon spheres!)
  const head = new THREE.Mesh(geos.head, skinMat);
  head.scale.set(0.92, 1.06, 0.96);
  head.position.y = 1.59;
  head.castShadow = true;
  const faceMesh = new THREE.Mesh(geos.face, faceMat);
  faceMesh.scale.set(0.9, 1.02, 1.0);
  faceMesh.position.set(0, 1.585, 0.106);
  g.add(faceMesh);
  g.add(head);

  if (p.hijab) {
    const hijab = new THREE.Mesh(geos.hijab, getPaxMat(p.scarf || p.top, 0.92));
    hijab.scale.set(0.96, 1.08, 1.02);
    hijab.position.set(0, 1.6, -0.022);
    g.add(hijab);
  } else if (p.topi) {
    const topi = new THREE.Mesh(geos.topi, getPaxMat(0xf5f5f4, 0.92));
    topi.position.set(0, 1.69, 0);
    g.add(topi);
  } else {
    const hair = new THREE.Mesh(geos.hair, getPaxMat(0x181412, 0.94));
    hair.scale.set(0.95, 1.06, 0.98);
    hair.position.set(0, 1.615, -0.012);
    g.add(hair);
  }

  if (p.bag) {
    const bag = new THREE.Mesh(geos.bag, getPaxMat(p.bag, 0.88));
    bag.scale.set(1.08, 1.0, 0.62);
    bag.position.set(0, 1.15, uniform === 'hawker' ? 0.23 : -0.155);
    g.add(bag);
  }

  g.userData.anim = { leftLeg, rightLeg, leftArm, rightArm, phase: Math.random() * Math.PI * 2 } as PassengerAnimRefs;
  return g;
}

export function buildPumpModel(pump: PumpDef, maxAniso: number): THREE.Group {
  const g = new THREE.Group();
  const isCng = pump.fuelTypes.includes('CNG');
  const canopyColor = isCng ? '#047857' : '#b91c1c';
  const signTex = createSignTexture(pump.name, pump.fuelTypes.join(' · '), canopyColor, '#ffffff', maxAniso, '#fde047');

  // Concrete forecourt pad set back from road + angled ENTRY & EXIT driveway ramps!
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.86 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(19, 0.16, 26), apronMat);
  pad.position.y = 0.08;
  pad.receiveShadow = true;
  g.add(pad);

  // Connecting service driveways reaching out to main highway edge (local -X = +right, +X = -right)
  const dirToRoad = pump.side === 'left' ? -1 : 1;
  for (const rz of [-14, 14]) {
    const ramp = new THREE.Mesh(new THREE.PlaneGeometry(16, 8.2), new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.88 }));
    ramp.rotation.x = -Math.PI / 2;
    ramp.rotation.z = rz < 0 ? dirToRoad * 0.36 : -dirToRoad * 0.36;
    ramp.position.set(dirToRoad * 12.2, 0.05, rz);
    g.add(ramp);
  }

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.45, metalness: 0.2 });
  for (const [px, pz] of [[-6.5, -7.5], [6.5, -7.5], [-6.5, 7.5], [6.5, 7.5]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 6.2, 8), pillarMat);
    p.position.set(px, 3.1, pz);
    p.castShadow = true;
    g.add(p);
  }

  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(15.6, 1.35, 18.5),
    [
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8dc, emissiveIntensity: 0.28 }),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }),
    ],
  );
  canopy.position.y = 6.6;
  canopy.castShadow = true;
  g.add(canopy);

  // Fuel dispenser islands + tall roadside totem pole sign
  for (const dz of [-4.0, 4.0]) {
    const island = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.32, 3.6), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 }));
    island.position.set(0, 0.3, dz);
    g.add(island);
    const dispenser = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 2.1, 1.25),
      new THREE.MeshStandardMaterial({ color: isCng ? 0x10b981 : 0xef4444, roughness: 0.32, metalness: 0.35 }),
    );
    dispenser.position.set(0, 1.38, dz);
    dispenser.castShadow = true;
    g.add(dispenser);
  }

  return g;
}

export function buildWashModel(wash: WashDef, maxAniso: number): THREE.Group {
  const g = new THREE.Group();
  const signTex = createSignTexture(wash.name, `বাস ওয়াশ · ৳${wash.price}`, '#0369a1', '#ffffff', maxAniso, '#38bdf8');
  const pad = new THREE.Mesh(new THREE.BoxGeometry(12, 0.14, 16), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.25 }));
  pad.position.y = 0.07;
  g.add(pad);

  const archMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.4 });
  for (const s of [-5.2, 5.2]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.4, 12.2), archMat);
    wall.position.set(s, 2.7, 0);
    g.add(wall);
  }
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 1.2, 13),
    [
      new THREE.MeshStandardMaterial({ map: signTex }),
      new THREE.MeshStandardMaterial({ map: signTex }),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: 0x0284c7 }),
      new THREE.MeshStandardMaterial({ map: signTex }),
      new THREE.MeshStandardMaterial({ map: signTex }),
    ],
  );
  roof.position.y = 5.6;
  g.add(roof);
  return g;
}

const facadeCache = new Map<string, THREE.CanvasTexture>();
function getFacade(base: string, accent: string, rows: number, cols: number, maxAniso: number): THREE.CanvasTexture {
  const key = `${base}_${accent}_${rows}_${cols}`;
  if (!facadeCache.has(key)) facadeCache.set(key, createBuildingFacadeTexture(base, accent, rows, cols, maxAniso));
  return facadeCache.get(key)!;
}

export function buildLandmarkModel(lm: LandmarkDef, maxAniso: number): THREE.Group {
  const g = new THREE.Group();
  const s = lm.scale ?? 1;

  if (lm.kind === 'monument') {
    // Iconic National Martyrs' Monument (জাতীয় স্মৃতিসৌধ) — Impossible to miss!
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(66, 0.3, 56), new THREE.MeshStandardMaterial({ color: 0x266b2c, roughness: 0.92 }));
    lawn.position.y = 0.12;
    g.add(lawn);

    const brickPlaza = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 0.65, 28), new THREE.MeshStandardMaterial({ color: 0xb53c2e, roughness: 0.85 }));
    brickPlaza.position.set(0, 0.38, -2);
    g.add(brickPlaza);

    // Reflecting pool in front of the 7 towers
    const pool = new THREE.Mesh(
      new THREE.BoxGeometry(28, 0.12, 16),
      new THREE.MeshStandardMaterial({ color: 0x0d7490, roughness: 0.1, metalness: 0.55 }),
    );
    pool.position.set(0, 0.45, 16);
    g.add(pool);
    const walkway = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.25, 18), new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.85 }));
    walkway.position.set(0, 0.55, 16);
    g.add(walkway);

    // 7 iconic rising triangular planes
    const concrete = new THREE.MeshStandardMaterial({ color: 0xf3f4f6, roughness: 0.58, metalness: 0.08 });
    for (let i = 0; i < 7; i++) {
      const h = 16 + i * 5.8;
      const w = 19 - i * 1.5;
      const shape = new THREE.Shape();
      shape.moveTo(-w * 0.5, 0);
      shape.lineTo(0, h);
      shape.lineTo(w * 0.5, 0);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.0, bevelEnabled: false });
      const plane = new THREE.Mesh(geo, concrete);
      plane.position.set(0, 0.72, (i - 3) * 2.5 - 3);
      plane.castShadow = true;
      g.add(plane);
    }

    // Tall Bangladesh National Flag!
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 18, 8), new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.7 }));
    pole.position.set(-18, 9, 14);
    g.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.1), new THREE.MeshBasicMaterial({ color: 0x006a4e, side: THREE.DoubleSide }));
    flag.position.set(-15.4, 16.2, 14);
    g.add(flag);
    const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 16), new THREE.MeshBasicMaterial({ color: 0xf42a41, side: THREE.DoubleSide }));
    sunDisc.position.set(-15.6, 16.2, 14.04);
    g.add(sunDisc);

    // Prominent dual-sided signboards facing road & approaching traffic (zero mirroring!)
    const mSign = createSignTexture("জাতীয় স্মৃতিসৌধ", "National Martyrs' Monument · সাভার", '#991b1b', '#ffffff', maxAniso, '#fde047');
    const signMat = new THREE.MeshBasicMaterial({ map: mSign, side: THREE.FrontSide });
    const sFront = new THREE.Mesh(new THREE.PlaneGeometry(18, 4.4), signMat);
    sFront.position.set(0, 4.8, 27);
    g.add(sFront);
    const sSideL = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.8), signMat);
    sSideL.position.set(-22, 4.8, 18);
    sSideL.rotation.y = -Math.PI * 0.5;
    g.add(sSideL);
    const sSideR = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.8), signMat);
    sSideR.position.set(22, 4.8, 18);
    sSideR.rotation.y = Math.PI * 0.5;
    g.add(sSideR);
    return g;
  }

  if (lm.id === 'l_songsod') {
    // Iconic Jatiya Sangsad Bhaban (জাতীয় সংসদ ভবন) by Louis Kahn!
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(78, 0.35, 62), new THREE.MeshStandardMaterial({ color: 0x266b2c, roughness: 0.92 }));
    lawn.position.y = 0.15;
    g.add(lawn);
    // Reflecting Parliament Lake surrounding South Plaza
    const lake = new THREE.Mesh(new THREE.BoxGeometry(72, 0.14, 24), new THREE.MeshStandardMaterial({ color: 0x0e6b80, roughness: 0.14, metalness: 0.45 }));
    lake.position.set(0, 0.32, 18);
    g.add(lake);
    // Stepped South Plaza
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(50, 2.2, 16), new THREE.MeshStandardMaterial({ color: 0xb94a3e, roughness: 0.85 }));
    plaza.position.set(0, 1.1, 6);
    g.add(plaza);
    const stair = new THREE.Mesh(new THREE.BoxGeometry(20, 1.8, 12), new THREE.MeshStandardMaterial({ color: 0xc2b8aa, roughness: 0.78 }));
    stair.position.set(0, 1.1, 14);
    g.add(stair);

    // Monumental brutalist grey concrete outer towers with white marble horizontal bands
    const concrete = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.68 });
    const darkVoid = new THREE.MeshBasicMaterial({ color: 0x111827 });
    const marble = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });

    const core = new THREE.Mesh(new THREE.BoxGeometry(40, 22, 26), concrete);
    core.position.set(0, 11, -6);
    core.castShadow = true;
    g.add(core);
    // Central tall octagonal assembly chamber rising above perimeter blocks
    const chamber = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 28, 8), concrete);
    chamber.position.set(0, 14, -6);
    g.add(chamber);
    const chamberRing = new THREE.Mesh(new THREE.CylinderGeometry(12.3, 12.3, 0.9, 8), marble);
    chamberRing.position.set(0, 23.5, -6);
    g.add(chamberRing);

    // Iconic white marble horizontal bands across facade
    for (const by of [6.5, 12.2, 17.8]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(40.8, 0.65, 26.8), marble);
      band.position.set(0, by, -6);
      g.add(band);
    }

    // Recessed iconic geometric cutouts (large circles + equilateral triangles on front & sides!)
    for (const cx of [-12.5, 0, 12.5]) {
      const hole = new THREE.Mesh(new THREE.CircleGeometry(cx === 0 ? 4.4 : 3.2, 24), darkVoid);
      hole.position.set(cx, 12.5, 7.25);
      g.add(hole);
    }
    const triShape = new THREE.Shape();
    triShape.moveTo(-4.2, 0);
    triShape.lineTo(0, 7.4);
    triShape.lineTo(4.2, 0);
    triShape.closePath();
    const triGeo = new THREE.ShapeGeometry(triShape);
    for (const tx of [-7.5, 7.5]) {
      const tri = new THREE.Mesh(triGeo, darkVoid);
      tri.position.set(tx, 5.2, 7.25);
      g.add(tri);
    }
    // Side circular cutouts
    for (const sx of [-1, 1]) {
      const sideHole = new THREE.Mesh(new THREE.CircleGeometry(3.8, 22), darkVoid);
      sideHole.position.set(sx * 20.25, 12.5, -6);
      sideHole.rotation.y = sx * Math.PI * 0.5;
      g.add(sideHole);
    }

    // Grand dual-sided signboard (FrontSide, zero mirroring!)
    const pSign = createSignTexture('জাতীয় সংসদ ভবন', 'National Parliament · শেরেবাংলা নগর', '#0f172a', '#ffffff', maxAniso, '#facc15');
    const pMat = new THREE.MeshBasicMaterial({ map: pSign, side: THREE.FrontSide });
    const fSign = new THREE.Mesh(new THREE.PlaneGeometry(20, 4.6), pMat);
    fSign.position.set(0, 5.0, 29);
    g.add(fSign);
    for (const sx of [-1, 1]) {
      const sSign = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.8), pMat);
      sSign.position.set(sx * 26, 5.0, 14);
      sSign.rotation.y = sx * Math.PI * 0.5;
      g.add(sSign);
    }
    return g;
  }

  let bodyW = 11 * s;
  let bodyD = 10 * s;
  let signY = 4.6;

  if (lm.kind === 'mosque' || lm.kind === 'madrasa') {
    bodyW = 14 * s;
    bodyD = 12 * s;
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.4, metalness: 0.2 });
    const hall = new THREE.Mesh(new THREE.BoxGeometry(bodyW, 6.2 * s, bodyD), wallMat);
    hall.position.y = 3.1 * s;
    hall.castShadow = true;
    g.add(hall);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4.2 * s, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), greenMat);
    dome.position.y = 6.2 * s;
    g.add(dome);
    for (const mx of [-6.2 * s, 6.2 * s]) {
      const min = new THREE.Mesh(new THREE.CylinderGeometry(0.65 * s, 0.85 * s, 13 * s, 8), wallMat);
      min.position.set(mx, 6.5 * s, 5.2 * s);
      g.add(min);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.75 * s, 1.8 * s, 8), greenMat);
      cap.position.set(mx, 13.8 * s, 5.2 * s);
      g.add(cap);
    }
    signY = 5.4 * s;
  } else if (lm.kind === 'pond' || lm.kind === 'lake') {
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(lm.kind === 'lake' ? 44 : 20, lm.kind === 'lake' ? 28 : 14),
      new THREE.MeshStandardMaterial({ color: 0x0f5c6e, roughness: 0.16, metalness: 0.35 }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.06;
    g.add(water);
    bodyW = lm.kind === 'lake' ? 30 : 14;
    bodyD = lm.kind === 'lake' ? 18 : 10;
    signY = 2.8;
  } else if (lm.kind === 'park' || lm.kind === 'nursery') {
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(24 * s, 20 * s), new THREE.MeshStandardMaterial({ color: 0x2f6a34, roughness: 0.9 }));
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = 0.05;
    g.add(lawn);
    for (let i = 0; i < 4; i++) {
      const tree = buildTreeModel();
      tree.position.set((i % 2 === 0 ? -6 : 6) * s, 0, (i < 2 ? -5 : 5) * s);
      g.add(tree);
    }
    bodyW = 14 * s;
    bodyD = 12 * s;
    signY = 3.2;
  } else if (lm.kind === 'army_gate') {
    const gateMat = new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.65 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    for (const sx of [-7, 7]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(2.2, 6.2, 2.2), white);
      p.position.set(sx, 3.1, 0);
      g.add(p);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(17.5, 2.2, 2.8), gateMat);
    lintel.position.y = 6.2;
    g.add(lintel);
    const signTex = createSignTexture(lm.name, 'SAVAR CANTONMENT', '#365314', '#fef08a', maxAniso);
    const sMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide });
    const fSign = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), sMat);
    fSign.position.set(0, 6.2, 1.48);
    const bSign = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), sMat);
    bSign.position.set(0, 6.2, -1.48);
    bSign.rotation.y = Math.PI;
    g.add(fSign, bSign);
    return g;
  } else if (lm.kind === 'fountain') {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.2, 1.1, 16), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6 }));
    ring.position.y = 0.55;
    g.add(ring);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.15, metalness: 0.3 }));
    pool.position.y = 1.05;
    g.add(pool);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.2, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.5 }));
    spire.position.y = 3.1;
    g.add(spire);
    bodyW = 8;
    bodyD = 8;
    signY = 3.6;
  } else if (lm.kind === 'stadium') {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(24 * s, 21 * s, 11, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65, side: THREE.DoubleSide }));
    bowl.position.y = 5.5;
    g.add(bowl);
    bodyW = 28 * s;
    bodyD = 28 * s;
    signY = 7.5;
  } else if (lm.kind === 'metro_station') {
    const mat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.45, metalness: 0.35 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(11, 3.6, 30 * s), mat);
    deck.position.y = 10.5;
    g.add(deck);
    for (const pz of [-10, 0, 10]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 9, 10), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.75 }));
      col.position.set(0, 4.5, pz);
      g.add(col);
    }
    bodyW = 12;
    bodyD = 24;
    signY = 10.5;
  } else {
    const isTall = lm.kind === 'tower' || lm.kind === 'hospital' || lm.kind === 'apartment';
    const isWide = lm.kind === 'factory' || lm.kind === 'market' || lm.kind === 'depot';
    bodyW = (isWide ? 18 : 11) * s;
    bodyD = (isWide ? 14 : 10) * s;
    const bh = (isTall ? 15 + Math.random() * 8 : isWide ? 7.5 : 8.5) * s;
    const color =
      lm.color ||
      (lm.kind === 'hospital'
        ? '#f1f5f9'
        : lm.kind === 'school'
          ? '#fde68a'
          : lm.kind === 'police'
            ? '#cbd5e1'
            : lm.kind === 'govt'
              ? '#e2e8f0'
              : ['#d6d3d1', '#cbd5e1', '#e5e0d5', '#cbd0d6'][Math.floor(Math.random() * 4)]);
    const accent = lm.kind === 'hospital' ? '#0284c7' : lm.kind === 'factory' ? '#475569' : '#334155';
    const tex = getFacade(color, accent, isTall ? 5 : 2, isWide ? 5 : 3, maxAniso);
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bh, bodyD), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }));
    bMesh.position.y = bh * 0.5;
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    g.add(bMesh);

    // Architectural roof parapet cornice, BD black water tank & front shop awning!
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW + 0.5, 0.58, bodyD + 0.5),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72 }),
    );
    parapet.position.y = bh + 0.28;
    g.add(parapet);
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.72, 1.35, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 }),
    );
    tank.position.set(bodyW * 0.22, bh + 1.1, -bodyD * 0.18);
    g.add(tank);
    if (lm.kind === 'market' || lm.kind === 'restaurant' || lm.kind === 'depot') {
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(bodyW - 0.6, 0.22, 2.2),
        new THREE.MeshStandardMaterial({ color: lm.kind === 'restaurant' ? 0xb91c1c : 0x0f766e, roughness: 0.65 }),
      );
      awning.position.set(0, 3.05, bodyD * 0.5 + 1.0);
      awning.rotation.x = 0.24;
      g.add(awning);
    }
    signY = Math.min(bh - 1.2, 5.2);
  }

  // Crisp Bengali/English signboards on FRONT (facing road) AND BOTH APPROACHING SIDES!
  const bg =
    lm.kind === 'hospital'
      ? '#0369a1'
      : lm.kind === 'mosque' || lm.kind === 'madrasa'
        ? '#065f46'
        : lm.kind === 'police'
          ? '#1e3a8a'
          : lm.kind === 'restaurant'
            ? '#b91c1c'
            : '#1e293b';
  const signTex = createSignTexture(lm.name, undefined, bg, '#ffffff', maxAniso, '#eab308');
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide });
  const signW = Math.min(14, Math.max(7.2, lm.name.length * 0.42));

  // Front signboard (+Z facing highway)
  const frontSign = new THREE.Mesh(new THREE.PlaneGeometry(signW, 2.4), signMat);
  frontSign.position.set(0, signY, bodyD * 0.5 + 0.35);
  g.add(frontSign);

  // Side signboards (-X & +X) so drivers read names clearly while approaching OR departing!
  for (const sx of [-1, 1]) {
    const sideSign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(12, bodyD * 0.92), 2.3), signMat);
    sideSign.position.set(sx * (bodyW * 0.5 + 0.35), signY, 0);
    sideSign.rotation.y = sx * Math.PI * 0.5;
    g.add(sideSign);
  }

  return g;
}

export function buildTreeModel(): THREE.Group {
  const g = new THREE.Group();
  const h = 4.4 + Math.random() * 3.4;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.34, h, 8),
    new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.94 }),
  );
  trunk.position.y = h * 0.5;
  trunk.rotation.z = (Math.random() - 0.5) * 0.08;
  trunk.castShadow = true;
  g.add(trunk);

  const leafShades = [0x1c4717, 0x265c1f, 0x163812, 0x2e6b24];
  const clusters: Array<[number, number, number, number]> = [
    [0, h + 0.7, 0, 1.8 + Math.random() * 0.6],
    [-1.1, h + 0.25, 0.6, 1.35 + Math.random() * 0.4],
    [1.15, h + 0.35, -0.5, 1.3 + Math.random() * 0.4],
    [0.2, h + 1.45, -0.35, 1.2 + Math.random() * 0.35],
  ];
  for (const [cx, cy, cz, rad] of clusters) {
    const mat = new THREE.MeshStandardMaterial({
      color: leafShades[Math.floor(Math.random() * leafShades.length)],
      roughness: 0.88,
    });
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 1), mat);
    puff.scale.set(1.15, 0.72, 1.1);
    puff.position.set(cx, cy, cz);
    puff.castShadow = true;
    g.add(puff);
  }
  return g;
}

export function buildOverbridgeModel(
  name: string,
  style: 'foot' | 'traffic' | 'flyover' | 'elevated' | 'metro',
  spanWidth: number,
  maxAniso: number,
): THREE.Group {
  const g = new THREE.Group();
  const concrete = new THREE.MeshStandardMaterial({ color: style === 'metro' ? 0xe2e8f0 : 0x94a3b8, roughness: 0.72 });
  const steelBlue = new THREE.MeshStandardMaterial({ color: style === 'foot' ? 0x0284c7 : 0x475569, roughness: 0.42, metalness: 0.55 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5, metalness: 0.3 });

  const deckH = style === 'metro' ? 11.4 : style === 'elevated' ? 10.4 : style === 'flyover' ? 8.2 : 6.4;
  const deckDepth = style === 'foot' ? 3.2 : style === 'metro' ? 9.2 : 11.4;

  // Main deck slab
  const deck = new THREE.Mesh(new THREE.BoxGeometry(spanWidth, style === 'foot' ? 0.6 : 1.5, deckDepth), style === 'foot' ? steelBlue : concrete);
  deck.position.y = deckH;
  deck.castShadow = true;
  g.add(deck);

  if (style === 'foot') {
    // Realistic Dhaka foot overbridge: yellow truss cage + overhead canopy + double stairs on both ends!
    for (const s of [-1, 1]) {
      // Side safety grill bars & corrugated canopy pillars
      const rail = new THREE.Mesh(new THREE.BoxGeometry(spanWidth, 1.2, 0.14), yellow);
      rail.position.set(0, deckH + 0.88, s * (deckDepth * 0.48));
      g.add(rail);
      for (let x = -spanWidth * 0.46; x <= spanWidth * 0.46; x += 4.2) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.7, 0.16), steelBlue);
        post.position.set(x, deckH + 1.5, s * (deckDepth * 0.48));
        g.add(post);
      }

      // Support steel columns at curb
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, deckH, 8), concrete);
      col.position.set(s * (spanWidth * 0.5 - 0.8), deckH * 0.5, 0);
      g.add(col);

      // Sloped staircase descending onto footpath on BOTH sides!
      const stair = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 11.5), steelBlue);
      stair.position.set(s * (spanWidth * 0.5 + 0.4), deckH * 0.5, 5.2);
      stair.rotation.x = 0.52;
      g.add(stair);
      const stairRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 11.5), yellow);
      stairRail.position.set(s * (spanWidth * 0.5 + 1.65), deckH * 0.5 + 0.65, 5.2);
      stairRail.rotation.x = 0.52;
      g.add(stairRail);
    }
    // Overhead rain shade canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 1.0, 0.25, deckDepth + 0.9), new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.45, metalness: 0.4 }));
    canopy.position.y = deckH + 2.85;
    g.add(canopy);
  } else if (style === 'metro') {
    // Dhaka Metro Rail (MRT-6): flared hammerhead piers + U-girder + catenary overhead steel arches
    for (const s of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, deckH - 1.2, 10), concrete);
      pier.position.set(s * (spanWidth * 0.38), (deckH - 1.2) * 0.5, 0);
      g.add(pier);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.2, 4.4), concrete);
      cap.position.set(s * (spanWidth * 0.38), deckH - 0.8, 0);
      g.add(cap);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(spanWidth, 1.6, 0.45), new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.4 }));
      wall.position.set(0, deckH + 1.1, s * (deckDepth * 0.46));
      g.add(wall);
    }
    for (let x = -spanWidth * 0.4; x <= spanWidth * 0.4; x += 8) {
      const gantry = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.8, deckDepth), steelBlue);
      gantry.position.set(x, deckH + 2.8, 0);
      g.add(gantry);
    }
  } else {
    // Longer Flyover / Elevated Expressway: tall box girder, flared concrete piers & continuous approach viaducts!
    const extraSpan = style === 'elevated' ? 68 : 42;
    const fullW = spanWidth + extraSpan;
    const bigDeck = new THREE.Mesh(new THREE.BoxGeometry(fullW, 1.8, deckDepth + 1.4), concrete);
    bigDeck.position.y = deckH + 0.2;
    g.add(bigDeck);
    for (const px of [-fullW * 0.42, -spanWidth * 0.42, spanWidth * 0.42, fullW * 0.42]) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.3, deckH, 10), concrete);
      pier.position.set(px, deckH * 0.5, 0);
      g.add(pier);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.1, deckDepth * 0.8), concrete);
      cap.position.set(px, deckH - 0.55, 0);
      g.add(cap);
    }
    for (const s of [-1, 1]) {
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(fullW, 1.2, 0.45), yellow);
      barrier.position.set(0, deckH + 1.35, s * ((deckDepth + 1.0) * 0.48));
      g.add(barrier);
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(32, 1.15, deckDepth), concrete);
      ramp.position.set(s * (fullW * 0.5 + 14.5), deckH * 0.5, 0);
      ramp.rotation.z = s * -0.28;
      g.add(ramp);
    }
  }

  const signTex = createSignTexture(name, undefined, style === 'metro' ? '#0f766e' : '#0f172a', '#ffffff', maxAniso, '#facc15');
  const sMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide });
  for (const sz of [-1, 1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 2.3), sMat);
    sign.position.set(0, deckH + (style === 'foot' ? 1.8 : 0.9), sz * (deckDepth * 0.54));
    if (sz < 0) sign.rotation.y = Math.PI;
    g.add(sign);
  }

  return g;
}

export function buildTrafficSignalAndPolice(
  name: string,
  spanWidth: number,
  maxAniso: number,
): {
  group: THREE.Group;
  redMat: THREE.MeshStandardMaterial;
  yellowMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
  armPivot: THREE.Object3D;
} {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });

  // Overhead highway signal gantry spanning 4-lane corridor
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 8.2, 8), poleMat);
    post.position.set(sx * (spanWidth * 0.5 + 1.0), 4.1, 0);
    g.add(post);
  }
  const cross = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 2.8, 0.42, 0.42), poleMat);
  cross.position.set(0, 8.0, 0);
  g.add(cross);

  // Glowing Red / Yellow / Green signal materials shared across both gantry faces
  const redMat = new THREE.MeshStandardMaterial({ color: 0x450a0a, emissive: 0xef4444, emissiveIntensity: 0.15, roughness: 0.2 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0x422006, emissive: 0xfacc15, emissiveIntensity: 0.15, roughness: 0.2 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x052e16, emissive: 0x22c55e, emissiveIntensity: 0.15, roughness: 0.2 });

  for (const lx of [-spanWidth * 0.25, spanWidth * 0.25]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.88, 2.35, 0.55), housingMat);
    box.position.set(lx, 7.65, 0);
    g.add(box);
    for (const faceZ of [-0.3, 0.3]) {
      const rBulb = new THREE.Mesh(new THREE.CircleGeometry(0.26, 14), redMat);
      rBulb.position.set(lx, 8.38, faceZ);
      if (faceZ < 0) rBulb.rotation.y = Math.PI;
      const yBulb = new THREE.Mesh(new THREE.CircleGeometry(0.26, 14), yellowMat);
      yBulb.position.set(lx, 7.65, faceZ);
      if (faceZ < 0) yBulb.rotation.y = Math.PI;
      const gBulb = new THREE.Mesh(new THREE.CircleGeometry(0.26, 14), greenMat);
      gBulb.position.set(lx, 6.92, faceZ);
      if (faceZ < 0) gBulb.rotation.y = Math.PI;
      g.add(rBulb, yBulb, gBulb);
    }
  }

  // Junction Name Sign on both faces of gantry (zero mirroring!)
  const sTex = createSignTexture(name, 'ট্রাফিক সিগন্যাল', '#0f172a', '#ffffff', maxAniso, '#facc15');
  const sMat = new THREE.MeshBasicMaterial({ map: sTex, side: THREE.FrontSide });
  const boardF = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 1.9), sMat);
  boardF.position.set(0, 8.65, 0.28);
  const boardB = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 1.9), sMat);
  boardB.position.set(0, 8.65, -0.28);
  boardB.rotation.y = Math.PI;
  g.add(boardF, boardB);

  // Bangladesh Traffic Police Box (white & blue stripes) on center median edge
  const pBox = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 2.6), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 }));
  base.position.y = 1.2;
  pBox.add(base);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.45, 2.68), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 }));
  stripe.position.y = 1.1;
  pBox.add(stripe);
  const pRoof = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.3, 3.3), new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 }));
  pRoof.position.y = 2.55;
  pBox.add(pRoof);
  pBox.position.set(0, 0, -2.4);
  g.add(pBox);

  // Uniformed BD Traffic Police Officer (sky-blue shirt, navy trousers, white sleeves, waving right arm!)
  const cop = new THREE.Group();
  const navy = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
  const skyShirt = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.72 });
  const whiteSleeve = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const skin = new THREE.MeshStandardMaterial({ color: 0x8d5f3e, roughness: 0.7 });
  const vest = new THREE.MeshStandardMaterial({ color: 0x84cc16, emissive: 0x4d7c0f, emissiveIntensity: 0.3, roughness: 0.55 });

  for (const sx of [-0.1, 0.1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.62, 4, 8), navy);
    leg.position.set(sx, 0.42, 0);
    cop.add(leg);
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.38, 6, 10), skyShirt);
  torso.position.y = 1.12;
  cop.add(torso);
  const refVest = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.21, 0.34, 10), vest);
  refVest.position.y = 1.12;
  cop.add(refVest);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skin);
  head.position.y = 1.58;
  cop.add(head);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
  cap.position.y = 1.72;
  cop.add(cap);

  const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.42, 4, 8), whiteSleeve);
  lArm.position.set(-0.24, 1.05, 0);
  cop.add(lArm);

  const armPivot = new THREE.Group();
  armPivot.position.set(0.24, 1.32, 0);
  const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.42, 4, 8), whiteSleeve);
  rArm.position.set(0, -0.22, 0);
  armPivot.add(rArm);
  // White traffic baton in officer's hand
  const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.38, 6), new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.4 }));
  baton.position.set(0, -0.52, 0.08);
  baton.rotation.x = Math.PI * 0.4;
  armPivot.add(baton);
  cop.add(armPivot);

  cop.position.set(0, 0, 0.55);
  cop.scale.setScalar(1.18);
  g.add(cop);

  return { group: g, redMat, yellowMat, greenMat, armPivot };
}
