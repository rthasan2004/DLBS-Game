import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Bus, CheckCircle2, ChevronDown, MapPin, Move3d, Play, Route, Settings2, Sparkles, Trophy, Users, Wifi, WifiOff, X } from 'lucide-react';
import { ALL_STOPS, CHECKPOINT_STOP_IDS, ROUTE_LABELS } from '../game/data';
import {
  buildBusModel,
  buildCustomPlayerBusRigFromProto,
  getResolvedCustomBusGlbPrototype,
  loadCustomPlayerBusRig,
} from '../game/models';
import { MODE_BENEFITS, type OnlineServerInfo } from '../game/networkMode';
import { buildRickshawModel, animateRickshawRig } from '../game/rickshawModels';
import type { DhakaRouteId, PlayerSaveState, PlayNetworkMode } from '../game/types';
import { getBatterySpec } from '../game/rickshawCatalog';
import { toLandscapeDragDelta } from './OrientationGuard';
import { PWAInstallButton } from './PWAInstallBanner';
import { RICKSHAW_TIERS, type RickshawCustomState } from './RickshawGarageModal';

interface DualGarageMenuProps {
  save: PlayerSaveState;
  rickCustom: RickshawCustomState;
  networkMode: PlayNetworkMode;
  isDeviceOnline: boolean;
  onlineInfo: OnlineServerInfo | null;
  onChangeNetworkMode: (mode: PlayNetworkMode) => void;
  onStartBus: (checkpointStopId: string, routeId: DhakaRouteId) => void;
  onStartRickshaw: () => void;
  onOpenBusGarage: () => void;
  onOpenRickshawGarage: () => void;
}

const ROUTE_ORDER: DhakaRouteId[] = ['bijoy_sarani', 'farmgate_shahbagh', 'minto_kakrail'];

