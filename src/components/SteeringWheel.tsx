import React, { useRef, useState } from 'react';
import type { SteeringCoverId } from '../game/types';

interface SteeringWheelProps {
  value: number; // -1..1
  coverColor: SteeringCoverId;
  onChange: (steer: number) => void;
}

const COVER_STYLES: Record<SteeringCoverId, { rim: string; spoke: string; accent: string }> = {
  black: { rim: '#181c22', spoke: '#2a303b', accent: '#facc15' },
  red: { rim: '#b91c1c', spoke: '#1f2937', accent: '#fde047' },
  blue: { rim: '#1d4ed8', spoke: '#1f2937', accent: '#7dd3fc' },
  gold: { rim: '#b45309', spoke: '#1f2937', accent: '#fef08a' },
  green: { rim: '#047857', spoke: '#1f2937', accent: '#6ee7b7' },
  orange: { rim: '#c2410c', spoke: '#1f2937', accent: '#fed7aa' },
  purple: { rim: '#6d28d9', spoke: '#1f2937', accent: '#e9d5ff' },
  white: { rim: '#e2e8f0', spoke: '#334155', accent: '#facc15' },
};

export const SteeringWheel: React.FC<SteeringWheelProps> = ({ value, coverColor, onChange }) => {
  const wheelRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const startAngleRef = useRef(0);
  const currentAngleRef = useRef(0);
  const style = COVER_STYLES[coverColor];

  const getPointerAngle = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    return Math.atan2(clientY - cy, clientX - cx);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    startAngleRef.current = getPointerAngle(e.clientX, e.clientY) - currentAngleRef.current;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    let angle = getPointerAngle(e.clientX, e.clientY) - startAngleRef.current;
    const maxRad = 2.0; // ~115 deg each side
    if (angle > Math.PI) angle -= Math.PI * 2;
    if (angle < -Math.PI) angle += Math.PI * 2;
    angle = Math.max(-maxRad, Math.min(maxRad, angle));
    currentAngleRef.current = angle;
    onChange(angle / maxRad);
  };

  const handlePointerUp = () => {
    setDragging(false);
    currentAngleRef.current = 0;
    onChange(0);
  };

  const deg = (dragging ? currentAngleRef.current : value * 2.0) * (180 / Math.PI);

  return (
    <div
      ref={wheelRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative select-none touch-none w-36 h-36 sm:w-44 sm:h-44 cursor-grab active:cursor-grabbing"
      aria-label="Steering Wheel"
    >
      <svg
        viewBox="0 0 180 180"
        className="w-full h-full drop-shadow-[0_6px_16px_rgba(0,0,0,0.65)]"
        style={{ transform: `rotate(${deg}deg)`, transition: dragging ? 'none' : 'transform 120ms ease-out' }}
      >
        <circle cx="90" cy="90" r="76" fill="none" stroke={style.rim} strokeWidth="18" />
        <circle cx="90" cy="90" r="76" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
        {/* Top center yellow alignment marker */}
        <rect x="85" y="7" width="10" height="16" rx="2" fill={style.accent} />
        {/* Spokes */}
        <rect x="20" y="84" width="140" height="14" rx="5" fill={style.spoke} />
        <rect x="82" y="92" width="16" height="66" rx="5" fill={style.spoke} />
        {/* Center horn pad with D.LINK emblem */}
        <circle cx="90" cy="90" r="26" fill="#0f172a" stroke={style.accent} strokeWidth="2.5" />
        <text
          x="90"
          y="94"
          textAnchor="middle"
          fill="#fef08a"
          fontSize="11"
          fontWeight="800"
          fontFamily="Oxanium, sans-serif"
          letterSpacing="0.5"
        >
          D.LINK
        </text>
      </svg>
    </div>
  );
};
