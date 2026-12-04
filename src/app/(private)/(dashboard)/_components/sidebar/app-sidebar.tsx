'use client';

import Link from 'next/link';
import { useShallow } from 'zustand/react/shallow';
import { Bell, Command, ChartBar, ShieldCheck, LayoutDashboard } from 'lucide-react';

import {
  Sidebar,
  SidebarMenu,
  SidebarFooter,
  SidebarHeader,
  SidebarContent,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/components/ui/sidebar';
import { NavMain } from './nav-main';
import { NavUser } from './nav-user';
import { hasPermission } from '@/lib/auth/permissions';
import { usePreferencesStore } from '@/stores/preferences/preferences-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { sidebarVariant, sidebarCollapsible } = usePreferencesStore(
    useShallow((s) => ({
      sidebarVariant: s.sidebarVariant,
      sidebarCollapsible: s.sidebarCollapsible,
    })),
  );
  const permissions = useCurrentUserStore((state) => state.currentUser?.permissions ?? []);

  return (
    <Sidebar {...props} variant={sidebarVariant} collapsible={sidebarCollapsible}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <Link prefetch={false} href="/home">
                <Command />
                <span className="text-base font-semibold">Mimkat Admin</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain
          items={[
            {
              id: 1,
              label: 'Dashboards',
              items: [
                {
                  url: '/home',
                  title: 'Home',
                  icon: LayoutDashboard,
                },
                {
                  icon: ChartBar,
                  url: '/example-1',
                  title: 'Example 1',
                },
                {
                  icon: ChartBar,
                  url: '/example-2',
                  title: 'Example 2',
                },
                ...(hasPermission(permissions, 'notifications', 'read')
                  ? [
                      {
                        icon: Bell,
                        url: '/notifications',
                        title: 'Notifications',
                      },
                    ]
                  : []),
                ...(hasPermission(permissions, 'roles', 'read')
                  ? [
                      {
                        icon: ShieldCheck,
                        url: '/access-control',
                        title: 'Access control',
                      },
                    ]
                  : []),
              ],
            },
          ]}
        />
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}
