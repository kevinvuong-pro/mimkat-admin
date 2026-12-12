'use client';

import { useMemo, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  X,
  Plus,
  Search,
  Loader2,
  KeyRound,
  UsersRound,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';

import {
  Sheet,
  SheetTitle,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import { listRoles } from '@/services/rbac';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { getNextPageParam } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { useMediaQuery } from '@/hooks/use-media-query';
import { ErrorState } from '@/components/ui/state-display';
import type { RbacRole, RbacPermission } from '@/types/rbac';
import { errorMessage, formatRoleName } from './shared';
import { RoleEditor } from './role-editor';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

const ROLES_PAGE_SIZE = 20;

interface RolesTabProps {
  isSaving: boolean;
  canCreate: boolean;
  canDelete: boolean;
  canUpdate: boolean;
  isDeleting: boolean;
  isSystemAdmin: boolean;
  selectedRoleId: string;
  isCreatingRole: boolean;
  catalog: RbacPermission[];
  onStartCreateRole: () => void;
  hasNextPermissionsPage: boolean;
  onCloseMobileEditor: () => void;
  onLoadMorePermissions: () => void;
  isFetchingNextPermissions: boolean;
  onDeleteRole: (role: RbacRole) => void;
  onSelectRole: (roleId: string) => void;
  onSaveRole: (data: {
    id?: string;
    name: string;
    description: string;
    permissionIds: string[];
  }) => void;
}

export function RolesTab({
  catalog,
  isSaving,
  canCreate,
  canDelete,
  canUpdate,
  isDeleting,
  onSaveRole,
  onDeleteRole,
  onSelectRole,
  isSystemAdmin,
  isCreatingRole,
  selectedRoleId,
  onStartCreateRole,
  onCloseMobileEditor,
  onLoadMorePermissions,
  hasNextPermissionsPage,
  isFetchingNextPermissions,
}: RolesTabProps) {
  const { t } = useI18n();

  const isDesktopLg = useMediaQuery('(min-width: 1024px)', true);

  const [roleSearch, setRoleSearch] = useState('');
  const [submittedRoleSearch, setSubmittedRoleSearch] = useState('');

  const rolesQuery = useInfiniteQuery({
    initialPageParam: 1,
    queryKey: ['rbac', 'roles', 'list', { search: submittedRoleSearch }],
    queryFn: ({ pageParam }) =>
      listRoles({
        page: pageParam,
        limit: ROLES_PAGE_SIZE,
        search: submittedRoleSearch,
      }),
    getNextPageParam,
  });

  const roles = useMemo(
    () => rolesQuery.data?.pages.flatMap(({ items }) => items) ?? [],
    [rolesQuery.data],
  );
  const selectedRole = useMemo(
    () => roles.find((role) => role.id === selectedRoleId) ?? null,
    [roles, selectedRoleId],
  );

  const handleRoleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmittedRoleSearch(roleSearch.trim());
  };

  const editorOpen = isCreatingRole || selectedRole !== null;
  const editorKey = isCreatingRole
    ? 'new-role'
    : selectedRole
      ? `${selectedRole.id}:${selectedRole.name}:${selectedRole.description ?? ''}:${selectedRole.permissions
          .map(({ permission }) => permission.id)
          .sort()
          .join(',')}`
      : 'empty';

  const editorTitle = isCreatingRole
    ? t.accessControl.createRole
    : selectedRole
      ? formatRoleName(selectedRole.name, t.accessControl)
      : t.accessControl.roleDetails;

  const editorDescription = isCreatingRole
    ? t.accessControl.createRoleDescription
    : selectedRole
      ? t.accessControl.editRoleDescription
      : t.accessControl.selectRoleDescription;

  const roleEditorProps = {
    catalog,
    isSaving,
    isDeleting,
    onLoadMore: onLoadMorePermissions,
    hasNextPage: hasNextPermissionsPage,
    role: isCreatingRole ? null : selectedRole,
    isFetchingNextPage: isFetchingNextPermissions,
    canDelete: canDelete && !selectedRole?.isSystem,
    canSave: isCreatingRole ? canCreate : canUpdate,
    onDelete: () => {
      if (selectedRole) onDeleteRole(selectedRole);
    },
    mayEdit: !selectedRole?.isSystem || (isSystemAdmin && selectedRole?.name !== 'system-admin'),
    onSave: (data: { name: string; description: string; permissionIds: string[] }) =>
      onSaveRole({
        ...data,
        id: isCreatingRole ? undefined : selectedRole?.id,
      }),
  };

  return (
    <>
      <section className="grid gap-4 lg:h-[calc(100dvh-16rem)] lg:min-h-[34rem] lg:grid-cols-[minmax(17rem,21rem)_minmax(0,1fr)]">
        <Card className="flex min-h-0 flex-col gap-0 overflow-hidden py-0">
          <CardHeader className="shrink-0 space-y-3 border-b px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle className="text-base">{t.accessControl.roles}</CardTitle>
                <CardDescription className="mt-0.5 text-xs">
                  {t.accessControl.rolesCardDescription}
                </CardDescription>
              </div>
              {canCreate && (
                <Button size="sm" className="shrink-0" onClick={onStartCreateRole}>
                  <Plus className="size-4" />
                  {t.accessControl.newRole}
                </Button>
              )}
            </div>
            <form className="relative" onSubmit={handleRoleSearchSubmit}>
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
              <Input
                value={roleSearch}
                className="h-8 pr-8 pl-8 text-sm"
                placeholder={t.accessControl.searchRolesPlaceholder}
                onChange={(event) => setRoleSearch(event.target.value)}
              />
              {roleSearch && (
                <button
                  type="button"
                  aria-label={t.accessControl.clearSearch}
                  className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2 rounded-xs p-0.5"
                  onClick={() => {
                    setRoleSearch('');
                    setSubmittedRoleSearch('');
                  }}
                >
                  <X className="size-3.5" />
                </button>
              )}
            </form>
          </CardHeader>

          <CardContent className="min-h-0 flex-1 overflow-y-auto p-2.5">
            {rolesQuery.isLoading ? (
              <div className="space-y-2 p-1">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-20 rounded-lg" />
                ))}
              </div>
            ) : rolesQuery.error ? (
              <div className="p-2">
                <ErrorState
                  retryLabel={t.home.retry}
                  onRetry={() => void rolesQuery.refetch()}
                  title={errorMessage(rolesQuery.error, t.accessControl.somethingWentWrong)}
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                {roles.map((role) => {
                  const isSelected = selectedRoleId === role.id && !isCreatingRole;
                  return (
                    <button
                      key={role.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onSelectRole(role.id)}
                      className={`hover:bg-accent/60 group flex w-full items-center gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                        isSelected ? 'border-primary/50 bg-accent shadow-xs' : 'border-transparent'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">
                            {formatRoleName(role.name, t.accessControl)}
                          </span>
                          {role.isSystem && (
                            <Badge variant="outline" className="shrink-0 px-1.5 py-0 text-[10px]">
                              {t.accessControl.systemBadge}
                            </Badge>
                          )}
                        </div>
                        <p className="text-muted-foreground mt-0.5 truncate text-xs">
                          {role.description || t.accessControl.noDescription}
                        </p>
                        <div className="text-muted-foreground mt-1.5 flex items-center gap-3 text-[11px]">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <UsersRound className="size-3" />
                            {role._count.users}
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <KeyRound className="size-3" />
                            {role.permissions.length}
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="text-muted-foreground/60 size-4 shrink-0 lg:hidden" />
                    </button>
                  );
                })}

                {!roles.length && (
                  <p className="text-muted-foreground px-3 py-10 text-center text-sm">
                    {submittedRoleSearch
                      ? t.accessControl.noMatchingRoles
                      : t.accessControl.noRoles}
                  </p>
                )}

                {rolesQuery.hasNextPage && (
                  <div className="pt-2 text-center">
                    <Button
                      size="sm"
                      type="button"
                      variant="outline"
                      disabled={rolesQuery.isFetchingNextPage}
                      onClick={() => void rolesQuery.fetchNextPage()}
                    >
                      {rolesQuery.isFetchingNextPage && (
                        <Loader2 className="size-3.5 animate-spin" />
                      )}
                      {rolesQuery.isFetchingNextPage
                        ? t.accessControl.loadingMore
                        : t.accessControl.loadMore}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="hidden min-h-0 flex-col gap-0 overflow-hidden py-0 lg:flex">
          <CardHeader className="shrink-0 gap-0.5 border-b px-5 py-3.5">
            <div className="flex items-center gap-2">
              <CardTitle className="truncate text-base">{editorTitle}</CardTitle>
              {selectedRole?.isSystem && !isCreatingRole && (
                <Badge variant="outline" className="shrink-0 text-[11px]">
                  {t.accessControl.systemBadge}
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs">{editorDescription}</CardDescription>
          </CardHeader>

          {editorOpen ? (
            <RoleEditor key={editorKey} {...roleEditorProps} />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <div className="bg-muted/60 rounded-full p-3.5">
                <ShieldCheck className="text-muted-foreground/60 size-8" />
              </div>
              <p className="text-muted-foreground max-w-xs text-sm">{t.home.selectRolePrompt}</p>
            </div>
          )}
        </Card>
      </section>

      {!isDesktopLg && (
        <Sheet
          open={editorOpen}
          onOpenChange={(open) => {
            if (!open && !isSaving && !isDeleting) onCloseMobileEditor();
          }}
        >
          <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
            <SheetHeader className="shrink-0 border-b px-4 py-3.5 pr-10">
              <div className="flex items-center gap-2">
                <SheetTitle className="truncate text-base">{editorTitle}</SheetTitle>
                {selectedRole?.isSystem && !isCreatingRole && (
                  <Badge variant="outline" className="shrink-0 text-[11px]">
                    {t.accessControl.systemBadge}
                  </Badge>
                )}
              </div>
              <SheetDescription className="text-xs">{editorDescription}</SheetDescription>
            </SheetHeader>
            {editorOpen && <RoleEditor key={editorKey} {...roleEditorProps} />}
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}
