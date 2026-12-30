'use client';

import Link from 'next/link';
import { useRef, useLayoutEffect } from 'react';
import { Users, GitFork, Calendar, FileText, FileCheck2 } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { GenealogyDetail } from '@/types/genealogy';
import { getErrorMessage } from '@/lib/api/error-handler';

export type GenealogyTabKey = 'tree' | 'members' | 'documents' | 'proposals' | 'milestones';

interface GenealogyNavTabsProps {
  genealogyId: string;
  active: GenealogyTabKey;
  info?: null | GenealogyDetail;
}

const lastScrollLeftByGenealogy = new Map<string, number>();

function readSavedScrollLeft(genealogyId: string): number | undefined {
  const inMemory = lastScrollLeftByGenealogy.get(genealogyId);
  if (inMemory !== undefined) return inMemory;
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.sessionStorage.getItem(`genealogy-nav-scroll:${genealogyId}`);
    if (raw === null) return undefined;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function writeSavedScrollLeft(genealogyId: string, left: number): void {
  const value = Math.max(0, left);
  lastScrollLeftByGenealogy.set(genealogyId, value);
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(`genealogy-nav-scroll:${genealogyId}`, String(value));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function GenealogyNavTabs({ info, active, genealogyId }: GenealogyNavTabsProps) {
  const navRef = useRef<null | HTMLElement>(null);

  const infoLoaded = Boolean(info);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const alignActiveTab = (behavior: ScrollBehavior) => {
      if (nav.scrollWidth <= nav.clientWidth) return;
      const activeEl = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!activeEl) return;

      const itemLeft = activeEl.offsetLeft;
      const itemRight = itemLeft + activeEl.offsetWidth;
      const viewLeft = nav.scrollLeft;
      const viewRight = viewLeft + nav.clientWidth;

      if (itemLeft < viewLeft || itemRight > viewRight) {
        const targetLeft = Math.max(0, itemLeft - (nav.clientWidth - activeEl.offsetWidth) / 2);
        nav.scrollTo({ behavior, left: targetLeft });
        writeSavedScrollLeft(genealogyId, targetLeft);
      }
    };

    const savedScrollLeft = readSavedScrollLeft(genealogyId);
    if (savedScrollLeft !== undefined) {
      nav.scrollLeft = savedScrollLeft;
      // Smoothly nudge only if the active tab is slightly out of view
      alignActiveTab('smooth');
    } else {
      // First load with no saved position: jump straight to the active tab without sweeping from 0
      alignActiveTab('auto');
    }

    // Re-check after layout/fonts/badges settle
    const rafId = window.requestAnimationFrame(() => {
      alignActiveTab(savedScrollLeft !== undefined ? 'smooth' : 'auto');
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [active, genealogyId, infoLoaded]);

  const isAdmin = info?.myRole === 'OWNER' || info?.myRole === 'ADMIN';

  const tabs: {
    href: string;
    label: string;
    count?: number;
    alertCount?: number;
    icon: typeof GitFork;
    key: GenealogyTabKey;
  }[] = [
    {
      key: 'tree',
      icon: GitFork,
      label: 'Cây gia phả',
      count: info?.counts.persons,
      href: `/genealogies/${genealogyId}`,
    },
    {
      icon: Users,
      key: 'members',
      label: 'Tài khoản',
      count: info?.counts.members,
      href: `/genealogies/${genealogyId}/members`,
      alertCount: isAdmin ? info?.counts.pendingMembers : 0,
    },
    {
      icon: FileCheck2,
      key: 'proposals',
      label: 'Phê duyệt',
      href: `/genealogies/${genealogyId}/proposals`,
      alertCount: isAdmin ? info?.counts.pendingProposals : 0,
    },
    {
      icon: Calendar,
      label: 'Dấu mốc',
      key: 'milestones',
      count: info?.counts.milestones,
      href: `/genealogies/${genealogyId}/milestones`,
    },
    {
      icon: FileText,
      key: 'documents',
      label: 'Tài liệu',
      count: info?.counts.documents,
      href: `/genealogies/${genealogyId}/documents`,
    },
  ];

  return (
    <nav
      ref={navRef}
      aria-label="Điều hướng gia phả"
      onScroll={(e) => {
        writeSavedScrollLeft(genealogyId, e.currentTarget.scrollLeft);
      }}
      className="-mx-1 flex items-center gap-1 overflow-x-auto border-b px-1 pb-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = active === tab.key;
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'focus-visible:ring-ring inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none',
              isActive
                ? 'border-primary text-primary'
                : 'text-muted-foreground hover:border-border hover:text-foreground border-transparent',
            )}
          >
            <Icon className="size-4" />
            <span>{tab.label}</span>
            {tab.alertCount && tab.alertCount > 0 ? (
              <Badge
                variant="destructive"
                className="h-4.5 min-w-4.5 justify-center rounded-full px-1.5 py-0 text-[10px] font-semibold"
              >
                {tab.alertCount}
              </Badge>
            ) : tab.count !== undefined ? (
              <span className="bg-muted text-muted-foreground rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums">
                {tab.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function GenealogyAccessDenied({ error }: { error: unknown }) {
  return (
    <Card>
      <CardContent className="space-y-3 py-10 text-center">
        <p className="text-destructive text-sm">
          {getErrorMessage(error, 'Bạn không có quyền truy cập gia phả này.')}
        </p>
        <Button asChild variant="outline">
          <Link href="/genealogies">Quay lại danh sách</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
