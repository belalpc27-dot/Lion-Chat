import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Check,
  Crown,
  Info,
  LogOut,
  Minimize2,
  Music,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  Trophy,
  UserPlus,
  Users,
  VolumeX,
  X,
} from 'lucide-react';
import { LudoLastEvent, LudoSeatColor, RoomGroupGamePlayer, RoomGroupGameState, User } from '../types.ts';
import {
  LudoAirplaneToken,
  LudoDiamondGemIcon,
  LudoGoldDieIcon,
  LudoLogo3D,
} from './LudoArtwork.tsx';
import { CeramicDieFace, SmoothLudoDie } from './ludo/DicePlate.tsx';
import { LudoVictoryOverlay } from './ludo/LudoVictoryOverlay.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

const SmoothHopBody: React.FC<{
  isHopping: boolean;
  hopTick: number;
  offsetX: number;
  offsetY: number;
  children: React.ReactNode;
}> = ({ isHopping, hopTick, offsetX, offsetY, children }) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const lastTickRef = useRef<number>(-1);

  useEffect(() => {
    if (!isHopping || hopTick === lastTickRef.current) return;
    lastTickRef.current = hopTick;
    const el = ref.current;
    if (!el || typeof el.animate !== 'function') return;
    el.animate(
      [
        { transform: `translate3d(${offsetX}px, ${offsetY}px, 0) scale(1)` },
        { transform: `translate3d(${offsetX}px, ${offsetY - 8}px, 0) scale(1.14)`, offset: 0.48 },
        { transform: `translate3d(${offsetX}px, ${offsetY}px, 0) scale(1)` },
      ],
      { duration: 210, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' }
    );
  }, [isHopping, hopTick, offsetX, offsetY]);

  return (
    <span
      ref={ref}
      style={
        offsetX || offsetY
          ? { transform: `translate3d(${offsetX}px, ${offsetY}px, 0)` }
          : undefined
      }
      className="flex items-center justify-center will-change-transform"
    >
      {children}
    </span>
  );
};

// Exact 52-cell clockwise outer ring matching the 15x15 Ludo board
const OUTER_RING_COORDS: Array<[number, number]> = [
  // Blue start -> top-left arm (0..4)
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  // Top arm left column up (5..10)
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  // Top arm tip (11..12)
  [0, 7], [0, 8],
  // Top arm right column down - Red start at 13 (13..17)
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  // Right arm top row right (18..23)
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  // Right arm tip (24..25)
  [7, 14], [8, 14],
  // Right arm bottom row left - Green start at 26 (26..30)
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  // Bottom arm right column down (31..36)
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  // Bottom arm tip (37..38)
  [14, 7], [14, 6],
  // Bottom arm left column up - Yellow start at 39 (39..43)
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  // Left arm bottom row left (44..49)
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  // Left arm tip (50..51)
  [7, 0], [6, 0],
];

const START_RING_INDEX: Record<LudoSeatColor, number> = {
  blue: 0,
  red: 13,
  green: 26,
  yellow: 39,
};

const HOME_STRETCH_COORDS: Record<LudoSeatColor, Array<[number, number]>> = {
  blue: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  red: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  green: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  yellow: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

const CENTER_TRIANGLE_COORDS: Record<LudoSeatColor, [number, number]> = {
  blue: [7, 6.22],
  red: [6.22, 7],
  green: [7, 7.78],
  yellow: [7.78, 7],
};

const STAR_CELLS = new Set(['2,6', '6,12', '12,8', '8,2']);

function getPieceBoardCoord(color: LudoSeatColor, step: number): [number, number] | null {
  if (step < 0) return null;
  if (step >= 56) {
    return CENTER_TRIANGLE_COORDS[color] || [7, 7];
  }
  if (step <= 50) {
    const startIdx = START_RING_INDEX[color] ?? 0;
    return OUTER_RING_COORDS[(startIdx + step) % 52];
  }
  const homeIdx = step - 51;
  return HOME_STRETCH_COORDS[color]?.[homeIdx] || null;
}

const waitMs = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const DICE_ROLL_URLS = ['/sounds/ludo_dice_roll_1.mp3', '/sounds/ludo_dice_roll_2.mp3'];

// Sound effects player: real recorded dice roll clips + lightweight Web Audio cues for hops, capture, goal, and victory
function createLudoSfxPlayer() {
  let ctx: AudioContext | null = null;
  let closed = false;
  let diceBuffers: AudioBuffer[] = [];
  let preloadStarted = false;
  let lastDiceIdx = -1;

  const getCtx = () => {
    if (closed || typeof window === 'undefined') return null;
    if (!ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  };

  const preloadDiceBuffers = () => {
    if (closed || preloadStarted || typeof window === 'undefined') return;
    const c = getCtx();
    if (!c) return;
    preloadStarted = true;
    DICE_ROLL_URLS.forEach((url) => {
      fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((arr) => {
          if (!arr || closed || !ctx || ctx.state === 'closed') return null;
          return ctx.decodeAudioData(arr.slice(0));
        })
        .then((buf) => {
          if (buf && !closed) {
            diceBuffers.push(buf);
          }
        })
        .catch(() => {});
    });
  };

  return {
    unlock: () => {
      getCtx();
      preloadDiceBuffers();
    },
    playDiceRoll: () => {
      if (closed) return;
      const c = getCtx();
      if (c && diceBuffers.length > 0) {
        const nextIdx =
          diceBuffers.length > 1
            ? (lastDiceIdx + 1) % diceBuffers.length
            : 0;
        lastDiceIdx = nextIdx;
        const source = c.createBufferSource();
        source.buffer = diceBuffers[nextIdx];
        // Slight playback rate variation so consecutive rolls sound natural
        source.playbackRate.value = 0.96 + Math.random() * 0.08;
        const gain = c.createGain();
        gain.gain.value = 1.0;
        source.connect(gain);
        gain.connect(c.destination);
        source.start(0);
        return;
      }

      // Fallback while AudioBuffers finish decoding on the very first tap
      preloadDiceBuffers();
      if (typeof Audio !== 'undefined') {
        const nextIdx = (lastDiceIdx + 1) % DICE_ROLL_URLS.length;
        lastDiceIdx = nextIdx;
        const el = new Audio(DICE_ROLL_URLS[nextIdx]);
        el.volume = 0.95;
        el.play().catch(() => {});
      }
    },
    playHop: (hopIdx = 0) => {
      const c = getCtx();
      if (!c) return;
      const osc = c.createOscillator();
      const gain = c.createGain();
      const baseFreq = Math.min(920, 440 + hopIdx * 48);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, c.currentTime);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.42, c.currentTime + 0.075);
      gain.gain.setValueAtTime(0.085, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.085);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + 0.09);
    },
    playCapture: () => {
      const c = getCtx();
      if (!c) return;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(280, c.currentTime);
      osc.frequency.exponentialRampToValueAtTime(58, c.currentTime + 0.24);
      gain.gain.setValueAtTime(0.14, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + 0.26);
    },
    playHomeGoal: () => {
      const c = getCtx();
      if (!c) return;
      [587.33, 739.99, 880].forEach((freq, i) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, c.currentTime + i * 0.07);
        gain.gain.setValueAtTime(0.1, c.currentTime + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + i * 0.07 + 0.18);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(c.currentTime + i * 0.07);
        osc.stop(c.currentTime + i * 0.07 + 0.19);
      });
    },
    playWin: () => {
      const c = getCtx();
      if (!c) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, c.currentTime + i * 0.09);
        gain.gain.setValueAtTime(0.11, c.currentTime + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + i * 0.09 + 0.28);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(c.currentTime + i * 0.09);
        osc.stop(c.currentTime + i * 0.09 + 0.29);
      });
    },
    close: () => {
      closed = true;
      diceBuffers = [];
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}

function buildSnapshotFromPlayers(players: RoomGroupGamePlayer[]): Record<number, number[]> {
  const map: Record<number, number[]> = {};
  for (const p of players) {
    map[Number(p.userId)] = [...(p.pieces || [])];
  }
  return map;
}

interface RoomLudoArenaProps {
  game: RoomGroupGameState;
  currentUser: User;
  userBalance: number;
  canManageRoom?: boolean;
  showLoadingSplash?: boolean;
  onMinimize: () => void;
  onDismiss: () => void;
  onOpenRecharge: () => void;
  onEditLobbyConfig: () => void;
  onAction: (
    action: string,
    extra?: {
      pieceIndex?: number;
      magicDiceValue?: number;
      finishedOnly?: boolean;
      expectedGameId?: string;
      reopenSetup?: boolean;
    }
  ) => Promise<void> | void;
  busy?: boolean;
}

const TURN_DURATION_MS = 30000;

