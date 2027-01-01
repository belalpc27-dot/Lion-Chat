// Dedicated Web Audio API + resilient HTMLAudio fallback loop player for /audio/fruit_bgm.mp3
// Immune to Android WebView MediaSession focus-stealing pauses & ServiceWorker Range stalls.

const FRUIT_BGM_URL = '/audio/fruit_bgm.mp3';

let cachedBgmArrayBuffer: ArrayBuffer | null = null;
let bgmFetchPromise: Promise<ArrayBuffer | null> | null = null;
const decodedBufferByCtx = new WeakMap<AudioContext, AudioBuffer>();
const decodePromiseByCtx = new WeakMap<AudioContext, Promise<AudioBuffer | null>>();

export function preloadFruitBgmBytes(): Promise<ArrayBuffer | null> {
  if (cachedBgmArrayBuffer && cachedBgmArrayBuffer.byteLength > 0) {
    return Promise.resolve(cachedBgmArrayBuffer);
  }
  if (bgmFetchPromise) return bgmFetchPromise;

  bgmFetchPromise = fetch(FRUIT_BGM_URL, { cache: 'force-cache' })
    .then((res) => {
      if (!res.ok) return null;
      return res.arrayBuffer();
    })
    .then((buf) => {
      if (buf && buf.byteLength > 0) {
        cachedBgmArrayBuffer = buf;
        return buf;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      bgmFetchPromise = null;
    });

  return bgmFetchPromise;
}

async function getDecodedBgmBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
  const existing = decodedBufferByCtx.get(ctx);
  if (existing) return existing;

  const inflight = decodePromiseByCtx.get(ctx);
  if (inflight) return inflight;

  const task = (async () => {
    try {
      const raw = await preloadFruitBgmBytes();
      if (!raw || ctx.state === 'closed') return null;
      // slice(0) detaches a fresh copy because decodeAudioData neuters the passed ArrayBuffer
      const decoded = await ctx.decodeAudioData(raw.slice(0));
      if (decoded && (ctx.state as AudioContextState) !== 'closed') {
        decodedBufferByCtx.set(ctx, decoded);
      }
      return decoded;
    } catch {
      return null;
    } finally {
      decodePromiseByCtx.delete(ctx);
    }
  })();

  decodePromiseByCtx.set(ctx, task);
  return task;
}

export interface FruitBgmController {
  setEnabled: (enabled: boolean) => void;
  setDucked: (ducked: boolean) => void;
  nudgeResume: () => void;
  dispose: () => void;
}

