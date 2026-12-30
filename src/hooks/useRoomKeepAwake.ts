import { useEffect, useRef } from 'react';
import { getAuthToken } from '../utils/authToken.ts';
import { getApiServerOrigin } from '../utils/capacitorOrigin.ts';

interface LionNativeRoomBridge {
  setKeepScreenOn?: (keepOn: boolean) => void;
  setVoiceRoomAudioMode?: (active: boolean, speakerOn: boolean) => void;
  setVoiceRoomMicActive?: (micActive: boolean) => void;
  startRoomService?: (roomName: string) => void;
  stopRoomService?: () => void;
  setActiveRoomSession?: (roomId: string, userId: string, apiBaseUrl: string, authToken: string) => void;
  clearActiveRoomSession?: () => void;
}

declare global {
  interface Window {
    LionNativeRoom?: LionNativeRoomBridge;
  }
}

export function hasNativeRoomBridge(): boolean {
  return typeof window !== 'undefined' && Boolean(window.LionNativeRoom);
}

let micReassertTimerA: ReturnType<typeof setTimeout> | null = null;
let micReassertTimerB: ReturnType<typeof setTimeout> | null = null;

export function syncNativeVoiceMicActive(micActive: boolean): void {
  if (micReassertTimerA) {
    clearTimeout(micReassertTimerA);
    micReassertTimerA = null;
  }
  if (micReassertTimerB) {
    clearTimeout(micReassertTimerB);
    micReassertTimerB = null;
  }
  try {
    window.LionNativeRoom?.setVoiceRoomMicActive?.(micActive);
    if (micActive) {
      micReassertTimerA = setTimeout(() => {
        micReassertTimerA = null;
        try {
          window.LionNativeRoom?.setVoiceRoomMicActive?.(true);
        } catch {
          // Ignore bridge errors
        }
      }, 250);
      micReassertTimerB = setTimeout(() => {
        micReassertTimerB = null;
        try {
          window.LionNativeRoom?.setVoiceRoomMicActive?.(true);
        } catch {
          // Ignore bridge errors
        }
      }, 800);
    }
  } catch {
    // Ignore bridge errors on unsupported environments
  }
}

function setNativeKeepScreenOn(keepOn: boolean): void {
  try {
    window.LionNativeRoom?.setKeepScreenOn?.(keepOn);
  } catch {
    // Ignore bridge errors on unsupported environments
  }
}

function setNativeVoiceRoomAudioMode(active: boolean, speakerOn: boolean): void {
  try {
    window.LionNativeRoom?.setVoiceRoomAudioMode?.(active, speakerOn);
  } catch {
    // Ignore bridge errors on unsupported environments
  }
}

function syncNativeActiveRoomSession(roomId?: string | number, userId?: string | number): void {
  try {
    if (roomId !== undefined && roomId !== null && userId !== undefined && userId !== null) {
      const rId = String(roomId).trim();
      const uId = String(userId).trim();
      if (rId && uId && uId !== '0') {
        const apiOrigin = getApiServerOrigin();
        const token = getAuthToken() || '';
        window.LionNativeRoom?.setActiveRoomSession?.(rId, uId, apiOrigin, token);
        return;
      }
    }
    window.LionNativeRoom?.clearActiveRoomSession?.();
  } catch {
    // Ignore bridge errors on unsupported environments
  }
}

function setNativeRoomService(active: boolean, roomName?: string): void {
  try {
    if (active) {
      window.LionNativeRoom?.startRoomService?.(roomName || 'غرفة صوتية');
    } else {
      window.LionNativeRoom?.stopRoomService?.();
    }
  } catch {
    // Ignore bridge errors on unsupported environments
  }
}

/**
 * Keeps the screen awake (Wake Lock API on web/PWA + FLAG_KEEP_SCREEN_ON on Android APK)
 * and manages the Android Foreground Service while the user is inside a voice room.
 * Automatically shares the active room session with the native bridge so swiping the
 * app away from Android Recents immediately vacates the room & mic seat on the server.
 */
export function useRoomKeepAwake(
  isInRoom: boolean,
  roomName?: string,
  roomId?: string | number,
  userId?: string | number
): void {
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const serviceStartedRef = useRef(false);

  useEffect(() => {
    if (!isInRoom) {
      setNativeKeepScreenOn(false);
      setNativeVoiceRoomAudioMode(false, false);
      syncNativeActiveRoomSession(undefined, undefined);
      if (serviceStartedRef.current) {
        setNativeRoomService(false);
        serviceStartedRef.current = false;
      }
      if (wakeLockRef.current) {
        const sentinel = wakeLockRef.current;
        wakeLockRef.current = null;
        sentinel.release().catch(() => {});
      }
      return;
    }

    let cancelled = false;
    setNativeKeepScreenOn(true);
    setNativeVoiceRoomAudioMode(true, true);
    syncNativeActiveRoomSession(roomId, userId);
    setNativeRoomService(true, roomName);
    serviceStartedRef.current = true;

    const acquireWebWakeLock = async () => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      const wl = (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinel> } }).wakeLock;
      if (!wl || typeof wl.request !== 'function') return;
      if (wakeLockRef.current && !wakeLockRef.current.released) return;
      try {
        const sentinel = await wl.request('screen');
        if (cancelled) {
          sentinel.release().catch(() => {});
          return;
        }
        wakeLockRef.current = sentinel;
        sentinel.addEventListener('release', () => {
          if (wakeLockRef.current === sentinel) {
            wakeLockRef.current = null;
          }
        });
      } catch {
        // Wake Lock may be rejected by battery saver or browser policy
      }
    };

    void acquireWebWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setNativeKeepScreenOn(true);
        setNativeVoiceRoomAudioMode(true, true);
        syncNativeActiveRoomSession(roomId, userId);
        void acquireWebWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockRef.current) {
        const sentinel = wakeLockRef.current;
        wakeLockRef.current = null;
        sentinel.release().catch(() => {});
      }
      setNativeKeepScreenOn(false);
    };
  }, [isInRoom, roomName, roomId, userId]);

  useEffect(() => {
    return () => {
      setNativeKeepScreenOn(false);
      setNativeVoiceRoomAudioMode(false, false);
      syncNativeActiveRoomSession(undefined, undefined);
      if (serviceStartedRef.current) {
        setNativeRoomService(false);
        serviceStartedRef.current = false;
      }
    };
  }, []);
}
