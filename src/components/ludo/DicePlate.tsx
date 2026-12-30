import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { LudoSeatColor } from '../../types.ts';
import {
  computeTargetDieQuaternion,
  getDieEngineDpr,
  getStatic3DDieSnapshot,
  renderDieFrameToCanvas,
  scheduleSoftwareSafeFrame,
  stepDieQuaternion,
  type DieStyleVariant,
} from './Real3DDice.tsx';

const LUDO_COLOR_HEX: Record<
  LudoSeatColor,
  { main: string; dark: string; light: string; glow: string }
> = {
  red: { main: '#DC3E39', dark: '#8E1A16', light: '#FCA5A5', glow: 'rgba(220, 58, 48, 0.58)' },
  green: { main: '#3AA247', dark: '#175421', light: '#86EFAC', glow: 'rgba(56, 172, 78, 0.58)' },
  yellow: { main: '#DFA522', dark: '#784F07', light: '#FDE68A', glow: 'rgba(234, 179, 8, 0.6)' },
  blue: { main: '#356EE8', dark: '#173996', light: '#93C5FD', glow: 'rgba(59, 130, 246, 0.58)' },
};

const PIP: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [27, 27],
    [73, 73],
  ],
  3: [
    [25, 25],
    [50, 50],
    [75, 75],
  ],
  4: [
    [27, 27],
    [73, 27],
    [27, 73],
    [73, 73],
  ],
  5: [
    [27, 27],
    [73, 27],
    [50, 50],
    [27, 73],
    [73, 73],
  ],
  6: [
    [27, 24],
    [73, 24],
    [27, 50],
    [73, 50],
    [27, 76],
    [73, 76],
  ],
};

const FallbackDieFace: React.FC<{
  value: number;
  golden?: boolean;
  dimmed?: boolean;
  glowColor?: string;
  size?: number;
}> = ({ value, golden = false, dimmed = false, glowColor, size }) => {
  const safeVal = value >= 1 && value <= 6 ? value : 5;
  const outerShadow = dimmed
    ? '0 2.5px 0 rgba(122,131,164,0.85), 0 4px 8px rgba(10,14,40,0.35)'
    : [
        glowColor ? `0 0 12px 2px ${glowColor}` : null,
        golden ? '0 3px 0 #b45309' : '0 3px 0 #9fa8c9',
        '0 6px 10px rgba(10,14,40,0.4)',
        'inset 0 1.5px 0 rgba(255,255,255,0.95)',
        golden
          ? 'inset 0 -2px 5px rgba(146,64,14,0.32)'
          : 'inset 0 -2px 5px rgba(90,100,160,0.25)',
      ]
        .filter(Boolean)
        .join(', ');

  return (
    <div
      className="relative h-full w-full rounded-[26%] select-none shrink-0"
      style={{
        ...(size ? { width: size, height: size } : {}),
        boxShadow: outerShadow,
        background: golden
          ? 'linear-gradient(155deg,#fffbeb 0%,#fde047 50%,#f59e0b 100%)'
          : dimmed
          ? 'linear-gradient(150deg,#b7c0d8 0%,#8d97b8 60%,#747ea3 100%)'
          : 'linear-gradient(155deg,#ffffff 0%,#f7f8ff 48%,#e2e7f8 100%)',
        border: golden ? '1.5px solid #fcd34d' : '1.5px solid #c3c9e8',
        opacity: dimmed ? 0.65 : 1,
      }}
    >
      {!dimmed && (
        <span
          className="pointer-events-none absolute inset-0 rounded-[26%]"
          style={{
            background:
              'linear-gradient(128deg, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.22) 30%, transparent 52%)',
          }}
        />
      )}
      {(PIP[safeVal] ?? PIP[5]).map(([x, y], i) => (
        <span
          key={i}
          className="absolute rounded-full"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            width: safeVal === 1 ? '26%' : '20%',
            height: safeVal === 1 ? '26%' : '20%',
            transform: 'translate(-50%,-50%)',
            background: dimmed
              ? '#64748b'
              : safeVal === 1 && !golden
              ? 'radial-gradient(circle at 35% 30%, #fb7185, #be123c 72%)'
              : golden
              ? 'radial-gradient(circle at 35% 30%, #92400e, #451a03 75%)'
              : 'radial-gradient(circle at 35% 30%, #39415e, #05070f 72%)',
            boxShadow: dimmed
              ? 'inset 0 1px 2px rgba(20,25,50,0.45)'
              : 'inset 0 1.5px 2.5px rgba(0,0,0,0.75), 0 0.5px 0 rgba(255,255,255,0.55)',
          }}
        />
      ))}
    </div>
  );
};

