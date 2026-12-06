'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogOut, Monitor, EllipsisVertical } from 'lucide-react';

import {
  useSidebar,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/components/ui/sidebar';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { logout } from '@/services/auth';
import { useI18n } from '@/context/i18n';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export function NavUser() {
  const { t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isMobile } = useSidebar();
  const currentUser = useCurrentUserStore((s) => s.currentUser);

  const { mutate, isPending } = useMutation({
    mutationFn: logout,
    onError: (err) => toast.error(err.message),
    onSettled: () => {
      queryClient.clear();
      router.replace('/login');
    },
  });

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="h-8 w-8 rounded-lg grayscale">
                <AvatarImage
                  src={currentUser?.avatar || '/images/default-avatar.png'}
                  alt={currentUser?.fullName}
                />
                <AvatarFallback className="rounded-lg">{currentUser?.fullName}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{currentUser?.fullName}</span>
                <span className="text-muted-foreground truncate text-xs">{currentUser?.email}</span>
              </div>
              <EllipsisVertical className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side={isMobile ? 'bottom' : 'right'}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuItem asChild className="cursor-pointer p-0 font-normal">
              <Link
                href={`/${currentUser?.username || currentUser?.id}`}
                className="hover:bg-accent focus:bg-accent flex items-center gap-2 px-1 py-1.5 text-left text-sm outline-none"
              >
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarImage
                    src={currentUser?.avatar || '/images/default-avatar.png'}
                    alt={currentUser?.fullName}
                  />
                  <AvatarFallback className="rounded-lg">{currentUser?.fullName}</AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">{currentUser?.fullName}</span>
                  <span className="text-muted-foreground truncate text-xs">
                    {currentUser?.email}
                  </span>
                </div>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem asChild>
                <Link href="/sessions" className="cursor-pointer">
                  <Monitor />
                  {t.home.sessions}
                </Link>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={isPending} onClick={() => mutate()}>
              <LogOut />
              {t.home.logout}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
