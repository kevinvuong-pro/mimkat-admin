'use client';

import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';

export default function NotFound() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-200 via-slate-300 to-slate-200 p-4 dark:from-black dark:via-slate-950 dark:to-black">
      <div className="border-border bg-card text-card-foreground flex flex-col items-center justify-center rounded-lg border px-4 py-8 shadow-2xl shadow-black/10 md:px-8 lg:px-24 dark:shadow-black/30">
        <p className="text-muted-foreground text-6xl font-bold tracking-wider md:text-7xl lg:text-9xl">
          404
        </p>
        <p className="text-foreground mt-4 text-center text-2xl font-bold tracking-wider md:text-3xl lg:text-5xl">
          {t.notFound.title}
        </p>
        <p className="text-muted-foreground mt-4 pb-4 text-center">{t.notFound.description}</p>
        <div className="w-full border-t pt-4 text-center">
          <Button asChild variant="outline">
            <Link href="/home">{t.notFound.backToHome}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
