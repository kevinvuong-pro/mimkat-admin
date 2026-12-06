'use client';

import { toast } from 'sonner';
import { useState } from 'react';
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
import { useI18n } from '@/context/i18n';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { logoutDevice } from '@/services/users';
import { Checkbox } from '@/components/ui/checkbox';
import type { Locale, Messages } from '@/types/i18n';
import { formatDate } from '@/lib/formatting/formatters';
import { SessionLocationMap } from '@/components/session-location/session-location-map';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';

const getDeviceIcon = (deviceType: string) => {
  switch (deviceType.toLowerCase()) {
    case 'mobile':
      return <Smartphone className="size-4" />;
    case 'tablet':
      return <Tablet className="size-4" />;
    default:
      return <Monitor className="size-4" />;
  }
};

function SessionActions({ session }: { session: Session }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { mutate, isPending } = useMutation({
    mutationFn: () => logoutDevice(session.id),
    onError: (error: Error) => toast.error(error.message),
    onSuccess: () => {
      toast.success(t.sessions.logoutSuccess);
      setIsDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
  });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="text-muted-foreground flex size-8"
            size="icon"
            disabled={session.isCurrent || isPending}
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
      id: 'select',
      header: ({ table }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            aria-label={t.sessions.selectAll}
          />
        </div>
      ),
      cell: ({ row }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label={t.sessions.selectRow}
          />
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      enableHiding: false,
      enableSorting: false,
      meta: { title: t.sessions.device },
      accessorKey: 'deviceName',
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
      meta: { title: t.sessions.type },
      accessorKey: 'deviceType',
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
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t.sessions.ipAddress} />
      ),
      cell: ({ row }) => <span className="font-mono text-sm">{row.original.ipAddress}</span>,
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
      accessorKey: 'isCurrent',
      meta: { title: t.sessions.status },
      header: ({ column }) => <DataTableColumnHeader column={column} title={t.sessions.status} />,
      cell: ({ row }) =>
        row.original.isCurrent ? (
          <Badge variant="default">{t.sessions.current}</Badge>
        ) : (
          <Badge variant="outline">{t.sessions.active}</Badge>
        ),
      enableSorting: false,
    },
    {
      id: 'actions',
      enableHiding: false,
      enableSorting: false,
      cell: ({ row }) => <SessionActions session={row.original} />,
    },
  ];
}
