import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

// Only register Service Worker on http/https origins; skip safely in file:// or Capacitor APK WebViews
try {
  const isWebProtocol =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'https:' || window.location.protocol === 'http:');
  const isCapacitorNative =
    typeof window !== 'undefined' &&
    Boolean((window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());

  if (isWebProtocol && !isCapacitorNative && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    registerSW({
      immediate: true,
      onRegisterError() {
        // Ignore SW errors on restricted WebViews so app launch never fails
      },
    });
  }
} catch {
  // Ignore Service Worker registration failures in APK WebViews
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
