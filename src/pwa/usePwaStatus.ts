import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export interface PwaStatus {
  offlineReady: boolean;
  isOffline: boolean;
}

export function usePwaStatus(): PwaStatus {
  const [offlineReady, setOfflineReady] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    // If a controller SW is already active from an earlier visit, mark offline-ready immediately
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      setOfflineReady(true);
    }

    let updateSW: ((reloadPage?: boolean) => Promise<void>) | undefined;
    try {
      updateSW = registerSW({
        immediate: true,
        onOfflineReady() {
          setOfflineReady(true);
        },
        onRegisteredSW(_url, registration) {
          if (registration?.active) {
            setOfflineReady(true);
          }
        },
      });
    } catch {
      // Ignore in non-SW test or dev contexts
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      void updateSW;
    };
  }, []);

  return { offlineReady, isOffline };
}