export const CeramicDieFace: React.FC<{
  value: number;
  golden?: boolean;
  dimmed?: boolean;
  glowColor?: string;
  size?: number;
}> = React.memo(({ value, golden = false, dimmed = false, glowColor, size }) => {
  const safeVal = value >= 1 && value <= 6 ? value : 5;
  const variant: DieStyleVariant = golden ? 'golden' : dimmed ? 'dimmed' : 'ivory';

  const snapshotUrl = useMemo(
    () => getStatic3DDieSnapshot(safeVal, variant, 96),
    [safeVal, variant]
  );

  if (!snapshotUrl) {
    return (
      <FallbackDieFace
        value={safeVal}
        golden={golden}
        dimmed={dimmed}
        glowColor={glowColor}
        size={size}
      />
    );
  }

  return (
    <div
      className="relative flex items-center justify-center select-none shrink-0"
      style={{
        ...(size ? { width: size, height: size } : { width: '100%', height: '100%' }),
        opacity: dimmed ? 0.72 : 1,
        filter: glowColor && !dimmed ? `drop-shadow(0 0 6px ${glowColor})` : undefined,
      }}
    >
      <img
        src={snapshotUrl}
        alt={String(safeVal)}
        draggable={false}
        className="w-full h-full object-contain pointer-events-none select-none"
      />
    </div>
  );
});

const _restPos = new THREE.Vector3(0, 0.5, 0);
const _guidedBaseQuat = new THREE.Quaternion();
const _guidedSpinQuat = new THREE.Quaternion();
const _tumbleAxis = new THREE.Vector3();

interface PhysicsState {
  phase: 'idle' | 'launching' | 'guided' | 'settling';
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  angVel: THREE.Vector3;
  launchElapsed: number;
  guidedElapsed: number;
  guidedStartPos: THREE.Vector3;
  guidedStartQuat: THREE.Quaternion;
  tumbleAxis: THREE.Vector3;
  guidedSpinDir: number;
  guidedPeakY: number;
  guidedDriftX: number;
  guidedDriftZ: number;
  settleElapsed: number;
  settleFromPos: THREE.Vector3;
  settleFromQuat: THREE.Quaternion;
  targetQuat: THREE.Quaternion;
  targetVal: number;
  lastTimeMs: number;
}