export function createFruitBgmController(options: {
  getAudioContext: () => AudioContext | null;
  idleVolume?: number;
  duckedVolume?: number;
}): FruitBgmController {
  const idleVolume = Math.min(0.30, options.idleVolume ?? 0.26);
  const duckedVolume = Math.min(0.18, options.duckedVolume ?? 0.12);

  let enabled = true;
  let ducked = false;
  let disposed = false;

  let activeCtx: AudioContext | null = null;
  let bgmGain: GainNode | null = null;
  let bufferSource: AudioBufferSourceNode | null = null;
  let fallbackAudio: HTMLAudioElement | null = null;
  let usingFallback = false;
  let startingWebAudio = false;
  let unlockListenersAttached = false;
  let visibilityAttached = false;
  let watchdogTimer: ReturnType<typeof setInterval> | null = null;

  const targetVolume = () => (ducked ? duckedVolume : idleVolume);

  const stopFallbackAudio = () => {
    if (!fallbackAudio) return;
    try {
      fallbackAudio.onpause = null;
      fallbackAudio.onended = null;
      fallbackAudio.onstalled = null;
      fallbackAudio.onerror = null;
      fallbackAudio.pause();
      fallbackAudio.currentTime = 0;
      fallbackAudio.removeAttribute('src');
      fallbackAudio.load();
    } catch {}
    fallbackAudio = null;
    usingFallback = false;
  };

  const stopWebAudioSource = () => {
    if (bufferSource) {
      try {
        bufferSource.onended = null;
        bufferSource.stop();
      } catch {}
      try {
        bufferSource.disconnect();
      } catch {}
      bufferSource = null;
    }
  };

  const detachUnlockListeners = () => {
    if (!unlockListenersAttached || typeof window === 'undefined') return;
    unlockListenersAttached = false;
    window.removeEventListener('pointerdown', handleGestureUnlock, true);
    window.removeEventListener('touchstart', handleGestureUnlock, true);
    window.removeEventListener('click', handleGestureUnlock, true);
  };

  function handleGestureUnlock() {
    if (disposed || !enabled) {
      detachUnlockListeners();
      return;
    }
    if (activeCtx && activeCtx.state === 'suspended') {
      activeCtx.resume().catch(() => {});
    }
    ensurePlaying();
  }

  const attachUnlockListeners = () => {
    if (unlockListenersAttached || disposed || typeof window === 'undefined') return;
    unlockListenersAttached = true;
    window.addEventListener('pointerdown', handleGestureUnlock, { capture: true, passive: true });
    window.addEventListener('touchstart', handleGestureUnlock, { capture: true, passive: true });
    window.addEventListener('click', handleGestureUnlock, { capture: true, passive: true });
  };

  const startFallbackPlayback = () => {
    if (disposed || !enabled) return;
    usingFallback = true;
    if (!fallbackAudio) {
      const audio = new Audio(FRUIT_BGM_URL);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = targetVolume();
      audio.onpause = () => {
        if (!disposed && enabled && usingFallback && !document.hidden) {
          setTimeout(() => {
            if (!disposed && enabled && usingFallback && fallbackAudio && fallbackAudio.paused) {
              fallbackAudio.play().catch(() => attachUnlockListeners());
            }
          }, 120);
        }
      };
      audio.onended = () => {
        if (!disposed && enabled && usingFallback && fallbackAudio) {
          try {
            fallbackAudio.currentTime = 0;
            fallbackAudio.play().catch(() => attachUnlockListeners());
          } catch {}
        }
      };
      fallbackAudio = audio;
    }
    fallbackAudio.volume = targetVolume();
    fallbackAudio
      .play()
      .then(() => {
        detachUnlockListeners();
      })
      .catch(() => {
        attachUnlockListeners();
      });
  };

  const ensurePlaying = () => {
    if (disposed || !enabled) return;

    const ctx = options.getAudioContext();
    if (!ctx) {
      startFallbackPlayback();
      return;
    }

    if (ctx !== activeCtx) {
      stopWebAudioSource();
      if (bgmGain) {
        try {
          bgmGain.disconnect();
        } catch {}
        bgmGain = null;
      }
      activeCtx = ctx;
      try {
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(targetVolume(), ctx.currentTime);
        gain.connect(ctx.destination);
        bgmGain = gain;
      } catch {
        startFallbackPlayback();
        return;
      }
    }

    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          if (!disposed && enabled) ensurePlaying();
        })
        .catch(() => {
          attachUnlockListeners();
        });
    }

    if (bufferSource) {
      if (ctx.state === 'running') {
        detachUnlockListeners();
      } else {
        attachUnlockListeners();
      }
      return;
    }

    if (startingWebAudio) return;
    startingWebAudio = true;

    void getDecodedBgmBuffer(ctx)
      .then((audioBuffer) => {
        startingWebAudio = false;
        if (disposed || !enabled || ctx !== activeCtx || ctx.state === 'closed') return;
        if (!audioBuffer || !bgmGain) {
          startFallbackPlayback();
          return;
        }
        if (bufferSource) return;

        // Ensure fallback isn't double-playing
        stopFallbackAudio();

        const src = ctx.createBufferSource();
        src.buffer = audioBuffer;
        src.loop = true;
        src.connect(bgmGain);
        bgmGain.gain.setValueAtTime(targetVolume(), ctx.currentTime);
        src.onended = () => {
          if (bufferSource === src) {
            bufferSource = null;
          }
          if (!disposed && enabled && activeCtx && activeCtx.state !== 'closed') {
            ensurePlaying();
          }
        };
        src.start(0);
        bufferSource = src;

        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => attachUnlockListeners());
          attachUnlockListeners();
        } else {
          detachUnlockListeners();
        }
      })
      .catch(() => {
        startingWebAudio = false;
        if (!disposed && enabled) {
          startFallbackPlayback();
        }
      });
  };

  const handleVisibility = () => {
    if (disposed || !enabled || document.hidden) return;
    ensurePlaying();
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility);
    visibilityAttached = true;
  }

  // Lightweight heartbeat ensures audio never stays silently suspended/dropped after Android WebView interruptions
  watchdogTimer = setInterval(() => {
    if (disposed || !enabled || (typeof document !== 'undefined' && document.hidden)) return;
    if (usingFallback) {
      if (fallbackAudio && fallbackAudio.paused) {
        fallbackAudio.play().catch(() => attachUnlockListeners());
      }
      return;
    }
    if (!bufferSource && !startingWebAudio) {
      ensurePlaying();
    } else if (activeCtx && activeCtx.state === 'suspended') {
      activeCtx.resume().catch(() => {});
    }
  }, 1500);

  return {
    setEnabled(nextEnabled: boolean) {
      enabled = nextEnabled;
      if (disposed) return;
      if (enabled) {
        ensurePlaying();
      } else {
        detachUnlockListeners();
        stopWebAudioSource();
        if (fallbackAudio) {
          try {
            fallbackAudio.pause();
          } catch {}
        }
      }
    },
    setDucked(nextDucked: boolean) {
      ducked = nextDucked;
      if (disposed) return;
      const vol = targetVolume();
      if (bgmGain && activeCtx && activeCtx.state !== 'closed') {
        try {
          bgmGain.gain.setTargetAtTime(vol, activeCtx.currentTime, 0.08);
        } catch {}
      }
      if (fallbackAudio) {
        fallbackAudio.volume = vol;
      }
    },
    nudgeResume() {
      if (disposed || !enabled) return;
      if (activeCtx && activeCtx.state === 'suspended') {
        activeCtx.resume().catch(() => {});
      }
      if (!bufferSource || usingFallback) {
        ensurePlaying();
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      enabled = false;
      detachUnlockListeners();
      if (visibilityAttached && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
        visibilityAttached = false;
      }
      if (watchdogTimer) {
        clearInterval(watchdogTimer);
        watchdogTimer = null;
      }
      stopWebAudioSource();
      if (bgmGain) {
        try {
          bgmGain.disconnect();
        } catch {}
        bgmGain = null;
      }
      activeCtx = null;
      stopFallbackAudio();
    },
  };
}
