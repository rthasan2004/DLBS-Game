import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ConductorAudioModal } from './components/ConductorAudioModal';
import { DualGarageMenu } from './components/DualGarageMenu';
import { GameHUD } from './components/GameHUD';
import { GameSplashLoader } from './components/GameSplashLoader';
import { GarageModal } from './components/GarageModal';
import { ImpoundModal } from './components/ImpoundModal';
import { useAutoLandscape } from './components/OrientationGuard';
import { PumpModal } from './components/PumpModal';
import { RickshawHUD } from './components/RickshawHUD';
import {
  RickshawGarageModal,
  loadRickshawCustom,
  persistRickshawCustom,
  type RickshawCustomState,
} from './components/RickshawGarageModal';
import { TripSummary } from './components/TripSummary';
import { OfflineIndicator, useOnlineStatus } from './components/PWAInstallBanner';
import { loadSaveState, persistSaveState } from './game/data';
import { DLBSEngine } from './game/engine';
import { loadPlayNetworkMode, persistPlayNetworkMode, type OnlineServerInfo } from './game/networkMode';
import { DhamraiRickshawEngine, type RickshawHudSnapshot } from './game/rickshawEngine';
import type { DhakaRouteId, HudSnapshot, PlayerSaveState, PlayNetworkMode } from './game/types';
import { getApiUrl } from './utils/backendUrl';

type ActiveMode = 'menu' | 'bus' | 'rickshaw';

// Hidden from public/APK UI; set to true in AI Studio when editing custom conductor audio
const SHOW_CONDUCTOR_MIC_BUTTON = false;

