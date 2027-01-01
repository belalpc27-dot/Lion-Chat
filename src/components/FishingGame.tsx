import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Plus,
  Minus,
  RefreshCw,
  X,
  BookOpen,
  Maximize2,
  Minimize2,
  Settings,
  Snowflake,
} from 'lucide-react';
import { User } from '../types.ts';
import { getUnifiedBalance, syncUnifiedBalance } from '../utils/wallet.ts';
import { getAuthHeaders } from '../utils/authToken.ts';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import {
  CANNON_BTN_SKINS,
  CANNON_SPRITE_PATHS,
  CANNON_TIERS,
  FISH_SPEC_MAP,
  FISH_SPECIES_LIST,
  drawAimLaser,
  drawArcadeCannon,
  drawArticulatedFish,
  drawEnergyBullet,
  drawGrappleHook,
  drawLaserBeam,
  drawLockReticle,
  drawSpinningCoin,
  drawSunlitSandySeabed,
  drawWovenNet,
  getCannonMuzzleDist,
  getCannonTier,
  getDragonSpineWorldPoints,
  preloadFishingAssets,
  sampleDragonSpinePoints,
  type DragonSpineSample,
  type FishSpeciesKey,
  type SpineNode,
} from '../utils/fishingArcadeArt.ts';
import {
  playFishingSound,
  setFishingAudioActive,
  stopFishingAudio,
} from '../utils/fishing3DAudio.ts';
import { useAppI18n } from '../utils/i18n.tsx';

export enum GameStage {
  NORMAL = 'NORMAL',
  FLOCK = 'FLOCK',
  BOSS_SPAWNING = 'BOSS_SPAWNING',
}

interface FishingGameProps {
  onKeepInBg?: () => void;
  onClose: () => void;
  currentUser?: User | null;
  onUpdateUser?: (updated: User) => void;
  onOpenRecharge?: () => void;
  isPerformanceMode?: boolean;
}

interface FishEntity {
  id: string;
  type: FishSpeciesKey;
  arabicName: string;
  multiplier: number;
  isBoss: boolean;
  isSpecial?: boolean;
  hitRadius: number;
  baseScale: number;
  zDepth: number;
  speed: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hitCount: number;
  flashTimer: number;
  createdAt: number;
  movementMode: 'straight' | 'wander' | 'tide' | 'boss' | 'orbit';
  tidePhase: number;
  swimPhase: number;
  turnBend: number;
  hpRatio: number;
  state: 'alive' | 'caught';
  pendingHits: number;
  pendingHitSince?: number;
  spineTrail?: SpineNode[];
  cachedDragonSpine?: DragonSpineSample[];
  orbitCenterX?: number;
  orbitCenterY?: number;
  orbitRadius?: number;
  orbitAngle?: number;
  orbitSpeed?: number;
  orbitDir?: number;
}

interface BulletEntity {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  power: number;
  bounces: number;
  glowHex: string;
  trail: { x: number; y: number }[];
}

interface LaserBeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
  duration: number;
}

interface GrappleHookState {
  phase: 'extend' | 'retract';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  targetFishId?: string;
  age: number;
  power: number;
  costPaid: number;
  hasHit: boolean;
}

interface NetBurstEntity {
  x: number;
  y: number;
  colorHex: string;
  age: number;
  duration: number;
  startR: number;
  endR: number;
}

interface SparkEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  colorHex: string;
  age: number;
  duration: number;
}

interface CoinParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  phase: 'burst' | 'fly';
  spin: number;
}

interface LightningBolt {
  points: { x: number; y: number }[];
  age: number;
  duration: number;
}

interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  big?: boolean;
  age: number;
  duration: number;
}

interface ShockwaveEntity {
  x: number;
  y: number;
  colorHex: string;
  age: number;
  duration: number;
  maxR: number;
}

interface ExplosionRay {
  angle: number;
  speed: number;
  len: number;
  colorHex: string;
}

interface ExplosionEntity {
  x: number;
  y: number;
  primaryHex: string;
  secondaryHex: string;
  age: number;
  duration: number;
  maxR: number;
  isMega: boolean;
  rays: ExplosionRay[];
}

const FishGuidePreviewCanvas: React.FC<{ type: FishSpeciesKey; isBoss: boolean }> = React.memo(({ type, isBoss }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 104;
    const h = 64;
    const dpr = 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let raf = 0;
    const start = performance.now();
    let lastDrawAt = 0;
    const previewScale =
      type === 'GOLDEN_DRAGON_BOSS'
        ? 0.34
        : type === 'PIRATE_MONKEY_BOSS'
          ? 0.48
          : type === 'GOLDEN_OCTOPUS'
            ? 0.56
            : type === 'PURPLE_SHARK'
              ? 0.68
              : type === 'MANTA_RAY'
                ? 0.62
                : type === 'BOMB_CRAB'
                  ? 0.60
                  : type === 'PUFFER_FISH'
                    ? 0.80
                    : isBoss
                      ? 0.52
                      : 0.82;

    const drawFrame = (now: number) => {
      if (now - lastDrawAt >= 33 && !document.hidden) {
        lastDrawAt = now;
        const t = (now - start) / 1000;
        ctx.clearRect(0, 0, w, h);
        if (type === 'GOLDEN_DRAGON_BOSS') {
          const headX = w * 0.78;
          const headY = h * 0.5 + Math.sin(t * 2.5) * 4.5;
          const previewTrail: SpineNode[] = [];
          for (let i = 1; i <= 34; i++) {
            const dx = i * 2.4;
            previewTrail.push({
              x: headX - dx,
              y: h * 0.5 + Math.sin(t * 2.5 - dx * 0.088) * 9.5,
            });
          }
          const headAng = Math.cos(t * 2.5) * 0.22;
          drawArticulatedFish(ctx, type, headX, headY, headAng, previewScale, t * 4.8, 0, false, t, 0, previewTrail);
        } else if (type === 'PIRATE_MONKEY_BOSS') {
          drawArticulatedFish(ctx, type, w * 0.5, h * 0.64, 0, previewScale, t * 3.4, 0, false, t);
        } else {
          drawArticulatedFish(ctx, type, w * 0.52, h * 0.52, 0, previewScale, t * 4.8, 0, false, t);
        }
      }
      raf = requestAnimationFrame(drawFrame);
    };
    raf = requestAnimationFrame(drawFrame);

    return () => cancelAnimationFrame(raf);
  }, [type, isBoss]);

  return <canvas ref={canvasRef} className="w-[104px] h-[64px] shrink-0 pointer-events-none" />;
});
FishGuidePreviewCanvas.displayName = 'FishGuidePreviewCanvas';

let _idCounter = 0;
const _sessionNonce = Math.random().toString(36).slice(2, 7);
function nextEntityId(prefix: string): string {
  _idCounter += 1;
  return `${prefix}_${_sessionNonce}_${Date.now().toString(36)}_${_idCounter}`;
}

function lerpAngle(current: number, target: number, t: number): number {
  let diff = target - current;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  return current + diff * t;
}


function closestPointOnSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { x: number; y: number; dist: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return { x: x1, y: y1, dist: Math.hypot(px - x1, py - y1) };
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return { x: cx, y: cy, dist: Math.hypot(px - cx, py - cy) };
}

function computeClampedAimAngle(ox: number, oy: number, tx: number, ty: number): number {
  const dx = tx - ox;
  const rawDy = ty - oy;
  const clampedDy = rawDy > -10 ? -10 : rawDy;
  return Math.max(-Math.PI + 0.14, Math.min(-0.14, Math.atan2(clampedDy, dx)));
}

function pulseHaptic(ms = 12) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore unsupported environments
  }
}

