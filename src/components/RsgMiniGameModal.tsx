import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { User } from '../types.ts';
import { ensureSessionRecovered, getAuthHeaders, getAuthToken } from '../utils/authToken.ts';
import { getUnifiedBalance, syncUnifiedBalance } from '../utils/wallet.ts';

export type RsgGameId = 'rsg_crash' | 'rsg_coinflip' | 'rsg_keno';

interface RsgGameMeta {
  apiKey: 'rsg-crash' | 'rsg-coinflip' | 'rsg-keno';
  url: string;
  title: string;
}

const RSG_GAME_META: Record<RsgGameId, RsgGameMeta> = {
  rsg_crash: {
    apiKey: 'rsg-crash',
    url: '/rsg-games/games/crash/mobile.html?v=4',
    title: 'Crash 🚀',
  },
  rsg_coinflip: {
    apiKey: 'rsg-coinflip',
    url: '/rsg-games/games/coinflip/index.html?v=3#mobile',
    title: 'Coinflip 🪙',
  },
  rsg_keno: {
    apiKey: 'rsg-keno',
    url: '/rsg-games/games/keno/keno_playable_version_10_mobile.html?v=3',
    title: 'Keno 🎱',
  },
};

const RSG_THEME_BORDER: Record<RsgGameId, string> = {
  rsg_crash: 'border-cyan-400/70 shadow-[0_-16px_55px_rgba(0,232,255,0.28)]',
  rsg_coinflip: 'border-amber-300/70 shadow-[0_-16px_55px_rgba(251,191,36,0.25)]',
  rsg_keno: 'border-fuchsia-400/70 shadow-[0_-16px_55px_rgba(232,121,249,0.28)]',
};

const RSG_THEME_ACCENT: Record<RsgGameId, string> = {
  rsg_crash: 'text-cyan-300',
  rsg_coinflip: 'text-amber-300',
  rsg_keno: 'text-fuchsia-300',
};

interface RsgMiniGameModalProps {
  gameId: RsgGameId;
  title?: string;
  currentUser?: User | null;
  onUpdateUser?: (user: User) => void;
  onClose: () => void;
}

