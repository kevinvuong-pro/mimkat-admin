'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogOut, Monitor, ChevronRight, EllipsisVertical } from 'lucide-react';

import {
  useSidebar,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/components/ui/sidebar';
import {
  AlertDialog,
  AlertDialogTitle,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogDescription,
} from '@/components/ui/alert-dialog';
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
import { getUserInitials, DEFAULT_AVATAR_URL } from '@/lib/utils';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export function NavUser() {
  const router = useRouter();

  const queryClient = useQueryClient();

  const { t } = useI18n();

  const { isMobile, setOpenMobile } = useSidebar();

  const currentUser = useCurrentUserStore((s) => s.currentUser);

  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);

  const { mutate, isPending } = useMutation({
    onError: (err) => toast.error(err.message),
    mutationFn: logout,
    onSettled: () => {
      setIsLogoutDialogOpen(false);
      queryClient.clear();
      router.replace('/login');
    },
  });

  const avatarSrc = currentUser?.avatar || DEFAULT_AVATAR_URL;
  const displayName =
    currentUser?.fullName || currentUser?.username || currentUser?.email || t.home.profile;
  const profileIdentifier = currentUser?.username || currentUser?.id;
  const profileHref = profileIdentifier ? `/${profileIdentifier}` : '/home';
  const userInitials = getUserInitials(currentUser?.fullName, currentUser?.email);

  const closeMobileSidebar = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size="lg"
                className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              >
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarImage src={avatarSrc} alt={displayName} />
                  <AvatarFallback className="rounded-lg">{userInitials}</AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">{displayName}</span>
                  <span className="text-muted-foreground truncate text-xs">
                    {currentUser?.email}
                  </span>
                </div>
                <EllipsisVertical className="ml-auto size-4" />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={4}
              side={isMobile ? 'bottom' : 'right'}
              className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            >
              <DropdownMenuItem asChild className="cursor-pointer p-0 font-normal">
                <Link
                  href={profileHref}
                  onClick={closeMobileSidebar}
                  className="hover:bg-accent focus:bg-accent flex items-center gap-2 px-1 py-1.5 text-left text-sm outline-none"
                >
                  <Avatar className="h-8 w-8 rounded-lg">
                    <AvatarImage src={avatarSrc} alt={displayName} />
                    <AvatarFallback className="rounded-lg">{userInitials}</AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{displayName}</span>
                    <span className="text-muted-foreground truncate text-xs">
                      {currentUser?.email}
                    </span>
                  </div>
                  <ChevronRight className="text-muted-foreground ml-auto size-4 shrink-0" />
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem asChild>
                  <Link href="/sessions" className="cursor-pointer" onClick={closeMobileSidebar}>
                    <Monitor />
                    {t.home.sessions}
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={isPending}
                variant="destructive"
                onSelect={() => setIsLogoutDialogOpen(true)}
              >
                <LogOut />
                {t.home.logout}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>

      <AlertDialog open={isLogoutDialogOpen} onOpenChange={setIsLogoutDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.home.logoutConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.home.logoutConfirmDescription}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>{t.home.cancel}</AlertDialogCancel>
            <AlertDialogAction
              disabled={isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                mutate();
              }}
            >
              {isPending ? t.home.loggingOut : t.home.logout}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
