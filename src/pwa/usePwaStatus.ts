import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export interface PwaStatus {
  offlineReady: boolean;
  isOffline: boolean;
}

export function usePwaStatus(): PwaStatus {
  const isNativeAndroid = import.meta.env.VITE_APP_TARGET === 'android';
  const [offlineReady, setOfflineReady] = useState<boolean>(isNativeAndroid);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if (isNativeAndroid) {
      setOfflineReady(true);
      return () => {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
      };
    }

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
  }, [isNativeAndroid]);

  return { offlineReady, isOffline };
}
