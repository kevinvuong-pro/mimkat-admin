'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { LogOut, Monitor, EllipsisVertical } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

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
import { useI18n } from '@/providers/i18n-provider';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export function NavUser() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { t } = useI18n();
  const { isMobile, setOpenMobile } = useSidebar();
  const currentUser = useCurrentUserStore((s) => s.currentUser);

  const profileIdentifier = currentUser?.username || currentUser?.id;
  const profileHref = profileIdentifier ? `/${profileIdentifier}` : '/home';

  const closeMobileSidebar = () => {
    if (isMobile) setOpenMobile(false);
  };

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
                href={profileHref}
                onClick={closeMobileSidebar}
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
                <Link href="/sessions" onClick={closeMobileSidebar} className="cursor-pointer">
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