export const RsgMiniGameModal: React.FC<RsgMiniGameModalProps> = ({
  gameId,
  title,
  currentUser,
  onUpdateUser,
  onClose,
}) => {
  const meta = RSG_GAME_META[gameId];
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const currentUserRef = useRef<User | null | undefined>(currentUser);
  const onUpdateUserRef = useRef(onUpdateUser);
  const liveBalanceRef = useRef<number>(getUnifiedBalance(currentUser));
  const latestCrashStateRef = useRef<any>(null);
  const [loaded, setLoaded] = useState(false);

  currentUserRef.current = currentUser;
  onUpdateUserRef.current = onUpdateUser;

  const postToIframe = useCallback((payload: unknown) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const targetOrigin =
      window.location && window.location.origin && window.location.origin !== 'null'
        ? window.location.origin
        : '*';
    try {
      win.postMessage(payload, targetOrigin);
    } catch {
      try {
        win.postMessage(payload, '*');
      } catch {
        // ignore cross-frame teardown race
      }
    }
  }, []);

  const sendInitToIframe = useCallback((balanceOverride?: number) => {
    const token = getAuthToken() || '';
    const bal = typeof balanceOverride === 'number' && Number.isFinite(balanceOverride)
      ? Math.max(0, Math.floor(balanceOverride))
      : liveBalanceRef.current;
    postToIframe({
      type: 'rsg_init',
      token,
      balance: bal,
      userId: Number(currentUserRef.current?.id) || 0,
    });
    if (gameId === 'rsg_crash' && latestCrashStateRef.current) {
      postToIframe({
        type: 'rsg_crash_state',
        event: 'sync',
        state: latestCrashStateRef.current,
      });
    }
  }, [gameId, postToIframe]);

  useEffect(() => {
    const fallbackTimer = window.setTimeout(() => setLoaded(true), 1400);
    return () => window.clearTimeout(fallbackTimer);
  }, [meta.url]);

  useEffect(() => {
    const nextBal = getUnifiedBalance(currentUser);
    liveBalanceRef.current = nextBal;
    if (loaded) {
      sendInitToIframe(nextBal);
    }
  }, [currentUser?.coins, currentUser?.gifts, loaded, sendInitToIframe]);

  useEffect(() => {
    let cancelled = false;
    const syncSession = async () => {
      if (!getAuthToken()) {
        await ensureSessionRecovered().catch(() => null);
      }
      if (cancelled) return;
      try {
        const res = await fetch(`/api/games/${meta.apiKey}/session`, {
          method: 'GET',
          credentials: 'include',
          headers: getAuthHeaders({ Accept: 'application/json' }),
        });
        const data = res.ok ? await res.json().catch(() => null) : null;
        if (cancelled || !data) return;
        if (data.state && gameId === 'rsg_crash') {
          latestCrashStateRef.current = data.state;
          postToIframe({ type: 'rsg_crash_state', event: 'session', state: data.state });
        }
        if (typeof data.balance === 'number' && Number.isFinite(data.balance)) {
          const safeBal = Math.max(0, Math.floor(data.balance));
          liveBalanceRef.current = safeBal;
          if (currentUserRef.current && onUpdateUserRef.current) {
            onUpdateUserRef.current(syncUnifiedBalance(currentUserRef.current, safeBal));
          }
          sendInitToIframe(safeBal);
        }
      } catch {
        // non-fatal
      }
    };
    void syncSession();
    const onOnline = () => { void syncSession(); };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void syncSession();
      }
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      cancelled = true;
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [gameId, meta.apiKey, postToIframe, sendInitToIframe]);

  useEffect(() => {
    if (gameId !== 'rsg_crash') return;
    const onGlobalCrashEvent = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (!detail || !detail.state) return;
      latestCrashStateRef.current = detail.state;
      postToIframe({
        type: 'rsg_crash_state',
        event: detail.event || 'sync',
        state: detail.state,
      });
    };
    window.addEventListener('rsg-crash-event', onGlobalCrashEvent as EventListener);
    return () => window.removeEventListener('rsg-crash-event', onGlobalCrashEvent as EventListener);
  }, [gameId, postToIframe]);

  useEffect(() => {
    const handleMessage = (ev: MessageEvent) => {
      const iframeWin = iframeRef.current?.contentWindow;
      if (iframeWin && ev.source && ev.source !== iframeWin) return;
      if (
        ev.origin &&
        window.location.origin &&
        window.location.origin !== 'null' &&
        ev.origin !== window.location.origin
      ) {
        return;
      }
      const d = ev.data;
      if (!d || typeof d !== 'object') return;
      if (d.type === 'rsg_ready' || d.type === 'rsg_need_auth') {
        if (!getAuthToken() || d.type === 'rsg_need_auth') {
          void ensureSessionRecovered()
            .catch(() => null)
            .finally(() => sendInitToIframe());
        } else {
          sendInitToIframe();
        }
      } else if (d.type === 'rsg_wallet' && typeof d.balance === 'number' && Number.isFinite(d.balance)) {
        const safeBal = Math.max(0, Math.floor(d.balance));
        liveBalanceRef.current = safeBal;
        if (currentUserRef.current && onUpdateUserRef.current) {
          onUpdateUserRef.current(syncUnifiedBalance(currentUserRef.current, safeBal));
        }
      } else if (d.rsg === 'close') {
        onClose();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onClose, sendInitToIframe]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[120] bg-black/55 flex flex-col items-center justify-end select-none overflow-hidden"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-[420px] h-[74dvh] max-h-[675px] min-h-[510px] rounded-t-[28px] border-t-2 border-x ${RSG_THEME_BORDER[gameId]} bg-[#0b0a18] flex flex-col overflow-hidden pointer-events-auto`}
        style={{
          paddingBottom: 'var(--safe-bottom, 0px)',
        }}
      >
        {/* Slim header bar keeps the close button completely clear of the original game UI */}
        <div className="relative h-[36px] shrink-0 px-3 flex items-center justify-between bg-[#0f0c24] border-b border-white/10">
          <button
            type="button"
            onClick={onClose}
            aria-label={`إغلاق ${title || meta.title}`}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <span className="absolute left-1/2 -translate-x-1/2 top-1.5 w-9 h-1 rounded-full bg-white/25 pointer-events-none" />

          <span className={`text-xs font-black tracking-wide truncate max-w-[200px] ${RSG_THEME_ACCENT[gameId]}`}>
            {title || meta.title}
          </span>
        </div>

        {/* Original HTML5 game viewport — scales uniformly to preserve exact button positions and layout */}
        <div className="relative flex-1 min-h-0 w-full bg-[#0b0a18] overflow-hidden">
          {!loaded && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#0b0a18] pointer-events-none">
              <div className="w-9 h-9 rounded-full border-2 border-cyan-400/30 border-t-cyan-400 animate-spin" />
              <span className="text-xs font-bold text-white/80">{title || meta.title}</span>
            </div>
          )}

          <iframe
            ref={iframeRef}
            src={meta.url}
            title={title || meta.title}
            onLoad={() => {
              setLoaded(true);
              sendInitToIframe();
              window.setTimeout(() => sendInitToIframe(), 250);
            }}
            className="w-full h-full border-0 bg-[#0b0a18] block pointer-events-auto"
            allow="autoplay; fullscreen"
          />
        </div>
      </div>
    </div>
  );
};