/** Isolated thick SVG turn countdown ring + side seconds badge driven by rAF directly on DOM nodes */
const TurnCountdownRing: React.FC<{
  turnStartedAt: number;
  clockOffsetMs?: number;
  numberSide?: 'left' | 'right';
  onExpire?: () => void;
}> = React.memo(({ turnStartedAt, clockOffsetMs = 0, numberSide = 'right', onExpire }) => {
  const circleRef = useRef<SVGCircleElement | null>(null);
  const badgeRef = useRef<HTMLSpanElement | null>(null);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;
  const expiredFiredRef = useRef(false);
  const ringRadius = 20;
  const ringCircumference = 2 * Math.PI * ringRadius;

  useEffect(() => {
    expiredFiredRef.current = false;
    let rafId = 0;
    let lastSecText = '';
    let lastColor = '';
    let lastUpdateAt = 0;
    let lastOffset = -1;

    const tick = (now: number) => {
      if (typeof document !== 'undefined' && document.hidden) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      if (lastUpdateAt !== 0 && now - lastUpdateAt < 66) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      lastUpdateAt = now;

      const effectiveNow = Date.now() + clockOffsetMs;
      const elapsed = Math.max(0, effectiveNow - turnStartedAt);
      const remainingMs = Math.max(0, TURN_DURATION_MS - elapsed);
      const frac = Math.max(0, Math.min(1, remainingMs / TURN_DURATION_MS));
      const color = frac > 0.5 ? '#4ADE80' : frac > 0.25 ? '#FACC15' : '#EF4444';

      const el = circleRef.current;
      if (el) {
        const offset = ringCircumference * (1 - frac);
        if (Math.abs(offset - lastOffset) >= 0.15 || remainingMs <= 0) {
          lastOffset = offset;
          el.setAttribute('stroke-dashoffset', String(offset));
        }
        if (color !== lastColor) {
          el.setAttribute('stroke', color);
        }
      }

      const badge = badgeRef.current;
      if (badge) {
        const sec = Math.max(0, Math.min(30, Math.ceil(remainingMs / 1000)));
        const secText = String(sec);
        if (secText !== lastSecText) {
          lastSecText = secText;
          badge.textContent = secText;
          badge.style.color = sec <= 7 ? '#FCA5A5' : '#FFFFFF';
        }
        if (color !== lastColor) {
          badge.style.borderColor = color;
        }
      }

      if (remainingMs <= 0 && !expiredFiredRef.current) {
        expiredFiredRef.current = true;
        onExpireRef.current?.();
      }

      lastColor = color;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [turnStartedAt, clockOffsetMs, ringCircumference]);

  return (
    <>
      <svg
        viewBox="0 0 48 48"
        className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none z-10 drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]"
        aria-hidden="true"
      >
        <circle
          cx="24"
          cy="24"
          r={ringRadius}
          fill="none"
          stroke="rgba(15,23,42,0.62)"
          strokeWidth="5.5"
        />
        <circle
          ref={circleRef}
          cx="24"
          cy="24"
          r={ringRadius}
          fill="none"
          stroke="#4ADE80"
          strokeWidth="4.8"
          strokeLinecap="round"
          strokeDasharray={ringCircumference}
          strokeDashoffset={0}
        />
      </svg>
      <span
        ref={badgeRef}
        className={`absolute bottom-0 ${
          numberSide === 'left' ? '-left-2.5' : '-right-2.5'
        } z-20 min-w-[20px] h-[15px] px-1 rounded-full bg-slate-950/95 border-[1.5px] border-[#4ADE80] text-white text-[9.5px] font-black tabular-nums leading-none flex items-center justify-center shadow-[0_2px_6px_rgba(0,0,0,0.65)] pointer-events-none`}
      >
        30
      </span>
    </>
  );
});

export const RoomLudoArena: React.FC<RoomLudoArenaProps> = ({
  game,
  currentUser,
  userBalance,
  canManageRoom = false,
  showLoadingSplash = false,
  onMinimize,
  onDismiss,
  onOpenRecharge,
  onEditLobbyConfig,
  onAction,
  busy = false,
}) => {
  const { dir } = useAppI18n();
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showCloseMenu, setShowCloseMenu] = useState(false);
  const [showMagicPicker, setShowMagicPicker] = useState(false);
  const [pendingRollUserId, setPendingRollUserId] = useState<number | null>(null);
  const [pendingMovePiece, setPendingMovePiece] = useState<number | null>(null);
  const [loadProgress, setLoadProgress] = useState(showLoadingSplash ? 85 : 100);
  const [countdownSec, setCountdownSec] = useState<number>(12);
  const [isTurnExpired, setIsTurnExpired] = useState(false);

  const lastServerNowRef = useRef<number>(0);
  const serverClockOffsetRef = useRef<number>(0);
  if (
    typeof game.serverNow === 'number' &&
    game.serverNow > 0 &&
    game.serverNow !== lastServerNowRef.current
  ) {
    lastServerNowRef.current = game.serverNow;
    serverClockOffsetRef.current = game.serverNow - Date.now();
  }

  // Step-by-step animation states
  const [visualPiecesByUser, setVisualPiecesByUser] = useState<Record<number, number[]>>(() =>
    buildSnapshotFromPlayers(game.players)
  );
  const [isAnimatingSequence, setIsAnimatingSequence] = useState(false);
  const [animatingRollPlayerId, setAnimatingRollPlayerId] = useState<number | null>(null);
  const [animatingActorId, setAnimatingActorId] = useState<number | null>(null);
  const [animatingDiceValue, setAnimatingDiceValue] = useState<number | null>(null);
  const [hoppingTokenKey, setHoppingTokenKey] = useState<string | null>(null);
  const [isDeployingHop, setIsDeployingHop] = useState(false);
  const [hopTick, setHopTick] = useState<number>(0);
  const [landingRippleCoord, setLandingRippleCoord] = useState<[number, number] | null>(null);
  const [captureBurstCoord, setCaptureBurstCoord] = useState<[number, number] | null>(null);
  const [homeBurstColor, setHomeBurstColor] = useState<LudoSeatColor | null>(null);
  const [boardShake, setBoardShake] = useState(false);
  const [floatingNotice, setFloatingNotice] = useState<{
    playerId: number;
    text: string;
  } | null>(null);

  const sfxRef = useRef<ReturnType<typeof createLudoSfxPlayer> | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const lastProcessedSeqRef = useRef<number>(game.lastEvent?.seq || 0);
  const queuedMaxSeqRef = useRef<number>(game.lastEvent?.seq || 0);
  const eventQueueRef = useRef<LudoLastEvent[]>([]);
  const isWorkerRunningRef = useRef<boolean>(false);
  const animRunIdRef = useRef<number>(0);
  const prevStatusRef = useRef<string>(game.status);
  const prevGameIdRef = useRef<string>(game.id);
  const hasPlayedWinRef = useRef<boolean>(game.status === 'finished');
  const latestPlayersRef = useRef<RoomGroupGamePlayer[]>(game.players);
  latestPlayersRef.current = game.players;
  const visualPiecesRef = useRef<Record<number, number[]>>(visualPiecesByUser);
  visualPiecesRef.current = visualPiecesByUser;

  useEffect(() => {
    if (!sfxRef.current) {
      sfxRef.current = createLudoSfxPlayer();
    }
    return () => {
      animRunIdRef.current += 1;
      isWorkerRunningRef.current = false;
      eventQueueRef.current = [];
      queuedMaxSeqRef.current = lastProcessedSeqRef.current;
      sfxRef.current?.close();
      sfxRef.current = null;
    };
  }, []);

  // Optional 85% -> 100% smooth loading bar when entering Ludo
  useEffect(() => {
    if (!showLoadingSplash) {
      setLoadProgress(100);
      return;
    }
    setLoadProgress(85);
    const t1 = setTimeout(() => setLoadProgress(95), 220);
    const t2 = setTimeout(() => setLoadProgress(100), 520);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [showLoadingSplash, game.id]);

  // Countdown tick in lobby
  useEffect(() => {
    if (game.status !== 'lobby' || !game.countdownEndsAt) return;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((game.countdownEndsAt! - Date.now()) / 1000));
      setCountdownSec(rem);
    };
    tick();
    const id = setInterval(tick, 400);
    return () => clearInterval(id);
  }, [game.status, game.countdownEndsAt]);

  useEffect(() => {
    setIsTurnExpired(false);
  }, [game.turnIndex, game.turnPhase, game.turnStartedAt, game.status, game.lastEvent?.seq]);

  const activeTurnStartedAt = game.turnStartedAt || game.updatedAt || Date.now();

  // Win sound cue — wait until final hop/goal animation finishes before playing
  useEffect(() => {
    if (game.status !== 'finished') {
      hasPlayedWinRef.current = false;
      return;
    }
    if (!isAnimatingSequence && !hasPlayedWinRef.current) {
      hasPlayedWinRef.current = true;
      if (soundEnabledRef.current) sfxRef.current?.playWin();
    }
  }, [game.status, isAnimatingSequence]);

  // Reset visual pieces & sequence queue on game ID change, lobby return, or rematch reset (finished -> playing)
  useEffect(() => {
    const evSeq = game.lastEvent?.seq || 0;
    const isRematchOrReset =
      prevGameIdRef.current !== game.id ||
      game.status === 'lobby' ||
      evSeq < lastProcessedSeqRef.current ||
      (prevStatusRef.current === 'finished' && game.status === 'playing');

    if (isRematchOrReset) {
      prevGameIdRef.current = game.id;
      animRunIdRef.current += 1;
      isWorkerRunningRef.current = false;
      eventQueueRef.current = [];
      lastProcessedSeqRef.current = evSeq;
      queuedMaxSeqRef.current = evSeq;
      setIsAnimatingSequence(false);
      setPendingRollUserId(null);
      setPendingMovePiece(null);
      setAnimatingRollPlayerId(null);
      setAnimatingActorId(null);
      setAnimatingDiceValue(null);
      setHoppingTokenKey(null);
      setIsDeployingHop(false);
      setLandingRippleCoord(null);
      setCaptureBurstCoord(null);
      setHomeBurstColor(null);
      setBoardShake(false);
      setFloatingNotice(null);
      setShowCloseMenu(false);
      const snap = buildSnapshotFromPlayers(game.players);
      visualPiecesRef.current = snap;
      setVisualPiecesByUser(snap);
    }
    prevStatusRef.current = game.status;
  }, [game.id, game.status, game.lastEvent?.seq, game.players]);

  // Keep visual pieces synced when idle (no queued or active animation)
  useEffect(() => {
    const evSeq = game.lastEvent?.seq || 0;
    if (
      !isAnimatingSequence &&
      !isWorkerRunningRef.current &&
      eventQueueRef.current.length === 0 &&
      (!game.lastEvent || evSeq === lastProcessedSeqRef.current)
    ) {
      const snap = buildSnapshotFromPlayers(game.players);
      visualPiecesRef.current = snap;
      setVisualPiecesByUser(snap);
    }
  }, [game.players, isAnimatingSequence, game.lastEvent]);

  // Ordered FIFO animation queue: guarantees every opponent roll & move plays visibly in sequence
  useEffect(() => {
    const candidates: LudoLastEvent[] = [];
    if (Array.isArray(game.recentEvents) && game.recentEvents.length > 0) {
      for (const item of game.recentEvents) {
        if (item && item.seq > queuedMaxSeqRef.current) {
          candidates.push(item);
        }
      }
    }
    if (game.lastEvent && game.lastEvent.seq > queuedMaxSeqRef.current) {
      if (!candidates.some((c) => c.seq === game.lastEvent!.seq)) {
        candidates.push(game.lastEvent);
      }
    }
    if (candidates.length === 0) return;

    candidates.sort((a, b) => a.seq - b.seq);
    for (const item of candidates) {
      eventQueueRef.current.push(item);
      if (item.seq > queuedMaxSeqRef.current) {
        queuedMaxSeqRef.current = item.seq;
      }
    }

    if (isWorkerRunningRef.current) return;
    isWorkerRunningRef.current = true;

    const runId = animRunIdRef.current;
    const isCancelled = () => animRunIdRef.current !== runId;

    const processQueue = async () => {
      setIsAnimatingSequence(true);

      try {
        while (eventQueueRef.current.length > 0) {
          if (isCancelled()) return;
          const ev = eventQueueRef.current.shift()!;
          lastProcessedSeqRef.current = ev.seq;

          setPendingRollUserId(null);
          setPendingMovePiece(null);
          setAnimatingRollPlayerId(null);
          setHoppingTokenKey(null);
          setIsDeployingHop(false);
          setLandingRippleCoord(null);
          setCaptureBurstCoord(null);
          setHomeBurstColor(null);
          setBoardShake(false);
          setFloatingNotice(null);
          setAnimatingActorId(ev.playerId);
          setAnimatingDiceValue(ev.dice);

          // Prepare exact pre-event piece positions for this event
          if (
            (ev.type === 'move' || ev.type === 'auto_move') &&
            typeof ev.pieceIndex === 'number' &&
            typeof ev.fromStep === 'number'
          ) {
            const baseSnap = buildSnapshotFromPlayers(latestPlayersRef.current);
            const merged: Record<number, number[]> = {};
            for (const uidStr of Object.keys(baseSnap)) {
              const uid = Number(uidStr);
              merged[uid] = [...(visualPiecesRef.current[uid] || baseSnap[uid] || [])];
            }
            const actorPieces = [...(merged[ev.playerId] || [])];
            actorPieces[ev.pieceIndex] = ev.fromStep;
            merged[ev.playerId] = actorPieces;

            if (ev.captured && ev.captured.length > 0) {
              for (const cap of ev.captured) {
                const capPieces = [...(merged[cap.userId] || [])];
                capPieces[cap.pieceIndex] = cap.fromStep;
                merged[cap.userId] = capPieces;
              }
            }
            visualPiecesRef.current = merged;
            setVisualPiecesByUser(merged);
          }

          // Phase 1: Full 3D die tumble (plays completely for every player & opponent without interruption)
          if (
            ev.type === 'roll' ||
            ev.type === 'auto_move' ||
            ev.type === 'no_move' ||
            ev.type === 'three_sixes'
          ) {
            setAnimatingRollPlayerId(ev.playerId);
            if (soundEnabledRef.current) {
              sfxRef.current?.playDiceRoll();
            }
            await waitMs(720);
            if (isCancelled()) return;
            setAnimatingRollPlayerId(null);
            await waitMs(200);
            if (isCancelled()) return;

            if (ev.type === 'three_sixes') {
              setFloatingNotice({ playerId: ev.playerId, text: '3×6 ضاع الدور!' });
              await waitMs(620);
              if (isCancelled()) return;
            } else if (ev.type === 'no_move') {
              setFloatingNotice({ playerId: ev.playerId, text: 'لا توجد حركة' });
              await waitMs(420);
              if (isCancelled()) return;
            } else if (ev.dice === 6) {
              setFloatingNotice({ playerId: ev.playerId, text: '6! 🎉' });
            }
          }

          // Phase 2: Smooth step-by-step piece hopping
          if (
            (ev.type === 'move' || ev.type === 'auto_move') &&
            typeof ev.pieceIndex === 'number' &&
            typeof ev.fromStep === 'number' &&
            typeof ev.toStep === 'number'
          ) {
            const steps: number[] = [];
            if (ev.fromStep === -1) {
              steps.push(0);
            } else {
              for (let s = ev.fromStep + 1; s <= ev.toStep; s++) {
                steps.push(s);
              }
            }

            const tokenKey = `${ev.playerId}-${ev.pieceIndex}`;
            const deployingFromBase = ev.fromStep === -1;
            setIsDeployingHop(deployingFromBase);
            for (let i = 0; i < steps.length; i++) {
              if (isCancelled()) return;
              const nextStep = steps[i];
              setHoppingTokenKey(tokenKey);
              setHopTick((t) => t + 1);
              if (i === steps.length - 1) {
                const stepCoord = getPieceBoardCoord(ev.seatColor, nextStep);
                if (stepCoord) setLandingRippleCoord(stepCoord);
              }
              setVisualPiecesByUser((prev) => {
                const next = { ...prev };
                const arr = [...(next[ev.playerId] || [])];
                arr[ev.pieceIndex!] = nextStep;
                next[ev.playerId] = arr;
                visualPiecesRef.current = next;
                return next;
              });
              if (soundEnabledRef.current) sfxRef.current?.playHop(i);
              await waitMs(deployingFromBase ? 300 : 210);
            }
            if (isCancelled()) return;
            setHoppingTokenKey(null);
            setIsDeployingHop(false);
            setLandingRippleCoord(null);

            // Phase 3a: Capture collision burst & fly-back to base
            if (ev.captured && ev.captured.length > 0) {
              const hitCoord = getPieceBoardCoord(ev.seatColor, ev.toStep);
              if (hitCoord) setCaptureBurstCoord(hitCoord);
              setBoardShake(true);
              setFloatingNotice({ playerId: ev.playerId, text: 'أكل قطعة! 💥' });
              if (soundEnabledRef.current) sfxRef.current?.playCapture();
              await waitMs(210);
              if (isCancelled()) return;

              setVisualPiecesByUser((prev) => {
                const next = { ...prev };
                for (const cap of ev.captured || []) {
                  const arr = [...(next[cap.userId] || [])];
                  arr[cap.pieceIndex] = -1;
                  next[cap.userId] = arr;
                }
                visualPiecesRef.current = next;
                return next;
              });
              await waitMs(260);
              if (isCancelled()) return;
              setCaptureBurstCoord(null);
              setBoardShake(false);
            } else if (ev.reachedHome) {
              setHomeBurstColor(ev.seatColor);
              setFloatingNotice({ playerId: ev.playerId, text: 'وصل للهدف! 🎯' });
              if (soundEnabledRef.current) sfxRef.current?.playHomeGoal();
              await waitMs(300);
              if (isCancelled()) return;
              setHomeBurstColor(null);
            }
          }
        }
      } finally {
        if (!isCancelled()) {
          isWorkerRunningRef.current = false;
          setFloatingNotice(null);
          setAnimatingActorId(null);
          setAnimatingDiceValue(null);
          setIsAnimatingSequence(false);
          const finalSnap = buildSnapshotFromPlayers(latestPlayersRef.current);
          visualPiecesRef.current = finalSnap;
          setVisualPiecesByUser(finalSnap);
        }
      }
    };

    processQueue();
  }, [game.lastEvent?.seq, game.recentEvents]);

  const isHost = Number(game.hostId) === Number(currentUser.id);
  const canCloseTableForAll = isHost || Boolean(canManageRoom);
  const myPlayer = game.players.find((p) => Number(p.userId) === Number(currentUser.id));
  const isJoined = Boolean(myPlayer);
  const humanPlayersCount = game.players.filter((p) => !p.isBot).length;
  const cfg = game.ludoConfig || {
    mode: 'quick' as const,
    pieceCount: 2 as const,
    magicEnabled: false,
    betCoins: 0,
    autoMatchPlayers: true,
  };
  const currentTurnPlayer =
    game.players.length > 0 ? game.players[game.turnIndex % game.players.length] : null;
  const isMyTurn = Boolean(
    game.status === 'playing' &&
      !isAnimatingSequence &&
      !isTurnExpired &&
      currentTurnPlayer &&
      Number(currentTurnPlayer.userId) === Number(currentUser.id) &&
      !currentTurnPlayer.autoPlay
  );
  const turnPhase = game.turnPhase || 'roll';
  const movablePieces = useMemo(() => game.movablePieces || [], [game.movablePieces]);

  const handleResumeManual = async () => {
    if (busy || !myPlayer?.autoPlay) return;
    setIsTurnExpired(false);
    try {
      await onAction('resume_manual');
    } catch {}
  };

  // Close magic picker when turn changes
  useEffect(() => {
    if (!isMyTurn || turnPhase !== 'roll') {
      setShowMagicPicker(false);
    }
  }, [isMyTurn, turnPhase]);

  const handleCloseRequest = async () => {
    if (busy) return;
    if (game.status === 'lobby') {
      if (canCloseTableForAll) {
        await onAction('close');
      } else if (isJoined) {
        await onAction('leave');
        onDismiss();
      } else {
        onDismiss();
      }
      return;
    }
    if (game.status === 'finished') {
      await onAction('close', { finishedOnly: true, expectedGameId: game.id });
      onDismiss();
      return;
    }
    // Active match ('playing')
    if (!canCloseTableForAll && !isJoined) {
      onDismiss();
      return;
    }
    if (canCloseTableForAll && humanPlayersCount <= 1) {
      await onAction('close');
      return;
    }
    setShowCloseMenu(true);
  };

  const handleRollClick = async (magicNum?: number) => {
    if (!isMyTurn || turnPhase !== 'roll' || busy || isAnimatingSequence || pendingRollUserId !== null) return;
    if (soundEnabledRef.current) {
      sfxRef.current?.unlock();
    }
    const uid = Number(currentUser.id);
    setShowMagicPicker(false);
    setPendingRollUserId(uid);
    const safetyClear = setTimeout(() => {
      setPendingRollUserId((prev) => (prev === uid ? null : prev));
    }, 2200);
    try {
      if (magicNum) {
        await onAction('magic_roll', { magicDiceValue: magicNum });
      } else {
        await onAction('roll');
      }
    } catch {
      clearTimeout(safetyClear);
      setPendingRollUserId((prev) => (prev === uid ? null : prev));
    }
  };

  const handlePieceMoveClick = async (pieceIdx: number) => {
    if (
      !isMyTurn ||
      turnPhase !== 'move' ||
      busy ||
      isAnimatingSequence ||
      pendingMovePiece !== null ||
      !movablePieces.includes(pieceIdx)
    ) {
      return;
    }
    setPendingMovePiece(pieceIdx);
    const safetyClear = setTimeout(() => {
      setPendingMovePiece((prev) => (prev === pieceIdx ? null : prev));
    }, 2000);
    try {
      await onAction('move_piece', { pieceIndex: pieceIdx });
    } catch {
      clearTimeout(safetyClear);
      setPendingMovePiece((prev) => (prev === pieceIdx ? null : prev));
    }
  };

  // Map players to the 4 board corners: top-left=blue, top-right=red, bottom-right=green, bottom-left=yellow
  const playerByColor = useMemo(() => {
    const map: Partial<Record<LudoSeatColor, RoomGroupGamePlayer>> = {};
    for (const p of game.players) {
      const c = (p.seatColor || 'yellow') as LudoSeatColor;
      map[c] = p;
    }
    return map;
  }, [game.players]);

  // Compute rendered tokens on the board (steps >= 0, including center goal 56) grouped by cell & color
  const boardTokenEntries = useMemo(() => {
    if (game.status !== 'playing' && game.status !== 'finished') return [];

    type RawToken = {
      userId: number;
      color: LudoSeatColor;
      pieceIdx: number;
      step: number;
      coord: [number, number];
      cellKey: string;
      isMovable: boolean;
      isHopping: boolean;
    };

    const byCell = new Map<string, RawToken[]>();
    const hoppingTokens: RawToken[] = [];

    for (const p of game.players) {
      const uid = Number(p.userId);
      const color = (p.seatColor || 'yellow') as LudoSeatColor;
      const pieces = visualPiecesByUser[uid] || p.pieces || [];
      const isTurnOwner =
        currentTurnPlayer && Number(currentTurnPlayer.userId) === uid;

      pieces.forEach((step, idx) => {
        if (step < 0) return;
        const coord = getPieceBoardCoord(color, step);
        if (!coord) return;
        const cellKey = step >= 56 ? `goal-${color}` : `${coord[0]},${coord[1]}`;
        const raw: RawToken = {
          userId: uid,
          color,
          pieceIdx: idx,
          step,
          coord,
          cellKey,
          isMovable: Boolean(
            isMyTurn &&
              isTurnOwner &&
              turnPhase === 'move' &&
              pendingMovePiece === null &&
              movablePieces.includes(idx)
          ),
          isHopping: hoppingTokenKey === `${uid}-${idx}`,
        };
        if (raw.isHopping) {
          hoppingTokens.push(raw);
          return;
        }
        const list = byCell.get(cellKey) || [];
        list.push(raw);
        byCell.set(cellKey, list);
      });
    }

    const rendered: Array<{
      renderKey: string;
      coord: [number, number];
      offsetX: number;
      offsetY: number;
      color: LudoSeatColor;
      stackCount: number;
      locked: boolean;
      size: number;
      isMovable: boolean;
      isHopping: boolean;
      isTopOfStack: boolean;
      movablePieceIdx: number | null;
      isGoal: boolean;
    }> = [];

    const MULTI_OFFSETS: Array<[number, number]> = [
      [-4.2, -4.2],
      [4.2, -4.2],
      [-4.2, 4.2],
      [4.2, 4.2],
    ];

    for (const [cellKey, tokens] of byCell.entries()) {
      const isGoal = cellKey.startsWith('goal-');
      const byColor = new Map<LudoSeatColor, RawToken[]>();
      for (const t of tokens) {
        const arr = byColor.get(t.color) || [];
        arr.push(t);
        byColor.set(t.color, arr);
      }

      const colorGroups = Array.from(byColor.values());
      const multi = colorGroups.length > 1;

      colorGroups.forEach((group, gIdx) => {
        const sortedGroup = [...group].sort((a, b) => {
          const scoreA = a.isMovable ? 1 : 0;
          const scoreB = b.isMovable ? 1 : 0;
          return scoreA - scoreB || a.pieceIdx - b.pieceIdx;
        });

        const [baseOx, baseOy] = multi ? MULTI_OFFSETS[gIdx % 4] : [0, 0];
        const movableItem = sortedGroup.find((t) => t.isMovable);

        sortedGroup.forEach((tok, sIdx) => {
          const isTopOfStack = sIdx === sortedGroup.length - 1;
          const stackOx = sortedGroup.length > 1 ? (sIdx - (sortedGroup.length - 1)) * 1.1 : 0;
          const stackOy = sortedGroup.length > 1 ? -(sIdx - (sortedGroup.length - 1)) * 1.1 : 0;
          const isTrackShield =
            !isGoal && tok.step >= 0 && tok.step <= 50 && sortedGroup.length >= 2;

          rendered.push({
            renderKey: `${tok.userId}-${tok.pieceIdx}`,
            coord: tok.coord,
            offsetX: baseOx + stackOx,
            offsetY: baseOy + stackOy,
            color: tok.color,
            stackCount: isTopOfStack ? sortedGroup.length : 1,
            locked: isTopOfStack && isTrackShield,
            size: isGoal ? 13 : multi ? 14 : 18,
            isMovable: isTopOfStack ? Boolean(movableItem) : tok.isMovable,
            isHopping: false,
            isTopOfStack,
            movablePieceIdx:
              isTopOfStack && movableItem
                ? movableItem.pieceIdx
                : tok.isMovable
                ? tok.pieceIdx
                : null,
            isGoal,
          });
        });
      });
    }

    for (const tok of hoppingTokens) {
      rendered.push({
        renderKey: `${tok.userId}-${tok.pieceIdx}`,
        coord: tok.coord,
        offsetX: 0,
        offsetY: 0,
        color: tok.color,
        stackCount: 1,
        locked: false,
        size: tok.step >= 56 ? 13 : 18,
        isMovable: false,
        isHopping: true,
        isTopOfStack: true,
        movablePieceIdx: null,
        isGoal: tok.step >= 56,
      });
    }

    rendered.sort((a, b) => (a.renderKey < b.renderKey ? -1 : a.renderKey > b.renderKey ? 1 : 0));
    return rendered;
  }, [
    game.players,
    game.status,
    visualPiecesByUser,
    currentTurnPlayer,
    isMyTurn,
    turnPhase,
    pendingMovePiece,
    movablePieces,
    hoppingTokenKey,
  ]);

  // Reachable destination target previews when picking which token to move
  const destinationPreviews = useMemo(() => {
    if (
      !isMyTurn ||
      turnPhase !== 'move' ||
      isAnimatingSequence ||
      pendingMovePiece !== null ||
      !game.lastDice ||
      !currentTurnPlayer
    ) {
      return [];
    }
    const uid = Number(currentTurnPlayer.userId);
    const color = (currentTurnPlayer.seatColor || 'yellow') as LudoSeatColor;
    const pieces = visualPiecesByUser[uid] || currentTurnPlayer.pieces || [];
    const dice = Number(game.lastDice);
    const seen = new Set<string>();
    const out: Array<{ key: string; coord: [number, number]; isGoal: boolean; ringColor: string }> = [];
    const colorRing: Record<LudoSeatColor, string> = {
      blue: '#3B82F6',
      red: '#EF4444',
      green: '#22C55E',
      yellow: '#EAB308',
    };

    for (const pIdx of movablePieces) {
      const cur = pieces[pIdx];
      if (typeof cur !== 'number') continue;
      const destStep = cur === -1 ? 0 : cur + dice;
      if (destStep > 56) continue;
      if (destStep === 56) {
        if (!seen.has('goal')) {
          seen.add('goal');
          out.push({ key: 'goal', coord: [7, 7], isGoal: true, ringColor: '#F59E0B' });
        }
        continue;
      }
      const coord = getPieceBoardCoord(color, destStep);
      if (coord) {
        const k = `${coord[0]},${coord[1]}`;
        if (!seen.has(k)) {
          seen.add(k);
          out.push({ key: k, coord, isGoal: false, ringColor: colorRing[color] });
        }
      }
    }
    return out;
  }, [
    isMyTurn,
    turnPhase,
    isAnimatingSequence,
    pendingMovePiece,
    game.lastDice,
    currentTurnPlayer,
    visualPiecesByUser,
    movablePieces,
  ]);

  const renderCornerCard = (color: LudoSeatColor) => {
    const player = playerByColor[color];
    const uid = player ? Number(player.userId) : -1;
    const isServerTurn = Boolean(
      game.status === 'playing' &&
        player &&
        currentTurnPlayer &&
        uid === Number(currentTurnPlayer.userId)
    );
    const isVisualTurn = Boolean(
      game.status === 'playing' &&
        player &&
        (animatingActorId !== null ? animatingActorId === uid : isServerTurn)
    );
    const isRollingThisCard = Boolean(player && animatingRollPlayerId === uid);
    const isSelfCard = Boolean(player && uid === Number(currentUser.id));
    const pieceCount = cfg.pieceCount === 4 ? 4 : 2;
    const visualPieces =
      (player && visualPiecesByUser[uid]) ||
      player?.pieces ||
      Array.from({ length: pieceCount }, () => -1);

    const bgMap: Record<LudoSeatColor, string> = {
      blue: 'bg-gradient-to-br from-[#4D88FF] via-[#356EE8] to-[#234FC2]',
      red: 'bg-gradient-to-br from-[#F25C58] via-[#DC3E39] to-[#A8221D]',
      green: 'bg-gradient-to-br from-[#65C466] via-[#3AA247] to-[#23752F]',
      yellow: 'bg-gradient-to-br from-[#F6C844] via-[#DFA522] to-[#AC750E]',
    };
    const darkSlotMap: Record<LudoSeatColor, string> = {
      blue: 'bg-[#173996]/65 border border-[#8BB4FF]/30 shadow-[inset_0_2px_4px_rgba(0,0,0,0.35)]',
      red: 'bg-[#7A1815]/65 border border-[#FCA5A5]/30 shadow-[inset_0_2px_4px_rgba(0,0,0,0.35)]',
      green: 'bg-[#175421]/65 border border-[#86EFAC]/30 shadow-[inset_0_2px_4px_rgba(0,0,0,0.35)]',
      yellow: 'bg-[#784F07]/65 border border-[#FEF08A]/30 shadow-[inset_0_2px_4px_rgba(0,0,0,0.35)]',
    };

    const isBottom = color === 'yellow' || color === 'green';
    const isRight = color === 'red' || color === 'green';

    if (!player) {
      return (
        <div
          className={`w-full h-full ${bgMap[color]} rounded-[9px] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-2px_4px_rgba(0,0,0,0.2)] border border-black/15 flex items-center justify-center`}
        >
          <div className="w-8 h-8 rounded-full border border-white/20 bg-black/10" />
        </div>
      );
    }

    const showNoticeHere = floatingNotice && floatingNotice.playerId === uid;

    const avatarEl = (
      <div className="relative flex flex-col items-center shrink-0">
        {player.name && (
          <span className="max-w-[46px] truncate text-[8.5px] font-black text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.65)] mb-0.5 leading-none">
            {player.name}
          </span>
        )}
        <div className="relative w-[46px] h-[46px] flex items-center justify-center">
          {isVisualTurn && (
            <TurnCountdownRing
              turnStartedAt={activeTurnStartedAt}
              clockOffsetMs={serverClockOffsetRef.current}
              numberSide={isRight ? 'left' : 'right'}
              onExpire={() => {
                if (isServerTurn && isSelfCard) {
                  setIsTurnExpired(true);
                }
              }}
            />
          )}

          <div
            className={`w-8 h-8 rounded-full overflow-hidden bg-black/30 transition-transform duration-150 ${
              isVisualTurn
                ? 'border-[1.5px] border-white/95 shadow-sm'
                : 'border-[2px] border-white/90'
            }`}
          >
            {player.avatar ? (
              <img
                src={player.avatar}
                alt={player.name}
                referrerPolicy="no-referrer"
                decoding="async"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white font-black text-xs">
                {player.name?.slice(0, 1) || '👤'}
              </div>
            )}
          </div>

          {player.autoPlay && !player.isBot && (
            <span
              className={`absolute ${
                isVisualTurn ? '-bottom-3' : '-bottom-1'
              } z-20 px-1.5 py-[1px] rounded-full bg-slate-950/90 border border-amber-300/80 text-amber-300 text-[7.5px] font-black leading-tight whitespace-nowrap shadow pointer-events-none`}
            >
              🤖 تلقائي
            </span>
          )}
        </div>

        {/* Floating action notice bubble (6!, Capture!, 3x6) */}
        <AnimatePresence>
          {showNoticeHere && (
            <motion.div
              initial={{ opacity: 0, y: 4, scale: 0.8 }}
              animate={{ opacity: 1, y: -4, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.85 }}
              className="absolute -bottom-3 z-40 px-1.5 py-0.5 rounded-full bg-slate-900/95 border border-[#FFF066] text-[#FFF066] text-[8.5px] font-black whitespace-nowrap shadow-lg pointer-events-none"
            >
              {floatingNotice!.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );

    const canClickRoll = Boolean(
      isSelfCard &&
        isServerTurn &&
        turnPhase === 'roll' &&
        !busy &&
        !isAnimatingSequence &&
        pendingRollUserId === null
    );
    const showMagicBtn = Boolean(
      canClickRoll && cfg.magicEnabled && (player.magicCharges || 0) > 0
    );

    const diceValueToShow = isVisualTurn
      ? animatingActorId === uid && animatingDiceValue
        ? animatingDiceValue
        : turnPhase === 'move'
        ? game.lastDice
        : player.lastRoll || 5
      : player.lastRoll;

    const diceBoxEl = (
      <div className="relative flex flex-col items-center gap-0.5 shrink-0">
        <button
          type="button"
          disabled={!canClickRoll}
          onClick={() => handleRollClick()}
          className={`relative w-[50px] h-[50px] sm:w-[52px] sm:h-[52px] rounded-[14px] bg-black/30 border shadow-[inset_0_2px_5px_rgba(0,0,0,0.45)] flex items-center justify-center transition-transform duration-150 overflow-visible ${
            canClickRoll
              ? 'border-[#FFF066] ring-[2px] ring-[#FFF066]/90 shadow-[0_0_16px_rgba(255,240,102,0.9),inset_0_2px_5px_rgba(0,0,0,0.45)] scale-105 cursor-pointer active:scale-90'
              : 'border-white/25 cursor-default'
          }`}
          title={canClickRoll ? 'اضغط لرمي النرد' : undefined}
        >
          {canClickRoll && (
            <motion.span
              animate={{ scale: [1, 1.2, 1], opacity: [0.65, 0, 0.65] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -inset-1 rounded-[16px] border-2 border-[#FFF066] pointer-events-none"
            />
          )}
          {isVisualTurn || isRollingThisCard ? (
            <SmoothLudoDie
              value={diceValueToShow || 5}
              size={36}
              color={color}
              rolling={isRollingThisCard}
              resultLocked={true}
            />
          ) : player.lastRoll ? (
            <CeramicDieFace value={player.lastRoll} size={48} dimmed />
          ) : (
            <Crown size={20} className="text-white/75 fill-white/40" />
          )}
        </button>

        {showMagicBtn && (
          <button
            type="button"
            onClick={() => setShowMagicPicker((v) => !v)}
            className="px-1.5 py-0.5 rounded-full bg-amber-300 text-[#78350F] text-[7.5px] font-black shadow flex items-center gap-0.5 cursor-pointer active:scale-95 leading-none"
          >
            <LudoGoldDieIcon className="w-2.5 h-2.5" />
            <span>سحر ({player.magicCharges})</span>
          </button>
        )}
      </div>
    );

    const tokenSlotsEl = (
      <div className="flex items-center justify-center gap-1 w-full py-0.5 px-1 rounded-full bg-black/18 shadow-[inset_0_1px_3px_rgba(0,0,0,0.28)]">
        {[0, 1, 2, 3].map((slotIdx) => {
          const isSlotInGame = slotIdx < pieceCount;
          const pieceStep = isSlotInGame ? visualPieces[slotIdx] : undefined;
          const isInBase = isSlotInGame && pieceStep === -1;
          const canDeployFromBase = Boolean(
            isSelfCard &&
              isServerTurn &&
              !isAnimatingSequence &&
              turnPhase === 'move' &&
              pendingMovePiece === null &&
              isInBase &&
              movablePieces.includes(slotIdx)
          );

          return (
            <button
              key={slotIdx}
              type="button"
              disabled={!canDeployFromBase || busy}
              onClick={() => canDeployFromBase && handlePieceMoveClick(slotIdx)}
              className={`w-[21px] h-[21px] rounded-full flex items-center justify-center ${darkSlotMap[color]} ${
                canDeployFromBase
                  ? 'cursor-pointer ring-2 ring-[#FFF066] shadow-[0_0_10px_rgba(255,240,102,0.85)]'
                  : 'cursor-default'
              }`}
            >
              {isInBase && (
                <LudoAirplaneToken color={color} size={18} highlight={canDeployFromBase} />
              )}
            </button>
          );
        })}
      </div>
    );

    const isSelfAutoPilot = Boolean(isSelfCard && player.autoPlay && game.status === 'playing');

    return (
      <div
        onClick={isSelfAutoPilot ? handleResumeManual : undefined}
        className={`w-full h-full ${bgMap[color]} rounded-[9px] p-1.5 flex flex-col justify-between shadow-[inset_0_1px_0_rgba(255,255,255,0.34),inset_0_-2px_5px_rgba(0,0,0,0.2)] border border-black/15 relative overflow-visible ${
          isSelfAutoPilot ? 'cursor-pointer ring-2 ring-[#FFF066]' : ''
        }`}
      >
        {isSelfAutoPilot && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleResumeManual();
            }}
            className="absolute inset-0 z-30 rounded-[9px] bg-slate-950/76 flex flex-col items-center justify-center gap-1 text-white cursor-pointer active:scale-95 transition-transform"
          >
            <span className="px-2 py-0.5 rounded-full bg-[#FFF066] text-[#78350F] text-[9.5px] font-black shadow">
              تلقائي 🤖
            </span>
            <span className="text-[9.5px] font-black text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.85)]">
              اضغط للعودة
            </span>
          </button>
        )}
        {isBottom ? (
          <>
            {tokenSlotsEl}
            <div
              className={`flex items-center justify-between gap-1 ${
                isRight ? 'flex-row-reverse' : 'flex-row'
              }`}
            >
              {avatarEl}
              {diceBoxEl}
            </div>
          </>
        ) : (
          <>
            <div
              className={`flex items-center justify-between gap-1 ${
                isRight ? 'flex-row' : 'flex-row-reverse'
              }`}
            >
              {diceBoxEl}
              {avatarEl}
            </div>
            {tokenSlotsEl}
          </>
        )}
      </div>
    );
  };

  // Precompute static 15x15 non-corner, non-center cells with crisp inline SVG badges
  const trackCells = useMemo(() => {
    const out: React.ReactNode[] = [];
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        const inTopLeft = r < 6 && c < 6;
        const inTopRight = r < 6 && c >= 9;
        const inBottomLeft = r >= 9 && c < 6;
        const inBottomRight = r >= 9 && c >= 9;
        const inCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;
        if (inTopLeft || inTopRight || inBottomLeft || inBottomRight || inCenter) continue;

        const key = `${r},${c}`;
        let cellBg = 'bg-[#FCFBF6]';
        let badge: React.ReactNode = null;

        if (r === 6 && c === 1) {
          cellBg = 'bg-gradient-to-br from-[#60A5FA] to-[#2563EB] shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]';
          badge = (
            <svg viewBox="0 0 16 16" className="w-2.5 h-2.5 text-white drop-shadow-xs" fill="currentColor" aria-hidden="true">
              <path d="M5 3 L12 8 L5 13 Z" />
            </svg>
          );
        } else if (r === 1 && c === 8) {
          cellBg = 'bg-gradient-to-br from-[#F87171] to-[#DC2626] shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]';
          badge = (
            <svg viewBox="0 0 16 16" className="w-2.5 h-2.5 text-white drop-shadow-xs" fill="currentColor" aria-hidden="true">
              <path d="M3 5 L8 12 L13 5 Z" />
            </svg>
          );
        } else if (r === 8 && c === 13) {
          cellBg = 'bg-gradient-to-br from-[#4ADE80] to-[#16A34A] shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]';
          badge = (
            <svg viewBox="0 0 16 16" className="w-2.5 h-2.5 text-white drop-shadow-xs" fill="currentColor" aria-hidden="true">
              <path d="M11 3 L4 8 L11 13 Z" />
            </svg>
          );
        } else if (r === 13 && c === 6) {
          cellBg = 'bg-gradient-to-br from-[#FACC15] to-[#D97706] shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]';
          badge = (
            <svg viewBox="0 0 16 16" className="w-2.5 h-2.5 text-white drop-shadow-xs" fill="currentColor" aria-hidden="true">
              <path d="M3 11 L8 4 L13 11 Z" />
            </svg>
          );
        } else if (r === 7 && c >= 1 && c <= 5) {
          cellBg = 'bg-gradient-to-b from-[#60A5FA] to-[#2563EB] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]';
        } else if (c === 7 && r >= 1 && r <= 5) {
          cellBg = 'bg-gradient-to-b from-[#F87171] to-[#DC2626] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]';
        } else if (r === 7 && c >= 9 && c <= 13) {
          cellBg = 'bg-gradient-to-b from-[#4ADE80] to-[#16A34A] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]';
        } else if (c === 7 && r >= 9 && r <= 13) {
          cellBg = 'bg-gradient-to-b from-[#FACC15] to-[#D97706] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]';
        } else if (STAR_CELLS.has(key)) {
          cellBg = 'bg-[#FEF7E0]';
          badge = (
            <>
              <span className="ls-safe-halo pointer-events-none absolute inset-0 rounded-full" />
              <Star
                size={12}
                strokeWidth={1.8}
                className="relative z-10 text-[#D97706] fill-[#FBBF24] drop-shadow-[0_1px_1px_rgba(180,83,9,0.25)]"
              />
            </>
          );
        } else if (r === 0 && c === 7) {
          badge = (
            <svg viewBox="0 0 16 16" className="w-2.5 h-2.5 text-[#DC2626]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 6 L8 10 L12 6" />
            </svg>
          );
        } else if (r === 7 && c === 14) {
          badge = (
            <svg viewBox="0 0 16 16" className="w-2.5 h-2.5 text-[#16A34A]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 4 L6 8 L10 12" />
            </svg>
          );
        } else if (r === 14 && c === 7) {
          badge = (
            <svg viewBox="0 0 16 16" className="w-2.5 h-2.5 text-[#D97706]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 10 L8 6 L12 10" />
            </svg>
          );
        } else if (r === 7 && c === 0) {
          badge = (
            <svg viewBox="0 0 16 16" className="w-2.5 h-2.5 text-[#2563EB]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 4 L10 8 L6 12" />
            </svg>
          );
        }

        out.push(
          <div
            key={key}
            style={{ gridRow: r + 1, gridColumn: c + 1 }}
            className={`relative border-[0.5px] border-[#CBD5E1]/75 flex items-center justify-center ${cellBg}`}
          >
            {badge}
          </div>
        );
      }
    }
    return out;
  }, []);

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center font-sans select-none" dir={dir}>
      {/* Backdrop Scrim (tapping hides Ludo from current user without closing table for others) */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onDismiss}
        className="absolute inset-0 bg-black/55 cursor-pointer"
      />

      {/* Half-Page Ludo Game Drawer (matching BearFeastWheel / Fruit77) */}
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
        className="game-layer-isolated relative z-10 w-full max-w-[392px] h-auto max-h-[76vh] rounded-t-[26px] bg-gradient-to-b from-[#1B9068] via-[#107052] to-[#0B5A43] border-t-2 border-x border-[#6FE3B9]/75 shadow-[0_-16px_55px_rgba(6,45,32,0.7)] flex flex-col overflow-hidden text-white"
      >
        {/* Emerald Checker Pattern + Moonlight Ornament inside Ludo Drawer only */}
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
          <div
            className="absolute inset-0 opacity-[0.09]"
            style={{
              backgroundImage:
                'linear-gradient(45deg, #ffffff 25%, transparent 25%), linear-gradient(-45deg, #ffffff 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ffffff 75%), linear-gradient(-45deg, transparent 75%, #ffffff 75%)',
              backgroundSize: '42px 42px',
              backgroundPosition: '0 0, 0 21px, 21px -21px, -21px 0',
            }}
          />
          <svg
            viewBox="0 0 390 90"
            className="absolute top-0 left-0 w-full h-24 opacity-25"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M98 18 A12 12 0 1 0 112 32 A9.5 9.5 0 1 1 98 18 Z" fill="#A7F3D0" />
            <path d="M250 12 L253 19 L260 20 L254 25 L256 32 L250 28 L244 32 L246 25 L240 20 L247 19 Z" fill="#A7F3D0" />
            <circle cx="52" cy="24" r="2.2" fill="#A7F3D0" />
            <circle cx="170" cy="14" r="1.8" fill="#A7F3D0" />
            <circle cx="325" cy="28" r="2.4" fill="#A7F3D0" />
            <line x1="104" y1="0" x2="104" y2="18" stroke="#A7F3D0" strokeWidth="0.8" />
            <line x1="250" y1="0" x2="250" y2="12" stroke="#A7F3D0" strokeWidth="0.8" />
          </svg>
        </div>
        {/* Subtle top rim highlight + drag handle */}
        <div className="absolute top-0 inset-x-12 h-[2px] bg-gradient-to-r from-transparent via-[#A7F3D0] to-transparent pointer-events-none z-20" />
        <div className="relative z-10 w-10 h-1 rounded-full bg-white/35 mx-auto mt-2 mb-0.5 shrink-0" />

        {/* Top HUD Bar */}
        <div className="relative z-10 w-full flex items-center justify-between px-3.5 pt-1 pb-1.5 shrink-0" dir="ltr">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleCloseRequest}
              title="إغلاق لعبة اللودو"
              aria-label="إغلاق لعبة اللودو"
              className="w-7 h-7 rounded-full bg-rose-500/95 hover:bg-rose-500 border border-rose-200/80 text-white flex items-center justify-center shadow-md active:scale-90 transition-transform cursor-pointer"
            >
              <X size={14} strokeWidth={2.9} />
            </button>
            {game.status === 'playing' && isJoined && humanPlayersCount >= 2 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setShowCloseMenu(true)}
                title="انسحاب من المباراة"
                aria-label="انسحاب من المباراة"
                className="h-7 px-2.5 rounded-full bg-amber-400/95 hover:bg-amber-300 border border-[#FFF3B0] text-[#78350F] flex items-center gap-1 shadow-md active:scale-95 transition-transform cursor-pointer text-[11px] font-black"
              >
                <LogOut size={12} strokeWidth={2.7} />
                <span>انسحاب</span>
              </button>
            )}
            <button
              type="button"
              onClick={onMinimize}
              title="إخفاء النافذة عن شاشتي"
              aria-label="إخفاء النافذة"
              className="w-7 h-7 rounded-full bg-gradient-to-b from-[#FFE664] to-[#F59E0B] border border-[#FFF3B0] text-[#78350F] flex items-center justify-center shadow-md active:scale-90 transition-transform cursor-pointer"
            >
              <Minimize2 size={14} strokeWidth={2.7} />
            </button>
            <button
              type="button"
              onClick={() => setShowRulesModal(true)}
              title="قواعد اللعبة"
              aria-label="قواعد اللعبة"
              className="w-7 h-7 rounded-full bg-gradient-to-b from-[#FFE664] to-[#F59E0B] border border-[#FFF3B0] text-[#78350F] flex items-center justify-center shadow-md active:scale-90 transition-transform cursor-pointer"
            >
              <Info size={14} strokeWidth={2.7} />
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              title={soundEnabled ? 'كتم مؤثرات اللودو' : 'تشغيل مؤثرات اللودو'}
              aria-label="صوت اللعبة"
              className={`w-7 h-7 rounded-full border flex items-center justify-center shadow-md active:scale-90 transition-transform cursor-pointer ${
                soundEnabled
                  ? 'bg-gradient-to-b from-[#FFE664] to-[#F59E0B] border-[#FFF3B0] text-[#78350F]'
                  : 'bg-white/20 border-white/40 text-white/80'
              }`}
            >
              {soundEnabled ? <Music size={14} strokeWidth={2.6} /> : <VolumeX size={14} strokeWidth={2.6} />}
            </button>
          </div>

          {/* Right Status Pill */}
          {game.status === 'lobby' ? (
            <button
              type="button"
              onClick={onOpenRecharge}
              className="h-7 pl-1 pr-2.5 rounded-full bg-[#074B36]/75 border border-[#4CD6A7]/40 flex items-center gap-2 text-white text-xs font-black tabular-nums shadow cursor-pointer"
            >
              <span className="w-5 h-5 rounded-full bg-gradient-to-b from-[#FFE664] to-[#F59E0B] text-[#78350F] flex items-center justify-center">
                <Plus size={12} strokeWidth={3} />
              </span>
              <span>{userBalance.toLocaleString()}</span>
              <LudoDiamondGemIcon className="w-4 h-4" />
            </button>
          ) : (
            <div className="h-7 px-3 rounded-full bg-[#074B36]/80 border border-[#4CD6A7]/40 flex items-center gap-1.5 text-white text-xs font-black tabular-nums shadow">
              <span>{(game.potCoins || 0).toLocaleString()}</span>
              <Trophy size={14} className="text-[#FACC15] fill-[#FACC15]" />
            </div>
          )}
        </div>

        {/* Scrollable Sheet Content */}
        <div
          style={{ paddingBottom: 'calc(0.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          className="relative z-10 flex-1 min-h-0 overflow-y-auto px-2.5 pt-2 flex flex-col items-center justify-start"
        >

      {/* Loading Splash Transition */}
      {loadProgress < 100 ? (
        <div className="w-full py-12 flex flex-col items-center justify-center gap-4">
          <div className="w-64 h-6 rounded-full bg-[#063D2C]/90 border border-[#5DE0B5]/35 p-0.5 shadow-xl relative overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-200 flex items-center justify-center relative overflow-hidden"
              style={{
                width: `${loadProgress}%`,
                backgroundImage:
                  'repeating-linear-gradient(-45deg, #FB923C, #FB923C 8px, #F59E0B 8px, #F59E0B 16px)',
              }}
            />
            <span className="absolute inset-0 flex items-center justify-center text-[11px] font-black text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.7)] tabular-nums">
              Loading... (%{loadProgress})
            </span>
          </div>
        </div>
      ) : game.status === 'lobby' ? (
        /* Lobby View */
        <div className="w-full flex flex-col items-center gap-3 py-1" dir={dir}>
          <LudoLogo3D className="w-40 h-24 drop-shadow-[0_10px_20px_rgba(0,0,0,0.4)]" />

          {/* Host / Creator Pill */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#064A35]/80 border border-[#6FE3B9]/35 text-[11px] font-black text-emerald-100 shadow-sm">
            <Crown size={12} className="text-[#FFE664] fill-[#FFE664]" />
            <span>طاولة:</span>
            <span className="text-[#FFE664]" data-no-translate="true">{game.hostName}</span>
          </div>

          {/* Config Bar */}
          <div
            className="flex items-center rounded-lg overflow-hidden shadow-lg border border-white/25 text-xs font-black"
            dir="ltr"
          >
            {isHost && (
              <button
                type="button"
                onClick={onEditLobbyConfig}
                aria-label="تعديل إعدادات الطاولة"
                className="h-7 px-2 bg-[#F5B041] hover:bg-[#F39C12] text-[#5C2D00] flex items-center justify-center cursor-pointer"
              >
                <Pencil size={13} strokeWidth={2.5} />
              </button>
            )}
            <span className="h-7 px-3 bg-[#17727D] text-white flex items-center">
              {cfg.pieceCount} قطعة
            </span>
            <span className="h-7 px-3 bg-[#4CD964] text-[#053B14] flex items-center">
              {cfg.mode === 'classic' ? 'كلاسيك' : 'سريع'}
            </span>
            <span className="h-7 px-3 bg-gradient-to-r from-[#FF6B35] to-[#E94E35] text-white flex items-center gap-1 tabular-nums">
              <span>{cfg.betCoins} رهان</span>
              <LudoDiamondGemIcon className="w-3.5 h-3.5" />
            </span>
          </div>

          {/* 4 Player Slots */}
          <div className="grid grid-cols-4 gap-3 w-full max-w-[330px] px-2 pt-1" dir="ltr">
            {[0, 1, 2, 3].map((slotIdx) => {
              const player = game.players[3 - slotIdx];
              const displaySlotNumber = 4 - slotIdx;
              return (
                <div key={slotIdx} className="flex flex-col items-center gap-1.5">
                  {player ? (
                    <div className="w-13 h-13 rounded-full border-2 border-white shadow-md overflow-hidden bg-black/25">
                      {player.avatar ? (
                        <img
                          src={player.avatar}
                          alt={player.name}
                          referrerPolicy="no-referrer"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white font-black">
                          {player.name?.slice(0, 1) || '👤'}
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isJoined || busy}
                      onClick={() => !isJoined && onAction('join')}
                      className={`w-13 h-13 rounded-full bg-white/95 border-2 border-white/80 shadow-md flex items-center justify-center transition-transform ${
                        !isJoined ? 'cursor-pointer hover:scale-105 active:scale-95' : 'cursor-default'
                      }`}
                    >
                      <Users size={24} className="text-[#5CC4A8]" />
                    </button>
                  )}
                  <span
                    className="text-[11px] font-bold text-white truncate max-w-[72px] text-center [text-shadow:0_1px_2px_rgba(0,0,0,0.7)]"
                    data-no-translate={player ? 'true' : undefined}
                  >
                    {player ? player.name : `انتظار ${displaySlotNumber}`}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Countdown */}
          {game.countdownEndsAt && game.players.length >= 2 ? (
            <p className="text-xs font-bold text-[#FFE875] tabular-nums [text-shadow:0_1px_2px_rgba(0,0,0,0.7)]">
              انتظار ستبدأ ({countdownSec}s)
            </p>
          ) : (
            <p className="text-xs font-bold text-white/85">
              {game.players.length < 2 ? 'في انتظار انضمام لاعب ثانٍ...' : 'في انتظار بدء المضيف'}
            </p>
          )}

          {/* Lobby Controls */}
          <div className="flex flex-col items-center gap-2 w-full max-w-[240px]">
            {isHost ? (
              <div className="flex items-center gap-2 w-full">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAction('start')}
                  className="flex-1 h-9 rounded-full bg-gradient-to-b from-[#FFE664] to-[#F59E0B] border border-[#FFF3B0] text-[#78350F] font-black text-xs shadow-md active:scale-95 cursor-pointer"
                >
                  ابدأ الآن
                </button>
                {game.players.length < 4 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onAction('add_bot')}
                    className="h-9 px-3 rounded-full bg-[#138A63] hover:bg-[#179E72] border border-[#6EE7B7]/40 text-white font-black text-xs flex items-center gap-1 shadow active:scale-95 cursor-pointer"
                  >
                    <UserPlus size={13} />
                    <span>+ بوت</span>
                  </button>
                )}
              </div>
            ) : !isJoined ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onAction('join')}
                className="w-full h-9 rounded-full bg-gradient-to-b from-[#FFE664] to-[#F59E0B] border border-[#FFF3B0] text-[#78350F] font-black text-xs shadow-md active:scale-95 cursor-pointer"
              >
                انضمام للمباراة {cfg.betCoins > 0 ? `(${cfg.betCoins} 💎)` : ''}
              </button>
            ) : null}

            <button
              type="button"
              disabled={busy}
              onClick={handleCloseRequest}
              className="w-full h-10 rounded-full bg-gradient-to-b from-[#E8EFF7] via-[#C9D6E6] to-[#9EB1C9] border border-white/90 border-b-[3px] border-b-[#6E849F] text-[#243245] font-black text-sm shadow-lg active:translate-y-[1px] cursor-pointer"
            >
              يغلق
            </button>
          </div>
        </div>
      ) : (
        /* Active 15x15 Board View */
        <div className="w-full flex flex-col items-center relative">
          {/* 15x15 Ludo Board (Integrated Corner Cards + Ivory Track + Smooth Framer Motion Tokens) */}
          <motion.div
            animate={boardShake ? { x: [0, -4, 4, -3, 3, 0], y: [0, 2, -2, 0] } : { x: 0, y: 0 }}
            transition={{ duration: 0.25 }}
            dir="ltr"
            className="w-full max-w-[338px] aspect-square bg-gradient-to-b from-[#FFFDF7] via-[#F7F1E2] to-[#E6DCC3] rounded-[18px] p-[5px] shadow-[0_16px_38px_rgba(3,29,21,0.58),inset_0_1px_0_#FFFFFF] border border-[#FFFDF8]/90 grid relative"
            style={{
              gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
              gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
            }}
          >
            {/* Top-Left 6x6 Base: Blue */}
            <div style={{ gridColumn: '1 / 7', gridRow: '1 / 7' }} className={`p-[2px] relative ${(animatingRollPlayerId && Number(playerByColor.blue?.userId) === animatingRollPlayerId) || (game.status === 'playing' && currentTurnPlayer && Number(playerByColor.blue?.userId) === Number(currentTurnPlayer.userId)) ? 'z-25' : 'z-10'}`}>
              {renderCornerCard('blue')}
            </div>

            {/* Top-Right 6x6 Base: Red */}
            <div style={{ gridColumn: '10 / 16', gridRow: '1 / 7' }} className={`p-[2px] relative ${(animatingRollPlayerId && Number(playerByColor.red?.userId) === animatingRollPlayerId) || (game.status === 'playing' && currentTurnPlayer && Number(playerByColor.red?.userId) === Number(currentTurnPlayer.userId)) ? 'z-25' : 'z-10'}`}>
              {renderCornerCard('red')}
            </div>

            {/* Bottom-Left 6x6 Base: Yellow */}
            <div style={{ gridColumn: '1 / 7', gridRow: '10 / 16' }} className={`p-[2px] relative ${(animatingRollPlayerId && Number(playerByColor.yellow?.userId) === animatingRollPlayerId) || (game.status === 'playing' && currentTurnPlayer && Number(playerByColor.yellow?.userId) === Number(currentTurnPlayer.userId)) ? 'z-25' : 'z-10'}`}>
              {renderCornerCard('yellow')}
            </div>

            {/* Bottom-Right 6x6 Base: Green */}
            <div style={{ gridColumn: '10 / 16', gridRow: '10 / 16' }} className={`p-[2px] relative ${(animatingRollPlayerId && Number(playerByColor.green?.userId) === animatingRollPlayerId) || (game.status === 'playing' && currentTurnPlayer && Number(playerByColor.green?.userId) === Number(currentTurnPlayer.userId)) ? 'z-25' : 'z-10'}`}>
              {renderCornerCard('green')}
            </div>

            {/* Center 3x3 Goal Medallion */}
            <div
              style={{ gridColumn: '7 / 10', gridRow: '7 / 10' }}
              className="relative border border-[#CBD5E1] overflow-hidden"
            >
              <svg
                viewBox="0 0 100 100"
                className="w-full h-full block"
                preserveAspectRatio="none"
                shapeRendering="geometricPrecision"
              >
                <defs>
                  <linearGradient id="goalRed" x1="50" y1="0" x2="50" y2="50" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#F87171" />
                    <stop offset="100%" stopColor="#B91C1C" />
                  </linearGradient>
                  <linearGradient id="goalGreen" x1="100" y1="50" x2="50" y2="50" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#4ADE80" />
                    <stop offset="100%" stopColor="#15803D" />
                  </linearGradient>
                  <linearGradient id="goalYellow" x1="50" y1="100" x2="50" y2="50" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FDE047" />
                    <stop offset="100%" stopColor="#B45309" />
                  </linearGradient>
                  <linearGradient id="goalBlue" x1="0" y1="50" x2="50" y2="50" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#60A5FA" />
                    <stop offset="100%" stopColor="#1D4ED8" />
                  </linearGradient>
                </defs>
                <polygon points="0,0 100,0 50,50" fill="url(#goalRed)" />
                <polygon points="100,0 100,100 50,50" fill="url(#goalGreen)" />
                <polygon points="0,100 100,100 50,50" fill="url(#goalYellow)" />
                <polygon points="0,0 0,100 50,50" fill="url(#goalBlue)" />
                <line x1="0" y1="0" x2="100" y2="100" stroke="#FFFDF7" strokeWidth="2.2" />
                <line x1="100" y1="0" x2="0" y2="100" stroke="#FFFDF7" strokeWidth="2.2" />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div
                  className={`w-5.5 h-5.5 rounded-full bg-gradient-to-b from-[#FFFBEB] to-[#FDE68A] border border-[#D97706] flex items-center justify-center shadow-sm transition-transform ${
                    homeBurstColor ? 'scale-125 ring-4 ring-amber-300/80' : ''
                  }`}
                >
                  <Crown size={11} className="text-[#B45309] fill-[#F59E0B]" />
                </div>
              </div>
            </div>

            {/* Static 15x15 Track Cells */}
            {trackCells}

            {/* Smooth GPU-Composited Overlay Layer for Step-by-Step Piece Hopping & Targets */}
            <div className="absolute inset-[5px] pointer-events-none z-20">
              {/* Reachable move destination preview rings */}
              {destinationPreviews.map((dest) => (
                <div
                  key={`dest-${dest.key}`}
                  className="ls-dest-marker pointer-events-none absolute z-10 rounded-full"
                  style={{
                    left: `${((dest.coord[1] + 0.5) / 15) * 100}%`,
                    top: `${((dest.coord[0] + 0.5) / 15) * 100}%`,
                    width: dest.isGoal ? '8%' : '5.5%',
                    height: dest.isGoal ? '8%' : '5.5%',
                    border: `2px dashed ${dest.ringColor}`,
                    backgroundColor: `${dest.ringColor}28`,
                    boxShadow: `0 0 8px ${dest.ringColor}88`,
                  }}
                />
              ))}

              {/* Step landing ripple ring */}
              <AnimatePresence>
                {landingRippleCoord && (
                  <motion.div
                    key={`ripple-${landingRippleCoord[0]}-${landingRippleCoord[1]}-${hopTick}`}
                    initial={{ scale: 0.45, opacity: 0.85 }}
                    animate={{ scale: 1.35, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    style={{
                      left: 0,
                      top: 0,
                      width: '6.666667%',
                      height: '6.666667%',
                      x: `${landingRippleCoord[1] * 100}%`,
                      y: `${landingRippleCoord[0] * 100}%`,
                    }}
                    className="absolute z-10 flex items-center justify-center pointer-events-none"
                  >
                    <span className="w-5 h-5 rounded-full border-2 border-amber-300/90" />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Smooth Framer Motion Spring Tokens */}
              {boardTokenEntries.map((item) => {
                const tx = `${item.coord[1] * 100}%`;
                const ty = `${item.coord[0] * 100}%`;

                return (
                  <motion.button
                    key={item.renderKey}
                    type="button"
                    disabled={!item.isMovable || busy || isAnimatingSequence}
                    onClick={() =>
                      item.isMovable &&
                      item.movablePieceIdx !== null &&
                      handlePieceMoveClick(item.movablePieceIdx)
                    }
                    initial={
                      item.isHopping && isDeployingHop
                        ? { x: tx, y: ty, scale: 0.45, opacity: 0.45 }
                        : false
                    }
                    animate={{ x: tx, y: ty, scale: 1, opacity: 1 }}
                    transition={
                      isDeployingHop
                        ? { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
                        : { duration: 0.21, ease: 'linear' }
                    }
                    style={{
                      left: 0,
                      top: 0,
                      width: '6.666667%',
                      height: '6.666667%',
                    }}
                    className={`absolute flex items-center justify-center will-change-transform ${
                      item.isHopping
                        ? 'pointer-events-none z-40'
                        : item.isMovable && item.isTopOfStack
                        ? 'pointer-events-auto cursor-pointer z-30'
                        : item.isMovable
                        ? 'pointer-events-auto cursor-pointer z-25'
                        : item.isGoal
                        ? 'pointer-events-none z-10'
                        : item.isTopOfStack
                        ? 'pointer-events-none z-20'
                        : 'pointer-events-none z-15'
                    }`}
                  >
                    <SmoothHopBody
                      isHopping={item.isHopping}
                      hopTick={hopTick}
                      offsetX={item.offsetX}
                      offsetY={item.offsetY}
                    >
                      <LudoAirplaneToken
                        color={item.color}
                        size={item.size}
                        highlight={item.isMovable && item.isTopOfStack}
                        hopping={item.isHopping}
                        stackCount={item.stackCount}
                        locked={item.locked}
                      />
                    </SmoothHopBody>
                  </motion.button>
                );
              })}

              {/* Capture Collision Burst VFX */}
              <AnimatePresence>
                {captureBurstCoord && (
                  <motion.div
                    initial={{ scale: 0.4, opacity: 1 }}
                    animate={{ scale: 1.75, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                    style={{
                      left: 0,
                      top: 0,
                      width: '6.666667%',
                      height: '6.666667%',
                      x: `${captureBurstCoord[1] * 100}%`,
                      y: `${captureBurstCoord[0] * 100}%`,
                    }}
                    className="absolute z-50 flex items-center justify-center pointer-events-none"
                  >
                    <span className="w-8 h-8 rounded-full bg-amber-300/75 border-2 border-white flex items-center justify-center text-sm shadow-[0_0_20px_rgba(251,191,36,0.95)]">
                      💥
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Magic Dice Number Chooser Overlay */}
            <AnimatePresence>
              {showMagicPicker && isMyTurn && turnPhase === 'roll' && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="absolute inset-0 z-40 bg-black/65 flex items-center justify-center rounded-[12px]"
                  onClick={() => setShowMagicPicker(false)}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="bg-[#0B5D45] border-2 border-[#FFE45E] rounded-2xl p-3.5 shadow-2xl flex flex-col items-center gap-2.5"
                    dir={dir}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-black text-[#FFE45E]">
                      <LudoGoldDieIcon className="w-5 h-5" />
                      <span>اختر رقم النرد السحري</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[1, 2, 3, 4, 5, 6].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => handleRollClick(num)}
                          className="p-1.5 rounded-xl bg-white/10 hover:bg-white/25 border border-amber-300/60 cursor-pointer active:scale-90 transition-transform"
                        >
                          <CeramicDieFace value={num} size={46} golden />
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

          </motion.div>
        </div>
      )}
        </div>
        {/* Victory screen contained right inside the Ludo game page */}
        <AnimatePresence>
          {game.status === 'finished' && !isAnimatingSequence && (
            <LudoVictoryOverlay
              key={`ludo-victory-${game.id}-${game.winnerId ?? 'none'}`}
              game={game}
              busy={busy}
              onRematch={() => onAction('start')}
              onClose={handleCloseRequest}
              onAutoClose={() => {
                onAction('close', {
                  finishedOnly: true,
                  expectedGameId: game.id,
                  reopenSetup: true,
                });
              }}
            />
          )}
        </AnimatePresence>
      </motion.div>

      {/* Rules Info Modal (rendered outside drawer overflow-hidden) */}
      <AnimatePresence>
        {showRulesModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[130] bg-black/60 flex items-center justify-center p-4"
            dir={dir}
            onClick={() => setShowRulesModal(false)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-2xl bg-[#0D674B] border border-[#6FE3B9]/40 p-4 text-white shadow-2xl space-y-2.5"
            >
              <div className="flex items-center justify-between border-b border-white/15 pb-2">
                <span className="text-sm font-black text-[#FFE664]">قواعد لعبة LUDO</span>
                <button
                  type="button"
                  onClick={() => setShowRulesModal(false)}
                  className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
              <ul className="text-xs font-bold space-y-1.5 text-emerald-50 leading-relaxed">
                <li className="flex items-start gap-1.5">
                  <Check size={14} className="text-[#FFE664] shrink-0 mt-0.5" />
                  <span>لإخراج قطعة من قاعدتها يجب الحصول على رقم 6 في النرد.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check size={14} className="text-[#FFE664] shrink-0 mt-0.5" />
                  <span>تحصل على رمية إضافية عند رمي رقم 6 أو أكل قطعة منافس أو وصول قطعة للهدف، لكن 3 ستات متتالية تضيع الدور.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check size={14} className="text-[#FFE664] shrink-0 mt-0.5" />
                  <span>مربعات النجمة ★ ونقاط الانطلاق وتكديس قطعتين من نفس اللون آمنة ولا يمكن أكلها.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check size={14} className="text-[#FFE664] shrink-0 mt-0.5" />
                  <span>لديك 30 ثانية لكل دور، والنرد السحري يتيح اختيار الرقم مرتين بالمباراة.</span>
                </li>
              </ul>
              <button
                type="button"
                onClick={() => {
                  setShowRulesModal(false);
                  handleCloseRequest();
                }}
                className="w-full h-9 mt-2 rounded-xl bg-rose-500/85 hover:bg-rose-500 text-white text-xs font-black cursor-pointer"
              >
                {canCloseTableForAll ? 'إغلاق / إنهاء اللودو' : 'إغلاق اللودو'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mid-Game Close Confirmation Modal */}
      <AnimatePresence>
        {showCloseMenu && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[132] bg-black/65 flex items-center justify-center p-4"
            dir={dir}
            onClick={() => setShowCloseMenu(false)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-2xl bg-[#0D674B] border border-[#6FE3B9]/40 p-4 text-white shadow-2xl space-y-2.5"
            >
              <div className="flex items-center justify-between border-b border-white/15 pb-2">
                <span className="text-sm font-black text-[#FFE664]">
                  {isJoined && humanPlayersCount >= 2 ? 'الانسحاب من المباراة' : 'إغلاق لعبة LUDO'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowCloseMenu(false)}
                  className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
              <p className="text-xs font-bold text-emerald-50 leading-relaxed">
                {isJoined && humanPlayersCount >= 2
                  ? 'إذا انسحبت الآن ستُحتسب نتيجة الفوز مباشرة للمنافس وتنتهي المباراة له، أم تفضل فقط إخفاء النافذة عن شاشتك؟'
                  : canCloseTableForAll
                    ? 'المباراة جارية حالياً، اختر طريقة الإغلاق المناسبة:'
                    : 'المباراة جارية حالياً، هل تريد الانسحاب أم إخفاء الطاولة عن شاشتك فقط؟'}
              </p>
              <div className="flex flex-col gap-2 pt-1">
                {isJoined && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setShowCloseMenu(false);
                      await onAction('forfeit');
                      onDismiss();
                    }}
                    className="w-full h-9 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#5C2D00] text-xs font-black shadow cursor-pointer"
                  >
                    {humanPlayersCount >= 2 ? 'تأكيد الانسحاب (يفوز المنافس)' : 'الانسحاب وإغلاق اللودو'}
                  </button>
                )}
                {canCloseTableForAll && (!isJoined || humanPlayersCount < 2) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setShowCloseMenu(false);
                      await onAction('close');
                    }}
                    className="w-full h-9 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-black shadow cursor-pointer"
                  >
                    إنهاء اللودو للجميع
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowCloseMenu(false);
                    onDismiss();
                  }}
                  className="w-full h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-black cursor-pointer"
                >
                  إخفاء عن شاشتي فقط
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