export const SmoothLudoDie: React.FC<{
  value: number;
  rolling?: boolean;
  resultLocked?: boolean;
  golden?: boolean;
  size?: number;
  color?: LudoSeatColor;
}> = React.memo(({ value, rolling = false, resultLocked = true, golden = false, size = 28, color }) => {
  const safeVal = value >= 1 && value <= 6 ? value : 5;
  const variant: DieStyleVariant = golden ? 'golden' : 'ivory';
  const glowColor = color ? LUDO_COLOR_HEX[color]?.glow : undefined;

  // Overflow stage lets the 3D die lift & tumble cleanly while resting dead-center inside its square tray
  const stageSize = Math.round(size * 2.0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglOk, setWebglOk] = React.useState(true);

  const propsRef = useRef({ value: safeVal, rolling, resultLocked, variant, stageSize });
  propsRef.current = { value: safeVal, rolling, resultLocked, variant, stageSize };

  const physRef = useRef<PhysicsState | null>(null);
  if (!physRef.current) {
    const initialQuat = new THREE.Quaternion();
    computeTargetDieQuaternion(safeVal, 0, initialQuat);
    physRef.current = {
      phase: 'idle',
      pos: new THREE.Vector3(0, 0.5, 0),
      quat: initialQuat.clone(),
      angVel: new THREE.Vector3(0, 0, 0),
      launchElapsed: 0,
      guidedElapsed: 0,
      guidedStartPos: new THREE.Vector3(0, 0.5, 0),
      guidedStartQuat: initialQuat.clone(),
      tumbleAxis: new THREE.Vector3(1, 0.35, 0.85).normalize(),
      guidedSpinDir: 1,
      guidedPeakY: 0.38,
      guidedDriftX: 0.055,
      guidedDriftZ: -0.04,
      settleElapsed: 0,
      settleFromPos: new THREE.Vector3(0, 0.5, 0),
      settleFromQuat: initialQuat.clone(),
      targetQuat: initialQuat,
      targetVal: safeVal,
      lastTimeMs: 0,
    };
  }

  const prevRollingRef = useRef<boolean>(false);
  const prevLockedRef = useRef<boolean>(false);
  const rafRef = useRef<number>(0);

  const startLoopRef = useRef<() => void>(() => {});

  useEffect(() => {
    const phys = physRef.current!;
    let mounted = true;

    const drawCurrent = () => {
      const canvas = canvasRef.current;
      if (!canvas) return true;
      return renderDieFrameToCanvas(
        canvas,
        propsRef.current.stageSize,
        propsRef.current.variant,
        phys.pos,
        phys.quat
      );
    };

    const tick = () => {
      if (!mounted) return;
      const now = performance.now();
      const rawDt = phys.lastTimeMs > 0 ? (now - phys.lastTimeMs) / 1000 : 1 / 60;
      phys.lastTimeMs = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.09);

      if (phys.phase === 'launching') {
        // Brief initial lift & spin while awaiting server roll outcome
        phys.launchElapsed += dt;
        const u = Math.min(1, phys.launchElapsed / 0.25);
        phys.pos.y = 0.5 + 0.36 * Math.sin(u * Math.PI * 0.5);
        phys.pos.x = 0.04 * u;
        phys.pos.z = -0.03 * u;
        stepDieQuaternion(phys.quat, phys.angVel.x, phys.angVel.y, phys.angVel.z, dt);

        const ok = drawCurrent();
        if (!ok) {
          setWebglOk(false);
          return;
        }
        rafRef.current = scheduleSoftwareSafeFrame(tick);
      } else if (phys.phase === 'guided') {
        // Smooth guided tumble that decelerates directly onto the exact result face (no sudden flip!)
        const GUIDED_DURATION = 0.62;
        phys.guidedElapsed += dt;
        const u = Math.min(1, phys.guidedElapsed / GUIDED_DURATION);
        const ease = 1 - Math.pow(1 - u, 2.35);

        // Smooth lift & single soft cushion landing at u = 1
        if (phys.guidedStartPos.y <= 0.56) {
          if (u < 0.74) {
            const p = u / 0.74;
            const arcSin = Math.sin(p * Math.PI);
            phys.pos.y = 0.5 + phys.guidedPeakY * arcSin;
            phys.pos.x = phys.guidedDriftX * arcSin;
            phys.pos.z = phys.guidedDriftZ * arcSin;
          } else {
            const p = (u - 0.74) / 0.26;
            phys.pos.y = 0.5 + 0.042 * Math.sin(p * Math.PI);
            phys.pos.x = 0;
            phys.pos.z = 0;
          }
        } else {
          const arc = Math.sin(u * Math.PI) * 0.14;
          phys.pos.lerpVectors(phys.guidedStartPos, _restPos, ease);
          phys.pos.y += arc * (1 - u);
        }

        // Shortest-arc slerp combined with 1 smooth 360-deg tumble loop in a random direction landing cleanly on targetQuat
        _guidedBaseQuat.slerpQuaternions(phys.guidedStartQuat, phys.targetQuat, ease);
        const extraSpinAngle = phys.guidedSpinDir * 2 * Math.PI * (1 - ease);
        _tumbleAxis.copy(phys.tumbleAxis);
        _guidedSpinQuat.setFromAxisAngle(_tumbleAxis, extraSpinAngle);
        phys.quat.copy(_guidedSpinQuat).multiply(_guidedBaseQuat).normalize();

        if (u >= 1) {
          phys.pos.copy(_restPos);
          phys.quat.copy(phys.targetQuat);
          phys.phase = 'idle';
          drawCurrent();
          return;
        }

        const ok = drawCurrent();
        if (!ok) {
          setWebglOk(false);
          return;
        }
        rafRef.current = scheduleSoftwareSafeFrame(tick);
      } else if (phys.phase === 'settling') {
        const SETTLE_DURATION = 0.14;
        phys.settleElapsed += dt;
        const u = Math.min(1, phys.settleElapsed / SETTLE_DURATION);
        const ease = 1 - Math.pow(1 - u, 3);

        phys.pos.lerpVectors(phys.settleFromPos, _restPos, ease);
        phys.quat.slerpQuaternions(phys.settleFromQuat, phys.targetQuat, ease).normalize();

        if (u >= 1) {
          phys.pos.copy(_restPos);
          phys.quat.copy(phys.targetQuat);
          phys.phase = 'idle';
          drawCurrent();
          return;
        }

        const ok = drawCurrent();
        if (!ok) {
          setWebglOk(false);
          return;
        }
        rafRef.current = scheduleSoftwareSafeFrame(tick);
      } else {
        drawCurrent();
      }
    };

    startLoopRef.current = () => {
      window.cancelAnimationFrame(rafRef.current);
      window.clearTimeout(rafRef.current);
      phys.lastTimeMs = performance.now();
      rafRef.current = scheduleSoftwareSafeFrame(tick);
    };

    if (!drawCurrent()) {
      setWebglOk(false);
    }

    // Resume any active animation phase if the effect remounts (e.g., React StrictMode)
    if (phys.phase !== 'idle') {
      startLoopRef.current();
    }

    return () => {
      mounted = false;
      window.cancelAnimationFrame(rafRef.current);
      window.clearTimeout(rafRef.current);
    };
  }, []);

  // React to rolling / resultLocked / value / variant prop changes without tearing down canvas
  useEffect(() => {
    const phys = physRef.current!;
    const wasRolling = prevRollingRef.current;
    const wasLocked = prevLockedRef.current;
    prevRollingRef.current = rolling;
    prevLockedRef.current = resultLocked;

    const beginGuidedRoll = (val: number) => {
      phys.targetVal = val;
      computeTargetDieQuaternion(val, 0, phys.targetQuat);
      phys.guidedStartPos.copy(phys.pos);
      phys.guidedStartQuat.copy(phys.quat);
      phys.guidedElapsed = 0;
      const azimuth = Math.random() * Math.PI * 2;
      const tiltY = (Math.random() > 0.5 ? 1 : -1) * (0.28 + Math.random() * 0.36);
      phys.tumbleAxis.set(Math.cos(azimuth), tiltY, Math.sin(azimuth)).normalize();
      phys.guidedSpinDir = Math.random() > 0.5 ? 1 : -1;
      phys.guidedPeakY = 0.34 + Math.random() * 0.08;
      const driftAngle = Math.random() * Math.PI * 2;
      const driftAmp = 0.045 + Math.random() * 0.035;
      phys.guidedDriftX = Math.cos(driftAngle) * driftAmp;
      phys.guidedDriftZ = Math.sin(driftAngle) * driftAmp;
      phys.phase = 'guided';
      startLoopRef.current();
    };

    if (rolling && !wasRolling) {
      if (resultLocked) {
        beginGuidedRoll(safeVal);
      } else {
        // Optimistic click before server result returns
        const dirX = Math.random() > 0.5 ? 1 : -1;
        const dirZ = Math.random() > 0.5 ? 1 : -1;
        phys.phase = 'launching';
        phys.launchElapsed = 0;
        phys.pos.set(0, 0.52, 0);
        phys.angVel.set(dirX * 13.5, (Math.random() > 0.5 ? 1 : -1) * 9.5, dirZ * 13.5);
        startLoopRef.current();
      }
    } else if (rolling && resultLocked && (!wasLocked || phys.phase === 'launching' || phys.targetVal !== safeVal)) {
      beginGuidedRoll(safeVal);
    } else if (!rolling && wasRolling) {
      phys.targetVal = safeVal;
      computeTargetDieQuaternion(safeVal, 0, phys.targetQuat);
      if (phys.pos.distanceToSquared(_restPos) < 0.0004 && phys.quat.angleTo(phys.targetQuat) < 0.02) {
        phys.pos.copy(_restPos);
        phys.quat.copy(phys.targetQuat);
        phys.phase = 'idle';
        if (canvasRef.current) {
          renderDieFrameToCanvas(canvasRef.current, stageSize, variant, phys.pos, phys.quat);
        }
      } else {
        phys.settleFromPos.copy(phys.pos);
        phys.settleFromQuat.copy(phys.quat);
        phys.settleElapsed = 0;
        phys.phase = 'settling';
        startLoopRef.current();
      }
    } else if (!rolling && phys.phase === 'idle') {
      phys.targetVal = safeVal;
      computeTargetDieQuaternion(safeVal, 0, phys.targetQuat);
      phys.quat.copy(phys.targetQuat);
      phys.pos.copy(_restPos);
      if (canvasRef.current) {
        const ok = renderDieFrameToCanvas(
          canvasRef.current,
          stageSize,
          variant,
          phys.pos,
          phys.quat
        );
        if (!ok) setWebglOk(false);
      }
    }
  }, [rolling, resultLocked, safeVal, variant, stageSize]);

  if (!webglOk) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center shrink-0"
      >
        <FallbackDieFace value={safeVal} golden={golden} glowColor={glowColor} size={size} />
      </div>
    );
  }

  const dpr = getDieEngineDpr();
  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex items-center justify-center shrink-0 overflow-visible pointer-events-none"
    >
      <canvas
        ref={canvasRef}
        width={Math.round(stageSize * dpr)}
        height={Math.round(stageSize * dpr)}
        style={{
          width: stageSize,
          height: stageSize,
          filter: glowColor && !rolling ? `drop-shadow(0 0 6px ${glowColor})` : undefined,
        }}
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 select-none"
      />
    </div>
  );
});
