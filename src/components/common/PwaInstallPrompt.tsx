import React, { useState, useEffect } from 'react';
import { InstallPwaButton } from '../InstallPwaButton';

interface PwaInstallPromptProps {
  className?: string;
  variant?: 'card' | 'compact' | 'banner';
}

export const PwaInstallPrompt: React.FC<PwaInstallPromptProps> = ({
  className = '',
  variant = 'card',
}) => {
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true ||
      document.referrer.includes('android-app://') ||
      localStorage.getItem('pwa_installed') === 'true'
    );
  });

  useEffect(() => {
    const checkInstalled = () => {
      const isStandaloneMode =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true ||
        document.referrer.includes('android-app://') ||
        localStorage.getItem('pwa_installed') === 'true';

      setIsInstalled(isStandaloneMode);
    };

    checkInstalled();

    const handleAppInstalled = () => {
      setIsInstalled(true);
      try {
        localStorage.setItem('pwa_installed', 'true');
      } catch (err) {}
    };

    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isInstalled) {
    return null;
  }

  return (
    <InstallPwaButton
      variant={variant === 'compact' ? 'primary' : 'card'}
      className={className}
    />
  );
};
