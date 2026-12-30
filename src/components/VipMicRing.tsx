import React, { useEffect, useRef } from 'react';
import { VipTierConfig } from '../data/vipCatalog.ts';
import { getUserVoiceLevel, subscribeVoiceEnergyTicker } from '../utils/voiceLevelStore.ts';

interface VipMicRingProps {
  tier: VipTierConfig;
  speakerId?: string | number;
  active?: boolean;
  animated?: boolean;
  className?: string;
}

/**
 * Smooth 60fps voice-reactive VIP sound-wave ring.
 * Uses pure GPU transform/opacity concentric ripples + steady VIP artwork aura
 * scaled dynamically to real-time speaking energy (no spinning/rotating artifacts).
 */
export const VipMicRing: React.FC<VipMicRingProps> = React.memo(({
  tier,
  speakerId,
  active = true,
  animated = true,
  className = '',
}) => {
  const accent = tier.theme.accentHex;
  const border = tier.theme.borderHex;
  const ringSrc = tier.micRing.previewUrl;

  const waveGroupRef = useRef<HTMLDivElement | null>(null);
  const coreAuraRef = useRef<HTMLImageElement | null>(null);
  const smoothedEnergyRef = useRef<number>(active ? 0.45 : 0);

  useEffect(() => {
    const waveEl = waveGroupRef.current;
    const coreEl = coreAuraRef.current;

    if (!active || !animated) {
      smoothedEnergyRef.current = 0;
      if (waveEl) {
        waveEl.style.transform = 'scale3d(0.84, 0.84, 1)';
        waveEl.style.opacity = active ? '0.88' : '0';
      }
      if (coreEl) {
        coreEl.style.transform = 'scale3d(0.95, 0.95, 1)';
        coreEl.style.opacity = active ? '0.92' : '0';
      }
      return;
    }

    const hasSpeakerId = speakerId !== undefined && speakerId !== null && speakerId !== '';
    const seed = hasSpeakerId ? (Math.abs(String(speakerId).split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % 17) * 0.37 : 0;

    return subscribeVoiceEnergyTicker((nowMs) => {
      const liveLevel = hasSpeakerId ? getUserVoiceLevel(speakerId, nowMs) : 0;

      // In live seats: track real mic/remote PCM loudness with a gentle active speech floor
      // In VIP Center preview (no speakerId): generate a lifelike vocal cadence wave
      const targetEnergy = hasSpeakerId
        ? liveLevel > 0.02
          ? Math.max(0.28, liveLevel)
          : 0.36 + 0.08 * Math.sin(nowMs * 0.008 + seed)
        : 0.56 + 0.28 * Math.sin(nowMs * 0.0055) + 0.14 * Math.sin(nowMs * 0.013);

      const prev = smoothedEnergyRef.current;
      const alpha = targetEnergy > prev ? 0.42 : 0.2;
      const next = prev + (targetEnergy - prev) * alpha;
      smoothedEnergyRef.current = next;

      if (waveGroupRef.current) {
        const waveScale = 0.84 + next * 0.27;
        const waveOpacity = 0.62 + next * 0.38;
        waveGroupRef.current.style.transform = `scale3d(${waveScale.toFixed(3)}, ${waveScale.toFixed(3)}, 1)`;
        waveGroupRef.current.style.opacity = waveOpacity.toFixed(3);
      }

      if (coreAuraRef.current) {
        const coreScale = 0.94 + next * 0.09;
        const coreOpacity = 0.72 + next * 0.28;
        coreAuraRef.current.style.transform = `scale3d(${coreScale.toFixed(3)}, ${coreScale.toFixed(3)}, 1)`;
        coreAuraRef.current.style.opacity = coreOpacity.toFixed(3);
      }
    });
  }, [active, animated, speakerId]);

  return (
    <div
      aria-hidden="true"
      className={`relative flex items-center justify-center pointer-events-none select-none ${className}`}
    >
      {/* Voice-Scaled Concentric Sound Wave Container (NO rotation) */}
      <div
        ref={waveGroupRef}
        style={{
          transform: active ? 'scale3d(0.95, 0.95, 1)' : 'scale3d(0.84, 0.84, 1)',
          opacity: active ? 0.92 : 0,
        }}
        className="absolute inset-0 flex items-center justify-center will-change-transform"
      >
        {/* Soft Ambient Radial Glow */}
        <span
          style={{
            background: `radial-gradient(circle, transparent 42%, ${border}40 58%, ${accent}24 72%, transparent 86%)`,
          }}
          className="absolute inset-[4%] rounded-full"
        />

        {/* Staggered Expanding Concentric Sound Wave Ripples */}
        {animated && active && (
          <>
            <span
              style={{
                borderColor: border,
                background: `radial-gradient(circle, transparent 58%, ${accent}28 84%, ${border}44 100%)`,
              }}
              className="absolute inset-[6%] rounded-full border-[2px] vip-mic-wave-1"
            />
            <span
              style={{
                borderColor: accent,
                background: `radial-gradient(circle, transparent 62%, ${border}24 88%, transparent 100%)`,
              }}
              className="absolute inset-[6%] rounded-full border-[1.75px] vip-mic-wave-2"
            />
            <span
              style={{
                borderColor: `${border}CC`,
              }}
              className="absolute inset-[6%] rounded-full border-[1.25px] vip-mic-wave-3"
            />

            {/* Expanding VIP Artwork Sound Ripple (pure radial scale + fade, zero spin) */}
            <img
              src={ringSrc}
              alt=""
              draggable={false}
              decoding="async"
              className="absolute inset-[4%] w-[92%] h-[92%] object-contain vip-mic-ring-wave"
            />
          </>
        )}
      </div>

      {/* Steady Centered VIP Glowing Ring Halo (pulses softly in proportion to speech, zero spin) */}
      <img
        ref={coreAuraRef}
        src={ringSrc}
        alt={tier.micRing.name}
        draggable={false}
        decoding="async"
        style={{
          transform: active ? 'scale3d(0.98, 0.98, 1)' : 'scale3d(0.92, 0.92, 1)',
          opacity: active ? 0.92 : 0,
        }}
        className={`relative z-10 w-[84%] h-[84%] object-contain will-change-transform ${
          animated && active ? 'vip-mic-core-breathe' : ''
        }`}
      />
    </div>
  );
});
