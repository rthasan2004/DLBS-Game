import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BatteryCharging, Check, Move3d, Play, Pause, Wrench, X } from 'lucide-react';
import { toLandscapeDragDelta } from './OrientationGuard';
import {
  BATTERY_PARTS,
  DECOR_OPTIONS,
  DRIVER_OPTIONS,
  FRAME_COLORS,
  HANDLE_OPTIONS,
  HOOD_COLORS,
  RICKSHAW_TIERS,
  loadRickshawCustom,
  persistRickshawCustom,
  type RickshawBatteryType,
  type RickshawCustomState,
  type RickshawDecorStyle,
  type RickshawDriverStyle,
  type RickshawHandleStyle,
} from '../game/rickshawCatalog';
import {
  animateRickshawRig,
  applyRickshawPaint,
  buildRickshawModel,
  type RickshawRig,
} from '../game/rickshawModels';
import { GarageItemThumb } from './GarageItemThumb';

export { RICKSHAW_TIERS, loadRickshawCustom, persistRickshawCustom };
export type { RickshawCustomState };

type GarageTab = 'rickshaw' | 'driver' | 'decor' | 'handle' | 'parts';

const GARAGE_TABS: Array<{ id: GarageTab; label: string }> = [
  { id: 'rickshaw', label: 'রিকশা' },
  { id: 'driver', label: 'চালক' },
  { id: 'decor', label: 'সাজসজ্জা' },
  { id: 'handle', label: 'হ্যান্ডেল' },
  { id: 'parts', label: 'পার্টস' },
];

interface RickshawGarageModalProps {
  cash: number;
  batteryPct: number;
  custom: RickshawCustomState;
  onUpdateCustom: (next: RickshawCustomState, spendCash: number, fullCharge?: boolean) => void;
  onClose: () => void;
}

interface PreviewConfig {
  tier: 1 | 2 | 3 | 4;
  driverStyle: RickshawDriverStyle;
  decorStyle: RickshawDecorStyle;
  handleStyle: RickshawHandleStyle;
  batteryType: RickshawBatteryType;
  frameColor: string;
  hoodColor: string;
}

