import React from 'react';
import { usePwaInstall, handleInstallAppDirect } from '../hooks/usePwaInstall';
import { Download } from 'lucide-react';

export { handleInstallAppDirect };

interface InstallPwaButtonProps {
  className?: string;
  variant?: 'primary' | 'card' | 'compact';
}

export const InstallPwaButton: React.FC<InstallPwaButtonProps> = ({
  className = '',
  variant = 'primary',
}) => {
  const { isInstalled, promptInstall } = usePwaInstall();

  if (isInstalled) return null;

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (typeof promptInstall === 'function') {
      await promptInstall();
    } else {
      await handleInstallAppDirect();
    }
  };

  if (variant === 'card') {
    return (
      <div
        className={`p-5 sm:p-6 bg-slate-900 border border-slate-800 rounded-3xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl relative overflow-hidden ${className}`}
      >
        <div className="flex items-start gap-4 text-left w-full sm:w-auto">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 shadow-inner">
            <Download className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm sm:text-base font-black text-white">
                Pasang Aplikasi Entong Store
              </h4>
              <span className="px-2 py-0.5 bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold rounded-full">
                PWA
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed mt-1 max-w-lg">
              Akses cepat langsung dari layar utama HP / Desktop Anda tanpa perlu buka browser berulang kali.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClick}
          className="w-full sm:w-auto px-5 py-3 bg-[#00E676] hover:bg-[#00c853] text-[#0B0F19] font-black rounded-2xl text-xs flex items-center justify-center gap-2.5 transition-all duration-200 active:scale-[0.98] shadow-lg shadow-emerald-500/20 cursor-pointer shrink-0"
          title="Instal Aplikasi Entong Store"
        >
          <Download className="w-4 h-4" />
          <span>Install Aplikasi</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#00E676] hover:bg-[#00c853] text-[#0B0F19] font-black text-xs shadow-lg shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer ${className}`}
      title="Instal Aplikasi Entong Store"
    >
      <Download className="w-4 h-4" />
      <span>Install Aplikasi</span>
    </button>
  );
};
