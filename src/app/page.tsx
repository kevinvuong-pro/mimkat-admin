'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';
import { getAccessToken } from '@/lib/auth/auth-token-storage';
import { PwaInstallManager } from '@/components/pwa/pwa-install-manager';

export default function Home() {
  const { t } = useI18n();

  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHasToken(Boolean(getAccessToken()));
  }, []);

  const highlights = [
    [t.landing.highlight1Title, t.landing.highlight1Description],
    [t.landing.highlight2Title, t.landing.highlight2Description],
    [t.landing.highlight3Title, t.landing.highlight3Description],
  ];

  return (
    <main className="bg-background text-foreground min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-6 py-6 lg:px-10">
        <header className="flex items-center justify-between">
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
            <span className="text-lg font-semibold tracking-tight">{t.landing.brand}</span>
          </Link>
          {!hasToken && (
            <div className="flex items-center gap-2">
              <Button asChild size="sm" variant="ghost">
                <Link href="/login">{t.landing.login}</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register">{t.landing.register}</Link>
              </Button>
            </div>
          )}
        </header>

        <section className="flex flex-1 items-center py-10">
          <div className="max-w-3xl">
            <p className="text-primary mb-5 text-sm font-semibold tracking-[0.25em] uppercase">
              {t.landing.eyebrow}
            </p>
            <h1 className="text-foreground text-5xl font-bold tracking-tight sm:text-7xl">
              {t.landing.headlineStart}
              <span className="text-primary block">{t.landing.headlineHighlight}</span>
            </h1>
            <p className="text-muted-foreground mt-6 max-w-2xl text-lg leading-8">
              {t.landing.description}
            </p>
            {!hasToken ? (
              <Button asChild size="lg" className="mt-9 rounded-full px-6">
                <Link href="/register">{t.landing.createAccount}</Link>
              </Button>
            ) : (
              <Button asChild size="lg" className="mt-9 rounded-full px-6">
                <Link href="/home">{t.landing.goHome}</Link>
              </Button>
            )}
          </div>
        </section>

        <section className="border-border grid gap-4 border-t py-8 md:grid-cols-3">
          {highlights.map(([title, description]) => (
            <article
              key={title}
              className="bg-card text-card-foreground rounded-xl border p-5 shadow-xs"
            >
              <h2 className="font-semibold">{title}</h2>
              <p className="text-muted-foreground mt-2 text-sm leading-6">{description}</p>
            </article>
          ))}
        </section>
      </div>
      <PwaInstallManager />
    </main>
  );
}
