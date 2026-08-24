import { useState, useEffect } from 'react';

declare global {
  interface Window {
    deferredPrompt?: any;
    deferredPWAInstallPrompt?: any;
    deferredPWAEvent?: any;
  }
}

export const handleInstallAppDirect = async () => {
  const promptEvent =
    (window as any).deferredPrompt ||
    (window as any).deferredPWAInstallPrompt ||
    (window as any).deferredPWAEvent;

  if (promptEvent) {
    try {
      promptEvent.prompt();
      const choiceResult = await promptEvent.userChoice;
      console.log('User response:', choiceResult.outcome);
      if (choiceResult && choiceResult.outcome === 'accepted') {
        window.deferredPrompt = null;
        (window as any).deferredPWAInstallPrompt = null;
        (window as any).deferredPWAEvent = null;
        try {
          localStorage.setItem('pwa_installed', 'true');
        } catch (err) {}
      }
    } catch (err) {
      console.warn('PWA prompt execution error:', err);
    } finally {
      window.deferredPrompt = null;
      (window as any).deferredPWAInstallPrompt = null;
      (window as any).deferredPWAEvent = null;
    }
  } else {
    console.log('Prompt PWA belum tersedia atau aplikasi sudah terpasang.');
  }
};

export const enableSystemNotifications = async () => {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    alert('Browser/HP Anda tidak mendukung notifikasi sistem.');
    return false;
  }

  const permission = await Notification.requestPermission();

  if (permission === 'granted') {
    try {
      const registration = await navigator.serviceWorker.ready;
      if (registration && registration.showNotification) {
        registration.showNotification('🎉 Notifikasi Entong Store Aktif!', {
          body: 'Kamu akan menerima notifikasi langsung di status bar HP saat ada pesan baru dari admin.',
          icon: '/logo-entong.png',
          badge: '/logo-entong.png',
          vibrate: [100, 50, 100]
        } as any);
      } else {
        new Notification('🎉 Notifikasi Entong Store Aktif!', {
          body: 'Kamu akan menerima notifikasi langsung di status bar HP saat ada pesan baru dari admin.',
          icon: '/logo-entong.png'
        });
      }
    } catch (err) {
      new Notification('🎉 Notifikasi Entong Store Aktif!', {
        body: 'Kamu akan menerima notifikasi langsung di status bar HP saat ada pesan baru dari admin.',
        icon: '/logo-entong.png'
      });
    }
    return true;
  } else {
    console.warn('Izin notifikasi ditolak oleh pengguna.');
    return false;
  }
};

export const requestNotificationPermission = enableSystemNotifications;

export function usePwaInstall() {
  const [installable, setInstallable] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(
      (window as any).deferredPrompt ||
      (window as any).deferredPWAInstallPrompt ||
      (window as any).deferredPWAEvent
    );
  });

  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isStandaloneMode =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true ||
      localStorage.getItem('pwa_installed') === 'true';
    return isStandaloneMode;
  });

  useEffect(() => {
    const handleReady = () => setInstallable(true);
    window.addEventListener('pwa-ready', handleReady);
    window.addEventListener('pwa-ready-to-install', handleReady);

    const checkInstalled = () => {
      const isStandaloneMode =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true ||
        localStorage.getItem('pwa_installed') === 'true';

      if (isStandaloneMode) {
        setIsInstalled(true);
      }
    };

    checkInstalled();

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      (window as any).deferredPrompt = e;
      (window as any).deferredPWAInstallPrompt = e;
      (window as any).deferredPWAEvent = e;
      setInstallable(true);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallable(false);
      window.deferredPrompt = null;
      (window as any).deferredPWAInstallPrompt = null;
      (window as any).deferredPWAEvent = null;
      try {
        localStorage.setItem('pwa_installed', 'true');
      } catch (err) {}
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('pwa-ready', handleReady);
      window.removeEventListener('pwa-ready-to-install', handleReady);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = async () => {
    await handleInstallAppDirect();
  };

  const triggerInstall = async () => {
    await handleInstallAppDirect();
  };

  return {
    installable,
    isInstalled,
    deferredPrompt: (window as any).deferredPrompt || (window as any).deferredPWAInstallPrompt,
    promptInstall,
    triggerInstall,
    handleInstallAppDirect,
    requestNotificationPermission,
    setIsInstalled
  };
}