export function App() {
  const busMountRef = useRef<HTMLDivElement>(null);
  const rickshawMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<DLBSEngine | null>(null);
  const rickshawRef = useRef<DhamraiRickshawEngine | null>(null);
  const pendingBusStartRef = useRef<{ stopId: string; routeId: DhakaRouteId } | null>(null);
  const pendingBusGarageRef = useRef(false);

  const isCssLandscape = useAutoLandscape();
  const [bootReady, setBootReady] = useState(false);
  const handleBootReady = useCallback(() => setBootReady(true), []);
  const [mode, setMode] = useState<ActiveMode>('menu');
  const [save, setSave] = useState<PlayerSaveState>(() => loadSaveState());
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [rickHud, setRickHud] = useState<RickshawHudSnapshot | null>(null);
  const [rickCustom, setRickCustom] = useState<RickshawCustomState>(() => loadRickshawCustom());
  const [showRickGarage, setShowRickGarage] = useState(false);
  const [showGarage, setShowGarage] = useState(false);
  const [showPump, setShowPump] = useState(false);
  const [showConductorAudio, setShowConductorAudio] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const isDeviceOnline = useOnlineStatus();
  const [networkMode, setNetworkMode] = useState<PlayNetworkMode>(() => loadPlayNetworkMode());
  const [onlineInfo, setOnlineInfo] = useState<OnlineServerInfo | null>(null);

  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Automatically fall back to Offline Mode if internet disconnects
  useEffect(() => {
    if (!isDeviceOnline && networkMode === 'online') {
      setNetworkMode('offline');
      engineRef.current?.setNetworkMode('offline');
      rickshawRef.current?.setNetworkMode('offline');
    }
  }, [isDeviceOnline, networkMode]);

  // Poll live online player count & leaderboard when on menu in Online Mode
  useEffect(() => {
    if (mode !== 'menu' || networkMode !== 'online' || !isDeviceOnline) return;
    let active = true;
    const loadInfo = async () => {
      try {
        const res = await fetch(getApiUrl('/api/online-info'));
        if (!res.ok) return;
        const data = (await res.json()) as OnlineServerInfo;
        if (active) setOnlineInfo(data);
      } catch {
        // ignore offline fetch errors
      }
    };
    void loadInfo();
    const timer = window.setInterval(loadInfo, 12_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [mode, networkMode, isDeviceOnline]);

  const handleChangeNetworkMode = (next: PlayNetworkMode) => {
    const effective: PlayNetworkMode = next === 'online' && !isDeviceOnline ? 'offline' : next;
    setNetworkMode(effective);
    persistPlayNetworkMode(effective);
    engineRef.current?.setNetworkMode(effective);
    rickshawRef.current?.setNetworkMode(effective);
  };

  // Mount/dispose Bus Engine when in bus mode
  useEffect(() => {
    if (mode !== 'bus') return;
    const el = busMountRef.current;
    if (!el) return;
    const engine = new DLBSEngine(
      el,
      save,
      (snap) => setHud(snap),
      (nextSave) => {
        setSave(nextSave);
        persistSaveState(nextSave);
      },
      networkMode,
    );
    engineRef.current = engine;
    if (pendingBusGarageRef.current) {
      pendingBusGarageRef.current = false;
      engine.setGarageMode(true, 'overview');
    } else if (pendingBusStartRef.current) {
      const { stopId, routeId } = pendingBusStartRef.current;
      pendingBusStartRef.current = null;
      engine.startTrip(stopId, routeId);
    }
    return () => {
      engine.dispose();
      engineRef.current = null;
      setHud(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Mount/dispose Dhamrai Pourashava Rickshaw Engine when in rickshaw mode
  useEffect(() => {
    if (mode !== 'rickshaw') return;
    const el = rickshawMountRef.current;
    if (!el) return;
    const rick = new DhamraiRickshawEngine(
      el,
      save,
      rickCustom,
      (snap) => setRickHud(snap),
      (nextSave) => {
        setSave(nextSave);
        persistSaveState(nextSave);
      },
      networkMode,
    );
    rickshawRef.current = rick;
    return () => {
      rick.dispose();
      rickshawRef.current = null;
      setRickHud(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Desktop keyboard driving bindings for Bus and Rickshaw modes
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const k = e.key.toLowerCase();

      if (mode === 'rickshaw') {
        const rk = rickshawRef.current;
        if (!rk) return;
        if (k === 'w' || e.key === 'ArrowUp') rk.setInputs({ throttle: true });
        else if (k === 's' || e.key === 'ArrowDown') rk.setInputs({ brake: true });
        else if (k === 'a' || e.key === 'ArrowLeft') rk.setInputs({ steer: -1 });
        else if (k === 'd' || e.key === 'ArrowRight') rk.setInputs({ steer: 1 });
        else if (k === 'h' || k === 'b') rk.ringBell();
        else if (k === 'c') rk.cycleCamera();
        else if (k === 'l') rk.toggleHeadlights();
        else if (e.key === 'Shift' || k === ' ') {
          e.preventDefault();
          rk.setInputs({ boost: true });
        }
        return;
      }

      const eng = engineRef.current;
      if (!eng) return;
      if (k === 'w' || e.key === 'ArrowUp') eng.setInputs({ throttle: true });
      else if (k === 's' || e.key === 'ArrowDown') eng.setInputs({ brake: true });
      else if (k === 'a' || e.key === 'ArrowLeft') eng.setInputs({ steer: -1 });
      else if (k === 'd' || e.key === 'ArrowRight') eng.setInputs({ steer: 1 });
      else if (k === ' ') {
        e.preventDefault();
        eng.setInputs({ handbrake: true });
      } else if (k === 'h') eng.honk(true);
      else if (k === 'g') eng.toggleDoors();
      else if (k === 'l') eng.cycleHeadlights();
      else if (k === 'c') eng.cycleCamera();
      else if (k === 'e') eng.toggleEngine();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (mode === 'rickshaw') {
        const rk = rickshawRef.current;
        if (!rk) return;
        if (k === 'w' || e.key === 'ArrowUp') rk.setInputs({ throttle: false });
        else if (k === 's' || e.key === 'ArrowDown') rk.setInputs({ brake: false });
        else if (k === 'a' || e.key === 'ArrowLeft' || k === 'd' || e.key === 'ArrowRight') rk.setInputs({ steer: 0 });
        else if (e.key === 'Shift' || k === ' ') rk.setInputs({ boost: false });
        return;
      }
      const eng = engineRef.current;
      if (!eng) return;
      if (k === 'w' || e.key === 'ArrowUp') eng.setInputs({ throttle: false });
      else if (k === 's' || e.key === 'ArrowDown') eng.setInputs({ brake: false });
      else if (k === 'a' || e.key === 'ArrowLeft' || k === 'd' || e.key === 'ArrowRight') eng.setInputs({ steer: 0 });
      else if (k === ' ') eng.setInputs({ handbrake: false });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [mode]);

  const handleSaveUpdate = (next: PlayerSaveState) => {
    setSave(next);
    persistSaveState(next);
    engineRef.current?.applySaveUpdate(next);
  };

  const openGarage = () => {
    if (mode === 'menu') {
      pendingBusGarageRef.current = true;
      setShowGarage(true);
      setMode('bus');
      return;
    }
    setShowGarage(true);
    engineRef.current?.setGarageMode(true, 'overview');
  };

  const closeGarage = () => {
    const wasStarted = Boolean(hud?.started);
    setShowGarage(false);
    engineRef.current?.setGarageMode(false);
    if (!wasStarted) {
      setMode('menu');
    }
  };

  return (
    <div
      className={
        isCssLandscape
          ? 'fixed top-1/2 left-1/2 w-[100dvh] h-[100dvw] -translate-x-1/2 -translate-y-1/2 rotate-90 overflow-hidden bg-[#0b1215]'
          : 'relative w-screen h-screen overflow-hidden bg-[#0b1215]'
      }
    >
      <OfflineIndicator />
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm flex items-center justify-center gap-3">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
          <button
            onClick={() => setQuotaExceeded(false)}
            className="text-amber-900 font-bold px-1.5 py-0.5 rounded hover:bg-amber-200/60"
            aria-label="Close"
          >
            ×
          </button>
        </div>
      )}

      {/* Bus Mode WebGL Canvas */}
      {mode === 'bus' && <div ref={busMountRef} className="w-full h-full" />}

      {/* Dhamrai Pourashava Rickshaw Mode WebGL Canvas */}
      {mode === 'rickshaw' && <div ref={rickshawMountRef} className="w-full h-full" />}

      {/* Initial entry loading screen driven by real network speed */}
      {!bootReady && <GameSplashLoader onReady={handleBootReady} />}

      {/* Dual-Vehicle Live 3D Garage Showroom Main Menu (mounted underneath so reveal is instant!) */}
      {mode === 'menu' && !showRickGarage && (
        <DualGarageMenu
          save={save}
          rickCustom={rickCustom}
          networkMode={networkMode}
          isDeviceOnline={isDeviceOnline}
          onlineInfo={onlineInfo}
          onChangeNetworkMode={handleChangeNetworkMode}
          onStartBus={(stopId, routeId) => {
            pendingBusStartRef.current = { stopId, routeId };
            setMode('bus');
          }}
          onStartRickshaw={() => setMode('rickshaw')}
          onOpenBusGarage={openGarage}
          onOpenRickshawGarage={() => setShowRickGarage(true)}
        />
      )}

      {/* Active Bus Driving Cockpit HUD */}
      {mode === 'bus' && hud && hud.started && !showGarage && (
        <GameHUD
          hud={hud}
          steeringCover={save.steeringCover}
          onSteer={(v) => engineRef.current?.setInputs({ steer: v })}
          onThrottle={(on) => engineRef.current?.setInputs({ throttle: on })}
          onBrake={(on) => engineRef.current?.setInputs({ brake: on })}
          onHandbrakeToggle={() => engineRef.current?.toggleHandbrake()}
          onAutoGear={(g) => engineRef.current?.setAutoGear(g)}
          onManualShift={(d) => engineRef.current?.shiftManualGear(d)}
          onToggleEngine={() => engineRef.current?.toggleEngine()}
          onToggleDoors={() => engineRef.current?.toggleDoors()}
          onCycleHeadlights={() => engineRef.current?.cycleHeadlights()}
          onCycleWipers={() => engineRef.current?.cycleWipers()}
          onIndicator={(ind) => engineRef.current?.setIndicator(ind)}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onHonk={(air) => engineRef.current?.honk(air)}
          onToggleRadio={() => engineRef.current?.toggleRadio()}
          onNextTrack={() => engineRef.current?.nextRadioTrack()}
          onUploadMp3={(f) => engineRef.current?.uploadMp3(f)}
          onChooseRoute={(rid) => engineRef.current?.chooseRoute(rid)}
          onOpenPump={() => setShowPump(true)}
          onWashBus={() => {
            if (hud.nearWash) engineRef.current?.washBus(hud.nearWash.price);
          }}
          onTogglePause={() => engineRef.current?.setPaused(!hud.paused)}
          onOpenGarage={openGarage}
          onBackToMenu={() => {
            setShowGarage(false);
            setShowPump(false);
            setShowConductorAudio(false);
            setMode('menu');
          }}
          onWeatherChange={(p) => engineRef.current?.setWeatherPreset(p)}
          onToggleNetworkMode={() =>
            handleChangeNetworkMode(networkMode === 'online' ? 'offline' : 'online')
          }
          onOpenConductorAudio={
            SHOW_CONDUCTOR_MIC_BUTTON
              ? () => {
                  engineRef.current?.setPaused(true);
                  setShowConductorAudio(true);
                }
              : undefined
          }
        />
      )}

      {/* Active Dhamrai Pourashava Rickshaw HUD */}
      {mode === 'rickshaw' && rickHud && (
        <RickshawHUD
          hud={rickHud}
          onSteer={(v) => rickshawRef.current?.setInputs({ steer: v })}
          onThrottle={(on) => rickshawRef.current?.setInputs({ throttle: on })}
          onBrake={(on) => rickshawRef.current?.setInputs({ brake: on })}
          onBoost={(on) => rickshawRef.current?.setInputs({ boost: on })}
          onCancelTow={() => rickshawRef.current?.cancelTow()}
          onBell={() => rickshawRef.current?.ringBell()}
          onCycleCamera={() => rickshawRef.current?.cycleCamera()}
          onToggleLights={() => rickshawRef.current?.toggleHeadlights()}
          onSelectWeather={(preset) => rickshawRef.current?.setWeather(preset)}
          onSelectAutoWeather={() => rickshawRef.current?.setWeatherAuto()}
          onChargePole={() => rickshawRef.current?.chargeAtPole()}
          onOpenGarage={() => setShowRickGarage(true)}
          onBackToMenu={() => {
            setShowRickGarage(false);
            setMode('menu');
          }}
          onToggleNetworkMode={() =>
            handleChangeNetworkMode(networkMode === 'online' ? 'offline' : 'online')
          }
        />
      )}

      {/* Separate Interactive 3D Orbit Dhamrai Rickshaw Garage Modal (works from Menu & Rickshaw Mode) */}
      {showRickGarage && (mode === 'menu' || mode === 'rickshaw') && (
        <RickshawGarageModal
          cash={rickHud?.cash ?? save.cash}
          batteryPct={rickHud?.batteryPct ?? 100}
          custom={rickCustom}
          onUpdateCustom={(nextCustom, spendCash, fullCharge) => {
            setRickCustom(nextCustom);
            persistRickshawCustom(nextCustom);
            if (spendCash > 0) {
              setSave((prev) => {
                const updatedSave = { ...prev, cash: Math.max(0, prev.cash - spendCash) };
                persistSaveState(updatedSave);
                rickshawRef.current?.applyCashUpdate(updatedSave.cash);
                return updatedSave;
              });
            }
            rickshawRef.current?.applyCustomUpdate(nextCustom, fullCharge);
          }}
          onClose={() => setShowRickGarage(false)}
        />
      )}

      {/* Live 3D Interactive Garage Showroom */}
      {mode === 'bus' && showGarage && (
        <GarageModal
          save={save}
          onUpdate={handleSaveUpdate}
          onPreviewTier={(tier) => engineRef.current?.setGaragePreviewTier(tier)}
          onFocusChange={(focus) => engineRef.current?.setGarageFocus(focus)}
          onOrbit={(dYaw, dPitch) => engineRef.current?.orbitGarage(dYaw, dPitch)}
          onPreviewHorn={(kind) => engineRef.current?.previewHorn(kind)}
          onFlashLights={() => engineRef.current?.flashHeadlightsPreview()}
          onClose={closeGarage}
        />
      )}

      {mode === 'bus' && showPump && hud?.nearPump && (
        <PumpModal
          pump={hud.nearPump}
          cash={hud.cash}
          fuel={hud.fuel}
          fuelCapacity={hud.fuelCapacity}
          passengers={hud.passengers}
          mudLevel={hud.mudLevel}
          onRefuel={(t, l, c) => engineRef.current?.refuelAtPump(t, l, c) ?? false}
          onWash={(p) => engineRef.current?.washBus(p) ?? false}
          onClose={() => setShowPump(false)}
        />
      )}

      {mode === 'bus' && hud?.impounded && (
        <ImpoundModal
          cases={hud.cases}
          cash={hud.cash}
          onPayBail={() => engineRef.current?.payBail()}
        />
      )}

      {mode === 'bus' && hud?.completedLeg && (
        <TripSummary
          leg={hud.completedLeg}
          onContinueReturn={() => engineRef.current?.continueReturnLeg()}
          onMainMenu={() => setMode('menu')}
        />
      )}

      {SHOW_CONDUCTOR_MIC_BUTTON && mode === 'bus' && showConductorAudio && (
        <ConductorAudioModal
          onCustomAudioChange={(id, url) => engineRef.current?.setCustomConductorAudio(id, url)}
          onPreview={(id) => engineRef.current?.previewConductorCallout(id)}
          onStopPreview={() => engineRef.current?.stopConductorSpeech()}
          onClose={() => {
            setShowConductorAudio(false);
            engineRef.current?.setPaused(false);
          }}
        />
      )}
    </div>
  );
}

export default App;
