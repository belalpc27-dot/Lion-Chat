import { useCallback, useEffect, useRef, useState } from 'react';

const HEALTH_TIMEOUT_MS = 10000;
const OFFLINE_POLL_MS = 3500;

function hasDeviceNetworkInterface(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

async function probeServerHealth(): Promise<boolean> {
  if (!hasDeviceNetworkInterface()) {
    return false;
  }
  if (typeof fetch === 'undefined') {
    return true;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS) : null;

  try {
    const res = await fetch(`/api/health?_t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
      signal: controller?.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Tracks strict offline state only:
 * - When the device has an active network connection (even if weak/slow), the app stays unlocked
 *   and runs according to available connection speed.
 * - Only blocks with OfflineBlockerScreen when internet is completely disconnected
 *   (`navigator.onLine === false` / browser `offline` event).
 */
export function useConnectivityStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(() => hasDeviceNetworkInterface());
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const mountedRef = useRef<boolean>(true);
  const probeInFlightRef = useRef<Promise<boolean> | null>(null);

  const syncFromBrowserState = useCallback(() => {
    const online = hasDeviceNetworkInterface();
    if (mountedRef.current) {
      setIsOnline(online);
      if (online) {
        setIsChecking(false);
      }
    }
    return online;
  }, []);

  const recheckConnection = useCallback(async (): Promise<boolean> => {
    if (probeInFlightRef.current) {
      return probeInFlightRef.current;
    }

    const runCheck = async (): Promise<boolean> => {
      if (mountedRef.current) setIsChecking(true);
      try {
        if (!hasDeviceNetworkInterface()) {
          if (mountedRef.current) setIsOnline(false);
          return false;
        }
        // Device network interface is active; verify softly without ever locking out slow connections
        await probeServerHealth();
        const stillHasInterface = hasDeviceNetworkInterface();
        if (mountedRef.current) {
          setIsOnline(stillHasInterface);
        }
        return stillHasInterface;
      } finally {
        if (mountedRef.current) setIsChecking(false);
        probeInFlightRef.current = null;
      }
    };

    const promise = runCheck();
    probeInFlightRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    const handleOnline = () => {
      if (mountedRef.current) {
        setIsOnline(true);
        setIsChecking(false);
      }
    };

    const handleOffline = () => {
      if (mountedRef.current) {
        setIsOnline(false);
        setIsChecking(false);
      }
    };

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      syncFromBrowserState();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    syncFromBrowserState();

    return () => {
      mountedRef.current = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [syncFromBrowserState]);

  // While blocked offline, automatically unlock as soon as network connectivity returns
  useEffect(() => {
    if (isOnline) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (hasDeviceNetworkInterface()) {
        setIsOnline(true);
        setIsChecking(false);
      }
    }, OFFLINE_POLL_MS);

    return () => clearInterval(timer);
  }, [isOnline]);

  return {
    isOnline,
    isChecking,
    recheckConnection,
  };
}

export function useOnlineStatus(): boolean {
  const { isOnline } = useConnectivityStatus();
  return isOnline;
}
