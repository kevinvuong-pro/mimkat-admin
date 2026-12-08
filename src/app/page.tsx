'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect } from 'react';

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
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-6 lg:px-10">
        <header className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <Image
              width={42}
              height={42}
              alt={t.landing.brand}
              className="rounded-xl"
              src="/images/logo.png"
            />
            <span className="text-lg font-semibold tracking-tight">{t.landing.brand}</span>
          </Link>
          {!hasToken && (
            <div className="flex items-center gap-3">
              <Link
                href="/login"
                className="px-3 py-2 text-sm text-slate-300 transition hover:text-white"
              >
                {t.landing.login}
              </Link>
              <Link
                href="/register"
                className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-slate-200"
              >
                {t.landing.register}
              </Link>
            </div>
          )}
        </header>

        <section className="flex flex-1 items-center py-10">
          <div className="max-w-3xl">
            <p className="mb-5 text-sm font-semibold tracking-[0.3em] text-cyan-300 uppercase">
              {t.landing.eyebrow}
            </p>
            <h1 className="text-5xl font-bold tracking-tight sm:text-7xl">
              {t.landing.headlineStart}
              <span className="block text-cyan-300">{t.landing.headlineHighlight}</span>
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
              {t.landing.description}
            </p>
            {!hasToken ? (
              <Link
                href="/register"
                className="mt-9 inline-block rounded-full bg-cyan-300 px-6 py-3 font-semibold text-slate-950 transition hover:bg-cyan-200"
              >
                {t.landing.createAccount}
              </Link>
            ) : (
              <Link
                href="/home"
                className="mt-9 inline-block rounded-full bg-cyan-300 px-6 py-3 font-semibold text-slate-950 transition hover:bg-cyan-200"
              >
                {t.landing.goHome}
              </Link>
            )}
          </div>
        </section>

        <section className="grid gap-4 border-t border-white/10 py-8 md:grid-cols-3">
          {highlights.map(([title, description]) => (
            <article key={title} className="rounded-2xl bg-white/5 p-5">
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>
            </article>
          ))}
        </section>
      </div>
      <PwaInstallManager />
    </main>
  );
}
