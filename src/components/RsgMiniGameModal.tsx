import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { User } from '../types.ts';
import { ensureSessionRecovered, getAuthHeaders, getAuthToken } from '../utils/authToken.ts';
import { getUnifiedBalance, syncUnifiedBalance } from '../utils/wallet.ts';
import { CrashAdjustKind, CrashEngineSnapshot, CrashGameEngine } from '../engines/crashGameEngine.ts';

export type RsgGameId = 'rsg_crash' | 'rsg_coinflip' | 'rsg_keno';

interface RsgGameMeta {
  apiKey: 'rsg-crash' | 'rsg-coinflip' | 'rsg-keno';
  url: string;
  title: string;
}

const RSG_GAME_META: Record<RsgGameId, RsgGameMeta> = {
  rsg_crash: {
    apiKey: 'rsg-crash',
    url: '/rsg-games/games/crash/mobile.html?v=9',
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

interface CrashHistoryRound {
  roundId: number;
  crashAt: number;
  endedAt?: number | null;
}

interface CrashHistoryBet {
  betId: string;
  roundId: number;
  betAmount: number;
  status: string;
  cashoutMult?: number | null;
  winAmount?: number;
  createdAt?: number;
}

interface RsgMiniGameModalProps {
  gameId: RsgGameId;
  title?: string;
  currentUser?: User | null;
  onUpdateUser?: (user: User) => void;
  onWalletSynced?: (balance: number, walletVersion?: number) => void;
  onClose: () => void;
}

export const RsgMiniGameModal: React.FC<RsgMiniGameModalProps> = ({
  gameId,
  title,
  currentUser,
  onUpdateUser,
  onWalletSynced,
  onClose,
}) => {
  const meta = RSG_GAME_META[gameId];
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const crashEngineRef = useRef<CrashGameEngine | null>(null);
  const currentUserRef = useRef<User | null | undefined>(currentUser);
  const onUpdateUserRef = useRef(onUpdateUser);
  const onWalletSyncedRef = useRef(onWalletSynced);
  const liveBalanceRef = useRef<number>(getUnifiedBalance(currentUser));
  const lastWalletVersionRef = useRef<number>(Number((currentUser as any)?.walletVersion || 0));
  const [loaded, setLoaded] = useState(false);
  const [sheet, setSheet] = useState<'none' | 'info' | 'history'>('none');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [historyRounds, setHistoryRounds] = useState<CrashHistoryRound[]>([]);
  const [historyMyBets, setHistoryMyBets] = useState<CrashHistoryBet[]>([]);

  currentUserRef.current = currentUser;
  onUpdateUserRef.current = onUpdateUser;
  onWalletSyncedRef.current = onWalletSynced;

  const commitWalletBalance = useCallback((balance: number, walletVersion?: number) => {
    if (!Number.isFinite(balance)) return false;
    const ver =
      typeof walletVersion === 'number' && Number.isFinite(walletVersion) && walletVersion > 0
        ? Math.floor(walletVersion)
        : 0;
    if (ver > 0 && lastWalletVersionRef.current > 0 && ver < lastWalletVersionRef.current) {
      return false;
    }
    if (ver > lastWalletVersionRef.current) {
      lastWalletVersionRef.current = ver;
    }
    const safeBal = Math.max(0, Math.floor(balance));
    liveBalanceRef.current = safeBal;
    if (onWalletSyncedRef.current) {
      onWalletSyncedRef.current(safeBal, ver > 0 ? ver : undefined);
    } else if (currentUserRef.current && onUpdateUserRef.current) {
      const next = syncUnifiedBalance(currentUserRef.current, safeBal) as User & { walletVersion?: number };
      if (ver > 0) next.walletVersion = ver;
      onUpdateUserRef.current(next);
    }
    return true;
  }, []);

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

  const sendInitToIframe = useCallback(
    (balanceOverride?: number, versionOverride?: number) => {
      const token = getAuthToken() || '';
      const bal =
        typeof balanceOverride === 'number' && Number.isFinite(balanceOverride)
          ? Math.max(0, Math.floor(balanceOverride))
          : liveBalanceRef.current;
      const ver =
        typeof versionOverride === 'number' && Number.isFinite(versionOverride) && versionOverride > 0
          ? Math.floor(versionOverride)
          : lastWalletVersionRef.current > 0
            ? lastWalletVersionRef.current
            : undefined;
      postToIframe({
        type: 'rsg_init',
        token,
        balance: bal,
        walletVersion: ver,
        userId: Number(currentUserRef.current?.id) || 0,
      });
    },
    [postToIframe]
  );

  const postCrashSnapshot = useCallback(
    (snapshot?: CrashEngineSnapshot | null) => {
      const snap = snapshot ?? crashEngineRef.current?.getSnapshot();
      if (!snap) return;
      postToIframe({ type: 'rsg_crash_engine_state', snapshot: snap });
    },
    [postToIframe]
  );

  const loadCrashHistory = useCallback(async () => {
    if (gameId !== 'rsg_crash') return;
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const res = await fetch('/api/games/rsg-crash/history', {
        method: 'GET',
        credentials: 'include',
        headers: getAuthHeaders({ Accept: 'application/json' }),
      });
      if (!res.ok) throw new Error('تعذر تحميل السجل الآن');
      const data = await res.json();
      setHistoryRounds(Array.isArray(data?.rounds) ? data.rounds : []);
      setHistoryMyBets(Array.isArray(data?.myBets) ? data.myBets : []);
    } catch (err: any) {
      setHistoryError(err?.message || 'تعذر تحميل السجل الآن');
    } finally {
      setHistoryLoading(false);
    }
  }, [gameId]);

  useEffect(() => {
    const fallbackTimer = window.setTimeout(() => setLoaded(true), 1400);
    return () => window.clearTimeout(fallbackTimer);
  }, [meta.url]);

  // Headless CrashGameEngine lifecycle + WS event forwarding
  useEffect(() => {
    if (gameId !== 'rsg_crash') return;

    const engine = new CrashGameEngine({
      userId: Number(currentUserRef.current?.id) || 0,
      initialBalance: liveBalanceRef.current,
      initialWalletVersion: lastWalletVersionRef.current,
      onWalletSync: (bal, wv) => {
        commitWalletBalance(bal, wv);
      },
      onSnapshot: (snapshot) => {
        postToIframe({ type: 'rsg_crash_engine_state', snapshot });
      },
    });
    crashEngineRef.current = engine;
    void engine.refresh(true);

    const onGlobalCrashEvent = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (!detail || !detail.state) return;
      engine.handleWsState(detail.state, detail.event || 'ws');
    };
    const onOnline = () => {
      void engine.refresh(true);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void engine.refresh(true);
      }
    };

    window.addEventListener('rsg-crash-event', onGlobalCrashEvent as EventListener);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('rsg-crash-event', onGlobalCrashEvent as EventListener);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      engine.destroy();
      if (crashEngineRef.current === engine) {
        crashEngineRef.current = null;
      }
    };
  }, [commitWalletBalance, gameId, postToIframe]);

  useEffect(() => {
    const propVer = Number((currentUser as any)?.walletVersion || 0);
    const nextBal = getUnifiedBalance(currentUser);
    if (propVer > 0 && lastWalletVersionRef.current > 0 && propVer < lastWalletVersionRef.current) {
      return;
    }
    if (propVer > lastWalletVersionRef.current) {
      lastWalletVersionRef.current = propVer;
    }
    liveBalanceRef.current = nextBal;
    if (crashEngineRef.current && gameId === 'rsg_crash') {
      crashEngineRef.current.setExternalWallet(
        Number(currentUser?.id) || 0,
        nextBal,
        propVer > 0 ? propVer : undefined
      );
    }
    if (loaded) {
      sendInitToIframe(nextBal, propVer > 0 ? propVer : undefined);
    }
  }, [
    currentUser?.id,
    currentUser?.coins,
    currentUser?.gifts,
    (currentUser as any)?.walletVersion,
    gameId,
    loaded,
    sendInitToIframe,
  ]);

  // Legacy session sync for non-Crash RSG games (Coinflip / Keno)
  useEffect(() => {
    if (gameId === 'rsg_crash') return;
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
        if (typeof data.balance === 'number' && Number.isFinite(data.balance)) {
          const accepted = commitWalletBalance(data.balance, data.walletVersion);
          if (accepted) {
            sendInitToIframe(Math.max(0, Math.floor(data.balance)), data.walletVersion);
          }
        }
      } catch {
        // non-fatal
      }
    };
    void syncSession();
    const onOnline = () => {
      void syncSession();
    };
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
  }, [commitWalletBalance, gameId, meta.apiKey, sendInitToIframe]);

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

      if (d.type === 'rsg_crash_cmd' && gameId === 'rsg_crash') {
        const engine = crashEngineRef.current;
        if (!engine) return;
        const panelId: 1 | 2 = Number(d.panelId) === 2 ? 2 : 1;
        switch (d.cmd) {
          case 'pressMain':
            engine.pressMain(panelId);
            break;
          case 'adjust':
            if (typeof d.how === 'string') {
              engine.adjust(panelId, d.how as CrashAdjustKind);
            }
            break;
          case 'toggleAuto':
            engine.toggleAuto(panelId);
            break;
          case 'toggleAutoCash':
            engine.toggleAutoCash(panelId);
            break;
          case 'stepAutoCash':
            engine.stepAutoCash(panelId, typeof d.dir === 'number' ? d.dir : 1);
            break;
          case 'refresh':
            void engine.refresh(true);
            break;
        }
        return;
      }

      if (d.type === 'rsg_ready' || d.type === 'rsg_need_auth') {
        if (!getAuthToken() || d.type === 'rsg_need_auth') {
          void ensureSessionRecovered()
            .catch(() => null)
            .finally(() => {
              sendInitToIframe();
              if (gameId === 'rsg_crash') postCrashSnapshot();
            });
        } else {
          sendInitToIframe();
          if (gameId === 'rsg_crash') postCrashSnapshot();
        }
      } else if (d.type === 'rsg_wallet' && typeof d.balance === 'number' && Number.isFinite(d.balance)) {
        commitWalletBalance(d.balance, d.walletVersion);
      } else if (d.rsg === 'info' || d.rsg === 'how') {
        setSheet('info');
      } else if (d.rsg === 'history') {
        setSheet('history');
        void loadCrashHistory();
      } else if (d.rsg === 'close') {
        postToIframe({ type: 'rsg_stop_audio' });
        onClose();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      postToIframe({ type: 'rsg_stop_audio' });
    };
  }, [commitWalletBalance, gameId, loadCrashHistory, onClose, postCrashSnapshot, postToIframe, sendInitToIframe]);

  const handleModalClose = useCallback(() => {
    postToIframe({ type: 'rsg_stop_audio' });
    onClose();
  }, [onClose, postToIframe]);

  return (
    <div
      onClick={handleModalClose}
      className="fixed inset-0 z-[120] bg-black/55 flex flex-col items-center justify-end select-none overflow-hidden"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-[420px] h-[74dvh] max-h-[675px] min-h-[510px] rounded-t-[28px] border-t-2 border-x ${RSG_THEME_BORDER[gameId]} bg-[#0b0a18] flex flex-col overflow-hidden pointer-events-auto`}
        style={{
          paddingBottom: 'var(--safe-bottom, 0px)',
        }}
      >
        {/* Slim 36px header bar */}
        <div className="relative h-[36px] shrink-0 px-3 flex items-center justify-between bg-[#0f0c24] border-b border-white/10">
          <button
            type="button"
            onClick={handleModalClose}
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

        {/* Original HTML5 game viewport */}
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
              if (gameId === 'rsg_crash') {
                postCrashSnapshot();
              }
              window.setTimeout(() => {
                sendInitToIframe();
                if (gameId === 'rsg_crash') postCrashSnapshot();
              }, 220);
            }}
            className="w-full h-full border-0 bg-[#0b0a18] block pointer-events-auto"
            allow="autoplay; fullscreen"
          />

          {sheet !== 'none' && (
            <div
              dir="rtl"
              onClick={() => setSheet('none')}
              className="absolute inset-0 z-20 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full max-w-[360px] max-h-[82%] rounded-2xl border ${
                  gameId === 'rsg_crash'
                    ? 'border-cyan-400/50'
                    : gameId === 'rsg_coinflip'
                    ? 'border-amber-400/50'
                    : 'border-fuchsia-400/50'
                } bg-[#0f0c24] text-white flex flex-col overflow-hidden shadow-2xl`}
              >
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between shrink-0">
                  <span className={`text-sm font-black ${RSG_THEME_ACCENT[gameId]}`}>
                    {sheet === 'info'
                      ? gameId === 'rsg_crash'
                        ? 'قواعد لعبة الصاروخ (Crash 🚀)'
                        : gameId === 'rsg_coinflip'
                        ? 'قواعد لعبة العملة (Coinflip 🪙)'
                        : 'قواعد وجدول أرباح كينو (Keno 🎱)'
                      : 'سجل الجولات ورهاناتي'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSheet('none')}
                    className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                    aria-label="إغلاق"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {sheet === 'info' ? (
                  <div className="p-4 overflow-y-auto space-y-2.5 text-xs leading-relaxed text-white/90">
                    {gameId === 'rsg_crash' ? (
                      <>
                        <p>• مدة الرهان في كل جولة <strong className="text-cyan-300">15 ثانية</strong> فقط قبل الإطلاق.</p>
                        <p>• يُسمح بـ <strong className="text-amber-300">رهان واحد فقط</strong> لكل لاعب في الجولة الواحدة.</p>
                        <p>• يتم خصم قيمة الرهان فوراً من رصيدك الفعلي في قاعدة البيانات عند تأكيده.</p>
                        <p>• <strong className="text-rose-300">لا يمكن إلغاء الرهان بعد تثبيته.</strong></p>
                        <p>• اضغط <strong>COLLECT</strong> أثناء الطيران لسحب أرباحك عند المضاعف الحالي، أو فعّل <strong>Auto Collect</strong> للسحب التلقائي.</p>
                        <p>• إذا انفجر الصاروخ قبل السحب يُخصم مبلغ الرهان للجولة.</p>
                      </>
                    ) : gameId === 'rsg_coinflip' ? (
                      <>
                        <p>• اختر إما <strong className="text-amber-300">صورة (Heads)</strong> أو <strong className="text-cyan-300">كتابة (Tails)</strong> واقلب العملة.</p>
                        <p>• كل تخمين صحيح يضاعف أرباحك بسلسلة متتالية تصل إلى <strong className="text-amber-300">10 رميات متتالية</strong> (أكثر من 960x مضاعف!).</p>
                        <p>• اضغط <strong>COLLECT</strong> في أي لحظة أثناء السلسلة لصرف أرباحك فوراً إلى محفظتك.</p>
                        <p>• إذا كانت النتيجة غير مطابقة لاختيارك تنتهي الجولة ويُخصم الرهان المبدئي فقط.</p>
                        <p>• وضع <strong>AUTO</strong> يتيح لك اختيار مسار الرميات واللعب التلقائي بأمان مع إيقاف الخسارة والأرباح.</p>
                        <p>• جميع الجولات تُحفظ على السيرفر وتستعيد حالتك حتى بعد الخروج أو تحديث الصفحة.</p>
                      </>
                    ) : (
                      <>
                        <p>• اختر من <strong className="text-fuchsia-300">1 إلى 10 أرقام</strong> من لوحة الأرقام (1 إلى 40).</p>
                        <p>• اختر مستوى المخاطرة المفضل لديك: <strong className="text-emerald-300">كلاسيكي</strong>، <strong className="text-amber-300">متوسط</strong>، أو <strong className="text-rose-300">مرتفع</strong>.</p>
                        <p>• اضغط <strong>PLAY</strong> ليسحب السيرفر 10 كرات عشوائية بنظام CSPRNG عادل ومطابق لنسبة RTP 94%.</p>
                        <p>• كلما زاد عدد الأرقام المطابقة مع كرات السحب ارتفع مضاعف الفوز حسب جدول الأرباح.</p>
                        <p>• يتم قيد الأرباح ذرياً وفوراً إلى رصيدك المسجل على السيرفر.</p>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="p-3 overflow-y-auto space-y-4 text-xs">
                    {historyLoading ? (
                      <div className="py-8 text-center text-white/60">جاري تحميل السجل...</div>
                    ) : historyError ? (
                      <div className="py-6 text-center text-rose-300 space-y-2">
                        <div>{historyError}</div>
                        <button
                          type="button"
                          onClick={() => void loadCrashHistory()}
                          className="px-3 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 cursor-pointer"
                        >
                          إعادة المحاولة
                        </button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <div className="text-[11px] font-bold text-white/70 mb-2">آخر الجولات</div>
                          {historyRounds.length === 0 ? (
                            <div className="text-white/40 text-[11px]">لا توجد جولات مسجلة بعد</div>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {historyRounds.slice(0, 20).map((r) => (
                                <span
                                  key={r.roundId}
                                  className={`px-2 py-0.5 rounded-md font-bold text-[11px] border ${
                                    Number(r.crashAt) >= 2
                                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                                      : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                                  }`}
                                >
                                  {Number(r.crashAt).toFixed(2)}x
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div>
                          <div className="text-[11px] font-bold text-white/70 mb-2">رهاناتي</div>
                          {historyMyBets.length === 0 ? (
                            <div className="text-white/40 text-[11px]">لا توجد رهانات مسجلة لحسابك بعد</div>
                          ) : (
                            <div className="space-y-1.5">
                              {historyMyBets.slice(0, 20).map((b) => {
                                const isWin = b.status === 'cashed';
                                const isLost = b.status === 'crashed';
                                const isCancelled = b.status === 'cancelled';
                                return (
                                  <div
                                    key={b.betId}
                                    className="px-2.5 py-2 rounded-lg bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                                  >
                                    <div>
                                      <div className="font-bold text-white">
                                        جولة #{b.roundId} · {Number(b.betAmount || 0).toLocaleString('en-US')}
                                      </div>
                                      <div className="text-[10px] text-white/55">
                                        {isWin
                                          ? `سحب عند ${Number(b.cashoutMult || 1).toFixed(2)}x`
                                          : isLost
                                            ? 'خسارة'
                                            : isCancelled
                                              ? 'مُسترد'
                                              : 'قيد التنفيذ'}
                                      </div>
                                    </div>
                                    <div
                                      className={`font-black text-[11px] ${
                                        isWin ? 'text-emerald-300' : isLost ? 'text-rose-300' : 'text-amber-300'
                                      }`}
                                    >
                                      {isWin
                                        ? `+${Number(b.winAmount || 0).toLocaleString('en-US')}`
                                        : isLost
                                          ? `-${Number(b.betAmount || 0).toLocaleString('en-US')}`
                                          : 'LOCKED'}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