export const DualGarageMenu: React.FC<DualGarageMenuProps> = ({
  save,
  rickCustom,
  networkMode,
  isDeviceOnline,
  onlineInfo,
  onChangeNetworkMode,
  onStartBus,
  onStartRickshaw,
  onOpenBusGarage,
  onOpenRickshawGarage,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const orbitRef = useRef({ yaw: 0.08, pitch: 0.24, dragging: false, lx: 0, ly: 0 });
  const [selectedStop, setSelectedStop] = useState('dhulivita');
  const [selectedRoute, setSelectedRoute] = useState<DhakaRouteId>('farmgate_shahbagh');
  const [stopMenuOpen, setStopMenuOpen] = useState(false);
  const [modeModalOpen, setModeModalOpen] = useState(false);

  const onlinePlayers = networkMode === 'online' ? Math.max(1, onlineInfo?.onlinePlayers ?? 1) : 1;
  const activeBenefit = MODE_BENEFITS[networkMode];

  const checkpoints = ALL_STOPS.filter((s) => CHECKPOINT_STOP_IDS.includes(s.id));
  const currentStop = checkpoints.find((c) => c.id === selectedStop) || checkpoints[0];

  // Live 3D Dual-Vehicle Garage Showroom: Bus on LEFT, Rickshaw on RIGHT!
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x162028);
    scene.fog = new THREE.Fog(0x162028, 22, 48);

    const camera = new THREE.PerspectiveCamera(
      48,
      (el.clientWidth || window.innerWidth) / Math.max(1, el.clientHeight || window.innerHeight),
      0.5,
      100,
    );

    // Studio lighting matching Bus Mode's garage showroom
    const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x1e293b, 1.15);
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(10, 14, 14);
    const rimLeft = new THREE.PointLight(0xdce84f, 2.2, 26);
    rimLeft.position.set(-10, 5.5, -5);
    const rimRight = new THREE.PointLight(0x34d399, 2.0, 24);
    rimRight.position.set(10, 4.5, -4);
    scene.add(hemi, key, rimLeft, rimRight);

    // Polished concrete studio floor + glowing wall bay
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(20, 20, 0.3, 48),
      new THREE.MeshStandardMaterial({ color: 0x1e2730, roughness: 0.28, metalness: 0.42 }),
    );
    floor.position.y = -0.15;
    scene.add(floor);

    const backWall = new THREE.Mesh(
      new THREE.CylinderGeometry(21, 21, 14, 36, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x202b36, roughness: 0.85, side: THREE.BackSide }),
    );
    backWall.position.y = 6.8;
    scene.add(backWall);

    // Subtle overhead studio softbox light strips
    for (const sx of [-5.5, 0, 5.5]) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.14, 7.5),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
      );
      strip.position.set(sx, 7.2, 0);
      scene.add(strip);
    }

    // LEFT Bay Ring + Player's Real D.LINK Hino Bus
    const busRing = new THREE.Mesh(
      new THREE.RingGeometry(5.6, 5.9, 42),
      new THREE.MeshBasicMaterial({ color: 0xdce84f, side: THREE.DoubleSide }),
    );
    busRing.rotation.x = -Math.PI / 2;
    busRing.position.set(-3.9, 0.02, -0.5);
    scene.add(busRing);

    let cancelled = false;
    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    let activeBusGroup: THREE.Group | null = null;

    const buildProceduralBusGroup = () =>
      buildBusModel('dlink', maxAniso, {
        customName: save.customBusName,
        plateText: save.platePrimary,
        mudLevel: save.mudLevel,
        bumperUpgrade: save.bumperUpgrade,
        wheelCoverUpgrade: save.wheelCoverUpgrade,
        wheelColor: save.wheelColor,
        interiorTheme: save.interiorTheme,
        steeringCover: save.steeringCover,
        stickerPack: save.stickerPack,
        tier: save.activeTier,
        isPlayer: true,
      }).group;

    if (save.activeTier <= 2) {
      const customUrl = save.activeTier === 2 ? '/assets/custom_bus_2.glb' : '/assets/custom_bus.glb';
      const customOpts = {
        modelUrl: customUrl,
        interiorTheme: save.interiorTheme,
        steeringCover: save.steeringCover,
        wheelColor: save.wheelColor,
        wheelCoverUpgrade: save.wheelCoverUpgrade,
      };
      const cachedProto = getResolvedCustomBusGlbPrototype(customUrl);
      if (cachedProto) {
        activeBusGroup = buildCustomPlayerBusRigFromProto(cachedProto, customOpts).group;
        activeBusGroup.position.set(-3.9, 0, -0.6);
        activeBusGroup.rotation.y = 0.42;
        scene.add(activeBusGroup);
      } else {
        void loadCustomPlayerBusRig(customOpts)
          .then((glbRig) => {
            if (cancelled) return;
            if (activeBusGroup) scene.remove(activeBusGroup);
            activeBusGroup = glbRig.group;
            activeBusGroup.position.set(-3.9, 0, -0.6);
            activeBusGroup.rotation.y = 0.42;
            scene.add(activeBusGroup);
          })
          .catch(() => {
            if (cancelled || activeBusGroup) return;
            activeBusGroup = buildProceduralBusGroup();
            activeBusGroup.position.set(-3.9, 0, -0.6);
            activeBusGroup.rotation.y = 0.42;
            scene.add(activeBusGroup);
          });
      }
    } else {
      activeBusGroup = buildProceduralBusGroup();
      activeBusGroup.position.set(-3.9, 0, -0.6);
      activeBusGroup.rotation.y = 0.42;
      scene.add(activeBusGroup);
    }

    // RIGHT Bay Ring + Player's Real Dhamrai Rickshaw (scaled up slightly for hero studio balance!)
    const rickRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.02, 36),
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide }),
    );
    rickRing.rotation.x = -Math.PI / 2;
    rickRing.position.set(4.5, 0.02, 0.8);
    scene.add(rickRing);

    const rickRig = buildRickshawModel(rickCustom.frameColor, rickCustom.hoodColor, {
      isPlayer: true,
      tier: rickCustom.tier,
      driverStyle: rickCustom.driverStyle,
      decorStyle: rickCustom.decorStyle,
      handleStyle: rickCustom.handleStyle,
      batteryType: rickCustom.batteryType,
    });
    animateRickshawRig(rickRig, 0, 0.55, 0.12);
    if (rickRig.tier >= 3 || rickRig.decorStyle === 'led_festoon') {
      rickRig.headlightMat.emissiveIntensity = 2.4;
      rickRig.ledMats.forEach((m) => (m.emissiveIntensity = 2.0));
    }
    rickRig.group.scale.setScalar(1.38);
    rickRig.group.position.set(4.5, 0, 0.8);
    rickRig.group.rotation.y = -0.52;
    scene.add(rickRig.group);

    const onResize = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = Math.max(1, el.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    let t = 0;
    let last = performance.now();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      if (!orbitRef.current.dragging) {
        orbitRef.current.yaw += Math.sin(t * 0.35) * 0.0007;
      }
      const dist = (el.clientWidth || window.innerWidth) < 640 ? 18.5 : 14.5;
      const y = orbitRef.current.yaw;
      const p = Math.max(0.09, Math.min(0.55, orbitRef.current.pitch));
      camera.position.set(Math.sin(y) * Math.cos(p) * dist, Math.sin(p) * dist + 1.1, Math.cos(y) * Math.cos(p) * dist);
      camera.lookAt(0.15, 1.5, 0.0);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [save, rickCustom]);

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between select-none">
      {/* Interactive 3D Dual-Vehicle Garage Showroom Canvas */}
      <div
        ref={mountRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing touch-none"
        onPointerDown={(e) => {
          orbitRef.current.dragging = true;
          orbitRef.current.lx = e.clientX;
          orbitRef.current.ly = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!orbitRef.current.dragging) return;
          const dx = e.clientX - orbitRef.current.lx;
          const dy = e.clientY - orbitRef.current.ly;
          orbitRef.current.lx = e.clientX;
          orbitRef.current.ly = e.clientY;
          orbitRef.current.yaw -= dx * 0.007;
          orbitRef.current.pitch = Math.max(0.09, Math.min(0.55, orbitRef.current.pitch + dy * 0.005));
        }}
        onPointerUp={() => {
          orbitRef.current.dragging = false;
        }}
        onPointerCancel={() => {
          orbitRef.current.dragging = false;
        }}
      />

      {/* Clean Top Brand Strip */}
      <div className="relative z-10 flex items-start justify-between gap-2 p-3.5 sm:p-6 pointer-events-none">
        <div>
          <div className="inline-flex items-center gap-1.5 bg-[#5b21b6] border border-white/90 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold text-white rounded-sm mb-1 shadow">
            <span>{save.platePrimary}</span>
            <span>·</span>
            <span>গ্যারেজ শোরুম</span>
          </div>
          <h1
            className="text-3xl sm:text-5xl font-black tracking-tight text-[#dce84f] leading-none"
            style={{ fontFamily: 'Oxanium, Hind Siliguri, sans-serif', textShadow: '0 4px 16px rgba(0,0,0,0.85)' }}
          >
            DLBS
          </h1>
          <p className="text-sm sm:text-lg font-bold text-white mt-0.5" style={{ textShadow: '0 2px 10px rgba(0,0,0,0.9)' }}>
            ডি লিংক বাস ও ধামরাই রিক্সা
          </p>
        </div>

        <div className="flex flex-col items-end gap-1.5 text-[11px] font-bold text-white pointer-events-auto">
          {/* Online / Offline Dual-Mode Switcher */}
          <div className="flex items-center gap-1 bg-[#0b1215]/92 border border-white/20 rounded-xl p-1 shadow-xl">
            <button
              type="button"
              onClick={() => onChangeNetworkMode('offline')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black transition ${
                networkMode === 'offline'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <WifiOff className="w-3 h-3" />
              <span>অফলাইন</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isDeviceOnline) {
                  setModeModalOpen(true);
                  return;
                }
                onChangeNetworkMode('online');
              }}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black transition ${
                networkMode === 'online'
                  ? 'bg-emerald-400 text-slate-950 shadow'
                  : isDeviceOnline
                    ? 'text-slate-300 hover:bg-white/10'
                    : 'text-slate-500 cursor-not-allowed'
              }`}
              title={isDeviceOnline ? 'অনলাইন লাইভ মোড' : 'ইন্টারনেট সংযোগ নেই'}
            >
              <Wifi className="w-3 h-3" />
              <span>অনলাইন</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setModeModalOpen(true)}
              className={`rounded-lg px-2.5 py-1 border flex items-center gap-1 text-[10px] sm:text-[11px] font-bold transition shadow ${
                networkMode === 'online'
                  ? 'bg-emerald-950/90 border-emerald-400/50 text-emerald-200 hover:bg-emerald-900/90'
                  : 'bg-amber-950/90 border-amber-400/50 text-amber-200 hover:bg-amber-900/90'
              }`}
            >
              {networkMode === 'online' ? <Trophy className="w-3 h-3 text-[#dce84f]" /> : <Sparkles className="w-3 h-3 text-amber-300" />}
              <span>{networkMode === 'online' ? `অনলাইন: ${onlinePlayers} · +৩০%` : 'অফলাইন সুবিধা'}</span>
            </button>
            <div className="bg-[#0b1215]/90 border border-[#dce84f]/40 rounded-lg px-2 py-1 font-mono-tabular text-[#dce84f] text-[11px] sm:text-xs font-bold">
              বাস ৳{save.cash.toLocaleString()}
            </div>
            <div className="bg-[#0b1215]/90 border border-emerald-400/45 rounded-lg px-2 py-1 font-mono-tabular text-emerald-300 text-[11px] sm:text-xs font-bold">
              রিকশা ৳{rickCustom.cash.toLocaleString()}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <PWAInstallButton />
            <div className="hidden sm:flex items-center gap-1 text-[10px] text-slate-300 bg-[#0b1215]/70 px-2 py-1 rounded-lg">
              <Move3d className="w-3 h-3" />
              <span>ঘুরিয়ে দেখুন</span>
            </div>
          </div>
        </div>
      </div>

      {/* Mode Comparison & Online Leaderboard Modal */}
      {modeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5 pointer-events-auto"
          onClick={() => setModeModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-[#0c1418] border border-white/20 p-4 sm:p-5 shadow-2xl text-white space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#dce84f]">অফলাইন ও অনলাইন মোডের আলাদা সুবিধা</h2>
                <p className="text-[11px] text-slate-300">{activeBenefit.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setModeModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!isDeviceOnline && (
              <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 px-3 py-2 text-xs text-amber-200 font-semibold">
                এই মুহূর্তে ডিভাইসে ইন্টারনেট সংযোগ নেই — অফলাইন সোলো মোড স্বয়ংক্রিয়ভাবে চালু রয়েছে।
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['offline', 'online'] as PlayNetworkMode[]).map((mKey) => {
                const info = MODE_BENEFITS[mKey];
                const isSelected = networkMode === mKey;
                const isOnlineCard = mKey === 'online';
                return (
                  <div
                    key={mKey}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition ${
                      isSelected
                        ? isOnlineCard
                          ? 'bg-emerald-950/60 border-emerald-400 shadow-lg'
                          : 'bg-amber-950/55 border-amber-400 shadow-lg'
                        : 'bg-[#121d23] border-white/15'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-black text-sm">
                          {isOnlineCard ? <Wifi className="w-4 h-4 text-emerald-400" /> : <WifiOff className="w-4 h-4 text-amber-300" />}
                          <span>{info.title}</span>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            isOnlineCard ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {info.badge}
                        </span>
                      </div>
                      <ul className="space-y-1.5 text-[11px] text-slate-200">
                        {info.perks.map((perk, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <CheckCircle2
                              className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${isOnlineCard ? 'text-emerald-400' : 'text-amber-300'}`}
                            />
                            <span>{perk}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      disabled={isOnlineCard && !isDeviceOnline}
                      onClick={() => {
                        onChangeNetworkMode(mKey);
                        setModeModalOpen(false);
                      }}
                      className={`w-full py-2 rounded-lg text-xs font-black transition ${
                        isSelected
                          ? isOnlineCard
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-amber-400 text-slate-950'
                          : isOnlineCard && !isDeviceOnline
                            ? 'bg-white/5 text-slate-500 cursor-not-allowed'
                            : 'bg-white/10 hover:bg-white/20 text-white'
                      }`}
                    >
                      {isSelected ? 'বর্তমান সক্রিয় মোড' : isOnlineCard && !isDeviceOnline ? 'ইন্টারনেট প্রয়োজন' : `${info.title} চালু করুন`}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Live Online Leaderboard Section */}
            <div className="rounded-xl bg-[#111b20] border border-white/15 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-[#dce84f]">
                  <Trophy className="w-4 h-4" />
                  <span>অনলাইন লাইভ ড্রাইভার স্কোরবোর্ড</span>
                </div>
                <span className="text-[11px] text-emerald-300 font-bold flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  <span>সক্রিয়: {onlineInfo?.onlinePlayers ?? 1} জন</span>
                </span>
              </div>

              {networkMode !== 'online' || !isDeviceOnline ? (
                <p className="text-[11px] text-slate-400">
                  অন্য প্লেয়ারদের সাথে লাইভ কনভয় ও স্কোরবোর্ড দেখতে অনলাইন মোড চালু করুন।
                </p>
              ) : onlineInfo && onlineInfo.leaderboard.length > 0 ? (
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {onlineInfo.leaderboard.map((row, idx) => (
                    <div
                      key={row.id}
                      className="flex items-center justify-between text-[11px] bg-[#0b1215]/80 rounded-lg px-2.5 py-1.5 border border-white/10"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono-tabular text-[#dce84f] font-black">#{idx + 1}</span>
                        <span className="truncate font-bold">{row.driverName}</span>
                        <span className="text-[10px] text-slate-400">
                          ({row.mode === 'rickshaw' ? 'রিক্সা' : 'বাস'})
                        </span>
                        {row.isLive && <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" title="লাইভ" />}
                      </div>
                      <span className="font-mono-tabular text-emerald-300 font-bold shrink-0">
                        ৳{row.earnings.toLocaleString()} · {row.trips} ট্রিপ
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-slate-300">
                  অনলাইন সার্ভার যুক্ত হয়েছে! ট্রিপ শুরু করলেই আপনার ও অন্য প্লেয়ারদের আয় এখানে দেখা যাবে।
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Dual Vehicle Action Strip: Bus Trip (LEFT) & Rickshaw Trip (RIGHT) matching showroom layout! */}
      <div className="relative z-10 p-3 sm:p-5 pointer-events-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-w-4xl mx-auto">
          {/* LEFT CARD: BUS TRIP */}
          <div className="bg-[#0b1215]/92 border border-[#dce84f]/45 rounded-2xl p-2.5 sm:p-3 shadow-2xl flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-[#dce84f] text-slate-950 flex items-center justify-center shrink-0">
                  <Bus className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-black text-[#dce84f] leading-tight truncate">বাস ট্রিপ (হাইওয়ে)</div>
                  <div className="text-[10px] text-slate-300 truncate">
                    {networkMode === 'online' ? '+৩০% বোনাস ভাড়া · লাইভ মাল্টিপ্লেয়ার' : '২৫% গ্যাস সাশ্রয় · ইন্টারনেট ছাড়াই'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenBusGarage}
                className="px-2.5 py-1.5 rounded-lg bg-[#18262e] hover:bg-[#22343f] border border-white/15 text-[11px] font-bold text-[#dce84f] flex items-center gap-1 shrink-0"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>বাস গ্যারেজ</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {/* Stop Picker */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setStopMenuOpen((v) => !v)}
                  className="w-full flex items-center justify-between gap-1 bg-[#152026] border border-white/15 rounded-lg px-2 py-1.5 text-[11px] font-bold text-white"
                >
                  <MapPin className="w-3 h-3 text-[#dce84f] shrink-0" />
                  <span className="truncate">{currentStop.calloutName}</span>
                  <ChevronDown className="w-3 h-3 text-slate-300 shrink-0" />
                </button>
                {stopMenuOpen && (
                  <div className="absolute bottom-full left-0 right-0 mb-1.5 max-h-48 overflow-y-auto bg-[#0e171b] border border-[#dce84f]/50 rounded-xl p-1 shadow-2xl z-40">
                    {checkpoints.map((cp) => (
                      <button
                        key={cp.id}
                        type="button"
                        onClick={() => {
                          setSelectedStop(cp.id);
                          setStopMenuOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex justify-between ${
                          cp.id === selectedStop ? 'bg-[#dce84f] text-slate-950 font-black' : 'text-white hover:bg-white/10'
                        }`}
                      >
                        <span>{cp.calloutName}</span>
                        <span className="opacity-75 font-mono-tabular">{cp.km} কিমি</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Route toggle strip */}
              <div className="grid grid-cols-3 gap-1">
                {ROUTE_ORDER.map((rid) => {
                  const active = selectedRoute === rid;
                  const shortLabel = rid === 'bijoy_sarani' ? 'বিজয়' : rid === 'farmgate_shahbagh' ? 'ফার্মগেট' : 'মিন্টো';
                  return (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => setSelectedRoute(rid)}
                      title={ROUTE_LABELS[rid].title}
                      className={`rounded-lg border text-[10px] font-bold flex items-center justify-center ${
                        active ? 'bg-[#5b21b6] border-[#fde047] text-white' : 'bg-[#152026] border-white/10 text-slate-300'
                      }`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onStartBus(selectedStop, selectedRoute)}
              className="w-full py-2.5 rounded-xl bg-[#dce84f] hover:bg-[#e7f263] text-slate-950 font-black text-sm flex items-center justify-center gap-1.5 shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>বাস ট্রিপ শুরু</span>
            </button>
          </div>

          {/* RIGHT CARD: RICKSHAW TRIP */}
          <div className="bg-[#0b1215]/92 border border-emerald-400/50 rounded-2xl p-2.5 sm:p-3 shadow-2xl flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
                  <Route className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-black text-emerald-300 leading-tight truncate">রিক্সা ট্রিপ (ধামরাই)</div>
                  <div className="text-[10px] text-slate-300 truncate">পৌরসভা, বাজার, পাঁচ পীর ও কলেজ রোড</div>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenRickshawGarage}
                className="px-2.5 py-1.5 rounded-lg bg-[#142a26] hover:bg-[#1b3a34] border border-emerald-400/35 text-[11px] font-bold text-emerald-300 flex items-center gap-1 shrink-0"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>রিক্সা গ্যারেজ</span>
              </button>
            </div>

            <div className="text-[11px] text-slate-300 bg-[#122026] border border-white/10 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
              <span className="truncate">
                {RICKSHAW_TIERS.find((t) => t.tier === rickCustom.tier)?.name || 'ক্লাসিক ৩ডি রিকশা'} ·{' '}
                {getBatterySpec(rickCustom.batteryType).name}
              </span>
              <span className={`font-bold shrink-0 ${networkMode === 'online' ? 'text-emerald-300' : 'text-amber-300'}`}>
                {networkMode === 'online' ? '+৩০% ভাড়া · লাইভ' : '২৫% চার্জ সাশ্রয়'}
              </span>
            </div>

            <button
              type="button"
              onClick={onStartRickshaw}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5 shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>রিক্সা ট্রিপ শুরু</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
