'use client';

import Link from 'next/link';
import Image from 'next/image';

interface AuthShellProps {
  title?: string;
  heroTitle?: string;
  description?: string;
  heroSubtitle?: string;
  children: React.ReactNode;
  variant?: 'split' | 'centered';
}

export function AuthShell({
  title,
  children,
  heroTitle,
  description,
  heroSubtitle,
  variant = 'centered',
}: AuthShellProps) {
  if (variant === 'split') {
    return (
      <div className="bg-background relative flex min-h-dvh">
        <aside className="bg-surface border-border/70 relative hidden flex-col justify-between border-r p-10 lg:flex lg:w-[42%] xl:w-[38%]">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="bg-primary/10 ring-primary/15 flex size-9 items-center justify-center rounded-lg ring-1">
              <Image
                width={22}
                height={22}
                alt="Mimkat"
                src="/images/logo.png"
                className="size-5.5 object-contain"
              />
            </div>
            <span className="text-base font-semibold tracking-tight">Mimkat Admin</span>
          </Link>

          <div className="max-w-md space-y-3">
            {heroTitle && (
              <h2 className="text-foreground text-3xl font-semibold tracking-tight xl:text-4xl">
                {heroTitle}
              </h2>
            )}
            {heroSubtitle && (
              <p className="text-muted-foreground text-sm leading-relaxed xl:text-base">
                {heroSubtitle}
              </p>
            )}
          </div>

          <p className="text-muted-foreground text-xs">© {new Date().getFullYear()} Mimkat Admin</p>
        </aside>

        <main className="pb-safe flex flex-1 items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-md space-y-6 py-10 sm:py-12">
            {(title || description) && (
              <div className="space-y-2 text-center lg:text-left">
                <Link
                  href="/"
                  className="bg-primary/10 ring-primary/15 mx-auto mb-3 inline-flex size-11 items-center justify-center rounded-xl ring-1 lg:hidden"
                >
                  <Image
                    width={26}
                    height={26}
                    alt="Mimkat"
                    src="/images/logo.png"
                    className="size-6.5 object-contain"
                  />
                </Link>
                {title && <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>}
                {description && <p className="text-muted-foreground text-sm">{description}</p>}
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="bg-surface relative flex min-h-dvh w-full items-center justify-center p-4 sm:p-6">
      <div className="pb-safe mx-auto w-full max-w-md space-y-6 py-10">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <Link
            href="/"
            className="bg-primary/10 ring-primary/15 inline-flex size-11 items-center justify-center rounded-xl ring-1"
          >
            <Image
              width={26}
              height={26}
              alt="Mimkat"
              src="/images/logo.png"
              className="size-6.5 object-contain"
            />
          </Link>
          <span className="text-sm font-semibold tracking-tight">Mimkat Admin</span>
        </div>

        <div className="border-border bg-card text-card-foreground space-y-6 rounded-xl border p-6 shadow-xs sm:p-8">
          {(title || description) && (
            <div className="space-y-1.5 text-center">
              {title && (
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
              )}
              {description && <p className="text-muted-foreground text-sm">{description}</p>}
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
