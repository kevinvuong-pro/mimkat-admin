'use client';

import {
  X,
  Save,
  Search,
  Loader2,
  UserCog,
  UsersRound,
  LockKeyhole,
  ChevronRight,
} from 'lucide-react';
import { useMemo, useState, useEffect } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';

import {
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  Table,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
} from '@/components/ui/table';
import {
  Select,
  SelectItem,
  SelectValue,
  SelectContent,
  SelectTrigger,
} from '@/components/ui/select';
import { listUsers } from '@/services/rbac';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PaginationBar } from './pagination-bar';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import type { RbacRole, RbacUser } from '@/types/rbac';
import { errorMessage, formatRoleName, getUserInitials } from './shared';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

type StatusFilter = 'all' | 'active' | 'inactive';

interface UsersTabProps {
  isSaving: boolean;
  roles: RbacRole[];
  hasMoreRoles: boolean;
  isSystemAdmin: boolean;
  onLoadMoreRoles: () => void;
  isFetchingMoreRoles: boolean;
  onTotalChange?: (total: number) => void;
  onAssignRoles: (params: { userId: string; roleIds: string[] }, onSuccess: () => void) => void;
}

const MAX_VISIBLE_BADGES = 3;

export function UsersTab({
  roles,
  isSaving,
  hasMoreRoles,
  isSystemAdmin,
  onAssignRoles,
  onTotalChange,
  onLoadMoreRoles,
  isFetchingMoreRoles,
}: UsersTabProps) {
  const { t } = useI18n();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [editingUser, setEditingUser] = useState<null | RbacUser>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      setDebouncedSearch((prev) => {
        if (prev !== trimmed) setPage(1);
        return trimmed;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const isActiveParam =
    statusFilter === 'active' ? true : statusFilter === 'inactive' ? false : undefined;

  const usersQuery = useQuery({
    placeholderData: keepPreviousData,
    queryKey: [
      'rbac',
      'users',
      { page, pageSize, isActive: isActiveParam, search: debouncedSearch },
    ],
    queryFn: () =>
      listUsers({
        page,
        limit: pageSize,
        isActive: isActiveParam,
        search: debouncedSearch,
      }),
  });

  const users = usersQuery.data?.items ?? [];
  const meta = usersQuery.data?.meta;
  const total = meta?.total ?? 0;
  const totalPages = meta?.totalPages ?? 1;

  useEffect(() => {
    if (meta?.total !== undefined && !debouncedSearch && statusFilter === 'all') {
      onTotalChange?.(meta.total);
    }
  }, [meta?.total, debouncedSearch, statusFilter, onTotalChange]);

  const isProtectedUser = (user: RbacUser) =>
    !isSystemAdmin && user.roles.some(({ role }) => role.name === 'system-admin');

  return (
    <>
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="flex flex-col gap-3 border-b px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="text-base">{t.accessControl.usersAndRoles}</CardTitle>
            <CardDescription className="mt-0.5 text-xs sm:text-sm">
              {t.accessControl.usersAndRolesDescription}
            </CardDescription>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-64">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
              <Input
                value={searchInput}
                className="h-9 pr-8 pl-8 text-sm"
                aria-label={t.accessControl.searchUsers}
                placeholder={t.accessControl.searchUsersPlaceholder}
                onChange={(event) => setSearchInput(event.target.value)}
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label={t.accessControl.clearSearch}
                  className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2 rounded-xs p-0.5"
                  onClick={() => {
                    setSearchInput('');
                    setDebouncedSearch('');
                    setPage(1);
                  }}
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            <Select
              value={statusFilter}
              onValueChange={(value: StatusFilter) => {
                setStatusFilter(value);
                setPage(1);
              }}
            >
              <SelectTrigger
                className="h-9 w-full text-sm sm:w-40"
                aria-label={t.accessControl.filterByStatus}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.accessControl.allStatuses}</SelectItem>
                <SelectItem value="active">{t.accessControl.activeUsers}</SelectItem>
                <SelectItem value="inactive">{t.accessControl.inactiveUsers}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {usersQuery.error && (
            <p role="alert" className="text-destructive px-4 py-3 text-sm">
              {errorMessage(usersQuery.error, t.accessControl.somethingWentWrong)}
            </p>
          )}

          {usersQuery.isLoading ? (
            <div className="divide-y">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="flex items-center justify-between gap-4 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-9 rounded-full" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-36" />
                      <Skeleton className="h-3 w-48" />
                    </div>
                  </div>
                  <Skeleton className="hidden h-6 w-28 md:block" />
                  <Skeleton className="h-8 w-24" />
                </div>
              ))}
            </div>
          ) : !users.length ? (
            <div className="text-muted-foreground flex flex-col items-center gap-2.5 px-4 py-12 text-center">
              <UsersRound className="size-8 opacity-40" />
              <p className="text-sm">
                {debouncedSearch || statusFilter !== 'all'
                  ? t.accessControl.noMatchingUsers
                  : t.accessControl.noUsers}
              </p>
              {(debouncedSearch || statusFilter !== 'all') && (
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSearchInput('');
                    setDebouncedSearch('');
                    setStatusFilter('all');
                    setPage(1);
                  }}
                >
                  {t.shell.clearFilters}
                </Button>
              )}
            </div>
          ) : (
            <div
              className={`transition-opacity ${usersQuery.isPlaceholderData ? 'opacity-60' : ''}`}
            >
              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="w-[40%] pl-4">{t.accessControl.userColumn}</TableHead>
                      <TableHead>{t.accessControl.rolesColumn}</TableHead>
                      <TableHead className="w-[10rem] pr-4 text-right">
                        {t.accessControl.actionsColumn}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => {
                      const displayName = user.fullName || user.username || user.email;
                      const isProtected = isProtectedUser(user);
                      const visibleRoles = user.roles.slice(0, MAX_VISIBLE_BADGES);
                      const extraCount = user.roles.length - visibleRoles.length;

                      return (
                        <TableRow
                          key={user.id}
                          className={isProtected ? '' : 'cursor-pointer'}
                          onClick={() => {
                            if (!isProtected) setEditingUser(user);
                          }}
                        >
                          <TableCell className="py-2.5 pl-4">
                            <div className="flex min-w-0 items-center gap-3">
                              <Avatar className="size-8 shrink-0">
                                {user.avatar && <AvatarImage alt={displayName} src={user.avatar} />}
                                <AvatarFallback className="text-xs font-medium">
                                  {getUserInitials(displayName)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate font-medium">{displayName}</span>
                                  {user.username && user.fullName && (
                                    <span className="text-muted-foreground truncate text-xs">
                                      @{user.username}
                                    </span>
                                  )}
                                </div>
                                <p className="text-muted-foreground truncate text-xs">
                                  {user.email}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="py-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {visibleRoles.length > 0 ? (
                                <>
                                  {visibleRoles.map(({ role }) => (
                                    <Badge
                                      key={role.id}
                                      className="font-normal"
                                      variant={role.isSystem ? 'secondary' : 'outline'}
                                    >
                                      {formatRoleName(role.name, t.accessControl)}
                                    </Badge>
                                  ))}
                                  {extraCount > 0 && (
                                    <Badge variant="outline" className="text-muted-foreground">
                                      {t.accessControl.moreRolesCount.replace(
                                        '{count}',
                                        String(extraCount),
                                      )}
                                    </Badge>
                                  )}
                                </>
                              ) : (
                                <span className="text-muted-foreground text-xs">
                                  {t.accessControl.noRolesAssigned}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell
                            className="py-2.5 pr-4 text-right"
                            onClick={(event) => event.stopPropagation()}
                          >
                            {isProtected ? (
                              <Badge
                                variant="outline"
                                className="text-muted-foreground inline-flex gap-1"
                              >
                                <LockKeyhole className="size-3" />
                                {t.accessControl.protectedAccount}
                              </Badge>
                            ) : (
                              <Button
                                size="sm"
                                type="button"
                                variant="outline"
                                onClick={() => setEditingUser(user)}
                              >
                                <UserCog className="size-3.5" />
                                {t.accessControl.manageRoles}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile compact list */}
              <div className="divide-y md:hidden">
                {users.map((user) => {
                  const displayName = user.fullName || user.username || user.email;
                  const isProtected = isProtectedUser(user);
                  const visibleRoles = user.roles.slice(0, MAX_VISIBLE_BADGES);
                  const extraCount = user.roles.length - visibleRoles.length;

                  return (
                    <button
                      key={user.id}
                      type="button"
                      disabled={isProtected}
                      onClick={() => setEditingUser(user)}
                      className="hover:bg-muted/40 flex w-full items-center gap-3 px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-75"
                    >
                      <Avatar className="size-9 shrink-0">
                        {user.avatar && <AvatarImage alt={displayName} src={user.avatar} />}
                        <AvatarFallback className="text-xs font-medium">
                          {getUserInitials(displayName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{displayName}</p>
                        <p className="text-muted-foreground truncate text-xs">{user.email}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          {visibleRoles.length > 0 ? (
                            <>
                              {visibleRoles.map(({ role }) => (
                                <Badge
                                  key={role.id}
                                  className="px-1.5 py-0 text-[11px] font-normal"
                                  variant={role.isSystem ? 'secondary' : 'outline'}
                                >
                                  {formatRoleName(role.name, t.accessControl)}
                                </Badge>
                              ))}
                              {extraCount > 0 && (
                                <Badge
                                  variant="outline"
                                  className="text-muted-foreground px-1.5 py-0 text-[11px]"
                                >
                                  +{extraCount}
                                </Badge>
                              )}
                            </>
                          ) : (
                            <span className="text-muted-foreground text-[11px]">
                              {t.accessControl.noRolesAssigned}
                            </span>
                          )}
                        </div>
                      </div>
                      {isProtected ? (
                        <LockKeyhole className="text-muted-foreground size-4 shrink-0" />
                      ) : (
                        <ChevronRight className="text-muted-foreground size-4 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <PaginationBar
            page={page}
            total={total}
            pageSize={pageSize}
            onPageChange={setPage}
            totalPages={totalPages}
            isFetching={usersQuery.isFetching}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </CardContent>
      </Card>

      <UserRoleSheet
        roles={roles}
        user={editingUser}
        isSaving={isSaving}
        hasMoreRoles={hasMoreRoles}
        onLoadMoreRoles={onLoadMoreRoles}
        hideSystemAdminRole={!isSystemAdmin}
        onClose={() => setEditingUser(null)}
        isFetchingMoreRoles={isFetchingMoreRoles}
        onSave={(roleIds) => {
          if (!editingUser) return;
          onAssignRoles({ roleIds, userId: editingUser.id }, () => setEditingUser(null));
        }}
        key={
          editingUser
            ? `${editingUser.id}:${editingUser.roles
                .map(({ role }) => role.id)
                .sort()
                .join(',')}`
            : 'closed'
        }
      />
    </>
  );
}

interface UserRoleSheetProps {
  isSaving: boolean;
  roles: RbacRole[];
  onClose: () => void;
  hasMoreRoles: boolean;
  user: null | RbacUser;
  onLoadMoreRoles: () => void;
  hideSystemAdminRole: boolean;
  isFetchingMoreRoles: boolean;
  onSave: (roleIds: string[]) => void;
}

function UserRoleSheet({
  user,
  roles,
  onSave,
  onClose,
  isSaving,
  hasMoreRoles,
  onLoadMoreRoles,
  hideSystemAdminRole,
  isFetchingMoreRoles,
}: UserRoleSheetProps) {
  const { t } = useI18n();

  const [roleSearch, setRoleSearch] = useState('');
  const [roleIds, setRoleIds] = useState<string[]>(
    () => user?.roles.map(({ role }) => role.id) ?? [],
  );

  const currentRoleIds = useMemo(
    () => (user ? user.roles.map(({ role }) => role.id).sort() : []),
    [user],
  );
  const availableRoles = useMemo(
    () => roles.filter((role) => !hideSystemAdminRole || role.name !== 'system-admin'),
    [roles, hideSystemAdminRole],
  );
  const filteredRoles = useMemo(() => {
    const query = roleSearch.trim().toLowerCase();
    if (!query) return availableRoles;
    return availableRoles.filter((role) => {
      const displayName = formatRoleName(role.name, t.accessControl).toLowerCase();
      return (
        role.name.toLowerCase().includes(query) ||
        displayName.includes(query) ||
        (role.description ?? '').toLowerCase().includes(query)
      );
    });
  }, [availableRoles, roleSearch, t.accessControl]);

  const hasChanges =
    roleIds.length !== currentRoleIds.length ||
    [...roleIds].sort().some((id, index) => id !== currentRoleIds[index]);

  const displayName = user ? user.fullName || user.username || user.email : '';

  return (
    <Sheet
      open={user !== null}
      onOpenChange={(open) => {
        if (!open && !isSaving) onClose();
      }}
    >
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b px-4 py-4 pr-10">
          <div className="flex items-center gap-3">
            {user && (
              <Avatar className="size-9 shrink-0">
                {user.avatar && <AvatarImage alt={displayName} src={user.avatar} />}
                <AvatarFallback className="text-xs font-medium">
                  {getUserInitials(displayName)}
                </AvatarFallback>
              </Avatar>
            )}
            <div className="min-w-0">
              <SheetTitle className="truncate text-base">
                {t.accessControl.editRolesTitle}
              </SheetTitle>
              <SheetDescription className="truncate text-xs">
                {user ? t.accessControl.editRolesDescription.replace('{user}', displayName) : ''}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className="border-b px-4 py-3">
          <div className="relative">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
            <Input
              value={roleSearch}
              className="h-9 pr-8 pl-8 text-sm"
              placeholder={t.accessControl.searchRolesPlaceholder}
              onChange={(event) => setRoleSearch(event.target.value)}
            />
            {roleSearch && (
              <button
                type="button"
                onClick={() => setRoleSearch('')}
                aria-label={t.accessControl.clearSearch}
                className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2 rounded-xs p-0.5"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="space-y-2">
            {filteredRoles.map((role) => {
              const checked = roleIds.includes(role.id);
              return (
                <label
                  key={role.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                    checked ? 'border-primary/50 bg-primary/5' : 'hover:bg-muted/50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    className="accent-primary mt-0.5 size-4 shrink-0"
                    onChange={(event) =>
                      setRoleIds((current) =>
                        event.target.checked
                          ? [...current, role.id]
                          : current.filter((id) => id !== role.id),
                      )
                    }
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <span className="truncate">{formatRoleName(role.name, t.accessControl)}</span>
                      {role.isSystem && (
                        <Badge variant="outline" className="ml-auto shrink-0 text-[11px]">
                          {t.accessControl.systemBadge}
                        </Badge>
                      )}
                    </span>
                    {role.description && (
                      <span className="text-muted-foreground mt-0.5 line-clamp-2 block text-xs">
                        {role.description}
                      </span>
                    )}
                    <span className="text-muted-foreground mt-1 block text-[11px]">
                      {role.permissions.length}{' '}
                      {role.permissions.length === 1
                        ? t.accessControl.permissionSingular
                        : t.accessControl.permissionPlural}
                    </span>
                  </span>
                </label>
              );
            })}

            {!filteredRoles.length && (
              <p className="text-muted-foreground py-8 text-center text-sm">
                {roleSearch ? t.accessControl.noMatchingRoles : t.accessControl.noRoles}
              </p>
            )}

            {hasMoreRoles && (
              <div className="pt-2 text-center">
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={onLoadMoreRoles}
                  disabled={isFetchingMoreRoles}
                >
                  {isFetchingMoreRoles && <Loader2 className="size-3.5 animate-spin" />}
                  {isFetchingMoreRoles ? t.accessControl.loadingMore : t.accessControl.loadMore}
                </Button>
              </div>
            )}
          </div>
        </div>

        <SheetFooter className="flex-row items-center justify-between gap-2 border-t px-4 py-3">
          <span className="text-muted-foreground text-xs">
            {t.accessControl.rolesSelectedCount.replace('{count}', String(roleIds.length))}
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" type="button" onClick={onClose} variant="outline" disabled={isSaving}>
              {t.accessControl.cancel}
            </Button>
            <Button
              size="sm"
              type="button"
              onClick={() => onSave(roleIds)}
              disabled={isSaving || !hasChanges}
            >
              {isSaving ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Save className="size-3.5" />
              )}
              {isSaving ? t.accessControl.saving : t.accessControl.save}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
