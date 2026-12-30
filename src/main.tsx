import React, { StrictMode, ReactNode, ErrorInfo, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {
  installCapacitorOriginShims,
  isBundledCapacitorOrigin,
} from './utils/capacitorOrigin.ts';
import { installAuthFetchGuard } from './utils/authToken.ts';
import { startBackgroundDeviceAssetSync } from './utils/deviceAssetCache.ts';
import { I18nProvider, getAppDirection, getAppLanguage, translateText } from './utils/i18n.tsx';

installCapacitorOriginShims();
installAuthFetchGuard();

const isBundledNativeApk = isBundledCapacitorOrigin();

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && !isBundledNativeApk) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((registration) => {
          registration.update().catch(() => {});
        })
        .catch((err) => {
          console.warn('[PWA] Service Worker registration skipped:', err);
        });
    });
  } else if (navigator.onLine !== false) {
    navigator.serviceWorker.getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    if ('caches' in window) {
      caches.keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .catch(() => {});
    }
  }
}

// Safety polyfills for legacy devices (Android 5/6, Samsung J7, etc.)
if (typeof window !== 'undefined') {
  if (typeof (window as any).globalThis === 'undefined') {
    (window as any).globalThis = window;
  }
  if (typeof (window as any).queueMicrotask === 'undefined') {
    (window as any).queueMicrotask = (cb: () => void) => Promise.resolve().then(cb);
  }
  try {
    const ua = navigator.userAgent || '';
    const isNativeWebView =
      /;\s*wv\)|Capacitor/i.test(ua) ||
      Boolean((window as any).Capacitor?.isNativePlatform?.()) ||
      isBundledNativeApk;
    if (isNativeWebView && document.documentElement) {
      document.documentElement.classList.add('is-native-webview');
    }
  } catch {}
}

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class RootErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[Root Error Caught]", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      const lang = getAppLanguage();
      const dir = getAppDirection();
      const desc = lang === 'ar'
        ? 'نعتذر، حدثت مشكلة غير متوقعة أثناء تحميل واجهة التطبيق على هذا الهاتف. يرجى الضغط أدناه لتحديث الصفحة أو تفريغ الذاكرة المؤقتة.'
        : translateText('تعذر الاتصال بالخادم، حاول مجدداً', lang);
      const reloadLabel = lang === 'ar' ? 'إعادة تحميل التطبيق 🔄' : `${translateText('إعادة المحاولة الآن', lang)} 🔄`;
      return (
        <div style={{
          minHeight: '100vh',
          backgroundColor: '#0D0A18',
          color: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          textAlign: 'center',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          direction: dir
        }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>👑</div>
          <h1 style={{ fontSize: '20px', fontWeight: 'bold', color: '#FDE68A', marginBottom: '12px' }}>
            Lion Chat | Voice Chat
          </h1>
          <p style={{ fontSize: '13px', color: '#DDD6FE', maxWidth: '320px', lineHeight: '1.6', marginBottom: '24px' }}>
            {desc}
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              backgroundColor: '#7C3AED',
              color: '#ffffff',
              fontWeight: 'bold',
              fontSize: '14px',
              padding: '12px 28px',
              borderRadius: '16px',
              border: '1px solid #F59E0B',
              cursor: 'pointer'
            }}
          >
            {reloadLabel}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const BootReadyWrapper: React.FC<{ children: ReactNode }> = ({ children }) => {
  useEffect(() => {
    (window as any).__LION_BOOTED__ = true;
    if (!isBundledNativeApk) {
      startBackgroundDeviceAssetSync();
    }
  }, []);
  return <>{children}</>;
};

const isMobileGoogleAuthFlow =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('mobileGoogleAuth') === '1';

const MobileGoogleAuthPageLazy = React.lazy(() =>
  import('./components/MobileGoogleAuthPage.tsx').then((m) => ({
    default: m.MobileGoogleAuthPage,
  }))
);

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <RootErrorBoundary>
        {isMobileGoogleAuthFlow ? (
          <React.Suspense
            fallback={<div className="min-h-screen bg-[#0D0A18]" />}
          >
            <MobileGoogleAuthPageLazy />
          </React.Suspense>
        ) : (
          <BootReadyWrapper>
            <I18nProvider>
              <App />
            </I18nProvider>
          </BootReadyWrapper>
        )}
      </RootErrorBoundary>
    </StrictMode>
  );
}
