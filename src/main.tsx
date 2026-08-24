import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// 🚀 DAFTARKAN EVENT NATIVE PROMPT DI ROOT APLIKASI
if (typeof window !== 'undefined') {
  (window as any).deferredPWAInstallPrompt = (window as any).deferredPWAInstallPrompt || null;

  window.addEventListener('beforeinstallprompt', (e) => {
    // Cegah browser menampilkan mini-bar default jika ingin dikontrol via tombol
    e.preventDefault();
    // Simpan instance prompt native
    (window as any).deferredPWAInstallPrompt = e;
    (window as any).deferredPWAEvent = e;
    console.log("✅ Native PWA Install Prompt ready to trigger.");
  });

  window.addEventListener('appinstalled', () => {
    (window as any).deferredPWAInstallPrompt = null;
    (window as any).deferredPWAEvent = null;
    try {
      localStorage.setItem('pwa_installed', 'true');
    } catch (err) {}
    console.log("✅ Aplikasi Entong Store berhasil terinstal.");
  });
}

// Register Service Worker for PWA & Push Notifications
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.log('ServiceWorker registration failed: ', err);
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

