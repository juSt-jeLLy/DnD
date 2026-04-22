import { useEffect, useRef, useState } from 'react';
import type { CharacterClass } from '@/game/types';
import { CLASS_BY_ID } from '@/game/types';

interface Props {
  seatIndex: number;       // -1 = DM
  speakerName: string;
  className?: CharacterClass;
  text: string;
  visible: boolean;
  onFadeOut?: () => void;
  /** Screen-space position (percentage from top-left) */
  screenX: number;
  screenY: number;
}

const DM_ACCENT = '#c85a2a';
const DISPLAY_DURATION = 8000; // ms

export function SpeechBubble({
  seatIndex,
  speakerName,
  className,
  text,
  visible,
  onFadeOut,
  screenX,
  screenY,
}: Props) {
  const [opacity, setOpacity] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const accent = seatIndex === -1
    ? DM_ACCENT
    : className
    ? CLASS_BY_ID[className]?.accentHex ?? '#c8a868'
    : '#c8a868';

  useEffect(() => {
    if (visible) {
      setOpacity(1);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setOpacity(0);
        setTimeout(() => onFadeOut?.(), 300);
      }, DISPLAY_DURATION);
    } else {
      setOpacity(0);
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [visible, text]);

  if (!visible && opacity === 0) return null;

  return (
    <div
      className="absolute pointer-events-none select-none"
      style={{
        left: `${screenX}%`,
        top: `${screenY}%`,
        transform: 'translate(-50%, -100%)',
        opacity,
        transition: 'opacity 0.3s ease',
        zIndex: 20,
        maxWidth: '220px',
      }}
    >
      {/* Bubble */}
      <div
        className="rounded-sm px-3 py-2"
        style={{
          background: 'hsl(24 20% 8% / 0.92)',
          boxShadow: `inset 0 0 0 1px ${accent}88, 0 4px 20px hsl(0 0% 0% / 0.6)`,
          backdropFilter: 'blur(4px)',
        }}
      >
        <div className="flex items-center gap-1.5 mb-1">
          <span
            className="inline-block w-1.5 h-1.5 rounded-full flex-shrink-0"
            style={{ background: accent, boxShadow: `0 0 6px ${accent}` }}
          />
          <span
            className="font-title text-xs tracking-[0.15em] truncate"
            style={{ color: accent }}
          >
            {speakerName}
            {className && ` · ${CLASS_BY_ID[className]?.name ?? ''}`}
          </span>
        </div>
        <p className="font-scribe italic text-sm text-parchment/90 leading-snug">
          "{text}"
        </p>
      </div>
      {/* Pointer */}
      <div
        className="mx-auto"
        style={{
          width: 0,
          height: 0,
          borderLeft: '6px solid transparent',
          borderRight: '6px solid transparent',
          borderTop: `6px solid ${accent}88`,
        }}
      />
    </div>
  );
}