function FishingGameInner({
  onClose,
  currentUser,
  onUpdateUser,
  onOpenRecharge,
  isPerformanceMode = false,
}: FishingGameProps) {
  const { dir } = useAppI18n();
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Core UI State matching screenshot defaults (starts at 50)
  const [bulletCost, setBulletCost] = useState<number>(CANNON_TIERS[0].cost);
  const [isAutoShoot, setIsAutoShoot] = useState<boolean>(false);
  const [isLockOnMode, setIsLockOnMode] = useState<boolean>(false);
  const [stage, setStage] = useState<GameStage>(GameStage.NORMAL);
  const [tideAlertVisible, setTideAlertVisible] = useState<boolean>(false);
  const [laserCooldownSec, setLaserCooldownSec] = useState<number>(0);
  const [hookCooldownSec, setHookCooldownSec] = useState<number>(0);
  const [laserCdRatio, setLaserCdRatio] = useState<number>(0);
  const [hookCdRatio, setHookCdRatio] = useState<number>(0);
  const [jarCharge, setJarCharge] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [settingsTab, setSettingsTab] = useState<'controls' | 'guide'>('controls');
  const [showCannonPicker, setShowCannonPicker] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [hasInteracted, setHasInteracted] = useState<boolean>(false);
  const [playerGold, setPlayerGold] = useState<number>(() => getUnifiedBalance(currentUser));

  // Mutable Refs for 60fps Canvas Loop
  const playerGoldRef = useRef<number>(playerGold);
  const bulletCostRef = useRef<number>(bulletCost);
  const isAutoShootRef = useRef<boolean>(isAutoShoot);
  const isLockOnModeRef = useRef<boolean>(isLockOnMode);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const jarChargeRef = useRef<number>(jarCharge);
  const isPointerDownRef = useRef<boolean>(false);
  const activePointerIdRef = useRef<number | null>(null);
  const isClosedRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  const selectedTargetIdRef = useRef<string | null>(null);
  const aimPosRef = useRef<{ x: number; y: number }>({ x: 300, y: 150 });
  const smoothAimPosRef = useRef<{ x: number; y: number }>({ x: 300, y: 150 });
  const cannonAngleRef = useRef<number>(-Math.PI / 2);
  const laserCooldownUntilRef = useRef<number>(0);
  const hookCooldownUntilRef = useRef<number>(0);
  const freezeUntilRef = useRef<number>(0);
  const cannonRecoilRef = useRef<number>(0);
  const muzzleFlashTimerRef = useRef<number>(0);
  const cameraShakeRef = useRef<number>(0);
  const hitstopTimerRef = useRef<number>(0);
  const screenFlashRef = useRef<{ alpha: number; colorHex: string }>({ alpha: 0, colorHex: '#FEF08A' });
  const lastShotAtRef = useRef<number>(0);
  const statsGoldSpentRef = useRef<number>(0);
  const statsGoldEarnedRef = useRef<number>(0);

  useEffect(() => {
    bulletCostRef.current = bulletCost;
  }, [bulletCost]);
  useEffect(() => {
    isAutoShootRef.current = isAutoShoot;
  }, [isAutoShoot]);
  useEffect(() => {
    isLockOnModeRef.current = isLockOnMode;
  }, [isLockOnMode]);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // Unified Wallet Persistence
  const lastSyncedGoldRef = useRef<number>(getUnifiedBalance(currentUser));
  const lastProcessedParentCoinsRef = useRef<number>(getUnifiedBalance(currentUser));
  const goldUiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const serverWalletVersionRef = useRef<number>(0);
  const lastServerCoinsRef = useRef<number>(getUnifiedBalance(currentUser));
  const lastAuthoritativeSyncAtRef = useRef<number>(0);
  const pendingFireCostRef = useRef<number>(0);
  const isStepActiveRef = useRef<boolean>(false);
  const hasQueuedWorkRef = useRef<boolean>(false);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const onUpdateUserRef = useRef(onUpdateUser);
  onUpdateUserRef.current = onUpdateUser;

  const schedulePlayerGoldUiSync = (immediate = false) => {
    if (immediate) {
      if (goldUiTimerRef.current) {
        clearTimeout(goldUiTimerRef.current);
        goldUiTimerRef.current = null;
      }
      setPlayerGold(playerGoldRef.current);
      return;
    }
    if (goldUiTimerRef.current) return;
    goldUiTimerRef.current = setTimeout(() => {
      goldUiTimerRef.current = null;
      if (isMountedRef.current && !isClosedRef.current) {
        setPlayerGold(playerGoldRef.current);
      }
    }, 65);
  };

  const syncBarrelProgressFromServer = (pct: unknown) => {
    if (typeof pct !== 'number' || !Number.isFinite(pct)) return;
    const clamped = Math.max(0, Math.min(100, Math.floor(pct)));
    if (clamped !== Math.floor(jarChargeRef.current)) {
      jarChargeRef.current = clamped;
      setJarCharge(clamped);
    }
  };

  const applyAuthoritativeGold = (nextCoins: number, nextVersion?: number) => {
    const safeServer = Math.max(0, Math.floor(Number(nextCoins) || 0));
    if (typeof nextVersion === 'number' && Number.isFinite(nextVersion)) {
      if (nextVersion < serverWalletVersionRef.current) return;
      serverWalletVersionRef.current = nextVersion;
    }
    lastAuthoritativeSyncAtRef.current = Date.now();
    lastServerCoinsRef.current = safeServer;
    const effectiveDisplay = Math.max(0, safeServer - Math.max(0, pendingFireCostRef.current));
    playerGoldRef.current = effectiveDisplay;
    schedulePlayerGoldUiSync(false);
    const u = currentUserRef.current;
    if (u && onUpdateUserRef.current && lastSyncedGoldRef.current !== effectiveDisplay) {
      lastSyncedGoldRef.current = effectiveDisplay;
      onUpdateUserRef.current(syncUnifiedBalance(u, effectiveDisplay));
    }
  };

  // Sync authoritative wallet balance & barrel charge from server when opening FishingGame
  useEffect(() => {
    fetch('/api/games/fishing/session', {
      headers: getAuthHeaders(),
      credentials: 'include',
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((w) => {
        if (!w || !isMountedRef.current || isClosedRef.current) return;
        if (typeof w.balance === 'number') {
          applyAuthoritativeGold(w.balance, typeof w.walletVersion === 'number' ? w.walletVersion : undefined);
        }
        syncBarrelProgressFromServer(w.barrelProgressPct);
      })
      .catch(() => {});

    return () => {
      if (goldUiTimerRef.current) clearTimeout(goldUiTimerRef.current);
    };
  }, [currentUser?.id]);

  const gameParentCoins = getUnifiedBalance(currentUser);
  useEffect(() => {
    if (gameParentCoins === lastProcessedParentCoinsRef.current) return;
    lastProcessedParentCoinsRef.current = gameParentCoins;
    // Ignore echoed parent updates that match what this game just pushed upward
    if (gameParentCoins === lastSyncedGoldRef.current) return;
    // Ignore stale parent WS/polling snapshots while shots/hits are queued, in-flight, or right after an authoritative fishing response
    if (
      pendingFireCostRef.current > 0 ||
      isStepActiveRef.current ||
      hasQueuedWorkRef.current ||
      Date.now() - lastAuthoritativeSyncAtRef.current < 2000
    ) {
      return;
    }
    lastServerCoinsRef.current = gameParentCoins;
    playerGoldRef.current = gameParentCoins;
    setPlayerGold(gameParentCoins);
    lastSyncedGoldRef.current = gameParentCoins;
  }, [gameParentCoins]);

  const engineActionsRef = useRef<{
    fireBullet: () => void;
    triggerLaser: () => void;
    triggerHook: () => void;
    triggerJarBonus: () => void;
    clearPond: () => void;
    pickAutoLockTarget: () => void;
    handlePointerMove: (clientX: number, clientY: number) => void;
    handlePointerDown: (clientX: number, clientY: number) => void;
  } | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    isClosedRef.current = false;
    setFishingAudioActive(true);
    preloadFishingAssets();
    return () => {
      isMountedRef.current = false;
      isClosedRef.current = true;
      setFishingAudioActive(false);
      stopFishingAudio();
    };
  }, []);

  const handleClose = () => {
    if (isClosedRef.current) return;
    isClosedRef.current = true;
    isMountedRef.current = false;
    isAutoShootRef.current = false;
    isPointerDownRef.current = false;
    activePointerIdRef.current = null;
    setFishingAudioActive(false);
    stopFishingAudio();
    onClose();
  };

  // ============================================================================
  // MAIN 3D SUNLIT SANDY REEF CANVAS ENGINE (Mobile-Tuned Dynamics)
  // ============================================================================
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let viewW = 420;
    let viewH = 540;
    const isConstrainedMobileRuntime =
      typeof window !== 'undefined' &&
      (/Android.*(wv|Version\/[\d.]+)|; wv\)/i.test(navigator.userAgent || '') ||
        (Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches) &&
          /Android/i.test(navigator.userAgent || '')));
    const dpr = isPerformanceMode
      ? Math.min(window.devicePixelRatio || 1, 1.5)
      : Math.min(window.devicePixelRatio || 1, isConstrainedMobileRuntime ? 2 : 2);

    let cachedRect: DOMRect | null = null;
    const refreshCachedRect = () => {
      cachedRect = canvas.getBoundingClientRect();
    };

    const syncCanvasSize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      viewW = Math.max(240, Math.round(rect.width));
      viewH = Math.max(240, Math.round(rect.height));
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      cachedRect = canvas.getBoundingClientRect();
      if (aimPosRef.current.x === 300 && aimPosRef.current.y === 150) {
        aimPosRef.current = { x: viewW * 0.5, y: viewH * 0.35 };
        smoothAimPosRef.current = { x: viewW * 0.5, y: viewH * 0.35 };
      }
    };
    syncCanvasSize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => syncCanvasSize()) : null;
    if (canvas.parentElement) resizeObserver?.observe(canvas.parentElement);
    window.addEventListener('resize', syncCanvasSize);
    window.addEventListener('scroll', refreshCachedRect, { passive: true });

    const bubbles = Array.from({ length: isPerformanceMode ? 12 : 24 }, () => ({
      x: Math.random() * viewW,
      y: Math.random() * viewH,
      r: 1.5 + Math.random() * 3.2,
      speed: 18 + Math.random() * 26,
      phase: Math.random() * Math.PI * 2,
    }));

    const fishes: FishEntity[] = [];
    const drawBuffer: FishEntity[] = [];
    const bullets: BulletEntity[] = [];
    const laserBeams: LaserBeamEffect[] = [];
    let activeHook: GrappleHookState | null = null;
    const nets: NetBurstEntity[] = [];
    const sparks: SparkEntity[] = [];
    const coins: CoinParticle[] = [];
    const lightningBolts: LightningBolt[] = [];
    const shockwaves: ShockwaveEntity[] = [];
    const explosions: ExplosionEntity[] = [];
    const popups: FloatingText[] = [];

    const wakeBubbles: { x: number; y: number; r: number; age: number; maxAge: number }[] = [];

    const getCannonOrigin = () => ({
      x: viewW * 0.5,
      y: viewH - 64,
    });

    const addJarCharge = (delta: number) => {
      const next = Math.min(100, jarChargeRef.current + delta);
      if (next !== jarChargeRef.current) {
        const prevDisplayed = Math.floor(jarChargeRef.current);
        jarChargeRef.current = next;
        const nextDisplayed = Math.floor(next);
        if (nextDisplayed !== prevDisplayed || next >= 100) {
          setJarCharge(nextDisplayed);
        }
      }
    };

    const pushPopup = (x: number, y: number, text: string, color: string, big = false) => {
      if (popups.length >= 20) popups.shift();
      popups.push({
        id: nextEntityId('pop'),
        x,
        y,
        text,
        color,
        big,
        age: 0,
        duration: 1.0,
      });
    };

    const spawnFishEntity = (
      specKey: FishSpeciesKey,
      opts?: {
        x?: number;
        y?: number;
        vx?: number;
        vy?: number;
        mode?: FishEntity['movementMode'];
        tidePhase?: number;
        zDepth?: number;
        orbitCenterX?: number;
        orbitCenterY?: number;
        orbitRadius?: number;
        orbitAngle?: number;
        orbitSpeed?: number;
        orbitDir?: number;
      }
    ): FishEntity => {
      const spec = FISH_SPEC_MAP[specKey];
      // Generous arcade scale so fish stay vivid, readable, and easy to hit on mobile & desktop
      const scaleFactor = Math.min(1.12, Math.max(0.94, viewW / 390));
      const zDepth = opts?.zDepth ?? (spec.isBoss ? 1.04 : 0.94 + Math.random() * 0.14);
      const finalScale = spec.baseScale * scaleFactor * zDepth;
      const finalRadius = spec.hitRadius * scaleFactor * Math.max(0.96, zDepth);

      let x = opts?.x ?? 0;
      let y = opts?.y ?? 0;
      let vx = opts?.vx ?? 0;
      let vy = opts?.vy ?? 0;
      const mode: FishEntity['movementMode'] =
        opts?.mode ?? (spec.isBoss ? 'boss' : specKey === 'ZEBRA_FISH' || specKey === 'PUFFER_FISH' ? 'wander' : 'straight');

      if (opts?.x === undefined) {
        const fromLeft = Math.random() < 0.5;
        x = fromLeft ? -95 : viewW + 95;
        y = 100 + Math.random() * Math.max(120, viewH - 220);
        const targetX = fromLeft ? viewW + 105 : -105;
        const targetY = 100 + Math.random() * Math.max(120, viewH - 220);
        const dirAngle = Math.atan2(targetY - y, targetX - x);
        const spd = spec.speed * (0.86 + Math.random() * 0.28);
        vx = Math.cos(dirAngle) * spd;
        vy = Math.sin(dirAngle) * spd;
      }

      const initAngle = Math.atan2(vy, vx);
      let initialTrail: SpineNode[] | undefined;
      if (specKey === 'GOLDEN_DRAGON_BOSS') {
        initialTrail = [];
        const backAng = initAngle + Math.PI;
        for (let i = 1; i <= 56; i++) {
          const d = i * 4.8;
          const sway = Math.sin(i * 0.24) * 18 * finalScale;
          initialTrail.push({
            x: x + Math.cos(backAng) * d + Math.cos(backAng + Math.PI * 0.5) * sway,
            y: y + Math.sin(backAng) * d + Math.sin(backAng + Math.PI * 0.5) * sway,
          });
        }
      }

      const entity: FishEntity = {
        id: nextEntityId('fish'),
        type: specKey,
        arabicName: spec.arabicName,
        multiplier: spec.multiplier,
        isBoss: spec.isBoss,
        isSpecial: spec.isSpecial,
        hitRadius: finalRadius,
        baseScale: finalScale,
        zDepth,
        speed: Math.hypot(vx, vy) || spec.speed,
        x,
        y,
        vx,
        vy,
        angle: initAngle,
        hitCount: 0,
        flashTimer: 0,
        createdAt: Date.now(),
        movementMode: mode,
        tidePhase: opts?.tidePhase ?? Math.random() * Math.PI * 2,
        swimPhase: Math.random() * Math.PI * 2,
        turnBend: 0,
        hpRatio: 1,
        state: 'alive',
        pendingHits: 0,
        spineTrail: initialTrail,
        orbitCenterX: opts?.orbitCenterX,
        orbitCenterY: opts?.orbitCenterY,
        orbitRadius: opts?.orbitRadius,
        orbitAngle: opts?.orbitAngle,
        orbitSpeed: opts?.orbitSpeed,
        orbitDir: opts?.orbitDir,
      };
      fishes.push(entity);
      return entity;
    };

    const pickWeightedFishKey = (): FishSpeciesKey => {
      const candidates = FISH_SPECIES_LIST.filter((s) => !s.isBoss);
      const totalWeight = candidates.reduce((acc, s) => acc + s.weight, 0);
      let roll = Math.random() * totalWeight;
      for (const item of candidates) {
        roll -= item.weight;
        if (roll <= 0) return item.type;
      }
      return 'ZEBRA_FISH';
    };

    let tidePatternIdx = 0;
    const spawnFishTideFormation = () => {
      setStage(GameStage.FLOCK);
      setTideAlertVisible(true);
      playFishingSound('fish_tide', soundEnabledRef.current);
      setTimeout(() => {
        if (isMountedRef.current) setTideAlertVisible(false);
        if (isMountedRef.current) setStage(GameStage.NORMAL);
      }, 2800);

      const fromLeft = Math.random() < 0.5;
      const dir = fromLeft ? 1 : -1;
      const startX = fromLeft ? -82 : viewW + 82;
      const pattern = tidePatternIdx % 3;
      tidePatternIdx += 1;

      if (pattern === 0) {
        // Formation 1: Ocean King Twin Parallel Sine Streams + Golden Manta escort
        for (let i = 0; i < 6; i++) {
          spawnFishEntity('ZEBRA_FISH', {
            x: startX - dir * i * 54,
            y: viewH * 0.34,
            vx: dir * 96,
            vy: 0,
            mode: 'tide',
            tidePhase: i * 0.45,
            zDepth: 0.96,
          });
          spawnFishEntity(i % 2 === 0 ? 'EMERALD_FISH' : 'PUFFER_FISH', {
            x: startX - dir * i * 54,
            y: viewH * 0.62,
            vx: dir * 96,
            vy: 0,
            mode: 'tide',
            tidePhase: i * 0.45 + Math.PI,
            zDepth: 1.04,
          });
        }
        spawnFishEntity('MANTA_RAY', {
          x: startX - dir * 116,
          y: viewH * 0.48,
          vx: dir * 82,
          vy: 0,
          mode: 'tide',
          tidePhase: 0,
          zDepth: 1.05,
        });
      } else if (pattern === 1) {
        // Formation 2: Spinning Whirlpool Vortex Ring around a Golden Octopus or Bomb Crab!
        const cx = startX;
        const cy = viewH * 0.46;
        const centerType: FishSpeciesKey = Math.random() < 0.45 ? 'BOMB_CRAB' : 'GOLDEN_OCTOPUS';
        spawnFishEntity(centerType, {
          x: cx,
          y: cy,
          vx: dir * 56,
          vy: 0,
          mode: 'straight',
          zDepth: 1.04,
        });
        const ringCount = 9;
        const ringR = Math.min(96, viewW * 0.24);
        for (let i = 0; i < ringCount; i++) {
          const ang = (i / ringCount) * Math.PI * 2;
          spawnFishEntity(i % 3 === 0 ? 'PUFFER_FISH' : i % 2 === 0 ? 'EMERALD_FISH' : 'ZEBRA_FISH', {
            x: cx + Math.cos(ang) * ringR,
            y: cy + Math.sin(ang) * ringR,
            vx: dir * 56,
            vy: 0,
            mode: 'orbit',
            orbitCenterX: cx,
            orbitCenterY: cy,
            orbitRadius: ringR,
            orbitAngle: ang,
            orbitSpeed: 1.45 * dir,
            orbitDir: dir,
            zDepth: 0.98 + (i % 3) * 0.03,
          });
        }
      } else {
        // Formation 3: V-Arrow Escort Squadron led by Purple Hammerhead Shark!
        spawnFishEntity('PURPLE_SHARK', {
          x: startX,
          y: viewH * 0.47,
          vx: dir * 102,
          vy: 0,
          mode: 'tide',
          tidePhase: 0,
          zDepth: 1.06,
        });
        for (let row = 1; row <= 4; row++) {
          const spType: FishSpeciesKey = row % 2 === 1 ? 'EMERALD_FISH' : 'ZEBRA_FISH';
          spawnFishEntity(spType, {
            x: startX - dir * row * 42,
            y: viewH * 0.47 - row * 28,
            vx: dir * 102,
            vy: 0,
            mode: 'tide',
            tidePhase: row * 0.35,
            zDepth: 0.98,
          });
          spawnFishEntity(spType, {
            x: startX - dir * row * 42,
            y: viewH * 0.47 + row * 28,
            vx: dir * 102,
            vy: 0,
            mode: 'tide',
            tidePhase: row * 0.35,
            zDepth: 1.02,
          });
        }
      }
    };

    const getFishVisualPos = (f: FishEntity, tSec: number): { x: number; y: number } => {
      const bobAmp =
        f.type === 'GOLDEN_DRAGON_BOSS'
          ? 0
          : f.type === 'BOMB_CRAB'
            ? 0.9
            : f.type === 'PUFFER_FISH'
              ? 3.6
              : f.isBoss
                ? 3.4
                : f.type === 'MANTA_RAY'
                  ? 2.8
                  : 2.1;
      const bobFreq = f.type === 'PUFFER_FISH' ? 1.5 : 1.75;
      return {
        x: f.x,
        y: f.y + Math.sin(tSec * bobFreq + f.tidePhase) * bobAmp,
      };
    };

    const getFishHitCircles = (
      f: FishEntity,
      visX: number,
      visY: number
    ): Array<{ x: number; y: number; r: number }> => {
      if (f.type === 'GOLDEN_DRAGON_BOSS') {
        return getDragonSpineWorldPoints(visX, visY, f.angle, f.baseScale, f.spineTrail, f.cachedDragonSpine);
      }
      if (f.type === 'PURPLE_SHARK') {
        const s = f.baseScale;
        const cosA = Math.cos(f.angle);
        const sinA = Math.sin(f.angle);
        return [
          { x: visX - cosA * 30 * s, y: visY - sinA * 30 * s, r: 24 * s },
          { x: visX, y: visY, r: 30 * s },
          { x: visX + cosA * 28 * s, y: visY + sinA * 28 * s, r: 27 * s },
        ];
      }
      if (f.type === 'PIRATE_MONKEY_BOSS') {
        const s = f.baseScale;
        return [
          { x: visX - 32 * s, y: visY, r: 30 * s },
          { x: visX, y: visY, r: 36 * s },
          { x: visX + 32 * s, y: visY, r: 30 * s },
        ];
      }
      if (f.type === 'ZEBRA_FISH' || f.type === 'EMERALD_FISH') {
        const cosA = Math.cos(f.angle);
        const sinA = Math.sin(f.angle);
        const offset = 9 * f.baseScale;
        const r = f.hitRadius * 0.84;
        return [
          { x: visX - cosA * offset, y: visY - sinA * offset, r },
          { x: visX + cosA * offset, y: visY + sinA * offset, r },
        ];
      }
      return [{ x: visX, y: visY, r: f.hitRadius }];
    };

    const fishHitsSegment = (
      f: FishEntity,
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      pad: number,
      tSec = elapsedTotal
    ): { hit: boolean; hitX: number; hitY: number } => {
      if (f.state !== 'alive') return { hit: false, hitX: x2, hitY: y2 };
      const vis = getFishVisualPos(f, tSec);
      const circles = getFishHitCircles(f, vis.x, vis.y);
      let bestDist = Infinity;
      let bestX = x2;
      let bestY = y2;
      let hit = false;
      for (const c of circles) {
        const res = closestPointOnSegment(c.x, c.y, x1, y1, x2, y2);
        if (res.dist <= c.r + pad && res.dist < bestDist) {
          hit = true;
          bestDist = res.dist;
          bestX = res.x;
          bestY = res.y;
        }
      }
      return { hit, hitX: bestX, hitY: bestY };
    };

    const fishHitsCircle = (f: FishEntity, cx: number, cy: number, pad: number, tSec = elapsedTotal): boolean => {
      if (f.state !== 'alive') return false;
      const vis = getFishVisualPos(f, tSec);
      const circles = getFishHitCircles(f, vis.x, vis.y);
      for (const c of circles) {
        if (Math.hypot(cx - c.x, cy - c.y) <= c.r + pad) return true;
      }
      return false;
    };

    const isFishHittableInArena = (f: FishEntity, tSec = elapsedTotal): boolean => {
      if (f.state !== 'alive') return false;
      const vis = getFishVisualPos(f, tSec);
      const edgeAllowance = f.isBoss ? 72 : f.hitRadius * 0.45;
      return (
        vis.x >= -edgeAllowance &&
        vis.x <= viewW + edgeAllowance &&
        vis.y >= 10 &&
        vis.y <= viewH - 28
      );
    };

    let bossToggle = 0;
    const spawnBossEncounter = () => {
      bossToggle = (bossToggle + 1) % 2;
      const bossKey: FishSpeciesKey = bossToggle === 0 ? 'PIRATE_MONKEY_BOSS' : 'GOLDEN_DRAGON_BOSS';
      if (fishes.some((f) => f.type === bossKey && f.state === 'alive')) return;
      const fromLeft = Math.random() < 0.5;
      const entryX = fromLeft ? -115 : viewW + 115;
      const entryY = viewH * (0.34 + Math.random() * 0.24);
      spawnFishEntity(bossKey, {
        x: entryX,
        y: entryY,
        vx: fromLeft ? 62 : -62,
        vy: 0,
        mode: 'boss',
        zDepth: 1.08,
      });
      if (bossKey === 'GOLDEN_DRAGON_BOSS') {
        shockwaves.push({
          x: fromLeft ? 18 : viewW - 18,
          y: entryY,
          colorHex: '#FDE047',
          age: 0,
          duration: 0.72,
          maxR: 118,
        });
      }
    };

    const removeFish = (idx: number) => {
      const f = fishes[idx];
      if (!f) return;
      if (selectedTargetIdRef.current === f.id) {
        selectedTargetIdRef.current = null;
      }
      fishes.splice(idx, 1);
    };

    const spawnSparks = (x: number, y: number, colorHex: string, count: number) => {
      const cap = Math.min(count, Math.max(0, (isPerformanceMode ? 36 : 60) - sparks.length));
      for (let i = 0; i < cap; i++) {
        const theta = Math.random() * Math.PI * 2;
        const spd = 65 + Math.random() * 130;
        sparks.push({
          x,
          y,
          vx: Math.cos(theta) * spd,
          vy: Math.sin(theta) * spd,
          colorHex,
          age: 0,
          duration: 0.32 + Math.random() * 0.22,
        });
      }
    };

    const spawnCoinsBurst = (x: number, y: number, count: number) => {
      const desired = isPerformanceMode ? Math.min(count, 6) : count;
      const cap = Math.min(desired, Math.max(0, (isPerformanceMode ? 24 : 44) - coins.length));
      for (let i = 0; i < cap; i++) {
        const angle = (i / Math.max(1, cap)) * Math.PI * 2 + Math.random() * 0.45;
        const spd = 55 + Math.random() * 75;
        coins.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 65,
          age: 0,
          phase: 'burst',
          spin: 9 + Math.random() * 6,
        });
      }
    };

    const pushShockwave = (sw: ShockwaveEntity) => {
      if (shockwaves.length >= (isPerformanceMode ? 10 : 18)) shockwaves.shift();
      shockwaves.push(sw);
    };

    const spawnExplosion = (
      x: number,
      y: number,
      primaryHex: string,
      secondaryHex: string,
      maxR: number,
      isMega: boolean
    ) => {
      if (explosions.length >= 6) explosions.shift();
      const rayCount = isPerformanceMode ? (isMega ? 12 : 8) : isMega ? 22 : 14;
      const rays: ExplosionRay[] = [];
      for (let i = 0; i < rayCount; i++) {
        const baseA = (i / rayCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
        rays.push({
          angle: baseA,
          speed: maxR * (1.8 + Math.random() * 1.4),
          len: (isMega ? 26 : 18) + Math.random() * (isMega ? 22 : 14),
          colorHex: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? primaryHex : secondaryHex,
        });
      }
      explosions.push({
        x,
        y,
        primaryHex,
        secondaryHex,
        age: 0,
        duration: isMega ? 0.72 : 0.5,
        maxR,
        isMega,
        rays,
      });

      // Staggered concentric energy shockwaves
      pushShockwave({ x, y, colorHex: '#FFFFFF', age: 0, duration: isMega ? 0.42 : 0.32, maxR: maxR * 1.15 });
      pushShockwave({ x, y, colorHex: primaryHex, age: 0, duration: isMega ? 0.62 : 0.45, maxR: maxR * 1.48 });
      if (isMega) {
        pushShockwave({ x, y, colorHex: secondaryHex, age: 0, duration: 0.85, maxR: maxR * 1.9 });
      }

      spawnSparks(x, y, primaryHex, isPerformanceMode ? 10 : isMega ? 24 : 14);
      spawnSparks(x, y, '#FFFFFF', isPerformanceMode ? 4 : isMega ? 10 : 6);

      // Brief luminous screen flash pulse (never blocks the game view)
      screenFlashRef.current = {
        alpha: Math.max(screenFlashRef.current.alpha, isMega ? 0.24 : 0.12),
        colorHex: primaryHex,
      };
    };

    // Single-flight atomic fishing step coordinator:
    // Sends queued fire debits AND hit rolls in ONE ordered SQLite transaction so
    // hits NEVER arrive before debits, coins NEVER jump/rubber-band, and mobile
    // network traffic drops sharply during rapid fire.
    interface PendingFireItem {
      mode: 'bullet' | 'hook' | 'laser';
      power: number;
      count: number;
    }
    interface PendingChainTarget {
      fishId: string;
      fishType: FishSpeciesKey;
    }
    interface PendingHitItem {
      clientId: string;
      fish: FishEntity;
      power: number;
      isHookHit: boolean;
      isLaserHit: boolean;
      chainCount: number;
      chainTargets: PendingChainTarget[];
    }

    const queuedFires: PendingFireItem[] = [];
    const queuedHits: PendingHitItem[] = [];
    const processedCaptureIds = new Set<string>();
    const caughtFishIds = new Set<string>();
    let pendingBarrelTargets: PendingHitItem[] | null = null;
    let stepFlushTimer: ReturnType<typeof setTimeout> | null = null;
    let stepInFlight = false;
    let barrelRequestPending = false;
    let needsFollowupStep = false;
    let hookRefundPendingPower: number | null = null;
    let elapsedTotal = 0;

    const markFishCaughtLocally = (fishId: string) => {
      if (!fishId) return;
      caughtFishIds.add(fishId);
      if (caughtFishIds.size > 800) {
        const oldest = caughtFishIds.values().next().value;
        if (oldest) caughtFishIds.delete(oldest);
      }
      // Drop any unsent duplicate hits queued for this already-caught fish
      for (let q = queuedHits.length - 1; q >= 0; q--) {
        if (queuedHits[q].fish.id === fishId) {
          queuedHits.splice(q, 1);
        }
      }
      if (selectedTargetIdRef.current === fishId) {
        selectedTargetIdRef.current = null;
      }
    };

    const syncQueuedWorkFlag = () => {
      hasQueuedWorkRef.current =
        queuedFires.length > 0 || queuedHits.length > 0 || pendingBarrelTargets !== null;
    };

    let lastFireErrorToastAt = 0;
    const notifyFishingError = (msg: string) => {
      const now = Date.now();
      if (now - lastFireErrorToastAt < 1800) return;
      lastFireErrorToastAt = now;
      const orig = getCannonOrigin();
      playFishingSound('error', soundEnabledRef.current);
      pushPopup(orig.x, orig.y - 52, msg, '#FB7185');
    };

    const coalesceFireItem = (mode: 'bullet' | 'hook' | 'laser', power: number, count: number) => {
      if (mode === 'hook') {
        queuedFires.push({ mode, power, count: 1 });
        return;
      }
      const existing = queuedFires.find((f) => f.mode === mode && f.power === power && f.count + count <= 20);
      if (existing) {
        existing.count += count;
      } else {
        queuedFires.push({ mode, power, count });
      }
    };

    const handleServerCapturedEffects = (
      effectX: number,
      effectY: number,
      fishSnapshot: FishEntity,
      bulletPower: number,
      awardedMult: number,
      payout: number,
      chainResults?: Array<{ fishId?: string; fishType: string; payout: number; awardedMult: number }>
    ) => {
      if (!isMountedRef.current || isClosedRef.current) return;
      const tier = getCannonTier(bulletPower);
      statsGoldEarnedRef.current += payout;

      if (fishSnapshot.isBoss || awardedMult >= 88) {
        playFishingSound('boss_defeated', soundEnabledRef.current);
        cameraShakeRef.current = Math.max(cameraShakeRef.current, fishSnapshot.isBoss ? 16 : 12);
        pulseHaptic(28);
      } else if (awardedMult >= 40) {
        playFishingSound('big_win', soundEnabledRef.current);
        cameraShakeRef.current = Math.max(cameraShakeRef.current, 10);
        pulseHaptic(20);
      } else if (awardedMult >= 15) {
        playFishingSound('big_win', soundEnabledRef.current);
        cameraShakeRef.current = Math.max(cameraShakeRef.current, 6);
        pulseHaptic(12);
      } else {
        playFishingSound('coin_reward', soundEnabledRef.current);
      }

      if (nets.length >= 10) nets.shift();
      nets.push({
        x: effectX,
        y: effectY,
        colorHex: tier.netHex,
        age: 0,
        duration: fishSnapshot.isBoss ? 0.5 : 0.34,
        startR: fishSnapshot.isBoss ? 36 : 18,
        endR: fishSnapshot.isBoss ? 112 : 62,
      });

      if (fishSnapshot.isBoss || awardedMult >= 15) {
        const isMega = fishSnapshot.isBoss || awardedMult >= 40;
        const blastPrimary =
          fishSnapshot.type === 'BOMB_CRAB' ? '#38BDF8' : fishSnapshot.type === 'PURPLE_SHARK' ? '#C084FC' : '#FDE047';
        const blastSecondary =
          fishSnapshot.type === 'BOMB_CRAB' ? '#FDE047' : fishSnapshot.type === 'PURPLE_SHARK' ? '#FDE047' : '#F97316';
        spawnExplosion(effectX, effectY, blastPrimary, blastSecondary, fishSnapshot.isBoss ? 112 : awardedMult >= 40 ? 86 : 62, isMega);
      } else {
        spawnSparks(effectX, effectY, '#FDE047', 10);
      }

      spawnCoinsBurst(effectX, effectY, fishSnapshot.isBoss ? 20 : awardedMult >= 40 ? 14 : Math.min(10, Math.max(4, awardedMult)));
      pushPopup(
        effectX,
        effectY - 22,
        fishSnapshot.isBoss || awardedMult >= 40 ? `×${awardedMult}  +${payout.toLocaleString()}` : `+${payout.toLocaleString()}`,
        fishSnapshot.isBoss ? '#FDE047' : fishSnapshot.type === 'BOMB_CRAB' ? '#67E8F9' : '#FEF08A',
        fishSnapshot.isBoss || awardedMult >= 15
      );

      if (Array.isArray(chainResults) && chainResults.length > 0) {
        playFishingSound('lightning', soundEnabledRef.current);
        let prevX = effectX;
        let prevY = effectY;
        for (const cr of chainResults) {
          if (cr.fishId && caughtFishIds.has(cr.fishId)) continue;
          const targetIdx = cr.fishId
            ? fishes.findIndex((fx) => fx.id === cr.fishId && fx.state === 'alive')
            : fishes.findIndex((fx) => fx.type === cr.fishType && fx.state === 'alive' && !caughtFishIds.has(fx.id));
          const target = targetIdx !== -1 ? fishes[targetIdx] : null;
          if (cr.fishId) markFishCaughtLocally(cr.fishId);
          else if (target) markFishCaughtLocally(target.id);
          const targetPos = target ? getFishVisualPos(target, elapsedTotal) : null;
          const tx = targetPos ? targetPos.x : Math.max(24, Math.min(viewW - 24, prevX + (Math.random() - 0.5) * 90));
          const ty = targetPos ? targetPos.y : Math.max(48, Math.min(viewH - 64, prevY + (Math.random() - 0.5) * 90));
          const pts: { x: number; y: number }[] = [];
          for (let s = 0; s <= 6; s++) {
            const t = s / 6;
            const jitter = s === 0 || s === 6 ? 0 : (Math.random() - 0.5) * 26;
            pts.push({ x: prevX + (tx - prevX) * t + jitter, y: prevY + (ty - prevY) * t - jitter });
          }
          lightningBolts.push({ points: pts, age: 0, duration: 0.42 });
          nets.push({ x: tx, y: ty, colorHex: '#4ADE80', age: 0, duration: 0.34, startR: 16, endR: 52 });
          spawnCoinsBurst(tx, ty, 4);
          pushPopup(tx, ty - 16, `⚡ +${cr.payout.toLocaleString()}`, '#FEF08A');
          if (targetIdx !== -1) {
            fishes[targetIdx].state = 'caught';
            removeFish(targetIdx);
          }
          prevX = tx;
          prevY = ty;
        }
      }
    };

    const runPendingHookRefund = async (hookPower: number) => {
      try {
        const res = await fetch('/api/games/fishing/hook-refund', {
          method: 'POST',
          credentials: 'include',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ power: hookPower }),
        });
        const data = await res.json().catch(() => null);
        if (!isMountedRef.current || isClosedRef.current || !data) return;
        if (typeof data.balance === 'number') {
          applyAuthoritativeGold(data.balance, typeof data.walletVersion === 'number' ? data.walletVersion : undefined);
        }
        syncBarrelProgressFromServer(data.barrelProgressPct);
        if (data.refunded > 0) {
          statsGoldSpentRef.current = Math.max(0, statsGoldSpentRef.current - data.refunded);
          const orig = getCannonOrigin();
          pushPopup(orig.x, orig.y - 38, `استرداد +${Number(data.refunded).toLocaleString()}`, '#86EFAC');
        }
      } catch {}
    };

    const flushFishingStep = async (barrelTargets?: PendingHitItem[]) => {
      if (stepFlushTimer) {
        clearTimeout(stepFlushTimer);
        stepFlushTimer = null;
      }
      if (barrelTargets && barrelTargets.length > 0) {
        pendingBarrelTargets = barrelTargets.slice(0, 12);
      }
      if (stepInFlight) {
        needsFollowupStep = true;
        return;
      }

      const activeBarrelBatch = pendingBarrelTargets;
      if (activeBarrelBatch) pendingBarrelTargets = null;
      const isBarrelBonus = Boolean(activeBarrelBatch && activeBarrelBatch.length > 0);
      const fireBatch = isBarrelBonus ? [] : queuedFires.splice(0, 12);
      const rawHitBatch = isBarrelBonus ? activeBarrelBatch! : queuedHits.splice(0, 20);
      const hitBatch = rawHitBatch.filter((h) => !caughtFishIds.has(h.fish.id));
      syncQueuedWorkFlag();
      const pendingRefund = !isBarrelBonus && hookRefundPendingPower !== null ? hookRefundPendingPower : null;
      if (pendingRefund !== null) hookRefundPendingPower = null;

      if (fireBatch.length === 0 && hitBatch.length === 0) {
        if (isBarrelBonus) barrelRequestPending = false;
        if (pendingRefund !== null) {
          void runPendingHookRefund(pendingRefund);
        }
        return;
      }

      const batchDebit = fireBatch.reduce(
        (sum, f) => sum + (f.mode === 'hook' ? f.power * 5 : f.power * f.count),
        0
      );
      const hitById = new Map(hitBatch.map((h) => [h.clientId, h]));
      const stepId = nextEntityId('step');

      stepInFlight = true;
      isStepActiveRef.current = true;
      try {
        const res = await fetch('/api/games/fishing/step', {
          method: 'POST',
          credentials: 'include',
          headers: getAuthHeaders({
            'Content-Type': 'application/json',
            'X-Idempotency-Key': stepId,
          }),
          body: JSON.stringify({
            stepId,
            fireBatches: fireBatch,
            hits: hitBatch.map((h) => ({
              clientId: h.clientId,
              fishId: h.fish.id,
              fishType: h.fish.type,
              power: h.power,
              isHookHit: h.isHookHit,
              isLaserHit: h.isLaserHit,
              chainCount: h.chainCount,
              chainTargets: h.chainTargets,
            })),
            isBarrelBonus,
          }),
        });
        const data = await res.json().catch(() => null);
        pendingFireCostRef.current = Math.max(0, pendingFireCostRef.current - batchDebit);

        // Decrement pending hit counters on all fish in this batch once server responds
        for (const h of hitBatch) {
          const liveF = fishes.find((fx) => fx.id === h.fish.id);
          if (liveF) {
            liveF.pendingHits = Math.max(0, liveF.pendingHits - 1);
            if (liveF.pendingHits === 0) liveF.pendingHitSince = undefined;
          }
        }

        if (!isMountedRef.current || isClosedRef.current) return;

        if (!res.ok) {
          if (isBarrelBonus) barrelRequestPending = false;
          if (batchDebit > 0) {
            playerGoldRef.current = Math.max(0, lastServerCoinsRef.current - pendingFireCostRef.current);
            statsGoldSpentRef.current = Math.max(0, statsGoldSpentRef.current - batchDebit);
            schedulePlayerGoldUiSync(true);
            if (fireBatch.some((f) => f.mode === 'hook')) {
              activeHook = null;
              hookCooldownUntilRef.current = 0;
            }
            if (res.status === 400 || res.status === 401) {
              isAutoShootRef.current = false;
              setIsAutoShoot(false);
            }
          }
          if (isBarrelBonus && data && typeof data.barrelProgressPct === 'number') {
            syncBarrelProgressFromServer(data.barrelProgressPct);
          }
          notifyFishingError(data?.error || (res.status === 401 ? 'يرجى تسجيل الدخول أولاً' : 'تعذر تنفيذ الضربة'));
          return;
        }

        if (data) {
          if (typeof data.balance === 'number') {
            applyAuthoritativeGold(data.balance, typeof data.walletVersion === 'number' ? data.walletVersion : undefined);
          }
          syncBarrelProgressFromServer(data.barrelProgressPct);
          if (isBarrelBonus) {
            barrelRequestPending = false;
            if (data.barrelTriggered) {
              jarChargeRef.current = 0;
              setJarCharge(0);
              freezeUntilRef.current = Date.now() + 3600;
              cameraShakeRef.current = Math.max(cameraShakeRef.current, 10);
              pulseHaptic(24);
              playFishingSound('big_win', soundEnabledRef.current);
              const cx = viewW * 0.5;
              const cy = viewH * 0.45;
              spawnExplosion(cx, cy, '#FDE047', '#F97316', Math.max(viewW, viewH) * 0.4, true);
              pushPopup(cx, cy, '⚡ انفجار البرميل المتفجر!', '#FDE047', true);
            } else {
              notifyFishingError('البرميل لم يكتمل بعد على الخادم');
            }
          }
          const resultsArr = Array.isArray(data.results) ? data.results : [];
          for (const item of resultsArr) {
            if (!item?.captured) continue;
            const cid = item.clientId ? String(item.clientId) : '';
            const matched = cid ? hitById.get(cid) : undefined;
            const fishId = item.fishId ? String(item.fishId) : matched?.fish.id || '';
            if (cid && processedCaptureIds.has(cid)) continue;
            if (fishId && caughtFishIds.has(fishId)) continue;
            if (cid) {
              processedCaptureIds.add(cid);
              if (processedCaptureIds.size > 400) {
                const oldest = processedCaptureIds.values().next().value;
                if (oldest) processedCaptureIds.delete(oldest);
              }
            }
            if (!matched) continue;
            if (fishId) markFishCaughtLocally(fishId);

            const liveIdx = fishes.findIndex((fx) => fx.id === matched.fish.id);
            const liveEntity = liveIdx !== -1 ? fishes[liveIdx] : null;
            const liveSnapshot: FishEntity = liveEntity ? { ...liveEntity } : matched.fish;
            const rawPos = liveEntity
              ? getFishVisualPos(liveEntity, elapsedTotal)
              : { x: matched.fish.x, y: matched.fish.y };
            const isInVisibleArena =
              liveIdx !== -1 &&
              rawPos.x >= -36 &&
              rawPos.x <= viewW + 36 &&
              rawPos.y >= 10 &&
              rawPos.y <= viewH - 20;

            if (liveIdx !== -1) {
              fishes[liveIdx].state = 'caught';
              removeFish(liveIdx);
            }
            if (isInVisibleArena) {
              const clampedX = Math.max(20, Math.min(viewW - 20, rawPos.x));
              const clampedY = Math.max(44, Math.min(viewH - 44, rawPos.y));
              handleServerCapturedEffects(
                clampedX,
                clampedY,
                liveSnapshot,
                matched.power,
                Number(item.awardedMult) || 1,
                Number(item.payout) || 0,
                item.chainResults
              );
            } else {
              // If extreme network lag caused the fish to swim off-screen first, credit silently without empty-water explosions
              statsGoldEarnedRef.current += Number(item.payout) || 0;
              playFishingSound('coin_reward', soundEnabledRef.current);
              if (Array.isArray(item.chainResults)) {
                for (const cr of item.chainResults) {
                  if (cr.fishId) markFishCaughtLocally(cr.fishId);
                  const cIdx = cr.fishId
                    ? fishes.findIndex((fx) => fx.id === cr.fishId && fx.state === 'alive')
                    : -1;
                  if (cIdx !== -1) {
                    fishes[cIdx].state = 'caught';
                    removeFish(cIdx);
                  }
                }
              }
            }
          }
        }
      } catch {
        pendingFireCostRef.current = Math.max(0, pendingFireCostRef.current - batchDebit);
        for (const h of hitBatch) {
          const liveF = fishes.find((fx) => fx.id === h.fish.id);
          if (liveF) {
            liveF.pendingHits = Math.max(0, liveF.pendingHits - 1);
            if (liveF.pendingHits === 0) liveF.pendingHitSince = undefined;
          }
        }
        if (isBarrelBonus) barrelRequestPending = false;
        if (isMountedRef.current && !isClosedRef.current) {
          if (batchDebit > 0) {
            playerGoldRef.current = Math.max(0, lastServerCoinsRef.current - pendingFireCostRef.current);
            statsGoldSpentRef.current = Math.max(0, statsGoldSpentRef.current - batchDebit);
            schedulePlayerGoldUiSync(true);
            if (fireBatch.some((f) => f.mode === 'hook')) {
              activeHook = null;
              hookCooldownUntilRef.current = 0;
            }
          }
          notifyFishingError('تعذر الاتصال بالخادم');
        }
      } finally {
        stepInFlight = false;
        isStepActiveRef.current = false;
        syncQueuedWorkFlag();
        if (pendingRefund !== null && isMountedRef.current && !isClosedRef.current) {
          void runPendingHookRefund(pendingRefund);
        }
        if (
          needsFollowupStep ||
          pendingBarrelTargets !== null ||
          queuedFires.length > 0 ||
          queuedHits.length > 0 ||
          hookRefundPendingPower !== null
        ) {
          needsFollowupStep = false;
          if (isMountedRef.current && !isClosedRef.current) {
            const flushNow = Boolean(
              pendingBarrelTargets !== null || queuedHits.length > 0 || queuedFires.reduce((s, f) => s + f.count, 0) >= 4
            );
            scheduleStepFlush(flushNow);
          }
        }
      }
    };

    const scheduleStepFlush = (immediate = false) => {
      syncQueuedWorkFlag();
      const totalQueuedBullets = queuedFires.reduce((s, f) => s + f.count, 0);
      if (immediate || totalQueuedBullets >= 4) {
        void flushFishingStep();
        return;
      }
      if (stepFlushTimer || stepInFlight) return;
      // Short batching (35ms) keeps fire-only packets crisp so hits never wait noticeably behind fire steps
      stepFlushTimer = setTimeout(() => {
        stepFlushTimer = null;
        void flushFishingStep();
      }, 35);
    };

    const flushFireOnlyKeepalive = () => {
      if (stepFlushTimer) {
        clearTimeout(stepFlushTimer);
        stepFlushTimer = null;
      }
      if (queuedFires.length === 0) return;
      const fireBatch = queuedFires.splice(0, 8);
      const stepId = nextEntityId('ka');
      try {
        fetch('/api/games/fishing/step', {
          method: 'POST',
          credentials: 'include',
          keepalive: true,
          headers: getAuthHeaders({
            'Content-Type': 'application/json',
            'X-Idempotency-Key': stepId,
          }),
          body: JSON.stringify({ stepId, fireBatches: fireBatch, hits: [] }),
        }).catch(() => {});
      } catch {}
    };

    const pickChainTargetsForBombCrab = (crab: FishEntity): PendingChainTarget[] => {
      const candidates = fishes
        .filter((x) => x.id !== crab.id && x.state === 'alive' && !caughtFishIds.has(x.id) && !x.isBoss && !x.isSpecial && isFishHittableInArena(x, elapsedTotal))
        .map((x) => ({ x, d: Math.hypot(x.x - crab.x, x.y - crab.y) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 4);
      return candidates.map(({ x }) => ({ fishId: x.id, fishType: x.type }));
    };

    const resolveHitOnFish = (
      fIdx: number,
      power: number,
      opts?: { isHookHit?: boolean; isLaserHit?: boolean }
    ): boolean => {
      const f = fishes[fIdx];
      if (!f || f.state !== 'alive' || caughtFishIds.has(f.id)) return false;
      const snapshot: FishEntity = { ...f };
      f.flashTimer = 1.0;
      f.hitCount += 1;
      f.pendingHits += 1;
      f.pendingHitSince = Date.now();
      playFishingSound('hit', soundEnabledRef.current);

      const chainTargets = snapshot.type === 'BOMB_CRAB' ? pickChainTargetsForBombCrab(snapshot) : [];

      queuedHits.push({
        clientId: nextEntityId('hit'),
        fish: snapshot,
        power,
        isHookHit: Boolean(opts?.isHookHit),
        isLaserHit: Boolean(opts?.isLaserHit),
        chainCount: chainTargets.length,
        chainTargets,
      });

      scheduleStepFlush(true);
      return true;
    };

    const findFishAtPoint = (px: number, py: number, pad = 12): FishEntity | null => {
      let best: FishEntity | null = null;
      let bestDist = Infinity;
      for (let i = fishes.length - 1; i >= 0; i--) {
        const f = fishes[i];
        if (!isFishHittableInArena(f, elapsedTotal)) continue;
        if (fishHitsCircle(f, px, py, pad, elapsedTotal)) {
          const vis = getFishVisualPos(f, elapsedTotal);
          const d = Math.hypot(vis.x - px, vis.y - py);
          if (d < bestDist) {
            bestDist = d;
            best = f;
          }
        }
      }
      return best;
    };

    const isFishVisibleOnScreen = (f: FishEntity) =>
      f.state === 'alive' && f.x >= 18 && f.x <= viewW - 18 && f.y >= 62 && f.y <= viewH - 88;

    const pickBestAutoTarget = () => {
      const visible = fishes.filter(isFishVisibleOnScreen);
      if (visible.length === 0) {
        selectedTargetIdRef.current = null;
        return;
      }
      const best = [...visible].sort((a, b) => Number(b.isBoss) - Number(a.isBoss) || b.multiplier - a.multiplier)[0];
      selectedTargetIdRef.current = best.id;
    };

    const updateAimFromClient = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      cachedRect = rect;
      if (rect.width <= 0 || rect.height <= 0) return;
      const scaleX = viewW / rect.width;
      const scaleY = viewH / rect.height;
      const localX = (clientX - rect.left) * scaleX;
      const localY = (clientY - rect.top) * scaleY;
      aimPosRef.current = {
        x: Math.max(8, Math.min(viewW - 8, localX)),
        y: Math.max(8, Math.min(viewH - 30, localY)),
      };
    };

    const getAuthoritativeAimTarget = (): { x: number; y: number } => {
      // Manual aim is ALWAYS 100% authoritative when touching or when lock-on is off
      if (isPointerDownRef.current || !isLockOnModeRef.current || !selectedTargetIdRef.current) {
        return aimPosRef.current;
      }
      const locked = fishes.find(
        (f) => f.id === selectedTargetIdRef.current && f.state === 'alive' && !caughtFishIds.has(f.id)
      );
      if (locked && isFishVisibleOnScreen(locked)) {
        return getFishVisualPos(locked, elapsedTotal);
      }
      selectedTargetIdRef.current = null;
      return aimPosRef.current;
    };

    const handlePointerDown = (clientX: number, clientY: number) => {
      refreshCachedRect();
      updateAimFromClient(clientX, clientY);
      const origin = getCannonOrigin();
      const angle = computeClampedAimAngle(origin.x, origin.y, aimPosRef.current.x, aimPosRef.current.y);
      cannonAngleRef.current = angle;
      smoothAimPosRef.current = { ...aimPosRef.current };

      if (isLockOnModeRef.current && fishes.length > 0) {
        const picked = findFishAtPoint(aimPosRef.current.x, aimPosRef.current.y, 24);
        if (picked) {
          selectedTargetIdRef.current = picked.id;
          playFishingSound('lock_on', soundEnabledRef.current);
        } else {
          selectedTargetIdRef.current = null;
        }
      }
      fireBullet();
      lastShotAtRef.current = Date.now();
    };

    const handlePointerMove = (clientX: number, clientY: number) => {
      updateAimFromClient(clientX, clientY);
      if (isPointerDownRef.current) {
        const origin = getCannonOrigin();
        cannonAngleRef.current = computeClampedAimAngle(origin.x, origin.y, aimPosRef.current.x, aimPosRef.current.y);
        smoothAimPosRef.current = { ...aimPosRef.current };
      }
    };

    const fireBullet = () => {
      if (bullets.length >= 26) return;
      const cost = bulletCostRef.current;
      if (playerGoldRef.current < cost) {
        if (isAutoShootRef.current) {
          isAutoShootRef.current = false;
          setIsAutoShoot(false);
        }
        notifyFishingError('رصيد غير كافٍ');
        return;
      }

      pendingFireCostRef.current += cost;
      playerGoldRef.current = Math.max(0, lastServerCoinsRef.current - pendingFireCostRef.current);
      statsGoldSpentRef.current += cost;
      schedulePlayerGoldUiSync(false);
      coalesceFireItem('bullet', cost, 1);
      scheduleStepFlush(false);

      cannonRecoilRef.current = 11;
      muzzleFlashTimerRef.current = 0.085;
      setHasInteracted((prev) => (prev ? prev : true));

      if (cost >= 2000000) playFishingSound('laser_heavy', soundEnabledRef.current);
      else if (cost >= 100000) playFishingSound('laser_medium', soundEnabledRef.current);
      else playFishingSound('laser_light', soundEnabledRef.current);

      const origin = getCannonOrigin();
      const tier = getCannonTier(cost);
      const muzzleDist = getCannonMuzzleDist(tier);
      const bulletSpeed = cost >= 2000000 ? 980 : cost >= 100000 ? 930 : 890;

      // Authoritative unified target: in manual aim, this is strictly the player's chosen coordinate
      const target = getAuthoritativeAimTarget();
      const angle = computeClampedAimAngle(origin.x, origin.y, target.x, target.y);
      cannonAngleRef.current = angle;
      smoothAimPosRef.current = { x: target.x, y: target.y };

      const muzzleX = origin.x + Math.cos(angle) * muzzleDist;
      const muzzleY = origin.y + Math.sin(angle) * muzzleDist;

      // Pure straight ballistic trajectory: bullet fires directly along cannon angle and laser sight
      bullets.push({
        id: nextEntityId('bul'),
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(angle) * bulletSpeed,
        vy: Math.sin(angle) * bulletSpeed,
        speed: bulletSpeed,
        power: cost,
        bounces: 0,
        glowHex: tier.glowHex,
        trail: [],
      });
    };

    const triggerLaser = () => {
      const now = Date.now();
      if (now < laserCooldownUntilRef.current) return;
      const cost = bulletCostRef.current;
      if (playerGoldRef.current < cost) {
        notifyFishingError('رصيد غير كافٍ');
        return;
      }

      setHasInteracted((prev) => (prev ? prev : true));
      pulseHaptic(16);
      laserCooldownUntilRef.current = now + 4000;
      cannonRecoilRef.current = 14;
      cameraShakeRef.current = Math.max(cameraShakeRef.current, 5);
      playFishingSound('laser_heavy', soundEnabledRef.current);

      const origin = getCannonOrigin();
      const target = getAuthoritativeAimTarget();
      const angle = computeClampedAimAngle(origin.x, origin.y, target.x, target.y);
      cannonAngleRef.current = angle;
      smoothAimPosRef.current = { x: target.x, y: target.y };

      const activeMuzzleDist = getCannonMuzzleDist(getCannonTier(cost));
      const x1 = origin.x + Math.cos(angle) * activeMuzzleDist;
      const y1 = origin.y + Math.sin(angle) * activeMuzzleDist;
      const rayLen = Math.hypot(viewW, viewH) * 1.25;
      const x2 = x1 + Math.cos(angle) * rayLen;
      const y2 = y1 + Math.sin(angle) * rayLen;

      laserBeams.push({ x1, y1, x2, y2, age: 0, duration: 0.42 });

      // Strike up to 10 alive in-arena fish, queuing fire + hits in ONE atomic server step!
      const hitIndices: number[] = [];
      for (let i = fishes.length - 1; i >= 0 && hitIndices.length < 10; i--) {
        const f = fishes[i];
        if (!isFishHittableInArena(f, elapsedTotal) || caughtFishIds.has(f.id)) continue;
        const segRes = fishHitsSegment(f, x1, y1, x2, y2, 16, elapsedTotal);
        if (segRes.hit) {
          if (playerGoldRef.current < cost) break;
          pendingFireCostRef.current += cost;
          playerGoldRef.current = Math.max(0, lastServerCoinsRef.current - pendingFireCostRef.current);
          statsGoldSpentRef.current += cost;
          f.flashTimer = 1.0;
          f.hitCount += 1;
          f.pendingHits += 1;
          f.pendingHitSince = Date.now();
          hitIndices.push(i);
          if (nets.length >= 16) nets.shift();
          nets.push({
            x: segRes.hitX,
            y: segRes.hitY,
            colorHex: '#4ADE80',
            age: 0,
            duration: 0.24,
            startR: 12,
            endR: f.isBoss ? 56 : 40,
          });
          spawnSparks(segRes.hitX, segRes.hitY, '#4ADE80', 6);
        }
      }
      if (hitIndices.length > 0) {
        playFishingSound('hit', soundEnabledRef.current);
        coalesceFireItem('laser', cost, hitIndices.length);
        for (const fIdx of hitIndices) {
          const f = fishes[fIdx];
          if (!f || f.state !== 'alive') continue;
          const chainTargets = f.type === 'BOMB_CRAB' ? pickChainTargetsForBombCrab(f) : [];
          queuedHits.push({
            clientId: nextEntityId('hit'),
            fish: { ...f },
            power: cost,
            isHookHit: false,
            isLaserHit: true,
            chainCount: chainTargets.length,
            chainTargets,
          });
        }
        schedulePlayerGoldUiSync(false);
        scheduleStepFlush(true);
      }
    };

    const triggerHook = () => {
      const now = Date.now();
      if (now < hookCooldownUntilRef.current || activeHook) return;
      const baseCost = bulletCostRef.current;
      const hookCost = baseCost * 5;
      if (playerGoldRef.current < hookCost) {
        notifyFishingError(`يتطلب ${hookCost.toLocaleString()}`);
        return;
      }

      pendingFireCostRef.current += hookCost;
      playerGoldRef.current = Math.max(0, lastServerCoinsRef.current - pendingFireCostRef.current);
      statsGoldSpentRef.current += hookCost;
      schedulePlayerGoldUiSync(false);
      coalesceFireItem('hook', baseCost, 1);
      scheduleStepFlush(true);

      setHasInteracted((prev) => (prev ? prev : true));
      pulseHaptic(14);

      hookCooldownUntilRef.current = now + 6000;
      playFishingSound('lock_on', soundEnabledRef.current);

      const origin = getCannonOrigin();
      const muzzleDist = getCannonMuzzleDist(getCannonTier(baseCost));
      const hookSpeed = 760;
      const target = getAuthoritativeAimTarget();
      const angle = computeClampedAimAngle(origin.x, origin.y, target.x, target.y);
      cannonAngleRef.current = angle;
      smoothAimPosRef.current = { x: target.x, y: target.y };

      activeHook = {
        phase: 'extend',
        x: origin.x + Math.cos(angle) * muzzleDist,
        y: origin.y + Math.sin(angle) * muzzleDist,
        vx: Math.cos(angle) * hookSpeed,
        vy: Math.sin(angle) * hookSpeed,
        angle,
        targetFishId: isLockOnModeRef.current && selectedTargetIdRef.current ? selectedTargetIdRef.current : undefined,
        age: 0,
        power: baseCost,
        costPaid: hookCost,
        hasHit: false,
      };
    };

    const triggerJarBonus = () => {
      if (barrelRequestPending) return;
      if (jarChargeRef.current < 100) {
        const orig = getCannonOrigin();
        pushPopup(52, orig.y - 26, `شحن البرميل ${Math.floor(jarChargeRef.current)}%`, '#FDE047');
        playFishingSound('click', soundEnabledRef.current);
        return;
      }
      const visibleForJar = fishes.filter((f) => f.state === 'alive' && !caughtFishIds.has(f.id) && isFishVisibleOnScreen(f));
      const jarPool = visibleForJar.length > 0
        ? visibleForJar
        : fishes.filter((f) => f.state === 'alive' && !caughtFishIds.has(f.id) && isFishHittableInArena(f, elapsedTotal));
      if (jarPool.length === 0) {
        const orig = getCannonOrigin();
        pushPopup(orig.x, orig.y - 52, 'انتظر ظهور الأسماك', '#FDE047');
        playFishingSound('click', soundEnabledRef.current);
        return;
      }

      barrelRequestPending = true;
      const cost = bulletCostRef.current;
      const ordered = [...jarPool].sort((a, b) => Number(b.isBoss) - Number(a.isBoss) || b.multiplier - a.multiplier);
      const jarTargets: PendingHitItem[] = [];
      let bossIncluded = false;
      for (const f of ordered) {
        if (jarTargets.length >= 12) break;
        if (f.isBoss) {
          if (bossIncluded) continue;
          bossIncluded = true;
        }
        f.flashTimer = 1.0;
        f.hitCount += 1;
        f.pendingHits += 1;
        f.pendingHitSince = Date.now();
        const chainTargets = f.type === 'BOMB_CRAB' ? pickChainTargetsForBombCrab(f) : [];
        jarTargets.push({
          clientId: nextEntityId('jar'),
          fish: { ...f },
          power: cost,
          isHookHit: false,
          isLaserHit: false,
          chainCount: chainTargets.length,
          chainTargets,
        });
      }
      if (jarTargets.length > 0) {
        // Trigger explosion & freeze synchronously ONLY after server confirms barrelTriggered
        void flushFishingStep(jarTargets);
      } else {
        barrelRequestPending = false;
      }
    };

    engineActionsRef.current = {
      fireBullet,
      triggerLaser,
      triggerHook,
      triggerJarBonus,
      clearPond: () => {
        for (let i = fishes.length - 1; i >= 0; i--) {
          removeFish(i);
        }
        setStage(GameStage.NORMAL);
      },
      pickAutoLockTarget: pickBestAutoTarget,
      handlePointerMove,
      handlePointerDown,
    };

    // Seed vibrant initial 3D school
    const initialTypes: FishSpeciesKey[] = [
      'ZEBRA_FISH',
      'ZEBRA_FISH',
      'ZEBRA_FISH',
      'EMERALD_FISH',
      'EMERALD_FISH',
      'PUFFER_FISH',
      'PUFFER_FISH',
      'MANTA_RAY',
      'MANTA_RAY',
      'PURPLE_SHARK',
      'GOLDEN_OCTOPUS',
    ];
    initialTypes.forEach((key) => {
      const spec = FISH_SPEC_MAP[key];
      const ang = (Math.random() - 0.5) * Math.PI * 2;
      spawnFishEntity(key, {
        x: 52 + Math.random() * Math.max(110, viewW - 110),
        y: 100 + Math.random() * Math.max(110, viewH - 205),
        vx: Math.cos(ang) * spec.speed,
        vy: Math.sin(ang) * spec.speed,
      });
    });

    const monkeySpec = FISH_SPEC_MAP['PIRATE_MONKEY_BOSS'];
    spawnFishEntity('PIRATE_MONKEY_BOSS', {
      x: viewW * 0.45,
      y: viewH * 0.48,
      vx: monkeySpec.speed,
      vy: -10,
      mode: 'boss',
      zDepth: 1.08,
    });

    let rafId = 0;
    let lastPerf = performance.now();
    let spawnAcc = 0;
    let tideAcc = 18;
    let bossAcc = 18;
    let lastHudSyncAt = 0;
    let lastLaserSec = -1;
    let lastHookSec = -1;
    let lastLaserRatio = -1;
    let lastHookRatio = -1;
    let cachedCausticGrad: CanvasGradient | null = null;
    let cachedCausticViewH = 0;

    const tick = () => {
      if (isClosedRef.current || !isMountedRef.current) return;
      if (typeof document !== 'undefined' && document.hidden) {
        lastPerf = performance.now();
        rafId = requestAnimationFrame(tick);
        return;
      }

      const nowPerf = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.004, (nowPerf - lastPerf) / 1000));
      lastPerf = nowPerf;
      const dt = rawDt;
      elapsedTotal += dt;
      const nowMs = Date.now();
      const isFrozen = nowMs < freezeUntilRef.current;

      cameraShakeRef.current = Math.max(0, cameraShakeRef.current - rawDt * 30);
      const shakeX = cameraShakeRef.current > 0.2 ? (Math.random() - 0.5) * cameraShakeRef.current : 0;
      const shakeY = cameraShakeRef.current > 0.2 ? (Math.random() - 0.5) * cameraShakeRef.current : 0;

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // 1. Sunlit Sandy Coral Reef 3D Backdrop
      drawSunlitSandySeabed(ctx, viewW, viewH);

      // Animated soft sunlit caustic beams & shimmering underwater highlights (cached gradient)
      if (!cachedCausticGrad || cachedCausticViewH !== viewH) {
        cachedCausticViewH = viewH;
        const grad = ctx.createLinearGradient(0, 0, 82, viewH * 0.88);
        grad.addColorStop(0, 'rgba(224, 242, 254, 0.14)');
        grad.addColorStop(0.5, 'rgba(254, 249, 195, 0.06)');
        grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
        cachedCausticGrad = grad;
      }
      ctx.save();
      ctx.fillStyle = cachedCausticGrad;
      for (let r = 0; r < 3; r++) {
        const rx = viewW * (0.14 + r * 0.3) + Math.sin(elapsedTotal * 0.42 + r * 1.6) * 22;
        ctx.save();
        ctx.translate(rx, 0);
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(42, 0);
        ctx.lineTo(140, viewH);
        ctx.lineTo(-6, viewH);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Glossy 3D translucent rising water bubbles with specular highlight
      for (const b of bubbles) {
        b.y -= b.speed * dt;
        if (b.y < -12) {
          b.y = viewH + 12;
          b.x = Math.random() * viewW;
        }
        const bx = b.x + Math.sin(elapsedTotal * 2 + b.phase) * 4.5;
        ctx.fillStyle = 'rgba(224, 242, 254, 0.14)';
        ctx.beginPath();
        ctx.arc(bx, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(bx - b.r * 0.34, b.y - b.r * 0.34, Math.max(0.7, b.r * 0.28), 0, Math.PI * 2);
        ctx.fill();
      }

      if (isFrozen) {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.15)';
        ctx.fillRect(0, 0, viewW, viewH);
      }

      // 2. Smooth Hold-to-Fire / Auto-Fire (Crisp Arcade Cadence)
      const fireInterval = 155;
      if ((isAutoShootRef.current || isPointerDownRef.current) && nowMs - lastShotAtRef.current >= fireInterval) {
        fireBullet();
        lastShotAtRef.current = nowMs;
      }

      // 3. Update Realistic Species-Specific Swimming Physics, Banking, Propulsion Surges & Wake Bubbles
      for (let i = fishes.length - 1; i >= 0; i--) {
        const f = fishes[i];
        f.flashTimer = Math.max(0, f.flashTimer - dt * 5.2);

        // Integrated smooth swim phase (never jumps when speed/freeze changes)
        const baseRate = f.isBoss
          ? f.type === 'GOLDEN_DRAGON_BOSS'
            ? 4.4
            : 3.9
          : f.type === 'MANTA_RAY'
            ? 3.45
            : f.type === 'GOLDEN_OCTOPUS'
              ? 4.1
              : f.type === 'PURPLE_SHARK'
                ? 5.0
                : f.type === 'BOMB_CRAB'
                  ? 5.4
                  : f.type === 'PUFFER_FISH'
                    ? 4.6
                    : 5.4 + f.speed * 0.03;
        const swimRate = isFrozen ? 0.85 : baseRate;
        f.swimPhase += dt * swimRate;

        if (!isFrozen) {
          if (f.movementMode === 'wander') {
            // Smooth natural continuous meandering curve tuned to each species' agility
            const heading = Math.atan2(f.vy, f.vx);
            const curveAmp = f.type === 'PUFFER_FISH' ? 0.34 : f.type === 'MANTA_RAY' ? 0.28 : 0.56;
            const curveFreq = f.type === 'PUFFER_FISH' ? 0.65 : 0.92;
            const curveRate =
              Math.sin(elapsedTotal * curveFreq + f.tidePhase) * curveAmp +
              Math.sin(elapsedTotal * (curveFreq * 0.43) + f.tidePhase * 1.7) * (curveAmp * 0.35);
            const nextA = heading + curveRate * dt;
            f.vx = Math.cos(nextA) * f.speed;
            f.vy = Math.sin(nextA) * f.speed;
          } else if (f.movementMode === 'straight') {
            // Organic current drift unique to species weight (heavy mantas/sharks glide wide; small fish weave lightly)
            const heading = Math.atan2(f.vy, f.vx);
            const weaveAmp =
              f.type === 'MANTA_RAY' || f.type === 'PURPLE_SHARK'
                ? 0.22
                : f.type === 'GOLDEN_OCTOPUS'
                  ? 0.14
                  : f.type === 'BOMB_CRAB'
                    ? 0.08
                    : 0.24;
            const weaveFreq = f.type === 'MANTA_RAY' ? 0.48 : f.type === 'PURPLE_SHARK' ? 0.58 : 0.78;
            const weave = Math.sin(elapsedTotal * weaveFreq + f.tidePhase) * weaveAmp * dt;
            const nextA = heading + weave;
            f.vx = Math.cos(nextA) * f.speed;
            f.vy = Math.sin(nextA) * f.speed;
          } else if (f.movementMode === 'tide') {
            // Smooth sinusoidal school flow preserving natural horizontal momentum
            const baseDir = f.vx >= 0 ? 1 : -1;
            const waveVy = Math.sin(elapsedTotal * 1.85 + f.tidePhase) * Math.min(34, f.speed * 0.38);
            const waveVx = baseDir * Math.sqrt(Math.max(400, f.speed * f.speed - waveVy * waveVy * 0.45));
            f.vx += (waveVx - f.vx) * Math.min(1, dt * 6);
            f.vy += (waveVy - f.vy) * Math.min(1, dt * 6);
          } else if (f.movementMode === 'orbit') {
            f.orbitCenterX = (f.orbitCenterX ?? f.x) + (f.orbitDir ?? 1) * 56 * dt;
            f.orbitAngle = (f.orbitAngle ?? 0) + (f.orbitSpeed ?? 1.45) * dt;
            const targetX = f.orbitCenterX + Math.cos(f.orbitAngle) * (f.orbitRadius ?? 72);
            const targetY = (f.orbitCenterY ?? f.y) + Math.sin(f.orbitAngle) * (f.orbitRadius ?? 72);
            f.vx = (targetX - f.x) / Math.max(0.008, dt);
            f.vy = (targetY - f.y) / Math.max(0.008, dt);
          } else if (f.movementMode === 'boss') {
            const ageSec = (nowMs - f.createdAt) / 1000;
            const isDragon = f.type === 'GOLDEN_DRAGON_BOSS';
            if (isDragon) {
              // Imperial sweeping figure-8 spline cruise with organic lateral coil undulation
              const cruiseT = ageSec * 0.31 + f.tidePhase * 0.15;
              const tx = viewW * 0.5 + Math.sin(cruiseT) * (viewW * 0.40);
              const ty =
                viewH * 0.43 +
                Math.sin(cruiseT * 2.0) * (viewH * 0.17) +
                Math.cos(cruiseT * 0.65) * (viewH * 0.04);
              const steerX = ageSec > 54 ? (f.vx >= 0 ? viewW + 240 : -240) : tx;
              const dx = steerX - f.x;
              const dy = ty - f.y;
              const distToTarget = Math.hypot(dx, dy);
              const baseAng = Math.atan2(dy, dx);
              // Gentle perpendicular wave eases near sharp reversals so the head flows like silk
              const waveAmp = Math.min(0.24, Math.max(0.08, distToTarget / 320 * 0.24));
              const slitherAng = Math.sin(ageSec * 2.35) * waveAmp;
              const cruiseSpeed = f.speed * (0.94 + Math.cos(cruiseT * 2.0) * 0.11);
              const desiredVx = Math.cos(baseAng + slitherAng) * cruiseSpeed;
              const desiredVy = Math.sin(baseAng + slitherAng) * cruiseSpeed;
              const steerBlend = 1 - Math.exp(-dt * 2.3);
              f.vx += (desiredVx - f.vx) * steerBlend;
              f.vy += (desiredVy - f.vy) * steerBlend;
              if (ageSec > 58 && Math.abs(f.x - viewW * 0.5) > viewW * 0.5 + 195) {
                removeFish(i);
                continue;
              }
            } else {
              const tx = viewW * 0.5 + Math.sin(ageSec * 0.4) * (viewW * 0.38);
              const ty = viewH * 0.44 + Math.cos(ageSec * 0.76) * (viewH * 0.18);
              const steerX = ageSec > 54 ? viewW + 195 : tx;
              const dx = steerX - f.x;
              const dy = ty - f.y;
              const baseAng = Math.atan2(dy, dx);
              const slitherAng = Math.sin(ageSec * 1.1) * 0.12;
              const desiredVx = Math.cos(baseAng + slitherAng) * f.speed;
              const desiredVy = Math.sin(baseAng + slitherAng) * f.speed;
              f.vx += (desiredVx - f.vx) * Math.min(1, dt * 1.9);
              f.vy += (desiredVy - f.vy) * Math.min(1, dt * 1.9);
              if (ageSec > 58 && Math.abs(f.x - viewW * 0.5) > viewW * 0.5 + 165) {
                removeFish(i);
                continue;
              }
            }
          }

          // Species-authentic underwater propulsion surge curves
          let surge = 1.0;
          if (f.movementMode !== 'orbit') {
            if (f.type === 'GOLDEN_OCTOPUS') {
              // Real octopus pulsed jet propulsion: punchy thrust stroke -> smooth coasting refill
              const jetThrust = Math.pow(Math.max(0, Math.sin(f.swimPhase * 0.85)), 2.1);
              surge = 0.72 + jetThrust * 0.68;
            } else if (f.type === 'MANTA_RAY') {
              // Majestic slow soaring wingbeat glide
              surge = 0.88 + Math.max(0, Math.sin(f.swimPhase * 0.68)) * 0.28;
            } else if (f.type === 'BOMB_CRAB') {
              // Brisk alternating scuttle step cadence
              surge = 0.9 + Math.abs(Math.sin(f.swimPhase * 1.55)) * 0.22;
            } else if (f.type === 'PURPLE_SHARK') {
              // Heavy sleek predatory tail-drive glide
              surge = 0.94 + Math.sin(f.swimPhase * 0.94) * 0.12;
            } else if (f.type === 'PIRATE_MONKEY_BOSS' || f.type === 'GOLDEN_DRAGON_BOSS') {
              // Smooth regal gliding momentum
              surge = f.type === 'GOLDEN_DRAGON_BOSS' ? 0.98 + Math.sin(f.swimPhase * 0.85) * 0.06 : 1.0;
            } else {
              // Carangiform dart-and-glide swimming for Zebra, Emerald, and Puffer reef fish
              surge = 0.9 + Math.sin(f.swimPhase * 1.05) * 0.16;
            }
          }
          // Pure delta-time swimming: completely independent of player aiming, firing, or pending hit state
          f.x += f.vx * surge * dt;
          f.y += f.vy * surge * dt;

          const prevAngle = f.angle;
          const targetAngle = Math.atan2(f.vy, f.vx);
          const turnRate =
            f.type === 'GOLDEN_DRAGON_BOSS'
              ? 3.4
              : f.type === 'MANTA_RAY' || f.type === 'PIRATE_MONKEY_BOSS'
                ? 3.6
                : f.type === 'PURPLE_SHARK' || f.type === 'GOLDEN_OCTOPUS'
                  ? 5.0
                  : 7.4;
          f.angle = lerpAngle(f.angle, targetAngle, 1 - Math.exp(-dt * turnRate));

          // Record high-resolution breadcrumb trail & cache dragon spine once per frame
          if (f.type === 'GOLDEN_DRAGON_BOSS') {
            if (!f.spineTrail) f.spineTrail = [];
            const lastPt = f.spineTrail[0];
            if (!lastPt || Math.hypot(f.x - lastPt.x, f.y - lastPt.y) >= 2.0) {
              f.spineTrail.unshift({ x: f.x, y: f.y });
              if (f.spineTrail.length > 200) f.spineTrail.pop();
            }
            f.cachedDragonSpine = sampleDragonSpinePoints(f.x, f.y, f.angle, f.baseScale, f.spineTrail);
          }

          // Compute species-tuned body curvature from angular turning velocity
          let angDiff = f.angle - prevAngle;
          while (angDiff < -Math.PI) angDiff += Math.PI * 2;
          while (angDiff > Math.PI) angDiff -= Math.PI * 2;
          const bendSens = f.isBoss || f.type === 'MANTA_RAY' ? 0.36 : f.type === 'PURPLE_SHARK' ? 0.44 : 0.62;
          const targetBend = Math.max(-1, Math.min(1, (angDiff / Math.max(0.008, dt)) * bendSens));
          f.turnBend += (targetBend - f.turnBend) * (1 - Math.exp(-dt * 7.2));

          // Spawn delicate micro-bubble trails behind fast swimmers & jet-thrusting octopus
          const isJettingOctopus = f.type === 'GOLDEN_OCTOPUS' && Math.sin(f.swimPhase * 0.85) > 0.72;
          if (
            !isPerformanceMode &&
            wakeBubbles.length < 40 &&
            (f.type === 'PURPLE_SHARK' ||
              f.type === 'MANTA_RAY' ||
              f.type === 'GOLDEN_DRAGON_BOSS' ||
              isJettingOctopus) &&
            Math.random() < dt * (isJettingOctopus ? 7 : 3.8)
          ) {
            const backDist = f.hitRadius * 0.72;
            wakeBubbles.push({
              x: f.x - Math.cos(f.angle) * backDist + (Math.random() - 0.5) * 10,
              y: f.y - Math.sin(f.angle) * backDist + (Math.random() - 0.5) * 10,
              r: 1.2 + Math.random() * 2.1,
              age: 0,
              maxAge: 0.75 + Math.random() * 0.45,
            });
          }
        } else {
          f.turnBend *= 0.94;
        }

        if (!f.isBoss && (f.x < -170 || f.x > viewW + 170 || f.y < -140 || f.y > viewH + 140)) {
          removeFish(i);
        }
      }

      // Soft natural separation so swimming fish glide around each other without giant gaps
      if (!isFrozen && fishes.length > 1) {
        for (let i = 0; i < fishes.length; i++) {
          const a = fishes[i];
          if (a.isBoss || a.movementMode === 'orbit' || a.movementMode === 'tide') continue;
          for (let j = i + 1; j < fishes.length; j++) {
            const b = fishes[j];
            if (b.isBoss || b.movementMode === 'orbit' || b.movementMode === 'tide') continue;
            const minSep = (a.hitRadius + b.hitRadius) * 0.78;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dSq = dx * dx + dy * dy;
            if (dSq > 0.01 && dSq < minSep * minSep) {
              const d = Math.sqrt(dSq);
              const push = ((minSep - d) / minSep) * 22 * dt;
              const nx = dx / d;
              const ny = dy / d;
              a.x -= nx * push;
              a.y -= ny * push;
              b.x += nx * push;
              b.y += ny * push;
            }
          }
        }
      }

      // Draw delicate trailing wake micro-bubbles underneath fish
      for (let i = wakeBubbles.length - 1; i >= 0; i--) {
        const wb = wakeBubbles[i];
        wb.age += dt;
        wb.y -= 18 * dt;
        if (wb.age >= wb.maxAge) {
          wakeBubbles.splice(i, 1);
          continue;
        }
        const a = Math.max(0, (1 - wb.age / wb.maxAge) * 0.55);
        ctx.fillStyle = `rgba(224, 242, 254, ${a * 0.35})`;
        ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(wb.x, wb.y, wb.r + wb.age * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Draw fish back-to-front by zDepth reusing a persistent buffer (zero per-frame array allocation)
      drawBuffer.length = fishes.length;
      for (let i = 0; i < fishes.length; i++) drawBuffer[i] = fishes[i];
      drawBuffer.sort((a, b) => a.zDepth - b.zDepth);
      for (let i = 0; i < drawBuffer.length; i++) {
        const f = drawBuffer[i];
        const vis = getFishVisualPos(f, elapsedTotal);
        const hitPulse = f.flashTimer > 0.01 ? 1 + f.flashTimer * (f.isBoss ? 0.022 : 0.048) : 1;
        drawArticulatedFish(
          ctx,
          f.type,
          vis.x,
          vis.y,
          f.angle,
          f.baseScale * hitPulse,
          f.swimPhase,
          f.flashTimer,
          isFrozen,
          elapsedTotal,
          f.turnBend,
          f.spineTrail,
          f.cachedDragonSpine
        );
      }

      // Lock-On Reticle (only shows when user explicitly turned on lock-on mode)
      if (isLockOnModeRef.current && selectedTargetIdRef.current) {
        const locked = fishes.find(
          (f) => f.id === selectedTargetIdRef.current && f.state === 'alive' && !caughtFishIds.has(f.id)
        );
        if (locked && isFishVisibleOnScreen(locked)) {
          const vis = getFishVisualPos(locked, elapsedTotal);
          drawLockReticle(ctx, vis.x, vis.y, Math.max(24, locked.hitRadius * 0.9), elapsedTotal);
        } else {
          selectedTargetIdRef.current = null;
          if (!isPointerDownRef.current && isAutoShootRef.current && isLockOnModeRef.current) pickBestAutoTarget();
        }
      } else if (!isPointerDownRef.current && isLockOnModeRef.current && isAutoShootRef.current) {
        pickBestAutoTarget();
      }

      // 4. Active Laser Beams
      for (let i = laserBeams.length - 1; i >= 0; i--) {
        const lb = laserBeams[i];
        lb.age += dt;
        const alpha = Math.max(0, 1 - lb.age / lb.duration);
        drawLaserBeam(ctx, lb.x1, lb.y1, lb.x2, lb.y2, alpha);
        if (lb.age >= lb.duration) laserBeams.splice(i, 1);
      }

      // 5. Active Grappling Hook
      if (activeHook) {
        const origin = getCannonOrigin();
        activeHook.age += dt;
        if (activeHook.phase === 'extend') {
          const prevHX = activeHook.x;
          const prevHY = activeHook.y;
          activeHook.x += activeHook.vx * dt;
          activeHook.y += activeHook.vy * dt;
          let hitIdx = -1;
          let hitX = activeHook.x;
          let hitY = activeHook.y;
          for (let fIdx = fishes.length - 1; fIdx >= 0; fIdx--) {
            const f = fishes[fIdx];
            if (!isFishHittableInArena(f, elapsedTotal) || caughtFishIds.has(f.id)) continue;
            const seg = fishHitsSegment(f, prevHX, prevHY, activeHook.x, activeHook.y, 12, elapsedTotal);
            if (seg.hit) {
              hitIdx = fIdx;
              hitX = seg.hitX;
              hitY = seg.hitY;
              break;
            }
          }
          if (hitIdx !== -1) {
            activeHook.hasHit = true;
            activeHook.x = hitX;
            activeHook.y = hitY;
            spawnSparks(hitX, hitY, '#84CC16', 10);
            pushShockwave({ x: hitX, y: hitY, colorHex: '#84CC16', age: 0, duration: 0.42, maxR: 72 });
            resolveHitOnFish(hitIdx, activeHook.power, { isHookHit: true });
            activeHook.phase = 'retract';
          } else if (
            activeHook.x < 10 ||
            activeHook.x > viewW - 10 ||
            activeHook.y < 10 ||
            activeHook.y > viewH - 10 ||
            activeHook.age > 0.65
          ) {
            activeHook.phase = 'retract';
          }
        } else {
          const dx = origin.x - activeHook.x;
          const dy = origin.y - activeHook.y;
          const d = Math.hypot(dx, dy);
          if (d < 28 || activeHook.age > 1.4) {
            if (!activeHook.hasHit && activeHook.costPaid > 0) {
              hookRefundPendingPower = activeHook.power;
              scheduleStepFlush(true);
            }
            activeHook = null;
          } else {
            activeHook.x += (dx / d) * 820 * dt;
            activeHook.y += (dy / d) * 820 * dt;
          }
        }
        if (activeHook) {
          drawGrappleHook(ctx, origin.x, origin.y, activeHook.x, activeHook.y, activeHook.angle);
        }
      }

      // 6. Update & Draw Energy Bullets with Straight Ballistics, Trails, Ricochets & Exact Contact Collision
      for (let bIdx = bullets.length - 1; bIdx >= 0; bIdx--) {
        const b = bullets[bIdx];
        const prevX = b.x;
        const prevY = b.y;
        b.trail.push({ x: prevX, y: prevY });
        if (b.trail.length > 8) b.trail.shift();

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        if (b.x < 12 || b.x > viewW - 12) {
          b.x = Math.max(12, Math.min(viewW - 12, b.x));
          b.vx *= -1;
          b.bounces += 1;
          shockwaves.push({ x: b.x, y: b.y, colorHex: b.glowHex, age: 0, duration: 0.22, maxR: 20 });
          spawnSparks(b.x, b.y, b.glowHex, 3);
          playFishingSound('bounce', soundEnabledRef.current);
        }
        if (b.y < 12 || b.y > viewH - 12) {
          b.y = Math.max(12, Math.min(viewH - 12, b.y));
          b.vy *= -1;
          b.bounces += 1;
          shockwaves.push({ x: b.x, y: b.y, colorHex: b.glowHex, age: 0, duration: 0.22, maxR: 20 });
          spawnSparks(b.x, b.y, b.glowHex, 3);
          playFishingSound('bounce', soundEnabledRef.current);
        }

        if (b.bounces > 5) {
          bullets.splice(bIdx, 1);
          continue;
        }

        for (let t = 0; t < b.trail.length; t++) {
          const pt = b.trail[t];
          const ratio = (t + 1) / (b.trail.length + 1);
          ctx.fillStyle = b.glowHex;
          ctx.globalAlpha = ratio * 0.48;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4.5 * ratio, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        drawEnergyBullet(ctx, b.x, b.y, b.vx, b.vy, b.glowHex, b.power);

        let hitHandled = false;
        const bulletRadius = 4;
        for (let fIdx = fishes.length - 1; fIdx >= 0; fIdx--) {
          const f = fishes[fIdx];
          if (!isFishHittableInArena(f, elapsedTotal) || caughtFishIds.has(f.id)) continue;

          const segRes = fishHitsSegment(f, prevX, prevY, b.x, b.y, bulletRadius, elapsedTotal);
          if (segRes.hit) {
            hitHandled = true;
            const tier = getCannonTier(b.power);
            if (nets.length >= 10) nets.shift();
            nets.push({
              x: segRes.hitX,
              y: segRes.hitY,
              colorHex: tier.netHex,
              age: 0,
              duration: 0.22,
              startR: 10,
              endR: tier.barrelCount >= 4 ? 46 : tier.barrelCount === 3 ? 40 : 34,
            });
            pushShockwave({
              x: segRes.hitX,
              y: segRes.hitY,
              colorHex: f.isBoss ? '#FEF08A' : tier.glowHex,
              age: 0,
              duration: 0.18,
              maxR: f.multiplier >= 20 || f.isBoss ? 24 : 18,
            });
            spawnSparks(segRes.hitX, segRes.hitY, tier.glowHex, 5);
            resolveHitOnFish(fIdx, b.power);
            bullets.splice(bIdx, 1);
            break;
          }
        }
        if (hitHandled) continue;

      }

      // 7. Expanding Capture Nets, Sparks, Lightning, Shockwaves, Coins
      for (let i = nets.length - 1; i >= 0; i--) {
        const n = nets[i];
        n.age += dt;
        const p = Math.min(1, n.age / n.duration);
        const ease = 1 - Math.pow(1 - p, 2);
        const radius = n.startR + (n.endR - n.startR) * ease;
        drawWovenNet(ctx, n.x, n.y, radius, n.colorHex, 1 - p);
        if (p >= 1) nets.splice(i, 1);
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.age += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const alpha = Math.max(0, 1 - s.age / s.duration);
        ctx.fillStyle = s.colorHex;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (s.age >= s.duration) sparks.splice(i, 1);
      }

      for (let i = lightningBolts.length - 1; i >= 0; i--) {
        const lb = lightningBolts[i];
        lb.age += dt;
        const alpha = Math.max(0, 1 - lb.age / lb.duration);
        ctx.strokeStyle = `rgba(103, 232, 249, ${alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        lb.points.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        if (lb.age >= lb.duration) lightningBolts.splice(i, 1);
      }

      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.age += dt;
        const p = Math.min(1, sw.age / sw.duration);
        const radius = 14 + (sw.maxR - 14) * (1 - Math.pow(1 - p, 2));
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - p) * 0.85);
        ctx.strokeStyle = sw.colorHex;
        ctx.lineWidth = (sw.maxR > 120 ? 5.5 : 3.5) * (1 - p) + 1;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        if (p >= 1) shockwaves.splice(i, 1);
      }

      // Dramatic in-world fiery explosions & outward streak rays (zero blocking UI card)
      for (let i = explosions.length - 1; i >= 0; i--) {
        const ex = explosions[i];
        ex.age += dt;
        const p = Math.min(1, ex.age / ex.duration);
        const inv = 1 - p;
        const expand = 1 - Math.pow(1 - p, 3);
        const r = ex.maxR * expand;

        ctx.save();
        // Expanding fiery core bloom
        ctx.globalCompositeOperation = 'lighter';
        const fireG = ctx.createRadialGradient(ex.x, ex.y, r * 0.04, ex.x, ex.y, Math.max(8, r));
        fireG.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, inv * 1.4)})`);
        fireG.addColorStop(0.28, `${ex.primaryHex}${Math.round(Math.min(1, inv * 1.15) * 255).toString(16).padStart(2, '0')}`);
        fireG.addColorStop(0.62, `${ex.secondaryHex}${Math.round(Math.min(1, inv * 0.82) * 255).toString(16).padStart(2, '0')}`);
        fireG.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = fireG;
        ctx.beginPath();
        ctx.arc(ex.x, ex.y, Math.max(8, r), 0, Math.PI * 2);
        ctx.fill();

        // Crisp rapid hot-white flash disk during initial impact
        if (p < 0.34) {
          const flashAlpha = (1 - p / 0.34) * 0.92;
          ctx.fillStyle = `rgba(255, 255, 240, ${flashAlpha})`;
          ctx.beginPath();
          ctx.arc(ex.x, ex.y, ex.maxR * (0.28 + p * 0.95), 0, Math.PI * 2);
          ctx.fill();
        }

        // High-velocity radiating plasma streaks
        ctx.lineCap = 'round';
        for (const ray of ex.rays) {
          const dist = ray.speed * ex.age * (1 - p * 0.38);
          const tailLen = ray.len * Math.max(0.2, inv * 1.25);
          const cosA = Math.cos(ray.angle);
          const sinA = Math.sin(ray.angle);
          const x2 = ex.x + cosA * dist;
          const y2 = ex.y + sinA * dist;
          const x1 = x2 - cosA * tailLen;
          const y1 = y2 - sinA * tailLen;
          ctx.globalAlpha = Math.max(0, inv * 0.95);
          ctx.strokeStyle = ray.colorHex;
          ctx.lineWidth = (ex.isMega ? 4.2 : 3.0) * inv + 0.8;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.restore();

        if (p >= 1) explosions.splice(i, 1);
      }

      const walletTargetX = viewW * 0.5;
      const walletTargetY = 38;
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        c.age += dt;
        if (c.phase === 'burst') {
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.vy += 320 * dt;
          if (c.age > 0.34) c.phase = 'fly';
        } else {
          c.x += (walletTargetX - c.x) * Math.min(1, dt * 8.5);
          c.y += (walletTargetY - c.y) * Math.min(1, dt * 8.5);
          if (Math.hypot(c.x - walletTargetX, c.y - walletTargetY) < 16 || c.age > 1.3) {
            coins.splice(i, 1);
            continue;
          }
        }
        drawSpinningCoin(ctx, c.x, c.y, 10, c.age * c.spin);
      }

      // 8. 3D Cannon Turret Crisp Aiming & Recoil
      const origin = getCannonOrigin();
      const activeTarget = getAuthoritativeAimTarget();
      const desiredAngle = computeClampedAimAngle(origin.x, origin.y, activeTarget.x, activeTarget.y);
      if (isPointerDownRef.current) {
        cannonAngleRef.current = desiredAngle;
        smoothAimPosRef.current = { x: activeTarget.x, y: activeTarget.y };
      } else {
        cannonAngleRef.current = lerpAngle(cannonAngleRef.current, desiredAngle, 1 - Math.exp(-rawDt * 40));
        const aimAlpha = 1 - Math.exp(-rawDt * 40);
        smoothAimPosRef.current.x += (activeTarget.x - smoothAimPosRef.current.x) * aimAlpha;
        smoothAimPosRef.current.y += (activeTarget.y - smoothAimPosRef.current.y) * aimAlpha;
      }
      cannonRecoilRef.current = Math.max(0, cannonRecoilRef.current - rawDt * 52);
      muzzleFlashTimerRef.current = Math.max(0, muzzleFlashTimerRef.current - rawDt);

      const activeCannonTier = getCannonTier(bulletCostRef.current);
      if (isLockOnModeRef.current || isPointerDownRef.current || isAutoShootRef.current) {
        const muzzleDist = getCannonMuzzleDist(activeCannonTier);
        const muzzleX = origin.x + Math.cos(cannonAngleRef.current) * muzzleDist;
        const muzzleY = origin.y + Math.sin(cannonAngleRef.current) * muzzleDist;
        const aimDist = Math.max(muzzleDist + 48, Math.hypot(activeTarget.x - origin.x, activeTarget.y - origin.y));
        const laserEndX = origin.x + Math.cos(cannonAngleRef.current) * aimDist;
        const laserEndY = origin.y + Math.sin(cannonAngleRef.current) * aimDist;
        drawAimLaser(ctx, muzzleX, muzzleY, laserEndX, laserEndY, activeCannonTier.glowHex, elapsedTotal);
      }

      drawArcadeCannon(
        ctx,
        origin.x,
        origin.y,
        cannonAngleRef.current,
        activeCannonTier,
        cannonRecoilRef.current,
        muzzleFlashTimerRef.current > 0 ? 0.95 : 0,
        elapsedTotal
      );

      // 9. Floating Payout Popups with punchy pop-in scale for big catches
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.age += dt;
        p.y -= (p.big ? 44 : 36) * dt;
        const progress = p.age / p.duration;
        const alpha = Math.max(0, 1 - Math.pow(progress, 1.8));
        const popScale = p.big ? (progress < 0.16 ? 0.7 + (progress / 0.16) * 0.78 : Math.max(1.0, 1.48 - (progress - 0.16) * 2.1)) : 1;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(popScale, popScale);
        ctx.globalAlpha = alpha;
        ctx.font = p.big ? '900 19px sans-serif' : '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(2, 12, 27, 0.96)';
        ctx.lineWidth = p.big ? 5 : 4;
        ctx.strokeText(p.text, 0, 0);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, 0, 0);
        ctx.restore();
        if (p.age >= p.duration) popups.splice(i, 1);
      }

      ctx.restore();

      // Brief luminous blast rim flash on strong catches
      if (screenFlashRef.current.alpha > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = screenFlashRef.current.alpha;
        ctx.fillStyle = screenFlashRef.current.colorHex;
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.restore();
        screenFlashRef.current.alpha = Math.max(0, screenFlashRef.current.alpha - dt * 1.45);
      }

      // 10. Spawner Loop & Cooldown Sync
      spawnAcc += dt;
      tideAcc -= dt;
      bossAcc -= dt;

      const targetCount = isPerformanceMode ? 10 : 13;
      if (fishes.length < targetCount && spawnAcc >= 0.7) {
        spawnAcc = 0;
        spawnFishEntity(pickWeightedFishKey());
      }
      if (tideAcc <= 0) {
        tideAcc = 44;
        spawnFishTideFormation();
      }
      if (bossAcc <= 0) {
        bossAcc = 56;
        spawnBossEncounter();
      }

      if (nowMs - lastHudSyncAt > 120) {
        lastHudSyncAt = nowMs;
        const laserRem = Math.max(0, laserCooldownUntilRef.current - nowMs);
        const hookRem = Math.max(0, hookCooldownUntilRef.current - nowMs);
        const nextLaserSec = Math.ceil(laserRem / 1000);
        const nextHookSec = Math.ceil(hookRem / 1000);
        const nextLaserRatio = laserRem > 0 ? Math.round((laserRem / 4000) * 40) / 40 : 0;
        const nextHookRatio = hookRem > 0 ? Math.round((hookRem / 6000) * 40) / 40 : 0;
        if (nextLaserSec !== lastLaserSec) {
          lastLaserSec = nextLaserSec;
          setLaserCooldownSec(nextLaserSec);
        }
        if (nextHookSec !== lastHookSec) {
          lastHookSec = nextHookSec;
          setHookCooldownSec(nextHookSec);
        }
        if (nextLaserRatio !== lastLaserRatio) {
          lastLaserRatio = nextLaserRatio;
          setLaserCdRatio(nextLaserRatio);
        }
        if (nextHookRatio !== lastHookRatio) {
          lastHookRatio = nextHookRatio;
          setHookCdRatio(nextHookRatio);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    const releasePointer = () => {
      isPointerDownRef.current = false;
      activePointerIdRef.current = null;
    };
    const onWinPointerMove = (e: PointerEvent) => {
      if (!isPointerDownRef.current) return;
      if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;
      handlePointerMove(e.clientX, e.clientY);
    };
    const onWinPointerUp = (e: PointerEvent) => {
      if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;
      releasePointer();
    };
    const onWinTouchMove = (e: TouchEvent) => {
      if (!isPointerDownRef.current || activePointerIdRef.current !== null || e.touches.length === 0) return;
      const touch = e.touches[0];
      handlePointerMove(touch.clientX, touch.clientY);
    };
    const onWinTouchEnd = (e: TouchEvent) => {
      if (activePointerIdRef.current === null && e.touches.length === 0) releasePointer();
    };
    const onVisibilityChange = () => {
      if (document.hidden) releasePointer();
    };

    window.addEventListener('pointermove', onWinPointerMove, { passive: true });
    window.addEventListener('pointerup', onWinPointerUp, { passive: true });
    window.addEventListener('pointercancel', onWinPointerUp, { passive: true });
    window.addEventListener('touchmove', onWinTouchMove, { passive: true });
    window.addEventListener('touchend', onWinTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onWinTouchEnd, { passive: true });
    window.addEventListener('blur', releasePointer);
    document.addEventListener('visibilitychange', onVisibilityChange);

    rafId = requestAnimationFrame(tick);

    return () => {
      flushFireOnlyKeepalive();
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', syncCanvasSize);
      window.removeEventListener('scroll', refreshCachedRect);
      window.removeEventListener('pointermove', onWinPointerMove);
      window.removeEventListener('pointerup', onWinPointerUp);
      window.removeEventListener('pointercancel', onWinPointerUp);
      window.removeEventListener('touchmove', onWinTouchMove);
      window.removeEventListener('touchend', onWinTouchEnd);
      window.removeEventListener('touchcancel', onWinTouchEnd);
      window.removeEventListener('blur', releasePointer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isPerformanceMode]);

  const adjustWeapon = (dir: 'up' | 'down') => {
    const idx = CANNON_TIERS.findIndex((t) => t.cost === bulletCost);
    if (dir === 'up' && idx < CANNON_TIERS.length - 1) {
      setBulletCost(CANNON_TIERS[idx + 1].cost);
      playFishingSound('weapon_upgrade', soundEnabled);
    } else if (dir === 'down' && idx > 0) {
      setBulletCost(CANNON_TIERS[idx - 1].cost);
      playFishingSound('weapon_downgrade', soundEnabled);
    }
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    soundEnabledRef.current = next;
    setSoundEnabled(next);
    if (!next) stopFishingAudio();
  };

  const displayName = currentUser?.name || 'صياد الأعماق';
  const avatarSrc = currentUser?.avatar;

  return (
    <div className="fixed inset-0 z-[120] flex flex-col justify-end pointer-events-none font-sans" dir={dir}>
      {/* Unblurred Click-Outside Scrim leaving Voice Room crisp above */}
      <div
        onClick={handleClose}
        className="fixed inset-0 z-0 bg-black/30 pointer-events-auto cursor-pointer"
        title="انقر للعودة إلى الغرفة"
      />

      {/* Luxury Sunlit Coral Reef Bottom Sheet */}
      <div
        ref={sheetRef}
        className={`game-layer-isolated relative z-10 w-full max-w-2xl mx-auto rounded-t-[24px] border-t-[3px] border-[#67E8F9]/85 ${
          isExpanded ? 'h-[86dvh] sm:h-[85dvh]' : 'h-[66dvh] sm:h-[68dvh]'
        } bg-[#062938] flex flex-col overflow-hidden shadow-[0_-16px_52px_rgba(0,0,0,0.85),inset_0_2px_0_rgba(255,255,255,0.45)] select-none pointer-events-auto transition-[height] duration-200 ease-out`}
      >
        {/* Full-bleed 3D Sunlit Sandy Reef Canvas with Smooth Mobile Touch Aiming */}
        <canvas
          ref={canvasRef}
          style={{
            transform: 'translate3d(0, 0, 0)',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            touchAction: 'none',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            WebkitTouchCallout: 'none',
          }}
          onPointerMove={(e) => {
            if (isPointerDownRef.current && activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) {
              return;
            }
            engineActionsRef.current?.handlePointerMove(e.clientX, e.clientY);
          }}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            if (showCannonPicker) setShowCannonPicker(false);
            activePointerIdRef.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Window listeners remain active as reliable fallback
            }
            const alreadyDown = isPointerDownRef.current;
            isPointerDownRef.current = true;
            if (!alreadyDown || Date.now() - lastShotAtRef.current > 80) {
              engineActionsRef.current?.handlePointerDown(e.clientX, e.clientY);
            } else {
              engineActionsRef.current?.handlePointerMove(e.clientX, e.clientY);
            }
          }}
          onPointerUp={(e) => {
            if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;
            isPointerDownRef.current = false;
            activePointerIdRef.current = null;
            try {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            } catch {
              // Safe fallback
            }
          }}
          onPointerCancel={(e) => {
            if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;
            isPointerDownRef.current = false;
            activePointerIdRef.current = null;
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="absolute inset-0 w-full h-full z-0 cursor-crosshair touch-none select-none"
        />

        {/* Top 3-Seat Deep-Ocean Glass Player Bar */}
        <div
          dir="ltr"
          className="relative z-20 px-2 sm:px-5 pt-3.5 sm:pt-5 flex items-center justify-center gap-1.5 sm:gap-3.5 pointer-events-none"
        >
          {/* Left Wait-to-Join Seat */}
          <div className="h-9 px-2.5 sm:px-3.5 rounded-xl bg-[#062536]/86 border border-cyan-200/35 flex items-center justify-center shadow-[0_3px_10px_rgba(0,0,0,0.4)]">
            <span className="text-[10px] sm:text-[11px] font-bold text-cyan-50/90 whitespace-nowrap">
              انتظر للانضمام
            </span>
          </div>

          {/* Center Active Player Seat */}
          <button
            type="button"
            onClick={() => {
              if (onOpenRecharge) onOpenRecharge();
            }}
            className={`pointer-events-auto h-11 px-2.5 py-1 rounded-xl bg-gradient-to-b from-[#0C3F56]/92 to-[#062030]/94 border-[1.5px] border-[#FDE047]/80 flex items-center gap-2 shadow-[0_4px_14px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.28)] min-w-[138px] max-w-[192px] ${
              onOpenRecharge ? 'cursor-pointer hover:border-yellow-200 active:scale-95 transition-transform' : 'cursor-default'
            }`}
            title={onOpenRecharge ? 'اضغط لشحن الرصيد' : displayName}
          >
            <div className="w-8 h-8 rounded-lg border-[1.8px] border-[#FDE047] bg-[#0B2A3C] overflow-hidden shrink-0 flex items-center justify-center shadow-sm">
              {avatarSrc ? (
                <img src={avatarSrc} alt={displayName} decoding="async" className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs font-black text-amber-300">{displayName.slice(0, 1)}</span>
              )}
            </div>
            <div className="min-w-0 flex-1 text-left leading-tight">
              <div data-no-translate="true" className="text-[11px] font-black text-white truncate">{displayName}</div>
              <div className="flex items-center gap-1 mt-0.5">
                <CoinEmblem3D className="w-3.5 h-3.5 shrink-0" />
                <span className="text-[11.5px] font-black font-mono tabular-nums text-[#FDE047] [text-shadow:0_1px_2px_rgba(0,0,0,0.85)]">
                  {playerGold.toLocaleString()}
                </span>
              </div>
            </div>
          </button>

          {/* Right Wait-to-Join Seat */}
          <div className="h-9 px-2.5 sm:px-3.5 rounded-xl bg-[#062536]/86 border border-cyan-200/35 flex items-center justify-center shadow-[0_3px_10px_rgba(0,0,0,0.4)]">
            <span className="text-[10px] sm:text-[11px] font-bold text-cyan-50/90 whitespace-nowrap">
              انتظر للانضمام
            </span>
          </div>
        </div>

        {/* Fish Tide Alert */}
        {tideAlertVisible && (
          <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none bg-[#063146]/88 border-[1.5px] border-[#67E8F9]/85 px-4 py-1 rounded-xl shadow-[0_0_18px_rgba(34,211,238,0.45)] text-center">
            <span className="text-xs font-black text-cyan-50 whitespace-nowrap">
              {stage === GameStage.FLOCK ? '🌊 موجة أسراب الأسماك قادمة!' : '🌊 سرب جديد'}
            </span>
          </div>
        )}

        {/* Strong catches now trigger an in-world explosion burst directly on the canvas */}

        {/* Gentle First-Visit Hint */}
        {!hasInteracted && (
          <div className="absolute bottom-[74px] left-1/2 -translate-x-1/2 z-10 pointer-events-none bg-[#062536]/92 border border-[#67E8F9]/60 px-3.5 py-1 rounded-xl text-[10.5px] font-bold text-cyan-50 whitespace-nowrap shadow-lg">
            اسحب للتصويب واضغط للإطلاق
          </div>
        )}

        {/* Right-Edge Vertical Arcade Brass & Sapphire-Glass Skill Dock */}
        <div className="absolute right-2 sm:right-3 top-1/2 -translate-y-[43%] z-20 flex flex-col items-center gap-1.5 sm:gap-2 pointer-events-auto">
          {/* مخرج (Exit) */}
          <button
            type="button"
            onClick={handleClose}
            className="group flex flex-col items-center cursor-pointer active:scale-90 transition-transform duration-150"
            title="مخرج - العودة للغرفة"
          >
            <div className="relative w-[42px] h-[42px] rounded-full p-[2px] bg-gradient-to-b from-[#FDA4AF]/80 via-[#B45309]/90 to-[#450A0A] shadow-[0_4px_12px_rgba(0,0,0,0.62)]">
              <div className="w-full h-full rounded-full bg-gradient-to-b from-[#7F1D1D]/95 via-[#450A0A]/96 to-[#2B0606] group-hover:from-[#991B1B] flex items-center justify-center relative overflow-hidden">
                <span aria-hidden="true" className="absolute top-[2px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/35 to-transparent pointer-events-none" />
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                  <path d="M9 14L4 9L9 4" stroke="#FFE4E6" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M4 9H15C18.3137 9 21 11.6863 21 15C21 18.3137 18.3137 21 15 21H11" stroke="#FFE4E6" strokeWidth="2.8" strokeLinecap="round" />
                </svg>
              </div>
            </div>
            <span className="text-[9.5px] font-black text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.95),0_0_6px_rgba(0,0,0,0.8)] mt-0.5 leading-none">
              مخرج
            </span>
          </button>

          {/* إعدادات (Settings & Guide) */}
          <button
            type="button"
            onClick={() => {
              setSettingsTab('controls');
              setShowSettingsModal(true);
              playFishingSound('click', soundEnabled);
            }}
            className="group flex flex-col items-center cursor-pointer active:scale-90 transition-transform duration-150"
            title="الإعدادات ودليل الأسماك"
          >
            <div className="relative w-[42px] h-[42px] rounded-full p-[2px] bg-gradient-to-b from-[#FEF08A] via-[#D97706] to-[#78350F] shadow-[0_4px_12px_rgba(0,0,0,0.62)]">
              <div className="w-full h-full rounded-full bg-gradient-to-b from-[#0C4A6E]/96 via-[#082F49]/96 to-[#041B2B] group-hover:from-[#0369A1] flex items-center justify-center relative overflow-hidden">
                <span aria-hidden="true" className="absolute top-[2px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/35 to-transparent pointer-events-none" />
                <Settings size={20} className="relative z-10 text-[#FDE047] drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]" strokeWidth={2.5} />
              </div>
            </div>
            <span className="text-[9.5px] font-black text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.95),0_0_6px_rgba(0,0,0,0.8)] mt-0.5 leading-none">
              إعدادات
            </span>
          </button>

          {/* Subtle Brass Separator */}
          <div className="w-6 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#FDE047]/45 to-transparent my-0.5" />

          {/* قفل (Lock-On) */}
          <button
            type="button"
            onClick={() => {
              const next = !isLockOnMode;
              setIsLockOnMode(next);
              if (next) {
                playFishingSound('lock_on', soundEnabled);
                engineActionsRef.current?.pickAutoLockTarget();
              } else {
                selectedTargetIdRef.current = null;
                playFishingSound('click', soundEnabled);
              }
            }}
            className="group flex flex-col items-center cursor-pointer active:scale-90 transition-transform duration-150"
            title="قفل الهدف على سمكة"
          >
            <div
              className={`relative w-[44px] h-[44px] rounded-full p-[2.2px] transition-all duration-150 ${
                isLockOnMode
                  ? 'bg-gradient-to-b from-[#ECFCCB] via-[#84CC16] to-[#365314] shadow-[0_0_16px_rgba(163,230,53,0.85),0_4px_12px_rgba(0,0,0,0.62)] scale-[1.04]'
                  : 'bg-gradient-to-b from-[#BAE6FD]/85 via-[#0284C7]/90 to-[#0C4A6E] shadow-[0_4px_12px_rgba(0,0,0,0.62)]'
              }`}
            >
              <div
                className={`w-full h-full rounded-full flex items-center justify-center relative overflow-hidden ${
                  isLockOnMode
                    ? 'bg-gradient-to-b from-[#4D7C0F] via-[#274009] to-[#142404]'
                    : 'bg-gradient-to-b from-[#0E4F6E] via-[#072B40] to-[#041825] group-hover:from-[#126288]'
                }`}
              >
                <span aria-hidden="true" className="absolute top-[2px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/35 to-transparent pointer-events-none" />
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                  <circle cx="12" cy="12" r="6.8" stroke={isLockOnMode ? '#ECFCCB' : '#A3E635'} strokeWidth="2.3" />
                  <circle cx="12" cy="12" r="2.2" fill={isLockOnMode ? '#FEF08A' : '#A3E635'} />
                  <path d="M12 2.2V6M12 18V21.8M2.2 12H6M18 12H21.8" stroke={isLockOnMode ? '#ECFCCB' : '#A3E635'} strokeWidth="2.3" strokeLinecap="round" />
                </svg>
              </div>
              {isLockOnMode && (
                <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#BEF264] border-[1.5px] border-[#1A2E05] shadow-[0_0_8px_#A3E635]" />
              )}
            </div>
            <span
              className={`text-[9.5px] font-black [text-shadow:0_1px_3px_rgba(0,0,0,0.95),0_0_6px_rgba(0,0,0,0.8)] mt-0.5 leading-none ${
                isLockOnMode ? 'text-[#D9F99D]' : 'text-white'
              }`}
            >
              قفل
            </span>
          </button>

          {/* الليزر (Laser Beam) */}
          <button
            type="button"
            disabled={laserCooldownSec > 0}
            onClick={() => engineActionsRef.current?.triggerLaser()}
            className="group flex flex-col items-center cursor-pointer disabled:cursor-not-allowed active:scale-90 transition-transform duration-150"
            title="إطلاق شعاع الليزر"
          >
            <div
              className={`relative w-[44px] h-[44px] rounded-full p-[2.2px] shadow-[0_4px_12px_rgba(0,0,0,0.62)] ${
                laserCooldownSec > 0
                  ? 'bg-gradient-to-b from-slate-400/50 to-slate-800/80'
                  : 'bg-gradient-to-b from-[#E0F2FE] via-[#06B6D4] to-[#0E7490] group-hover:shadow-[0_0_14px_rgba(34,211,238,0.7)]'
              }`}
            >
              <div
                className={`w-full h-full rounded-full flex items-center justify-center relative overflow-hidden ${
                  laserCooldownSec > 0
                    ? 'bg-gradient-to-b from-[#061A26] to-[#030D14]'
                    : 'bg-gradient-to-b from-[#0D5B78] via-[#063146] to-[#031A26] group-hover:from-[#0E7490]'
                }`}
              >
                <span aria-hidden="true" className="absolute top-[2px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/32 to-transparent pointer-events-none" />
                {laserCooldownSec > 0 ? (
                  <span className="relative z-10 text-sm font-black text-[#67E8F9] tabular-nums [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]">
                    {laserCooldownSec}
                  </span>
                ) : (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="relative z-10 drop-shadow-[0_0_4px_rgba(103,232,249,0.7)]">
                    <path d="M4.5 19.5L14.5 9.5" stroke="#67E8F9" strokeWidth="2.8" strokeLinecap="round" />
                    <path d="M14.5 9.5L16.5 4M14.5 9.5L20 11M14.5 9.5L10.5 5M14.5 9.5L18.8 15.5" stroke="#FEF08A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="14.5" cy="9.5" r="2.8" fill="#FFFFFF" />
                  </svg>
                )}
              </div>
              {laserCdRatio > 0 && (
                <svg className="absolute inset-0 -rotate-90 pointer-events-none" viewBox="0 0 44 44" aria-hidden="true">
                  <circle cx="22" cy="22" r="20" fill="none" stroke="rgba(103,232,249,0.18)" strokeWidth="3" />
                  <circle
                    cx="22"
                    cy="22"
                    r="20"
                    fill="none"
                    stroke="#67E8F9"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={125.66}
                    strokeDashoffset={125.66 * (1 - laserCdRatio)}
                  />
                </svg>
              )}
            </div>
            <span className="text-[9.5px] font-black text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.95),0_0_6px_rgba(0,0,0,0.8)] mt-0.5 leading-none">
              الليزر
            </span>
          </button>

          {/* خطاف (Grapple Hook) */}
          <button
            type="button"
            disabled={hookCooldownSec > 0}
            onClick={() => engineActionsRef.current?.triggerHook()}
            className="group flex flex-col items-center cursor-pointer disabled:cursor-not-allowed active:scale-90 transition-transform duration-150"
            title="إطلاق الخطاف لصيد هدف"
          >
            <div
              className={`relative w-[44px] h-[44px] rounded-full p-[2.2px] shadow-[0_4px_12px_rgba(0,0,0,0.62)] ${
                hookCooldownSec > 0
                  ? 'bg-gradient-to-b from-slate-400/50 to-slate-800/80'
                  : 'bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#92400E] group-hover:shadow-[0_0_14px_rgba(251,191,36,0.7)]'
              }`}
            >
              <div
                className={`w-full h-full rounded-full flex items-center justify-center relative overflow-hidden ${
                  hookCooldownSec > 0
                    ? 'bg-gradient-to-b from-[#061A26] to-[#030D14]'
                    : 'bg-gradient-to-b from-[#0D5B78] via-[#063146] to-[#031A26] group-hover:from-[#0E7490]'
                }`}
              >
                <span aria-hidden="true" className="absolute top-[2px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/32 to-transparent pointer-events-none" />
                {hookCooldownSec > 0 ? (
                  <span className="relative z-10 text-sm font-black text-[#FDE047] tabular-nums [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]">
                    {hookCooldownSec}
                  </span>
                ) : (
                  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                    <path d="M12 3V13.5" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" />
                    <circle cx="12" cy="5" r="2.2" stroke="#FDE047" strokeWidth="2" />
                    <path d="M5.5 14C5.5 17.8 8.3 20.5 12 20.5C15.7 20.5 18.5 17.8 18.5 14" stroke="#BEF264" strokeWidth="2.5" strokeLinecap="round" />
                    <path d="M4.5 16L6 13.3L8.4 15.2M19.5 16L18 13.3L15.6 15.2" stroke="#BEF264" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </div>
              {hookCdRatio > 0 && (
                <svg className="absolute inset-0 -rotate-90 pointer-events-none" viewBox="0 0 44 44" aria-hidden="true">
                  <circle cx="22" cy="22" r="20" fill="none" stroke="rgba(253,224,71,0.18)" strokeWidth="3" />
                  <circle
                    cx="22"
                    cy="22"
                    r="20"
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={125.66}
                    strokeDashoffset={125.66 * (1 - hookCdRatio)}
                  />
                </svg>
              )}
            </div>
            <span className="text-[9.5px] font-black text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.95),0_0_6px_rgba(0,0,0,0.8)] mt-0.5 leading-none">
              خطاف
            </span>
          </button>

          {/* تلقائي (Auto-Shoot) */}
          <button
            type="button"
            onClick={() => {
              setIsAutoShoot((v) => !v);
              playFishingSound('click', soundEnabled);
            }}
            className="group flex flex-col items-center cursor-pointer active:scale-90 transition-transform duration-150"
            title="إطلاق تلقائي مستمر"
          >
            <div
              className={`relative w-[44px] h-[44px] rounded-full p-[2.2px] transition-all duration-150 ${
                isAutoShoot
                  ? 'bg-gradient-to-b from-[#FEF9C3] via-[#FACC15] to-[#B45309] shadow-[0_0_16px_rgba(250,204,21,0.88),0_4px_12px_rgba(0,0,0,0.62)] scale-[1.04]'
                  : 'bg-gradient-to-b from-[#BAE6FD]/85 via-[#0284C7]/90 to-[#0C4A6E] shadow-[0_4px_12px_rgba(0,0,0,0.62)]'
              }`}
            >
              <div
                className={`w-full h-full rounded-full flex items-center justify-center relative overflow-hidden ${
                  isAutoShoot
                    ? 'bg-gradient-to-b from-[#92400E] via-[#451A03] to-[#270E02]'
                    : 'bg-gradient-to-b from-[#0E4F6E] via-[#072B40] to-[#041825] group-hover:from-[#126288]'
                }`}
              >
                <span aria-hidden="true" className="absolute top-[2px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/35 to-transparent pointer-events-none" />
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                  <path
                    d="M6.5 16L12 10.5L17.5 16M6.5 10.5L12 5L17.5 10.5"
                    stroke={isAutoShoot ? '#FEF08A' : '#A3E635'}
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="12" cy="18.6" r="1.9" fill={isAutoShoot ? '#FACC15' : '#FEF08A'} />
                </svg>
              </div>
              {isAutoShoot && (
                <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#FDE047] border-[1.5px] border-[#451A03] shadow-[0_0_8px_#FACC15]" />
              )}
            </div>
            <span
              className={`text-[9.5px] font-black [text-shadow:0_1px_3px_rgba(0,0,0,0.95),0_0_6px_rgba(0,0,0,0.8)] mt-0.5 leading-none ${
                isAutoShoot ? 'text-[#FEF08A]' : 'text-white'
              }`}
            >
              تلقائي
            </span>
          </button>
        </div>

        {/* Bottom-Left 3D Wooden Explosive Barrel Gauge (fills slowly on catches) */}
        <button
          type="button"
          onClick={() => engineActionsRef.current?.triggerJarBonus()}
          className="absolute bottom-2 left-2.5 z-20 group cursor-pointer active:scale-95 transition-transform duration-150 pointer-events-auto"
          title={jarCharge >= 100 ? 'اضغط لتفجير البرميل الخشبي!' : `البرميل المتفجر (${jarCharge}%)`}
        >
          <div className="relative w-[54px] h-[60px] flex items-center justify-center">
            <div
              className={`relative w-[50px] h-[56px] flex items-center justify-center ${
                jarCharge >= 100
                  ? 'drop-shadow-[0_0_14px_rgba(250,204,21,0.95)] animate-pulse'
                  : 'drop-shadow-[0_5px_9px_rgba(0,0,0,0.72)]'
              }`}
            >
              <svg width="50" height="56" viewBox="0 0 50 56" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="barrelWoodBody" x1="4" y1="0" x2="46" y2="0" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#3E1E0C" />
                    <stop offset="22%" stopColor="#7C431C" />
                    <stop offset="48%" stopColor="#A8612C" />
                    <stop offset="76%" stopColor="#6E3916" />
                    <stop offset="100%" stopColor="#2F1406" />
                  </linearGradient>
                  <linearGradient id="barrelTopLid" x1="11" y1="6" x2="39" y2="16" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#B8733B" />
                    <stop offset="55%" stopColor="#7E451E" />
                    <stop offset="100%" stopColor="#42200C" />
                  </linearGradient>
                  <linearGradient id="barrelHoop" x1="4" y1="0" x2="46" y2="0" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#1E293B" />
                    <stop offset="28%" stopColor="#64748B" />
                    <stop offset="50%" stopColor="#CBD5E1" />
                    <stop offset="76%" stopColor="#475569" />
                    <stop offset="100%" stopColor="#0F172A" />
                  </linearGradient>
                  <linearGradient id="barrelHoopFull" x1="4" y1="0" x2="46" y2="0" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#78350F" />
                    <stop offset="30%" stopColor="#F59E0B" />
                    <stop offset="52%" stopColor="#FEF08A" />
                    <stop offset="78%" stopColor="#D97706" />
                    <stop offset="100%" stopColor="#451A03" />
                  </linearGradient>
                  <linearGradient id="barrelGoldFill" x1="0" y1="48" x2="0" y2="18" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#EA580C" />
                    <stop offset="50%" stopColor="#F59E0B" />
                    <stop offset="100%" stopColor="#FEF08A" />
                  </linearGradient>
                  <clipPath id="barrelGaugeClip">
                    <rect x="20" y="19" width="10" height="27" rx="5" />
                  </clipPath>
                </defs>

                {/* Short lit fuse emerging from top bung */}
                <path
                  d="M25 10C25 6.5 27.5 4.2 31.5 4"
                  stroke="#D6C29F"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                {jarCharge >= 100 && (
                  <>
                    <circle cx="32.5" cy="4" r="3.4" fill="#FDE047" />
                    <circle cx="32.5" cy="4" r="1.6" fill="#FFFFFF" />
                  </>
                )}

                {/* Bulging curved wooden barrel silhouette */}
                <path
                  d="M11 11.5C6.5 20.5 6.5 39 11 48.5C15.5 52 34.5 52 39 48.5C43.5 39 43.5 20.5 39 11.5Z"
                  fill="url(#barrelWoodBody)"
                  stroke="#271105"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />

                {/* Vertical oak stave plank seams curving along the barrel */}
                <path d="M16 12.2C13.4 22 13.4 38.2 16 49.4" stroke="rgba(26,10,3,0.68)" strokeWidth="1.15" />
                <path d="M21 13C19.6 22.5 19.6 38.6 21 50.2" stroke="rgba(26,10,3,0.52)" strokeWidth="1" />
                <path d="M29 13C30.4 22.5 30.4 38.6 29 50.2" stroke="rgba(26,10,3,0.52)" strokeWidth="1" />
                <path d="M34 12.2C36.6 22 36.6 38.2 34 49.4" stroke="rgba(26,10,3,0.68)" strokeWidth="1.15" />

                {/* Subtle left-side warm wood highlight */}
                <path
                  d="M14.2 15C11.8 23 11.8 36.5 14.2 44"
                  stroke="rgba(255,228,196,0.22)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />

                {/* Wooden barrel top rim & bung hole */}
                <ellipse cx="25" cy="11.5" rx="14" ry="4.4" fill="url(#barrelTopLid)" stroke="#271105" strokeWidth="1.4" />
                <ellipse cx="25" cy="11.5" rx="10.2" ry="2.6" fill="none" stroke="rgba(39,17,5,0.55)" strokeWidth="0.9" />
                <ellipse cx="25" cy="11.5" rx="2.6" ry="1.1" fill="#3B1A08" />

                {/* Upper & Lower Forged Iron (or Gold when Full) Riveted Hoops */}
                <path
                  d="M8.9 18.8C16 21.6 34 21.6 41.1 18.8L41.6 22.8C34.2 25.5 15.8 25.5 8.4 22.8Z"
                  fill={jarCharge >= 100 ? 'url(#barrelHoopFull)' : 'url(#barrelHoop)'}
                  stroke="#0F172A"
                  strokeWidth="0.9"
                />
                <path
                  d="M8.2 37.8C15.8 40.5 34.2 40.5 41.8 37.8L41.2 41.8C34 44.5 16 44.5 8.8 41.8Z"
                  fill={jarCharge >= 100 ? 'url(#barrelHoopFull)' : 'url(#barrelHoop)'}
                  stroke="#0F172A"
                  strokeWidth="0.9"
                />
                {/* Hoop rivets */}
                <circle cx="13" cy="21.4" r="1.05" fill="#E2E8F0" />
                <circle cx="37" cy="21.4" r="1.05" fill="#E2E8F0" />
                <circle cx="13" cy="40.4" r="1.05" fill="#E2E8F0" />
                <circle cx="37" cy="40.4" r="1.05" fill="#E2E8F0" />

                {/* Recessed Front Glass Energy Window showing slow golden fill */}
                <rect x="19" y="18" width="12" height="29" rx="6" fill="#1C0C04" stroke="#451A03" strokeWidth="1.2" />
                <g clipPath="url(#barrelGaugeClip)">
                  <rect
                    x="20"
                    y={19 + 27 * (1 - Math.min(100, jarCharge) / 100)}
                    width="10"
                    height={Math.max(2, 27 * (Math.min(100, jarCharge) / 100))}
                    fill="url(#barrelGoldFill)"
                  />
                  {/* Liquid meniscus shimmer */}
                  {jarCharge > 0 && (
                    <rect
                      x="20"
                      y={19 + 27 * (1 - Math.min(100, jarCharge) / 100)}
                      width="10"
                      height="2"
                      fill="#FEFCE8"
                      opacity="0.9"
                    />
                  )}
                </g>
                {/* Glass highlight streak */}
                <rect x="21.2" y="20.5" width="1.9" height="23" rx="0.95" fill="rgba(255,255,255,0.34)" />
              </svg>

              {/* Crisp Numeric Charge Badge anchored to the barrel base */}
              <span
                dir="ltr"
                className={`absolute -bottom-1 left-1/2 -translate-x-1/2 min-w-[34px] px-1.5 py-[1px] rounded-full border text-[9px] font-black font-mono tabular-nums text-center leading-tight shadow ${
                  jarCharge >= 100
                    ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] border-[#FFFBEB] text-[#3B1002]'
                    : 'bg-[#261106]/95 border-[#D97706]/80 text-[#FEF08A]'
                }`}
              >
                {jarCharge}%
              </span>
            </div>
          </div>
        </button>

        {/* Quick Cannon Tier Selector Popover */}
        {showCannonPicker && (
          <div className="absolute bottom-[68px] left-1/2 -translate-x-1/2 z-30 w-[300px] sm:w-[348px] bg-gradient-to-b from-[#083047]/98 to-[#031521]/99 border-[1.5px] border-[#FDE047]/65 rounded-2xl p-2.5 shadow-[0_18px_42px_rgba(0,0,0,0.86),inset_0_1px_0_rgba(255,255,255,0.18)] pointer-events-auto">
            <div className="flex items-center justify-between mb-2 px-1 pb-1.5 border-b border-cyan-200/15">
              <span className="text-[11.5px] font-black text-[#FEF08A]">اختر طراز المدفع وقيمة الطلقة</span>
              <button
                type="button"
                onClick={() => setShowCannonPicker(false)}
                className="w-6 h-6 rounded-full bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X size={13} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {CANNON_TIERS.map((tier) => {
                const selected = tier.cost === bulletCost;
                return (
                  <button
                    key={tier.cost}
                    type="button"
                    onClick={() => {
                      if (tier.cost > bulletCost) playFishingSound('weapon_upgrade', soundEnabled);
                      else if (tier.cost < bulletCost) playFishingSound('weapon_downgrade', soundEnabled);
                      setBulletCost(tier.cost);
                      setShowCannonPicker(false);
                    }}
                    className={`rounded-xl px-2.5 py-1.5 border-[1.5px] text-start transition-all duration-150 cursor-pointer active:scale-95 flex items-center gap-2 ${
                      selected
                        ? 'bg-gradient-to-b from-amber-500/38 to-amber-950/75 border-[#FDE047] shadow-[0_0_12px_rgba(250,204,21,0.35),inset_0_1px_0_rgba(255,255,255,0.28)]'
                        : 'bg-[#0B3146]/90 border-cyan-200/20 hover:border-[#67E8F9]/60'
                    }`}
                  >
                    <img
                      src={CANNON_SPRITE_PATHS[tier.wingStyle]}
                      alt=""
                      className="w-8 h-9 object-contain shrink-0 drop-shadow-[0_2px_5px_rgba(0,0,0,0.72)]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10.5px] font-black text-white truncate">{tier.name}</div>
                      <div className="flex items-center justify-between mt-0.5 text-[10px] font-bold">
                        <span className="text-cyan-200/85">×{tier.barrelCount}</span>
                        <span dir="ltr" className="text-[#FDE047] font-mono tabular-nums">
                          {tier.cost.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Bottom-Center Sculpted Arcade Bet Console dressed to match the active Cannon Skin */}
        {(() => {
          const uiTier = getCannonTier(bulletCost);
          const btnSkin = CANNON_BTN_SKINS[uiTier.wingStyle];
          const isMin = bulletCost === CANNON_TIERS[0].cost;
          const isMax = bulletCost === CANNON_TIERS[CANNON_TIERS.length - 1].cost;
          return (
            <div
              dir="ltr"
              className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-0 pointer-events-auto"
            >
              {/* Soft base shadow cradle linking - [bet] + like real arcade turret pods */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-x-1.5 bottom-0 h-8 rounded-full bg-[#02111B]/72 border border-[#FDE047]/35 shadow-[0_6px_18px_rgba(0,0,0,0.72)]"
              />

              {/* Minus Stepper */}
              <button
                type="button"
                onClick={() => adjustWeapon('down')}
                disabled={isMin}
                className="relative z-10 w-[48px] h-[48px] rounded-full disabled:opacity-45 disabled:grayscale-[0.35] flex items-center justify-center active:scale-[0.92] transition-transform duration-100 cursor-pointer shrink-0 bg-transparent border-0 p-0"
                style={{
                  boxShadow: `0 4px 8px rgba(0,0,0,0.55), 0 0 8px ${btnSkin.glow}`,
                }}
                title="تقليل الرهان"
              >
                <img
                  src={btnSkin.round}
                  alt=""
                  draggable={false}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full object-contain select-none"
                />
                <Minus
                  size={18}
                  strokeWidth={4}
                  style={{ color: btnSkin.iconColor }}
                  className="relative z-10 drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.92)]"
                />
              </button>

              {/* Center Bet Readout & Cannon Selector */}
              <button
                type="button"
                onClick={() => {
                  setShowCannonPicker((v) => !v);
                  playFishingSound('click', soundEnabled);
                }}
                className="relative -mx-1 w-[138px] h-[52px] flex flex-col items-center justify-center cursor-pointer active:scale-[0.95] transition-transform duration-100 bg-transparent border-0 p-0 shrink-0 rounded-full"
                style={{
                  boxShadow: `0 4px 10px rgba(0,0,0,0.55), 0 0 8px ${btnSkin.glow}`,
                }}
                title="تبديل طراز المدفع"
              >
                <img
                  src={btnSkin.plate}
                  alt=""
                  draggable={false}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full object-contain select-none"
                />
                <span
                  style={{ color: btnSkin.valueColor }}
                  className={`relative z-10 font-black leading-none font-mono tabular-nums tracking-tight [text-shadow:0_1.5px_3px_rgba(0,0,0,0.95),0_0_6px_rgba(0,0,0,0.7)] ${
                    bulletCost >= 1000000 ? 'text-[12px]' : 'text-[13.5px]'
                  }`}
                >
                  {bulletCost.toLocaleString()}
                </span>
                <span
                  style={{ color: btnSkin.subColor }}
                  className="relative z-10 text-[8px] font-black tracking-wide leading-none mt-0.5 [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]"
                >
                  ×{uiTier.barrelCount} ▲
                </span>
              </button>

              {/* Plus Stepper */}
              <button
                type="button"
                onClick={() => adjustWeapon('up')}
                disabled={isMax}
                className="relative z-10 w-[48px] h-[48px] rounded-full disabled:opacity-45 disabled:grayscale-[0.35] flex items-center justify-center active:scale-[0.92] transition-transform duration-100 cursor-pointer shrink-0 bg-transparent border-0 p-0"
                style={{
                  boxShadow: `0 4px 8px rgba(0,0,0,0.55), 0 0 8px ${btnSkin.glow}`,
                }}
                title="زيادة الرهان"
              >
                <img
                  src={btnSkin.round}
                  alt=""
                  draggable={false}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full object-contain select-none"
                />
                <Plus
                  size={18}
                  strokeWidth={4}
                  style={{ color: btnSkin.iconColor }}
                  className="relative z-10 drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.92)]"
                />
              </button>
            </div>
          );
        })()}

        {/* Settings & 3D Fish Guide Modal */}
        {showSettingsModal && (
          <div
            onClick={() => setShowSettingsModal(false)}
            className="absolute inset-0 z-30 bg-black/75 flex items-center justify-center p-3 sm:p-4 pointer-events-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-full bg-gradient-to-b from-[#093245] to-[#041824] border-[1.5px] border-[#67E8F9]/55 rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3 border-b border-cyan-200/15 pb-2.5">
                <div className="flex items-center gap-2 text-white font-black text-xs sm:text-sm">
                  <Settings size={15} className="text-[#FDE047] shrink-0" />
                  <span>إعدادات اللعبة ودليل الأسماك</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="w-8 h-8 rounded-xl bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="flex items-center gap-1 p-1 bg-black/35 rounded-xl border border-cyan-200/15">
                <button
                  type="button"
                  onClick={() => setSettingsTab('controls')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-black transition-colors cursor-pointer ${
                    settingsTab === 'controls'
                      ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#3B1002]'
                      : 'text-cyan-100/80 hover:text-white'
                  }`}
                >
                  التحكم والصوت
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsTab('guide')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-black transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                    settingsTab === 'guide'
                      ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#3B1002]'
                      : 'text-cyan-100/80 hover:text-white'
                  }`}
                >
                  <BookOpen size={12} />
                  <span>دليل الأسماك والمضاعفات</span>
                </button>
              </div>

              {settingsTab === 'controls' ? (
                <div className="flex flex-col gap-2.5 text-start">
                  <button
                    type="button"
                    onClick={toggleSound}
                    className="w-full p-3 rounded-xl bg-white/5 border border-white/10 hover:border-lime-300/45 flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      {soundEnabled ? (
                        <Volume2 size={18} className="text-lime-400" />
                      ) : (
                        <VolumeX size={18} className="text-slate-400" />
                      )}
                      <span className="text-xs font-black text-white">المؤثرات الصوتية</span>
                    </div>
                    <span className="text-xs font-black text-lime-300">{soundEnabled ? 'مفعّلة' : 'مكتومة'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsExpanded((v) => !v)}
                    className="w-full p-3 rounded-xl bg-white/5 border border-white/10 hover:border-lime-300/45 flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      {isExpanded ? (
                        <Minimize2 size={18} className="text-lime-400" />
                      ) : (
                        <Maximize2 size={18} className="text-lime-400" />
                      )}
                      <span className="text-xs font-black text-white">حجم ساحة الصيد</span>
                    </div>
                    <span className="text-xs font-black text-lime-300">
                      {isExpanded ? 'مكبرة' : 'افتراضية'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      engineActionsRef.current?.clearPond();
                      setShowSettingsModal(false);
                    }}
                    className="w-full p-3 rounded-xl bg-white/5 border border-white/10 hover:border-lime-300/45 flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <RefreshCw size={18} className="text-lime-400" />
                      <span className="text-xs font-black text-white">تبديل موجة الأسماك الحالية</span>
                    </div>
                    <Snowflake size={14} className="text-cyan-300" />
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2 overflow-y-auto pe-0.5 text-start max-h-[300px]">
                  <div className="rounded-xl p-2.5 border border-cyan-200/20 bg-[#052030]/85 text-[10.5px] leading-relaxed text-cyan-50/90 space-y-1">
                    <div className="text-xs font-black text-[#FDE047]">طريقة اللعب</div>
                    <div>• كل نوع سمك يحتاج عدداً مختلفاً من الضربات؛ المخلوقات الأقوى أصعب وتحتاج صرفاً أكثر لكن جوائزها أكبر بكثير.</div>
                    <div>• <span className="font-black text-lime-300">الخطاف:</span> يستهلك ×5 من الرهان ويعطي ×5 ضرر، ويُسترد المبلغ تلقائياً إذا أخطأ الهدف.</div>
                    <div>• <span className="font-black text-cyan-300">الليزر:</span> يخترق حتى 10 أسماك متتالية ويُخصم الرهان فقط عن الإصابات الفعلية.</div>
                    <div>• <span className="font-black text-amber-300">البرميل المتفجر:</span> يمتلئ تلقائياً مع كل طلقة، وعند اكتماله 100% اضغطه لتفجير الأسماك المجاورة ومكافآت إضافية مجانية.</div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {FISH_SPECIES_LIST.map((sp) => (
                      <div
                        key={sp.type}
                        className={`rounded-xl p-2 border flex items-center gap-2 ${
                          sp.isBoss
                            ? 'bg-gradient-to-l from-[#4A2008]/92 via-[#2F1304]/94 to-[#1D0B03]/94 border-[#FDE047]/70 sm:col-span-2 shadow-[0_4px_14px_rgba(245,158,11,0.25)]'
                            : 'bg-[#082C3E]/80 border-cyan-200/20'
                        }`}
                      >
                        <div
                          className={`rounded-xl border flex items-center justify-center overflow-hidden shrink-0 ${
                            sp.isBoss
                              ? 'bg-[radial-gradient(circle,rgba(253,224,71,0.24)_0%,rgba(15,10,5,0.85)_78%)] border-[#FDE047]/50'
                              : 'bg-[radial-gradient(circle,rgba(56,189,248,0.2)_0%,rgba(4,22,34,0.85)_80%)] border-cyan-200/20'
                          }`}
                        >
                          <FishGuidePreviewCanvas type={sp.type} isBoss={sp.isBoss} />
                        </div>
                        <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black text-white truncate">{sp.arabicName}</span>
                            <span
                              dir="ltr"
                              style={{ color: sp.accentHex }}
                              className="text-xs font-black font-mono tabular-nums shrink-0"
                            >
                              {sp.multiplierLabel ?? `×${sp.multiplier}`}
                            </span>
                          </div>
                          <span className="text-[10px] text-cyan-100/80 leading-snug">{sp.description}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      {/* Clean empty bottom safe-area continuation so game sheet stays naturally proportioned */}
      <div
        aria-hidden="true"
        className="relative z-10 w-full max-w-2xl mx-auto shrink-0 bg-[#062938] pointer-events-auto"
        style={{ height: 'var(--safe-bottom, env(safe-area-inset-bottom, 0px))' }}
      />
    </div>
  );
}

export const FishingGame = React.memo(FishingGameInner);
