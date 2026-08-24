import { useEffect } from 'react';

export const AutoReloadManager = () => {
  useEffect(() => {
    let lastETag = localStorage.getItem('app_etag_version') || null;

    const checkDeployment = async () => {
      try {
        // Request ringan HEAD ke entrypoint utama
        const res = await fetch(`/?_cb=${Date.now()}`, {
          method: 'HEAD',
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache'
          }
        });

        const currentETag = res.headers.get('etag') || res.headers.get('last-modified') || res.headers.get('x-vercel-id');

        if (currentETag) {
          if (lastETag && lastETag !== currentETag) {
            console.log('🚀 Update baru terdeteksi! Membersihkan cache...');
            localStorage.setItem('app_etag_version', currentETag);

            // Bersihkan semua Service Worker & Cache Storage
            if ('serviceWorker' in navigator) {
              const registrations = await navigator.serviceWorker.getRegistrations();
              for (let reg of registrations) {
                await reg.unregister();
              }
            }

            if ('caches' in window) {
              const keys = await caches.keys();
              await Promise.all(keys.map(k => caches.delete(k)));
            }

            // Hard reload instan
            window.location.reload();
          } else if (!lastETag) {
            localStorage.setItem('app_etag_version', currentETag);
          }
        }
      } catch (err) {
        // Abaikan jika offline / koneksi lambat
      }
    };

    // Cek saat pertama kali load & setiap interval 30 detik
    checkDeployment();
    const interval = setInterval(checkDeployment, 30000);

    // Cek ulang saat window kembali aktif/fokus dari tab lain
    window.addEventListener('focus', checkDeployment);

    // Global ChunkLoadError catcher
    const handleChunkError = (e) => {
      const msg = e.message || '';
      if (
        msg.includes('Loading chunk') ||
        msg.includes('ChunkLoadError') ||
        msg.includes('Failed to fetch dynamically imported module') ||
        msg.includes('Importing a module script failed')
      ) {
        console.warn('⚠️ ChunkLoadError detected. Hard reloading app...');
        if ('caches' in window) {
          caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k)))).finally(() => {
            window.location.reload();
          });
        } else {
          window.location.reload();
        }
      }
    };
    window.addEventListener('error', handleChunkError);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkDeployment);
      window.removeEventListener('error', handleChunkError);
    };
  }, []);

  return null;
};
