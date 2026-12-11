'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect } from 'react';
import { Sun, Bell, Moon, ArrowRight, ShieldCheck, MessageCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';
import { getAccessToken } from '@/lib/auth/auth-token-storage';
import { PwaInstallManager } from '@/components/pwa/pwa-install-manager';
import { persistPreference } from '@/lib/preferences/preferences-storage';
import { usePreferencesStore } from '@/stores/preferences/preferences-provider';

export default function Home() {
  const { t, locale, setLocale } = useI18n();

  const [hasToken, setHasToken] = useState(false);

  const setThemeMode = usePreferencesStore((s) => s.setThemeMode);
  const resolvedThemeMode = usePreferencesStore((s) => s.resolvedThemeMode);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHasToken(Boolean(getAccessToken()));
  }, []);

  const isDark = resolvedThemeMode === 'dark';

  const handleToggleTheme = () => {
    const nextMode = isDark ? 'light' : 'dark';
    setThemeMode(nextMode);
    persistPreference('theme_mode', nextMode);
  };

  const highlights = [
    {
      icon: MessageCircle,
      title: t.landing.highlight1Title,
      description: t.landing.highlight1Description,
    },
    {
      icon: Bell,
      title: t.landing.highlight2Title,
      description: t.landing.highlight2Description,
    },
    {
      icon: ShieldCheck,
      title: t.landing.highlight3Title,
      description: t.landing.highlight3Description,
    },
  ];

  return (
    <main className="bg-background text-foreground min-h-dvh">
      <div className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-6xl flex-col px-4 py-5 sm:px-6 lg:px-10">
        <header className="flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="bg-primary/10 ring-primary/15 flex size-9 items-center justify-center rounded-lg ring-1">
              <Image
                width={22}
                height={22}
                alt={t.landing.brand}
                src="/images/logo.png"
                className="size-5.5 object-contain"
              />
            </div>
            <span className="text-base font-semibold tracking-tight">{t.landing.brand}</span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button
              size="sm"
              type="button"
              variant="ghost"
              onClick={() => setLocale(locale === 'en' ? 'vi' : 'en')}
              className="text-muted-foreground hover:text-foreground h-8 px-2.5 text-xs font-medium uppercase"
            >
              {locale === 'en' ? 'VI' : 'EN'}
            </Button>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              onClick={handleToggleTheme}
              aria-label={isDark ? t.shell.switchToLight : t.shell.switchToDark}
            >
              {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
            {!hasToken ? (
              <>
                <Button asChild size="sm" variant="ghost" className="hidden sm:inline-flex">
                  <Link href="/login">{t.landing.login}</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/register">{t.landing.register}</Link>
                </Button>
              </>
            ) : (
              <Button asChild size="sm">
                <Link href="/home">
                  {t.landing.goHome}
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            )}
          </div>
        </header>

        <section className="flex flex-1 items-center py-12 sm:py-16">
          <div className="max-w-3xl">
            <p className="text-primary mb-4 text-xs font-semibold tracking-[0.2em] uppercase sm:text-sm">
              {t.landing.eyebrow}
            </p>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
              {t.landing.headlineStart}
              <span className="text-primary block">{t.landing.headlineHighlight}</span>
            </h1>
            <p className="text-muted-foreground mt-5 max-w-2xl text-base leading-relaxed sm:text-lg">
              {t.landing.description}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {!hasToken ? (
                <>
                  <Button asChild size="lg">
                    <Link href="/register">
                      {t.landing.createAccount}
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="outline">
                    <Link href="/login">{t.landing.login}</Link>
                  </Button>
                </>
              ) : (
                <Button asChild size="lg">
                  <Link href="/home">
                    {t.landing.goHome}
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </section>

        <section className="border-border grid gap-4 border-t py-8 md:grid-cols-3">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="bg-card text-card-foreground border-border rounded-xl border p-5 shadow-xs"
              >
                <div className="bg-primary/10 text-primary mb-3 flex size-9 items-center justify-center rounded-lg">
                  <Icon className="size-4" />
                </div>
                <h2 className="text-sm font-semibold">{item.title}</h2>
                <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">
                  {item.description}
                </p>
              </article>
            );
          })}
        </section>
      </div>
      <PwaInstallManager />
    </main>
  );
}
