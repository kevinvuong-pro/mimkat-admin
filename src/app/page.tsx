'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bell, ArrowRight, ShieldCheck, MessageCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { checkHealth } from '@/services/health';
import { useI18n } from '@/providers/i18n-provider';
import { getAccessToken } from '@/lib/auth/auth-token-storage';
import { PwaInstallManager } from '@/components/pwa/pwa-install-manager';

const subscribeNoop = () => () => {};
const getServerAuthSnapshot = () => null;
const getClientAuthSnapshot = () => Boolean(getAccessToken());

export default function Home() {
  const { t } = useI18n();

  useQuery({
    retry: true,
    queryKey: ['health'],
    queryFn: checkHealth,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10_000),
  });

  const hasToken = useSyncExternalStore(
    subscribeNoop,
    getClientAuthSnapshot,
    getServerAuthSnapshot,
  );

  const highlights = [
    {
      icon: MessageCircle,
      title: t.landing.highlight1Title,
      description: t.landing.highlight1Description,
    },
    {
      icon: ShieldCheck,
      title: t.landing.highlight2Title,
      description: t.landing.highlight2Description,
    },
    {
      icon: Bell,
      title: t.landing.highlight3Title,
      description: t.landing.highlight3Description,
    },
  ];

  return (
    <main className="bg-background text-foreground relative flex min-h-dvh flex-col overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[28rem] bg-[radial-gradient(ellipse_60%_50%_at_50%_-10%,color-mix(in_oklch,var(--primary)_12%,transparent),transparent)]"
      />
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-6 sm:px-6 lg:px-10">
        <header className="flex min-h-9 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="bg-primary/10 ring-primary/15 flex size-9 items-center justify-center rounded-lg ring-1">
              <Image
                priority
                width={22}
                height={22}
                alt={t.landing.brand}
                src="/images/logo.png"
                className="size-5.5 object-contain"
              />
            </div>
            <span className="text-base font-semibold tracking-tight sm:text-lg">
              {t.landing.brand}
            </span>
          </Link>
          <div className="flex min-h-9 items-center gap-2">
            {hasToken === false && (
              <>
                <Button asChild size="sm" variant="ghost">
                  <Link href="/login">{t.landing.login}</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/register">{t.landing.register}</Link>
                </Button>
              </>
            )}
            {hasToken === true && (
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
            <p className="text-primary mb-4 text-xs font-semibold tracking-[0.22em] uppercase sm:text-sm">
              {t.landing.eyebrow}
            </p>
            <h1 className="text-foreground text-4xl font-bold tracking-tight sm:text-6xl lg:text-7xl">
              {t.landing.headlineStart}
              <span className="text-primary block">{t.landing.headlineHighlight}</span>
            </h1>
            <p className="text-muted-foreground mt-5 max-w-2xl text-base leading-relaxed sm:mt-6 sm:text-lg sm:leading-8">
              {t.landing.description}
            </p>
            <div className="mt-8 flex min-h-11 flex-wrap items-center gap-3 sm:mt-9">
              {hasToken === false && (
                <>
                  <Button asChild size="lg" className="rounded-full px-6 shadow-xs">
                    <Link href="/register">
                      {t.landing.createAccount}
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="rounded-full px-6">
                    <Link href="/login">{t.landing.login}</Link>
                  </Button>
                </>
              )}
              {hasToken === true && (
                <Button asChild size="lg" className="rounded-full px-6 shadow-xs">
                  <Link href="/home">
                    {t.landing.goHome}
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </section>

        <section className="border-border/80 grid gap-4 border-t py-8 md:grid-cols-3">
          {highlights.map(({ title, icon: Icon, description }) => (
            <article
              key={title}
              className="bg-card text-card-foreground hover:border-primary/30 rounded-xl border p-5 shadow-xs transition-all hover:shadow-sm"
            >
              <div className="bg-primary/10 text-primary ring-primary/15 mb-3.5 flex size-9 items-center justify-center rounded-lg ring-1">
                <Icon className="size-4" />
              </div>
              <h2 className="font-semibold tracking-tight">{title}</h2>
              <p className="text-muted-foreground mt-1.5 text-sm leading-6">{description}</p>
            </article>
          ))}
        </section>
      </div>
      <PwaInstallManager />
    </main>
  );
}
