import React, { useState, useEffect } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(
    typeof window !== 'undefined' ? (window as any).deferredPWAInstallPrompt || (window as any).deferredPrompt || null : null
  );
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showIOSModal, setShowIOSModal] = useState(false);
  const [canInstall, setCanInstall] = useState(false);

  useEffect(() => {
    const isStandaloneMode =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true ||
      localStorage.getItem('pwa_installed') === 'true';

    setIsStandalone(isStandaloneMode);
    if (isStandaloneMode) return;

    const ua = window.navigator.userAgent.toLowerCase();
    const isApple = /iphone|ipad|ipod/.test(ua);
    if (isApple) {
      setIsIOS(true);
      setCanInstall(true);
    }

    const handlePromptReady = () => {
      const p = (window as any).deferredPWAInstallPrompt || (window as any).deferredPrompt;
      if (p) {
        setDeferredPrompt(p);
        setCanInstall(true);
      }
    };

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      (window as any).deferredPWAInstallPrompt = e;
      (window as any).deferredPrompt = e;
      setDeferredPrompt(e);
      setCanInstall(true);
    };

    const handleAppInstalled = () => {
      setCanInstall(false);
      setDeferredPrompt(null);
      (window as any).deferredPWAInstallPrompt = null;
      (window as any).deferredPrompt = null;
      try {
        localStorage.setItem('pwa_installed', 'true');
      } catch (err) {}
    };

    window.addEventListener('pwa-prompt-ready', handlePromptReady);
    window.addEventListener('pwa-ready', handlePromptReady);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    if ((window as any).deferredPWAInstallPrompt || (window as any).deferredPrompt) {
      setCanInstall(true);
    }

    return () => {
      window.removeEventListener('pwa-prompt-ready', handlePromptReady);
      window.removeEventListener('pwa-ready', handlePromptReady);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isIOS) {
      setShowIOSModal(true);
      return;
    }

    const promptEvent = deferredPrompt || (window as any).deferredPWAInstallPrompt || (window as any).deferredPrompt;
    if (promptEvent) {
      try {
        promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === 'accepted') {
          setCanInstall(false);
          try {
            localStorage.setItem('pwa_installed', 'true');
          } catch (err) {}
        }
      } catch (err) {
        console.warn('Install prompt error:', err);
      }
      setDeferredPrompt(null);
      (window as any).deferredPWAInstallPrompt = null;
      (window as any).deferredPrompt = null;
    } else {
      // Fallback info if native prompt not yet fired
      console.log('PWA prompt belum tersedia.');
    }
  };

  if (isStandalone || !canInstall) return null;

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className="flex items-center gap-2 bg-[#00E676] hover:bg-emerald-400 text-slate-950 font-black px-4 py-2 rounded-xl text-xs sm:text-sm transition-all shadow-lg shadow-emerald-500/20 active:scale-95 cursor-pointer"
      >
        <Download className="w-4 h-4" />
        <span>Install Aplikasi</span>
      </button>

      {showIOSModal && (
        <div className="fixed inset-0 z-[99999] flex items-end sm:items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-[#161b22] border border-slate-700/60 rounded-2xl p-5 text-white shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Download className="w-5 h-5 text-emerald-400" />
                Pasang ke Layar Utama
              </h3>
              <button onClick={() => setShowIOSModal(false)} className="text-slate-400 hover:text-white p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-300 mb-4 leading-relaxed">
              Browser Safari membutuhkan langkah manual untuk memasang Entong Store:
            </p>
            <div className="space-y-3 text-xs bg-[#0d1117] p-3.5 rounded-xl border border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-800 rounded-lg text-cyan-400"><Share className="w-4 h-4" /></div>
                <span>1. Ketuk tombol <b>Bagikan (Share)</b> di bar bawah Safari.</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-800 rounded-lg text-emerald-400"><PlusSquare className="w-4 h-4" /></div>
                <span>2. Gulir ke bawah lalu pilih <b>Tambah ke Layar Utama</b>.</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowIOSModal(false)}
              className="mt-5 w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-medium rounded-xl text-xs cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
