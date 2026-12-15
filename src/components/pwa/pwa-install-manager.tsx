'use client';

import { useRef, useState, useEffect } from 'react';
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

const PWA_DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const PWA_DISMISS_STORAGE_KEY = 'pwa-install-dismissed-at';

function isDismissedRecently(): boolean {
  try {
    const raw = window.localStorage.getItem(PWA_DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const timestamp = Number(raw);
    return Number.isFinite(timestamp) && Date.now() - timestamp < PWA_DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export function PwaInstallManager() {
  const { t } = useI18n();

  const [state, setState] = useState<ManagerState>('hidden');
  const [showInstructions, setShowInstructions] = useState(false);
  const [prompt, setPrompt] = useState<null | BeforeInstallPromptEvent>(null);

  const fallbackTimerRef = useRef<null | number>(null);

  useEffect(() => {
    const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';

    if (!isMobileBrowser(userAgent) || isStandalone() || isDismissedRecently()) return;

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
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const isBrowserAction = state === 'browser';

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
        if (fallbackTimerRef.current !== null) {
          window.clearTimeout(fallbackTimerRef.current);
        }
        fallbackTimerRef.current = window.setTimeout(() => {
          fallbackTimerRef.current = null;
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

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(PWA_DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage access errors.
    }
    setState('hidden');
  };

  return (
    <aside className="bg-card/95 text-card-foreground border-border fixed bottom-4 left-1/2 z-50 flex w-fit max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2.5 rounded-xl border p-2.5 shadow-lg backdrop-blur-md">
      <div className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
        {isBrowserAction ? (
          <ExternalLink className="size-4 shrink-0" />
        ) : (
          <Download className="size-4 shrink-0" />
        )}
      </div>
      <Button size="sm" onClick={handleAction}>
        {state === 'installed'
          ? t.pwa.openTitle
          : isBrowserAction
            ? t.pwa.browserTitle
            : t.pwa.installTitle}
      </Button>
      <Button size="icon-sm" variant="ghost" onClick={handleDismiss} aria-label={t.pwa.close}>
        <X className="size-4" />
      </Button>
      {showInstructions && (
        <div className="bg-popover text-popover-foreground border-border absolute bottom-full left-1/2 mb-2 w-[360px] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border p-4 text-sm shadow-xl">
          <p className="font-semibold">{t.pwa.howTo}</p>
          <p className="text-muted-foreground mt-1.5 leading-relaxed">{instructions}</p>
          <Button size="sm" className="mt-3" onClick={() => setShowInstructions(false)}>
            {t.pwa.gotIt}
          </Button>
        </div>
      )}
    </aside>
  );
}