export const RickshawGarageModal: React.FC<RickshawGarageModalProps> = ({
  cash,
  batteryPct,
  custom,
  onUpdateCustom,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rigRef = useRef<RickshawRig | null>(null);
  const orbitRef = useRef({ yaw: 0.88, pitch: 0.24, dist: 4.35, dragging: false, lx: 0, ly: 0 });
  const spinDemoRef = useRef(false);
  const animPhaseRef = useRef({ wheel: 0, crank: 0.55 });

  const [tab, setTab] = useState<GarageTab>('rickshaw');
  const [pedalDemo, setPedalDemo] = useState(false);
  const [msg, setMsg] = useState('');
  const [contextLost, setContextLost] = useState(false);

  const [preview, setPreview] = useState<PreviewConfig>({
    tier: custom.tier,
    driverStyle: custom.driverStyle,
    decorStyle: custom.decorStyle,
    handleStyle: custom.handleStyle,
    batteryType: custom.batteryType,
    frameColor: custom.frameColor,
    hoodColor: custom.hoodColor,
  });

  useEffect(() => {
    setPreview({
      tier: custom.tier,
      driverStyle: custom.driverStyle,
      decorStyle: custom.decorStyle,
      handleStyle: custom.handleStyle,
      batteryType: custom.batteryType,
      frameColor: custom.frameColor,
      hoodColor: custom.hoodColor,
    });
  }, [custom]);

  useEffect(() => {
    spinDemoRef.current = pedalDemo;
  }, [pedalDemo]);

  const flash = (t: string) => {
    setMsg(t);
    window.setTimeout(() => setMsg(''), 2600);
  };

  // Top 3D Showroom Viewport: drag anywhere on viewport with finger or mouse to inspect 360°
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(el.clientWidth || window.innerWidth, Math.max(180, el.clientHeight || 280));
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x132028);
    scene.fog = new THREE.Fog(0x132028, 12, 28);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      (el.clientWidth || window.innerWidth) / Math.max(180, el.clientHeight || 280),
      0.2,
      50,
    );

    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 1.1);
    const key = new THREE.DirectionalLight(0xfff7ed, 2.2);
    key.position.set(5, 9, 7);
    const rim = new THREE.PointLight(0x38bdf8, 1.6, 18);
    rim.position.set(-5, 3.8, -4.5);
    const warmFill = new THREE.PointLight(0xfde047, 1.2, 16);
    warmFill.position.set(4.5, 2.8, -3.5);
    scene.add(hemi, key, rim, warmFill);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(6.5, 6.5, 0.2, 40),
      new THREE.MeshStandardMaterial({ color: 0x19252d, roughness: 0.34, metalness: 0.42 }),
    );
    floor.position.y = -0.1;
    scene.add(floor);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.05, 2.18, 40),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.015;
    scene.add(ring);

    const rig = buildRickshawModel(preview.frameColor, preview.hoodColor, {
      isPlayer: true,
      tier: preview.tier,
      driverStyle: preview.driverStyle,
      decorStyle: preview.decorStyle,
      handleStyle: preview.handleStyle,
      batteryType: preview.batteryType,
    });
    if (rig.tier >= 3 || rig.decorStyle === 'led_festoon') {
      rig.headlightMat.emissiveIntensity = 2.4;
      rig.ledMats.forEach((m) => (m.emissiveIntensity = 2.0));
    }
    rigRef.current = rig;
    scene.add(rig.group);

    const onResize = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = Math.max(180, el.clientHeight || 280);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!orbitRef.current.dragging) {
        orbitRef.current.yaw += 0.0025;
      }
      if (spinDemoRef.current && rigRef.current) {
        animPhaseRef.current.wheel += dt * 4.5;
        animPhaseRef.current.crank += dt * 5.2;
        const demoSteer = Math.sin(now * 0.0018) * 0.22;
        animateRickshawRig(rigRef.current, animPhaseRef.current.wheel, animPhaseRef.current.crank, demoSteer);
      }

      const { yaw, pitch, dist } = orbitRef.current;
      camera.position.set(
        Math.sin(yaw) * Math.cos(pitch) * dist,
        Math.sin(pitch) * dist + 0.92,
        Math.cos(yaw) * Math.cos(pitch) * dist,
      );
      camera.lookAt(0, 0.94, 0.04);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      rigRef.current = null;
      sceneRef.current = null;
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild 3D showroom rickshaw + driver live whenever any structural part changes!
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const cur = rigRef.current;
    const needsRebuild =
      !cur ||
      cur.tier !== preview.tier ||
      cur.driverStyle !== preview.driverStyle ||
      cur.decorStyle !== preview.decorStyle ||
      cur.handleStyle !== preview.handleStyle ||
      cur.batteryType !== preview.batteryType;

    if (needsRebuild) {
      if (cur) scene.remove(cur.group);
      const nextRig = buildRickshawModel(preview.frameColor, preview.hoodColor, {
        isPlayer: true,
        tier: preview.tier,
        driverStyle: preview.driverStyle,
        decorStyle: preview.decorStyle,
        handleStyle: preview.handleStyle,
        batteryType: preview.batteryType,
      });
      if (nextRig.tier >= 3 || nextRig.decorStyle === 'led_festoon') {
        nextRig.headlightMat.emissiveIntensity = 2.4;
        nextRig.ledMats.forEach((m) => (m.emissiveIntensity = 2.0));
      }
      animateRickshawRig(nextRig, animPhaseRef.current.wheel, animPhaseRef.current.crank, 0);
      rigRef.current = nextRig;
      scene.add(nextRig.group);
    } else if (cur) {
      applyRickshawPaint(cur, preview.frameColor, preview.hoodColor);
    }
  }, [preview]);

  const activeBatt = BATTERY_PARTS.find((b) => b.id === custom.batteryType) || BATTERY_PARTS[0];

  const renderActionButton = (
    isActive: boolean,
    isOwned: boolean,
    price: number,
    onSelect: () => void,
    onBuy: () => void,
  ) => {
    if (isActive) {
      return (
        <span className="px-3 py-2 rounded-lg bg-[#fde047] text-slate-950 text-xs font-black flex items-center gap-1 shrink-0 whitespace-nowrap">
          <Check className="w-3.5 h-3.5 stroke-[3]" />
          <span>চালু</span>
        </span>
      );
    }
    if (isOwned) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors"
        >
          <Check className="w-3.5 h-3.5 text-emerald-300" />
          <span>ব্যবহার</span>
        </button>
      );
    }
    const short = Math.max(0, price - cash);
    if (short > 0) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onBuy();
          }}
          className="px-2.5 py-2 rounded-lg bg-red-950/80 border border-red-400/50 text-red-200 text-[11px] font-bold shrink-0 whitespace-nowrap tabular-nums"
        >
          আর ৳{short.toLocaleString()} লাগবে
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onBuy();
        }}
        className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shrink-0 whitespace-nowrap tabular-nums transition-colors"
      >
        কিনুন · ৳{price.toLocaleString()}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0b1215] select-none">
      {/* TOP HALF: Interactive 3D Preview of Rickshaw & Driver (Drag with finger or mouse to rotate) */}
      <div className="relative w-full h-[46%] sm:h-[50%] shrink-0 border-b border-white/15 bg-[#132028]">
        <div
          ref={mountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
          onPointerDown={(e) => {
            orbitRef.current.dragging = true;
            orbitRef.current.lx = e.clientX;
            orbitRef.current.ly = e.clientY;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!orbitRef.current.dragging) return;
            const [dx, dy] = toLandscapeDragDelta(
              e.clientX - orbitRef.current.lx,
              e.clientY - orbitRef.current.ly,
            );
            orbitRef.current.lx = e.clientX;
            orbitRef.current.ly = e.clientY;
            orbitRef.current.yaw -= dx * 0.011;
            orbitRef.current.pitch = Math.max(0.06, Math.min(0.72, orbitRef.current.pitch + dy * 0.007));
          }}
          onPointerUp={() => {
            orbitRef.current.dragging = false;
          }}
          onPointerCancel={() => {
            orbitRef.current.dragging = false;
          }}
        />

        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#132028] text-slate-300 text-xs font-bold">
            3D প্রিভিউ রিলোড হচ্ছে…
          </div>
        )}

        {/* Top Bar Overlay over 3D Preview */}
        <div className="absolute top-0 left-0 right-0 flex items-start justify-between gap-2 p-2.5 sm:p-4 pointer-events-none">
          <div className="pointer-events-auto bg-[#0b1215]/90 border border-[#fde047]/40 rounded-xl px-3 py-1.5 shadow-lg">
            <div className="flex items-center gap-2.5">
              <h2 className="text-sm sm:text-base font-black text-[#fde047] whitespace-nowrap">রিকশা গ্যারেজ</h2>
              <span className="text-xs font-mono-tabular text-emerald-300 font-black">
                ৳{cash.toLocaleString()}
              </span>
            </div>
            <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
              <Move3d className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span>আঙুল দিয়ে ঘুরিয়ে দেখুন · {activeBatt.name}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="গ্যারেজ বন্ধ করুন"
            className="pointer-events-auto w-10 h-10 rounded-xl bg-[#0b1215]/90 border border-white/20 hover:bg-slate-800 text-white flex items-center justify-center shadow-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Bottom-right live pedal test toggle on 3D preview */}
        <button
          type="button"
          onClick={() => setPedalDemo((v) => !v)}
          className="absolute bottom-2.5 right-2.5 sm:bottom-3 sm:right-4 px-3 py-1.5 rounded-lg bg-[#0b1215]/90 border border-white/20 text-[11px] font-bold text-slate-100 hover:bg-slate-800 flex items-center gap-1.5 shadow-lg"
        >
          {pedalDemo ? <Pause className="w-3.5 h-3.5 text-amber-300" /> : <Play className="w-3.5 h-3.5 text-emerald-300" />}
          <span className="whitespace-nowrap">{pedalDemo ? 'প্যাডেল থামান' : 'প্যাডেল চালান'}</span>
        </button>

        {msg && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-xl bg-emerald-700 border border-emerald-300 text-xs font-bold text-white shadow-xl whitespace-nowrap pointer-events-none">
            {msg}
          </div>
        )}
      </div>

      {/* BOTTOM HALF: 5-Tab Customization Panel */}
      <div className="flex-1 min-h-0 flex flex-col w-full max-w-3xl mx-auto">
        <div className="grid grid-cols-5 gap-1 p-2 bg-[#101c22] border-b border-white/10 shrink-0">
          {GARAGE_TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-2 px-1 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
                  active ? 'bg-[#fde047] text-slate-950 font-black shadow-sm' : 'bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto bsbd-scroll p-3 space-y-2.5">
          {/* TAB 1: রিকশা (4 Models + Frame Paint) */}
          {tab === 'rickshaw' && (
            <>
              <div className="space-y-2">
                {RICKSHAW_TIERS.map((spec) => {
                  const owned = custom.ownedTiers.includes(spec.tier);
                  const active = custom.tier === spec.tier;
                  const previewing = preview.tier === spec.tier;
                  return (
                    <div
                      key={spec.tier}
                      onClick={() => setPreview((p) => ({ ...p, tier: spec.tier }))}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-950/60 border-[#fde047]'
                          : previewing
                            ? 'bg-sky-950/45 border-sky-400'
                            : 'bg-white/5 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <GarageItemThumb
                          kind="tier"
                          tier={spec.tier}
                          frameColor={preview.frameColor}
                          hoodColor={preview.hoodColor}
                        />
                        <div className="min-w-0">
                          <div className="font-black text-xs sm:text-sm text-white flex items-center gap-1.5">
                            {owned && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                            <span>{spec.name}</span>
                            {previewing && !active && <span className="text-[11px] font-bold text-sky-300">· প্রিভিউ</span>}
                          </div>
                          <div className="text-[11px] text-slate-300 truncate">{spec.subtitle}</div>
                          <div className="text-[11px] text-emerald-300 font-bold tabular-nums">
                            সর্বোচ্চ গতি {spec.maxSpeedKmh} কিমি/ঘ. · ব্যাটারি {spec.batteryCapLabel}
                          </div>
                        </div>
                      </div>
                      {renderActionButton(
                        active,
                        owned,
                        spec.price,
                        () => {
                          setPreview((p) => ({ ...p, tier: spec.tier }));
                          onUpdateCustom({ ...custom, tier: spec.tier }, 0);
                          flash(`${spec.name} চালু হয়েছে!`);
                        },
                        () => {
                          setPreview((p) => ({ ...p, tier: spec.tier }));
                          if (cash < spec.price) {
                            flash(`আর ৳${(spec.price - cash).toLocaleString()} লাগবে!`);
                            return;
                          }
                          onUpdateCustom(
                            { ...custom, tier: spec.tier, ownedTiers: [...custom.ownedTiers, spec.tier] },
                            spec.price,
                          );
                          flash(`${spec.name} কেনা ও চালু হয়েছে!`);
                        },
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-white/10">
                <div className="text-xs font-bold text-slate-300 mb-2">ফ্রেমের রঙ</div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {FRAME_COLORS.map((c) => {
                    const owned = c.price === 0 || custom.ownedFrameColors.includes(c.hex);
                    const active = custom.frameColor === c.hex;
                    const short = Math.max(0, c.price - cash);
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => {
                          setPreview((p) => ({ ...p, frameColor: c.hex }));
                          if (active) return;
                          if (owned) {
                            onUpdateCustom({ ...custom, frameColor: c.hex }, 0);
                            flash(`ফ্রেমের রঙ: ${c.label}`);
                            return;
                          }
                          if (short > 0) {
                            flash(`আর ৳${short.toLocaleString()} লাগবে!`);
                            return;
                          }
                          onUpdateCustom(
                            {
                              ...custom,
                              frameColor: c.hex,
                              ownedFrameColors: [...custom.ownedFrameColors, c.hex],
                            },
                            c.price,
                          );
                          flash(`ফ্রেমের রঙ: ${c.label} চালু হয়েছে!`);
                        }}
                        className={`p-2 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 transition-colors ${
                          active
                            ? 'border-[#fde047] bg-emerald-950/60'
                            : 'border-white/15 bg-white/5 hover:bg-white/10'
                        }`}
                      >
                        <div className="relative">
                          <span className="block w-6 h-6 rounded-full border border-white/40" style={{ backgroundColor: c.hex }} />
                          {owned && (
                            <Check className="w-3.5 h-3.5 text-emerald-300 bg-slate-950 rounded-full p-0.5 absolute -top-1 -right-1.5" />
                          )}
                        </div>
                        <span className="text-white">{c.label}</span>
                        <span className="text-[10px] font-mono-tabular text-slate-300">
                          {active ? 'চালু' : owned ? 'কেনা' : short > 0 ? `আর ৳${short}` : `৳${c.price}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: চালক */}
          {tab === 'driver' &&
            DRIVER_OPTIONS.map((opt) => {
              const owned = opt.price === 0 || custom.ownedDrivers.includes(opt.id);
              const active = custom.driverStyle === opt.id;
              const previewing = preview.driverStyle === opt.id;
              return (
                <div
                  key={opt.id}
                  onClick={() => setPreview((p) => ({ ...p, driverStyle: opt.id }))}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    active
                      ? 'bg-emerald-950/60 border-[#fde047]'
                      : previewing
                        ? 'bg-sky-950/45 border-sky-400'
                        : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <GarageItemThumb kind="driver" style={opt.id} />
                    <div className="min-w-0">
                      <div className="font-black text-xs sm:text-sm text-white flex items-center gap-1.5">
                        {owned && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                        <span>{opt.name}</span>
                        {previewing && !active && <span className="text-[11px] font-bold text-sky-300">· প্রিভিউ</span>}
                      </div>
                      <div className="text-[11px] text-slate-300 truncate">{opt.subtitle}</div>
                    </div>
                  </div>
                  {renderActionButton(
                    active,
                    owned,
                    opt.price,
                    () => {
                      setPreview((p) => ({ ...p, driverStyle: opt.id }));
                      onUpdateCustom({ ...custom, driverStyle: opt.id }, 0);
                      flash(`${opt.name} চালু হয়েছে!`);
                    },
                    () => {
                      setPreview((p) => ({ ...p, driverStyle: opt.id }));
                      if (cash < opt.price) {
                        flash(`আর ৳${(opt.price - cash).toLocaleString()} লাগবে!`);
                        return;
                      }
                      onUpdateCustom(
                        { ...custom, driverStyle: opt.id, ownedDrivers: [...custom.ownedDrivers, opt.id] },
                        opt.price,
                      );
                      flash(`${opt.name} কেনা ও চালু হয়েছে!`);
                    },
                  )}
                </div>
              );
            })}

          {/* TAB 3: সাজসজ্জা (Floral Hood + Tassels + LED + Hood Colors) */}
          {tab === 'decor' && (
            <>
              <div className="space-y-2">
                {DECOR_OPTIONS.map((opt) => {
                  const owned = opt.price === 0 || custom.ownedDecor.includes(opt.id);
                  const active = custom.decorStyle === opt.id;
                  const previewing = preview.decorStyle === opt.id;
                  return (
                    <div
                      key={opt.id}
                      onClick={() => setPreview((p) => ({ ...p, decorStyle: opt.id }))}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-950/60 border-[#fde047]'
                          : previewing
                            ? 'bg-sky-950/45 border-sky-400'
                            : 'bg-white/5 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <GarageItemThumb kind="decor" style={opt.id} hoodColor={preview.hoodColor} />
                        <div className="min-w-0">
                          <div className="font-black text-xs sm:text-sm text-white flex items-center gap-1.5">
                            {owned && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                            <span>{opt.name}</span>
                            {previewing && !active && <span className="text-[11px] font-bold text-sky-300">· প্রিভিউ</span>}
                          </div>
                          <div className="text-[11px] text-slate-300 truncate">{opt.subtitle}</div>
                        </div>
                      </div>
                      {renderActionButton(
                        active,
                        owned,
                        opt.price,
                        () => {
                          setPreview((p) => ({ ...p, decorStyle: opt.id }));
                          onUpdateCustom({ ...custom, decorStyle: opt.id }, 0);
                          flash(`${opt.name} চালু হয়েছে!`);
                        },
                        () => {
                          setPreview((p) => ({ ...p, decorStyle: opt.id }));
                          if (cash < opt.price) {
                            flash(`আর ৳${(opt.price - cash).toLocaleString()} লাগবে!`);
                            return;
                          }
                          onUpdateCustom(
                            { ...custom, decorStyle: opt.id, ownedDecor: [...custom.ownedDecor, opt.id] },
                            opt.price,
                          );
                          flash(`${opt.name} কেনা ও চালু হয়েছে!`);
                        },
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-white/10">
                <div className="text-xs font-bold text-slate-300 mb-2">হুডের রঙ</div>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                  {HOOD_COLORS.map((c) => {
                    const owned = c.price === 0 || custom.ownedHoodColors.includes(c.hex);
                    const active = custom.hoodColor === c.hex;
                    const short = Math.max(0, c.price - cash);
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => {
                          setPreview((p) => ({ ...p, hoodColor: c.hex }));
                          if (active) return;
                          if (owned) {
                            onUpdateCustom({ ...custom, hoodColor: c.hex }, 0);
                            flash(`হুডের রঙ: ${c.label}`);
                            return;
                          }
                          if (short > 0) {
                            flash(`আর ৳${short.toLocaleString()} লাগবে!`);
                            return;
                          }
                          onUpdateCustom(
                            {
                              ...custom,
                              hoodColor: c.hex,
                              ownedHoodColors: [...custom.ownedHoodColors, c.hex],
                            },
                            c.price,
                          );
                          flash(`হুডের রঙ: ${c.label} চালু হয়েছে!`);
                        }}
                        className={`p-2 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 transition-colors ${
                          active
                            ? 'border-[#fde047] bg-emerald-950/60'
                            : 'border-white/15 bg-white/5 hover:bg-white/10'
                        }`}
                      >
                        <div className="relative">
                          <span className="block w-6 h-6 rounded-full border border-white/40" style={{ backgroundColor: c.hex }} />
                          {owned && (
                            <Check className="w-3.5 h-3.5 text-emerald-300 bg-slate-950 rounded-full p-0.5 absolute -top-1 -right-1.5" />
                          )}
                        </div>
                        <span className="text-white truncate max-w-full">{c.label}</span>
                        <span className="text-[10px] font-mono-tabular text-slate-300">
                          {active ? 'চালু' : owned ? 'কেনা' : short > 0 ? `আর ৳${short}` : `৳${c.price}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* TAB 4: হ্যান্ডেল */}
          {tab === 'handle' &&
            HANDLE_OPTIONS.map((opt) => {
              const owned = opt.price === 0 || custom.ownedHandles.includes(opt.id);
              const active = custom.handleStyle === opt.id;
              const previewing = preview.handleStyle === opt.id;
              return (
                <div
                  key={opt.id}
                  onClick={() => setPreview((p) => ({ ...p, handleStyle: opt.id }))}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    active
                      ? 'bg-emerald-950/60 border-[#fde047]'
                      : previewing
                        ? 'bg-sky-950/45 border-sky-400'
                        : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <GarageItemThumb kind="handle" style={opt.id} />
                    <div className="min-w-0">
                      <div className="font-black text-xs sm:text-sm text-white flex items-center gap-1.5">
                        {owned && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                        <span>{opt.name}</span>
                        {previewing && !active && <span className="text-[11px] font-bold text-sky-300">· প্রিভিউ</span>}
                      </div>
                      <div className="text-[11px] text-slate-300 truncate">{opt.subtitle}</div>
                    </div>
                  </div>
                  {renderActionButton(
                    active,
                    owned,
                    opt.price,
                    () => {
                      setPreview((p) => ({ ...p, handleStyle: opt.id }));
                      onUpdateCustom({ ...custom, handleStyle: opt.id }, 0);
                      flash(`${opt.name} লাগানো হয়েছে!`);
                    },
                    () => {
                      setPreview((p) => ({ ...p, handleStyle: opt.id }));
                      if (cash < opt.price) {
                        flash(`আর ৳${(opt.price - cash).toLocaleString()} লাগবে!`);
                        return;
                      }
                      onUpdateCustom(
                        { ...custom, handleStyle: opt.id, ownedHandles: [...custom.ownedHandles, opt.id] },
                        opt.price,
                      );
                      flash(`${opt.name} কেনা ও লাগানো হয়েছে!`);
                    },
                  )}
                </div>
              );
            })}

          {/* TAB 5: পার্টস (Battery Upgrades + Repair + Full Charge) */}
          {tab === 'parts' && (
            <>
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300">ব্যাটারি পার্টস (সিটের নিচে বসে ও রাস্তায় চার্জ প্রভাব)</div>
                {BATTERY_PARTS.map((batt) => {
                  const owned = batt.price === 0 || custom.ownedBatteries.includes(batt.id);
                  const active = custom.batteryType === batt.id;
                  const previewing = preview.batteryType === batt.id;
                  return (
                    <div
                      key={batt.id}
                      onClick={() => setPreview((p) => ({ ...p, batteryType: batt.id }))}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-950/60 border-[#fde047]'
                          : previewing
                            ? 'bg-sky-950/45 border-sky-400'
                            : 'bg-white/5 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <GarageItemThumb kind="battery" batt={batt.id} />
                        <div className="min-w-0">
                          <div className="font-black text-xs sm:text-sm text-white flex items-center gap-1.5">
                            {owned && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                            <span>{batt.name}</span>
                            {batt.price === 0 && <span className="text-[11px] font-bold text-emerald-300">(ফ্রি)</span>}
                            {previewing && !active && <span className="text-[11px] font-bold text-sky-300">· প্রিভিউ</span>}
                          </div>
                          <div className="text-[11px] text-emerald-300 font-bold">{batt.subtitle}</div>
                        </div>
                      </div>
                      {renderActionButton(
                        active,
                        owned,
                        batt.price,
                        () => {
                          setPreview((p) => ({ ...p, batteryType: batt.id }));
                          onUpdateCustom({ ...custom, batteryType: batt.id }, 0);
                          flash(`${batt.name} সেট করা হয়েছে!`);
                        },
                        () => {
                          setPreview((p) => ({ ...p, batteryType: batt.id }));
                          if (cash < batt.price) {
                            flash(`আর ৳${(batt.price - cash).toLocaleString()} লাগবে!`);
                            return;
                          }
                          onUpdateCustom(
                            { ...custom, batteryType: batt.id, ownedBatteries: [...custom.ownedBatteries, batt.id] },
                            batt.price,
                          );
                          flash(`${batt.name} কেনা ও লাগানো হয়েছে!`);
                        },
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <GarageItemThumb kind="repair" />
                    <div className="min-w-0">
                      <div className="font-bold text-xs sm:text-sm flex items-center gap-1.5 text-white">
                        <Wrench className="w-4 h-4 text-amber-300 shrink-0" />
                        <span>বডি ও চাকা মেরামত</span>
                      </div>
                      <div className="text-[11px] text-slate-300 tabular-nums">বর্তমান অবস্থা: {Math.round(custom.health)}%</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (cash < 100) {
                        flash(`আর ৳${(100 - cash).toLocaleString()} লাগবে!`);
                        return;
                      }
                      onUpdateCustom({ ...custom, health: 100 }, 100);
                      flash('রিক্সা নতুনের মতো মেরামত হয়েছে!');
                    }}
                    className={`px-3 py-2 rounded-lg text-xs font-black shrink-0 whitespace-nowrap tabular-nums ${
                      cash < 100
                        ? 'bg-red-950/80 border border-red-400/50 text-red-200'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    {cash < 100 ? `আর ৳${(100 - cash).toLocaleString()} লাগবে` : 'মেরামত · ৳১০০'}
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <GarageItemThumb kind="charge" />
                    <div className="min-w-0">
                      <div className="font-bold text-xs sm:text-sm flex items-center gap-1.5 text-white">
                        <BatteryCharging className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>ইনস্ট্যান্ট ফুল চার্জ</span>
                      </div>
                      <div className="text-[11px] text-slate-300 tabular-nums">বর্তমান চার্জ: {batteryPct}%</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (cash < 40) {
                        flash(`আর ৳${(40 - cash).toLocaleString()} লাগবে!`);
                        return;
                      }
                      onUpdateCustom(custom, 40, true);
                      flash('ব্যাটারি ১০০% ফুল চার্জ!');
                    }}
                    className={`px-3 py-2 rounded-lg text-xs font-black shrink-0 whitespace-nowrap tabular-nums ${
                      cash < 40
                        ? 'bg-red-950/80 border border-red-400/50 text-red-200'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    {cash < 40 ? `আর ৳${(40 - cash).toLocaleString()} লাগবে` : 'ফুল চার্জ · ৳৪০'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
