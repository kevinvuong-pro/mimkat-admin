'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ColumnDef } from '@tanstack/react-table';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogOut, Tablet, Monitor, Smartphone, EllipsisVertical } from 'lucide-react';

import { Session } from '@/types';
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
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { logoutDevice } from '@/services/sessions';
import { useI18n } from '@/providers/i18n-provider';
import type { Locale, Messages } from '@/types/i18n';
import { formatDate } from '@/lib/formatting/formatters';
import { clearTokens } from '@/lib/auth/auth-token-storage';
import { revokeCurrentPushToken } from '@/lib/notifications/push-sync';
import { SessionLocationMap } from '@/components/session-location/session-location-map';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';

export const getDeviceIcon = (deviceType: string) => {
  switch (deviceType.toLowerCase()) {
    case 'mobile':
      return <Smartphone className="size-4 shrink-0" />;
    case 'tablet':
      return <Tablet className="size-4 shrink-0" />;
    default:
      return <Monitor className="size-4 shrink-0" />;
  }
};

export function SessionActions({ session }: { session: Session }) {
  const { t } = useI18n();

  const router = useRouter();

  const queryClient = useQueryClient();

  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { mutate, isPending } = useMutation({
    onError: (error: Error) => toast.error(error.message),
    mutationFn: async () => {
      if (session.isCurrent) {
        await revokeCurrentPushToken();
      }
      await logoutDevice(session.id);
    },
    onSuccess: () => {
      toast.success(t.sessions.logoutSuccess);
      setIsDialogOpen(false);
      if (session.isCurrent) {
        clearTokens();
        queryClient.clear();
        router.replace('/login');
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
  });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon"
            variant="ghost"
            disabled={isPending}
            className="text-muted-foreground flex size-8"
          >
            <EllipsisVertical />
            <span className="sr-only">{t.sessions.openMenu}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem variant="destructive" onSelect={() => setIsDialogOpen(true)}>
            <LogOut />
            {t.sessions.logoutDevice}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.sessions.logoutDeviceConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.sessions.logoutDeviceConfirmDescription.replace('{device}', session.deviceName)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>{t.sessions.cancel}</AlertDialogCancel>
            <AlertDialogAction
              disabled={isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                mutate();
              }}
            >
              {isPending ? t.sessions.loggingOut : t.sessions.logoutDevice}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function getSessionsColumns(t: Messages, locale: Locale): ColumnDef<Session>[] {
  return [
    {
      enableHiding: false,
      enableSorting: false,
      accessorKey: 'deviceName',
      meta: { title: t.sessions.device },
      header: ({ column }) => <DataTableColumnHeader column={column} title={t.sessions.device} />,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          {getDeviceIcon(row.original.deviceType)}
          <span className="font-medium">{row.original.deviceName}</span>
        </div>
      ),
    },
    {
      enableSorting: false,
      accessorKey: 'deviceType',
      meta: { title: t.sessions.type },
      header: ({ column }) => <DataTableColumnHeader column={column} title={t.sessions.type} />,
      cell: ({ row }) => (
        <Badge variant="secondary" className="capitalize">
          {row.original.deviceType}
        </Badge>
      ),
    },
    {
      enableSorting: false,
      accessorKey: 'ipAddress',
      meta: { title: t.sessions.ipAddress },
      cell: ({ row }) => <span className="font-mono text-sm">{row.original.ipAddress}</span>,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t.sessions.ipAddress} />
      ),
    },
    {
      id: 'location',
      enableSorting: false,
      meta: { title: t.sessions.location },
      cell: ({ row }) => <SessionLocationMap session={row.original} />,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t.sessions.location} />,
    },
    {
      enableSorting: false,
      accessorKey: 'createdAt',
      meta: { title: t.sessions.created },
      header: ({ column }) => <DataTableColumnHeader column={column} title={t.sessions.created} />,
      cell: ({ row }) => (
        <span className="text-muted-foreground">{formatDate(row.original.createdAt, locale)}</span>
      ),
    },
    {
      enableSorting: false,
      accessorKey: 'isCurrent',
      meta: { title: t.sessions.status },
      header: ({ column }) => <DataTableColumnHeader column={column} title={t.sessions.status} />,
      cell: ({ row }) =>
        row.original.isCurrent ? (
          <Badge variant="success">{t.sessions.current}</Badge>
        ) : (
          <Badge variant="outline">{t.sessions.active}</Badge>
        ),
    },
    {
      id: 'actions',
      enableHiding: false,
      enableSorting: false,
      cell: ({ row }) => <SessionActions session={row.original} />,
    },
  ];
}
