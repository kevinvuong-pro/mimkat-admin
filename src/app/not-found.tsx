'use client';

import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';

export default function NotFound() {
  const { t } = useI18n();

  return (
    <div className="bg-background flex min-h-dvh items-center justify-center p-4">
      <div className="border-border bg-card text-card-foreground flex w-full max-w-lg flex-col items-center justify-center rounded-xl border px-6 py-10 text-center shadow-sm sm:px-12">
        <p className="text-muted-foreground text-6xl font-bold tracking-wider md:text-7xl">404</p>
        <h1 className="text-foreground mt-4 text-2xl font-semibold tracking-tight md:text-3xl">
          {t.notFound.title}
        </h1>
        <p className="text-muted-foreground mt-2 pb-6 text-sm">{t.notFound.description}</p>
        <div className="border-border w-full border-t pt-5">
          <Button asChild variant="outline">
            <Link href="/home">{t.notFound.backToHome}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
