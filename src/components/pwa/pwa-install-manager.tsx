'use client';

import { useState, useEffect } from 'react';
import { X, Download, ExternalLink } from 'lucide-react';

import {
  isIOS,
  isAndroid,
  isWebView,
  isStandalone,
  openInBrowser,
  isPwaInstalled,
  isMobileBrowser,
  openInstalledApp,
  type BeforeInstallPromptEvent,
} from '@/lib/pwa/pwa-install';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';

type ManagerState = 'ios' | 'hidden' | 'browser' | 'install' | 'installed';

export function PwaInstallManager() {
  const { t } = useI18n();

  const [state, setState] = useState<ManagerState>('hidden');
  const [showInstructions, setShowInstructions] = useState(false);
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const isBrowserAction = state === 'browser';

  useEffect(() => {
    const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';

    if (!isMobileBrowser(userAgent) || isStandalone()) return;

    let cancelled = false;

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      try {
        window.localStorage.removeItem('pwa-installed');
      } catch {
        // Ignore storage access errors.
      }
      setPrompt(event as BeforeInstallPromptEvent);

      if (!isWebView(userAgent)) {
        setState('install');
      }
    };

    const handleAppInstalled = () => {
      try {
        window.localStorage.setItem('pwa-installed', '1');
      } catch {
        // Ignore storage access errors.
      }
      setPrompt(null);
      setState('installed');
      setShowInstructions(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    const initializeState = async () => {
      const installed = await isPwaInstalled();
      if (cancelled) return;
      if (installed) {
        setState('installed');
        return;
      }

      if (isWebView(userAgent)) {
        setState('browser');
      } else if (isMobileBrowser(userAgent)) {
        setState(isIOS(userAgent) ? 'ios' : 'install');
      }
    };

    void initializeState();

    return () => {
      cancelled = true;
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (!isMobileBrowser(typeof navigator !== 'undefined' ? navigator.userAgent : '')) return null;
  if (isStandalone()) return null;

  if (state === 'hidden') return null;

  const handleAction = async () => {
    if (state === 'installed') {
      if (openInstalledApp() === 'instructions') setShowInstructions(true);
      return;
    }

    if (isBrowserAction) {
      const result = openInBrowser();
      if (result === 'instructions') setShowInstructions(true);
      else {
        window.setTimeout(() => {
          if (document.visibilityState === 'visible') setShowInstructions(true);
        }, 500);
      }
      return;
    }

    if (state === 'ios') {
      setShowInstructions(true);
      return;
    }

    if (await isPwaInstalled()) {
      setState('hidden');
      return;
    }

    if (!prompt) {
      setShowInstructions(true);
      return;
    }

    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') {
        try {
          window.localStorage.setItem('pwa-installed', '1');
        } catch {
          // Ignore storage access errors.
        }
        setState('installed');
      }
    } catch {
      setShowInstructions(true);
    } finally {
      setPrompt(null);
    }
  };

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const instructions = isBrowserAction
    ? isAndroid(ua)
      ? t.pwa.androidInstructions
      : t.pwa.iosBrowserInstructions
    : state === 'ios'
      ? t.pwa.iosInstructions
      : t.pwa.defaultInstructions;

  return (
    <aside className="bg-background text-foreground fixed bottom-4 left-1/2 z-50 flex w-fit max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl border p-3 shadow-lg">
      {isBrowserAction ? (
        <ExternalLink className="mx-2 size-5 shrink-0" />
      ) : (
        <Download className="mx-2 size-5 shrink-0" />
      )}
      <Button size="sm" onClick={handleAction}>
        {state === 'installed'
          ? t.pwa.openTitle
          : isBrowserAction
            ? t.pwa.browserTitle
            : t.pwa.installTitle}
      </Button>
      <Button
        aria-label={t.pwa.close}
        size="icon"
        variant="ghost"
        onClick={() => setState('hidden')}
      >
        <X />
      </Button>
      {showInstructions && (
        <div className="bg-background absolute bottom-full left-1/2 mb-2 w-[400px] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border p-4 text-sm shadow-lg">
          <p className="font-semibold">{t.pwa.howTo}</p>
          <p className="mt-2">{instructions}</p>
          <Button className="mt-3" size="sm" onClick={() => setShowInstructions(false)}>
            {t.pwa.gotIt}
          </Button>
        </div>
      )}
    </aside>
  );
}
