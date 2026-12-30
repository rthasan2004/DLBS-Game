import React from 'react';
import type {
  RickshawBatteryType,
  RickshawDecorStyle,
  RickshawDriverStyle,
  RickshawHandleStyle,
} from '../game/rickshawCatalog';

type ThumbProps =
  | { kind: 'tier'; tier: 1 | 2 | 3 | 4; frameColor: string; hoodColor: string }
  | { kind: 'driver'; style: RickshawDriverStyle }
  | { kind: 'decor'; style: RickshawDecorStyle; hoodColor: string }
  | { kind: 'handle'; style: RickshawHandleStyle }
  | { kind: 'battery'; batt: RickshawBatteryType }
  | { kind: 'repair' }
  | { kind: 'charge' };

export const GarageItemThumb: React.FC<ThumbProps> = (props) => {
  return (
    <div className="w-14 h-14 rounded-xl bg-slate-900/90 border border-white/15 flex items-center justify-center shrink-0 overflow-hidden shadow-inner">
      {props.kind === 'tier' && (() => {
        const { tier, frameColor, hoodColor } = props;
        const bodyFill = tier === 2 ? '#334155' : frameColor;
        const canopyFill = tier === 2 ? '#1e293b' : hoodColor;
        if (tier === 4) {
          return (
            <svg viewBox="0 0 64 56" className="w-13 h-12">
              <rect width="64" height="56" rx="8" fill="#0f172a" />
              <line x1="6" y1="47" x2="58" y2="47" stroke="#334155" strokeWidth="2" />
              {/* Spoked traditional cycle wheels */}
              <circle cx="17" cy="40" r="8" fill="none" stroke="#e2e8f0" strokeWidth="2.4" />
              <circle cx="17" cy="40" r="2.2" fill="#f59e0b" />
              <circle cx="50" cy="40" r="7.5" fill="none" stroke="#e2e8f0" strokeWidth="2.4" />
              <circle cx="50" cy="40" r="2" fill="#f59e0b" />
              {/* Traditional painted rickshaw body & art side panel */}
              <path d="M12 36 L29 36 L33 23 L13 24 Z" fill="#1d4ed8" stroke="#020617" strokeWidth="1.3" />
              <rect x="15" y="25" width="12" height="8" rx="1.5" fill="#fbbf24" stroke="#b91c1c" strokeWidth="1" />
              {/* Cushioned red vinyl seat */}
              <rect x="15" y="21" width="13" height="4.5" rx="1.8" fill="#dc2626" />
              {/* Floral/Shapla decorated hood & garland */}
              <path d="M11 24 C10 10, 27 9, 35 15 L32 24 Z" fill="#be123c" stroke="#fde047" strokeWidth="1.2" />
              <circle cx="19" cy="17" r="2.3" fill="#fde047" />
              <circle cx="25" cy="15" r="2.1" fill="#ec4899" />
              <circle cx="30" cy="18" r="2" fill="#4ade80" />
              {/* Frame, fork, handlebar & glowing headlight */}
              <line x1="28" y1="36" x2="45" y2="33" stroke="#1d4ed8" strokeWidth="3" strokeLinecap="round" />
              <line x1="50" y1="40" x2="43" y2="19" stroke="#e2e8f0" strokeWidth="2.3" />
              <line x1="39" y1="19" x2="47" y2="19" stroke="#e2e8f0" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="48" cy="24" r="3.1" fill="#fef08a" stroke="#f59e0b" strokeWidth="1" />
              <rect x="10" y="31" width="2.2" height="4.5" rx="0.8" fill="#ef4444" />
            </svg>
          );
        }
        if (tier === 3) {
          return (
            <svg viewBox="0 0 64 56" className="w-13 h-12">
              <rect width="64" height="56" rx="8" fill="#0f172a" />
              <line x1="6" y1="47" x2="58" y2="47" stroke="#334155" strokeWidth="2" />
              {/* Dual spoked wheels */}
              <circle cx="17" cy="40" r="8" fill="none" stroke="#f8fafc" strokeWidth="2.4" />
              <circle cx="17" cy="40" r="2.2" fill="#38bdf8" />
              <circle cx="50" cy="40" r="7.5" fill="none" stroke="#f8fafc" strokeWidth="2.4" />
              <circle cx="50" cy="40" r="2" fill="#38bdf8" />
              {/* Dhakaiya white/blue painted body & floral foot-panel */}
              <path d="M12 36 L29 36 L33 23 L13 24 Z" fill="#0284c7" stroke="#e2e8f0" strokeWidth="1.2" />
              <rect x="14.5" y="25.5" width="13" height="8" rx="1.5" fill="#f8fafc" stroke="#1d4ed8" strokeWidth="1" />
              <circle cx="18.5" cy="29.5" r="1.8" fill="#ec4899" />
              <circle cx="24" cy="29.5" r="1.8" fill="#f59e0b" />
              {/* Striped rexine seat */}
              <rect x="15" y="21" width="13" height="4.5" rx="1.8" fill="#b91c1c" stroke="#fde047" strokeWidth="0.7" />
              {/* Ornamental floral hood */}
              <path d="M11 24 C10 10, 27 9, 35 15 L32 24 Z" fill="#0f766e" stroke="#fde047" strokeWidth="1.3" />
              <circle cx="18" cy="17" r="2.2" fill="#f43f5e" />
              <circle cx="24" cy="15" r="2.2" fill="#fde047" />
              <circle cx="30" cy="18" r="2" fill="#38bdf8" />
              {/* Frame, fork, curved chrome handle & glowing crown headlight */}
              <line x1="28" y1="36" x2="45" y2="33" stroke="#e2e8f0" strokeWidth="3" strokeLinecap="round" />
              <line x1="50" y1="40" x2="43" y2="19" stroke="#f8fafc" strokeWidth="2.3" />
              <line x1="39" y1="19" x2="47" y2="19" stroke="#f8fafc" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="48" cy="24" r="3.4" fill="#fef08a" stroke="#f59e0b" strokeWidth="1.1" />
              <rect x="10" y="31" width="2.2" height="4.5" rx="0.8" fill="#ef4444" />
            </svg>
          );
        }
        return (
          <svg viewBox="0 0 64 56" className="w-13 h-12">
            <rect width="64" height="56" rx="8" fill="#0f172a" />
            <line x1="6" y1="47" x2="58" y2="47" stroke="#334155" strokeWidth="2" />
            {/* Rear wheel & front wheel */}
            <circle cx="17" cy="40" r="8" fill="none" stroke="#cbd5e1" strokeWidth="2.5" />
            <circle cx="17" cy="40" r="2.2" fill="#fde047" />
            <circle cx="50" cy="40" r="7.5" fill="none" stroke="#cbd5e1" strokeWidth="2.5" />
            <circle cx="50" cy="40" r="2" fill="#fde047" />
            {/* Passenger body */}
            <path d="M12 36 L28 36 L32 23 L13 24 Z" fill={bodyFill} stroke="#020617" strokeWidth="1.4" />
            {/* Cushion seat */}
            <rect x="14" y="21" width="12" height="5" rx="2" fill={tier === 2 ? '#b45309' : '#94a3b8'} />
            {/* Hood */}
            <path d="M11 24 C10 10, 26 9, 34 15 L31 24 Z" fill={canopyFill} stroke={tier === 2 ? '#94a3b8' : '#020617'} strokeWidth="1.3" />
            {/* Handlebar & fork */}
            <line x1="50" y1="40" x2="43" y2="19" stroke="#e2e8f0" strokeWidth="2.3" />
            <line x1="39" y1="19" x2="47" y2="19" stroke="#e2e8f0" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="28" y1="36" x2="45" y2="33" stroke={bodyFill} strokeWidth="3" strokeLinecap="round" />
            {tier === 1 && (
              <>
                <circle cx="20" cy="17" r="2" fill="#fde047" />
                <circle cx="26" cy="18" r="2" fill="#38bdf8" />
              </>
            )}
            {tier === 2 && (
              <>
                <rect x="14" y="28" width="13" height="4" rx="1" fill="#92400e" />
                <circle cx="48" cy="24" r="2.8" fill="#fef08a" stroke="#f59e0b" strokeWidth="0.9" />
              </>
            )}
          </svg>
        );
      })()}

      {props.kind === 'driver' && (() => {
        const lungiMap: Record<RickshawDriverStyle, { base: string; stripe: string }> = {
          classic_blue: { base: '#1d4ed8', stripe: '#93c5fd' },
          red_lungi: { base: '#dc2626', stripe: '#fecaca' },
          gamcha_green: { base: '#15803d', stripe: '#86efac' },
          stylish_cap: { base: '#0f766e', stripe: '#fde047' },
        };
        const pal = lungiMap[props.style];
        return (
          <svg viewBox="0 0 64 56" className="w-13 h-12">
            <rect width="64" height="56" rx="8" fill="#0f172a" />
            {/* Head */}
            <circle cx="32" cy="14" r="6.5" fill="#8d5524" stroke="#020617" strokeWidth="1.2" />
            {/* Cap if stylish_cap */}
            {props.style === 'stylish_cap' ? (
              <path d="M25 13 C25 7, 39 7, 39 13 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
            ) : (
              <path d="M26 12 C26 7, 38 7, 38 12 Z" fill="#111827" />
            )}
            {/* White shirt/genji */}
            <path d="M21 22 L43 22 L45 34 L19 34 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
            {/* Gamcha scarf */}
            {(props.style === 'gamcha_green' || props.style === 'stylish_cap') && (
              <path d="M24 21 L29 21 L32 34 L25 34 Z" fill="#ef4444" stroke="#fde047" strokeWidth="1" />
            )}
            {/* Checkered lungi */}
            <rect x="21" y="34" width="22" height="17" rx="2" fill={pal.base} />
            <line x1="21" y1="40" x2="43" y2="40" stroke={pal.stripe} strokeWidth="1.4" />
            <line x1="21" y1="46" x2="43" y2="46" stroke={pal.stripe} strokeWidth="1.4" />
            <line x1="28" y1="34" x2="28" y2="51" stroke={pal.stripe} strokeWidth="1.2" />
            <line x1="36" y1="34" x2="36" y2="51" stroke={pal.stripe} strokeWidth="1.2" />
          </svg>
        );
      })()}

      {props.kind === 'decor' && (() => {
        const { style, hoodColor } = props;
        return (
          <svg viewBox="0 0 64 56" className="w-13 h-12">
            <rect width="64" height="56" rx="8" fill="#0f172a" />
            {/* Canopy */}
            <path d="M12 31 C12 11, 52 11, 52 31 Z" fill={style === 'simple' ? '#475569' : hoodColor} stroke="#f8fafc" strokeWidth="1.2" />
            {/* Floral motifs & tassels */}
            {(style === 'floral' || style === 'royal_plate' || style === 'led_festoon') && (
              <>
                <circle cx="24" cy="21" r="3" fill="#fde047" />
                <circle cx="32" cy="18" r="3.4" fill="#38bdf8" />
                <circle cx="40" cy="21" r="3" fill="#f472b6" />
                <path d="M14 31 L14 38 M22 31 L22 38 M32 31 L32 39 M42 31 L42 38 M50 31 L50 38" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
              </>
            )}
            {/* Rear art plate */}
            <rect x="16" y="40" width="32" height="10" rx="2.5" fill={style === 'royal_plate' || style === 'led_festoon' ? '#f59e0b' : '#334155'} stroke="#fde047" strokeWidth="1.2" />
            {style === 'led_festoon' && (
              <>
                <circle cx="17" cy="28" r="2.2" fill="#22d3ee" />
                <circle cx="27" cy="15" r="2.2" fill="#fde047" />
                <circle cx="37" cy="15" r="2.2" fill="#f43f5e" />
                <circle cx="47" cy="28" r="2.2" fill="#4ade80" />
              </>
            )}
          </svg>
        );
      })()}

      {props.kind === 'handle' && (() => {
        const s = props.style;
        const barCol = s === 'golden_bell' ? '#facc15' : s === 'chrome_curve' ? '#f1f5f9' : s === 'sport_mirror' ? '#38bdf8' : '#94a3b8';
        return (
          <svg viewBox="0 0 64 56" className="w-13 h-12">
            <rect width="64" height="56" rx="8" fill="#0f172a" />
            {/* Stem */}
            <line x1="32" y1="50" x2="32" y2="27" stroke={barCol} strokeWidth="4" strokeLinecap="round" />
            {/* Bar shape */}
            {s === 'chrome_curve' ? (
              <path d="M12 22 Q32 34 52 22" fill="none" stroke={barCol} strokeWidth="4" strokeLinecap="round" />
            ) : (
              <line x1="12" y1="27" x2="52" y2="27" stroke={barCol} strokeWidth="4" strokeLinecap="round" />
            )}
            {/* Rubber grips */}
            <rect x="8" y={s === 'chrome_curve' ? 19 : 24} width="9" height="6" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
            <rect x="47" y={s === 'chrome_curve' ? 19 : 24} width="9" height="6" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
            {/* Bells / Mirrors */}
            <circle cx="23" cy="23" r="3.5" fill={s === 'golden_bell' ? '#fde047' : '#cbd5e1'} />
            {s === 'golden_bell' && <circle cx="41" cy="23" r="3.5" fill="#fde047" />}
            {s === 'sport_mirror' && (
              <>
                <line x1="17" y1="26" x2="14" y2="14" stroke="#cbd5e1" strokeWidth="2" />
                <ellipse cx="13" cy="12" rx="5" ry="3.5" fill="#38bdf8" stroke="#f8fafc" strokeWidth="1.2" />
                <line x1="47" y1="26" x2="50" y2="14" stroke="#cbd5e1" strokeWidth="2" />
                <ellipse cx="51" cy="12" rx="5" ry="3.5" fill="#38bdf8" stroke="#f8fafc" strokeWidth="1.2" />
              </>
            )}
          </svg>
        );
      })()}

      {props.kind === 'battery' && (() => {
        const b = props.batt;
        const count = b === '4batt' ? 4 : b === '5batt' ? 5 : 1;
        const accent = b === 'lithium' ? '#22d3ee' : b === '5batt' ? '#4ade80' : '#facc15';
        return (
          <svg viewBox="0 0 64 56" className="w-13 h-12">
            <rect width="64" height="56" rx="8" fill="#0f172a" />
            {b === 'lithium' ? (
              <>
                <rect x="13" y="14" width="38" height="30" rx="5" fill="#0e7490" stroke="#22d3ee" strokeWidth="2.2" />
                <rect x="20" y="9" width="7" height="5" rx="1" fill="#e2e8f0" />
                <rect x="37" y="9" width="7" height="5" rx="1" fill="#e2e8f0" />
                <path d="M34 18 L26 30 H32 L29 40 L39 27 H33 Z" fill="#fef08a" />
              </>
            ) : (
              <>
                <rect x="10" y="16" width="44" height="27" rx="4" fill="#1e293b" stroke={accent} strokeWidth="2" />
                {Array.from({ length: count }).map((_, idx) => {
                  const w = 36 / count;
                  const x = 14 + idx * w;
                  return (
                    <g key={idx}>
                      <rect x={x + 0.8} y="20" width={w - 1.6} height="19" rx="1.5" fill={accent} />
                      <rect x={x + w * 0.3} y="12" width={w * 0.4} height="4" rx="1" fill="#e2e8f0" />
                    </g>
                  );
                })}
              </>
            )}
          </svg>
        );
      })()}

      {props.kind === 'repair' && (
        <svg viewBox="0 0 64 56" className="w-13 h-12">
          <rect width="64" height="56" rx="8" fill="#0f172a" />
          <circle cx="24" cy="34" r="11" fill="none" stroke="#94a3b8" strokeWidth="3.5" />
          <circle cx="24" cy="34" r="3" fill="#f59e0b" />
          <path d="M30 28 L46 12 C49 15 49 20 45 23 L35 33 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.2" />
        </svg>
      )}

      {props.kind === 'charge' && (
        <svg viewBox="0 0 64 56" className="w-13 h-12">
          <rect width="64" height="56" rx="8" fill="#0f172a" />
          <rect x="15" y="14" width="34" height="28" rx="5" fill="#064e3b" stroke="#34d399" strokeWidth="2.2" />
          <path d="M35 17 L24 29 H31 L28 39 L40 26 H33 Z" fill="#fde047" />
        </svg>
      )}
    </div>
  );
};
