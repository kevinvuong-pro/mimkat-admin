'use client';

import {
  Lock,
  Users,
  GitFork,
  BookOpen,
  FileText,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CalendarHeart,
  MessageCircle,
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';

import { Badge } from '@/components/ui/badge';
import { getHealth } from '@/services/health';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';
import { PwaInstallManager } from '@/components/pwa/pwa-install-manager';
import { getAccessToken, getRefreshToken } from '@/lib/auth/auth-token-storage';

const subscribeNoop = () => () => {};
const getServerAuthSnapshot = () => null;
const getClientAuthSnapshot = () => Boolean(getAccessToken() || getRefreshToken());

function GenealogyTreePreview() {
  const { t } = useI18n();

  const modules = [
    { icon: Users, label: t.landing.previewMember1 },
    { icon: ShieldCheck, label: t.landing.previewMember2 },
    { icon: CalendarHeart, label: t.landing.previewMember3 },
    { icon: FileText, label: t.landing.previewMember4 },
  ];

  return (
    <div
      aria-hidden="true"
      className="bg-card border-border/80 relative overflow-hidden rounded-2xl border shadow-sm"
    >
      <div className="from-primary/70 via-primary/35 h-1.5 w-full bg-gradient-to-r to-transparent" />

      <div className="border-border/70 flex items-center justify-between gap-3 border-b px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="bg-primary/10 text-primary ring-primary/15 flex size-8 items-center justify-center rounded-lg ring-1">
            <GitFork className="size-4" />
          </div>
          <div>
            <p className="text-foreground text-sm leading-none font-semibold">
              {t.landing.previewTitle}
            </p>
            <p className="text-muted-foreground mt-1 text-xs leading-none">{t.landing.brand}</p>
          </div>
        </div>
        <Badge
          variant="outline"
          className="border-primary/20 bg-primary/5 text-primary text-[11px] font-medium"
        >
          {t.landing.previewBadge}
        </Badge>
      </div>

      {/* Stylized tree diagram */}
      <div className="bg-surface/60 relative px-5 py-7">
        <div className="flex flex-col items-center">
          {/* Generation 1 */}
          <div className="bg-card border-primary/35 flex min-w-40 items-center gap-3 rounded-xl border px-3.5 py-2.5 shadow-xs">
            <div className="bg-primary/12 text-primary ring-primary/20 flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1">
              I
            </div>
            <div className="min-w-0">
              <p className="text-foreground truncate text-sm leading-tight font-semibold">
                {t.landing.previewRoot}
              </p>
              <p className="text-muted-foreground text-[11px]">{t.landing.previewRootSub}</p>
            </div>
          </div>

          {/* Connector 1 -> 2 */}
          <div className="bg-border h-5 w-px" />
          <div className="bg-border relative h-px w-[56%]">
            <div className="bg-border absolute top-0 left-0 h-5 w-px" />
            <div className="bg-border absolute top-0 right-0 h-5 w-px" />
          </div>

          {/* Generation 2 */}
          <div className="mt-5 grid w-full max-w-sm grid-cols-2 gap-3">
            {[t.landing.previewBranch1, t.landing.previewBranch2].map((branch, idx) => (
              <div
                key={branch}
                className="bg-card border-border hover:border-primary/30 flex items-center gap-2.5 rounded-xl border px-3 py-2.5 shadow-xs transition-colors"
              >
                <div className="bg-primary/10 text-primary flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold">
                  {idx === 0 ? 'II' : 'II'}
                </div>
                <div className="min-w-0">
                  <p className="text-foreground truncate text-xs leading-tight font-semibold sm:text-sm">
                    {branch}
                  </p>
                  <p className="text-muted-foreground text-[11px]">{t.landing.previewBranchSub}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Connector 2 -> 3 */}
          <div className="mt-4 grid w-full max-w-sm grid-cols-2 gap-3">
            <div className="flex justify-center gap-1.5">
              {[0, 1, 2].map((dot) => (
                <div
                  key={dot}
                  className="bg-muted border-border flex size-7 items-center justify-center rounded-full border"
                >
                  <div className="bg-primary/50 size-2 rounded-full" />
                </div>
              ))}
            </div>
            <div className="flex justify-center gap-1.5">
              {[0, 1].map((dot) => (
                <div
                  key={dot}
                  className="bg-muted border-border flex size-7 items-center justify-center rounded-full border"
                >
                  <div className="bg-primary/50 size-2 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Module quick pills */}
      <div className="border-border/70 bg-card grid grid-cols-2 gap-2 border-t p-3.5 sm:grid-cols-4">
        {modules.map(({ label, icon: Icon }) => (
          <div
            key={label}
            className="bg-surface-elevated border-border/70 flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2"
          >
            <Icon className="text-primary size-3.5 shrink-0" />
            <span className="text-foreground truncate text-[11px] font-medium">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const { t } = useI18n();

  useQuery({
    retry: true,
    staleTime: 60_000,
    queryKey: ['health'],
    queryFn: getHealth,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10_000),
  });

  const hasToken = useSyncExternalStore(
    subscribeNoop,
    getClientAuthSnapshot,
    getServerAuthSnapshot,
  );

  const highlights = [
    {
      icon: GitFork,
      title: t.landing.highlight1Title,
      description: t.landing.highlight1Description,
    },
    {
      icon: ShieldCheck,
      title: t.landing.highlight2Title,
      description: t.landing.highlight2Description,
    },
    {
      icon: BookOpen,
      title: t.landing.highlight3Title,
      description: t.landing.highlight3Description,
    },
    {
      icon: MessageCircle,
      title: t.landing.highlight4Title,
      description: t.landing.highlight4Description,
    },
  ];

  const steps = [
    {
      number: '01',
      title: t.landing.step1Title,
      description: t.landing.step1Description,
    },
    {
      number: '02',
      title: t.landing.step2Title,
      description: t.landing.step2Description,
    },
    {
      number: '03',
      title: t.landing.step3Title,
      description: t.landing.step3Description,
    },
  ];

  const trustItems = [
    { icon: Lock, label: t.landing.trustPrivate },
    { icon: ShieldCheck, label: t.landing.trustRoleBased },
    { icon: Sparkles, label: t.landing.trustResponsive },
  ];

  return (
    <main className="bg-background text-foreground relative flex min-h-dvh flex-col overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[34rem] bg-[radial-gradient(ellipse_70%_55%_at_50%_-12%,color-mix(in_oklch,var(--primary)_11%,transparent),transparent)]"
      />

      <header className="border-border/60 bg-background/80 sticky top-0 z-30 border-b backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-6 lg:px-10">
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
        </div>
      </header>

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 sm:px-6 lg:px-10">
        {/* Hero */}
        <section className="grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:py-20">
          <div className="lg:col-span-6">
            <Badge
              variant="outline"
              className="border-primary/20 bg-primary/5 text-primary mb-5 gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
            >
              <GitFork className="size-3" />
              {t.landing.eyebrow}
            </Badge>

            <h1 className="text-foreground text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              {t.landing.headlineStart}
              <span className="text-primary mt-1 block">{t.landing.headlineHighlight}</span>
            </h1>

            <p className="text-muted-foreground mt-5 max-w-xl text-base leading-relaxed sm:text-lg sm:leading-8">
              {t.landing.description}
            </p>

            <div className="mt-8 flex min-h-11 flex-wrap items-center gap-3">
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

            <div className="border-border/70 mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t pt-6">
              {trustItems.map(({ label, icon: Icon }) => (
                <div
                  key={label}
                  className="text-muted-foreground flex items-center gap-1.5 text-xs font-medium"
                >
                  <Icon className="text-primary/80 size-3.5 shrink-0" />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <GenealogyTreePreview />
          </div>
        </section>

        {/* Features */}
        <section className="border-border/80 border-t py-12 sm:py-16">
          <div className="mb-8 max-w-2xl">
            <h2 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
              {t.landing.featuresTitle}
            </h2>
            <p className="text-muted-foreground mt-2 text-sm leading-relaxed sm:text-base">
              {t.landing.featuresDescription}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {highlights.map(({ title, icon: Icon, description }) => (
              <article
                key={title}
                className="bg-card text-card-foreground hover:border-primary/35 group flex flex-col overflow-hidden rounded-2xl border shadow-xs transition-all hover:shadow-sm"
              >
                <div className="from-primary/60 via-primary/25 h-1 w-full bg-gradient-to-r to-transparent opacity-70 transition-opacity group-hover:opacity-100" />
                <div className="flex flex-1 flex-col p-5">
                  <div className="bg-primary/10 text-primary ring-primary/15 mb-4 flex size-10 items-center justify-center rounded-xl ring-1">
                    <Icon className="size-4.5" />
                  </div>
                  <h3 className="text-base font-semibold tracking-tight">{title}</h3>
                  <p className="text-muted-foreground mt-1.5 text-sm leading-6">{description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="pb-12 sm:pb-16">
          <div className="bg-surface border-border/80 rounded-2xl border p-6 sm:p-8">
            <h2 className="text-foreground mb-6 text-xl font-semibold tracking-tight sm:text-2xl">
              {t.landing.stepsTitle}
            </h2>
            <div className="grid gap-6 md:grid-cols-3">
              {steps.map((step) => (
                <div key={step.number} className="flex items-start gap-3.5">
                  <span className="bg-primary/10 text-primary ring-primary/15 flex size-9 shrink-0 items-center justify-center rounded-xl text-xs font-semibold tabular-nums ring-1">
                    {step.number}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-foreground text-sm font-semibold sm:text-base">
                      {step.title}
                    </h3>
                    <p className="text-muted-foreground mt-1 text-sm leading-6">
                      {step.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="pb-14 sm:pb-20">
          <div className="bg-card border-border/80 relative overflow-hidden rounded-2xl border px-6 py-8 shadow-xs sm:flex sm:items-center sm:justify-between sm:gap-6 sm:px-10 sm:py-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_90%_at_95%_50%,color-mix(in_oklch,var(--primary)_9%,transparent),transparent)]"
            />
            <div className="relative z-10 max-w-xl">
              <h2 className="text-foreground text-xl font-semibold tracking-tight sm:text-2xl">
                {t.landing.ctaTitle}
              </h2>
              <p className="text-muted-foreground mt-2 text-sm leading-relaxed sm:text-base">
                {t.landing.ctaDescription}
              </p>
            </div>
            <div className="relative z-10 mt-6 flex shrink-0 flex-wrap items-center gap-3 sm:mt-0">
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
      </div>

      <footer className="border-border/70 bg-surface/50 border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-5 py-6 text-center sm:flex-row sm:px-6 sm:text-left lg:px-10">
          <div className="flex items-center gap-2">
            <Image
              width={18}
              height={18}
              alt={t.landing.brand}
              src="/images/logo.png"
              className="size-4.5 object-contain"
            />
            <span className="text-foreground text-sm font-medium">{t.landing.brand}</span>
            <span className="text-muted-foreground hidden text-xs sm:inline">
              · {t.landing.footerNote}
            </span>
          </div>
          <p className="text-muted-foreground text-xs">
            © {new Date().getFullYear()} {t.landing.brand}
          </p>
        </div>
      </footer>

      <PwaInstallManager />
    </main>
  );
}
