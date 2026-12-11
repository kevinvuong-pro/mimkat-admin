'use client';

import { toast } from 'sonner';
import { useState, useCallback } from 'react';
import { KeyRound, UsersRound, ShieldCheck } from 'lucide-react';
import { useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';

import {
  saveRole,
  listRoles,
  deleteRole,
  savePermission,
  assignUserRoles,
  listPermissions,
  deletePermission,
} from '@/services/rbac';
import {
  errorMessage,
  formatRoleName,
  type DeleteTarget,
  RBAC_CATALOG_PAGE_SIZE,
  type PermissionFormValues,
} from './_components/shared';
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
import { Badge } from '@/components/ui/badge';
import { RolesTab } from './_components/roles-tab';
import { UsersTab } from './_components/users-tab';
import type { RbacPermission } from '@/types/rbac';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { PageHeader } from '@/components/ui/page-header';
import { PermissionsTab } from './_components/permissions-tab';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export default function AccessControlPage() {
  const { t } = useI18n();

  const queryClient = useQueryClient();

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [isCreatingRole, setIsCreatingRole] = useState(false);
  const [userTotal, setUserTotal] = useState<null | number>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);

  const handleUserTotalChange = useCallback((total: number) => {
    setUserTotal(total);
  }, []);

  const permissions = currentUser?.permissions ?? [];
  const isSystemAdmin = hasPermission(permissions, '*', '*');
  const canReadRoles = hasPermission(permissions, 'roles', 'read');
  const canReadUsers = hasPermission(permissions, 'users', 'read');
  const canCreateRoles = hasPermission(permissions, 'roles', 'create');
  const canUpdateRoles = hasPermission(permissions, 'roles', 'update');
  const canDeleteRoles = hasPermission(permissions, 'roles', 'delete');
  const canAssignRoles = hasPermission(permissions, 'users', 'assign_roles');
  const canReadPermissions = hasPermission(permissions, 'permissions', 'read');
  const canManagePermissions = hasPermission(permissions, 'permissions', 'manage');
  const canViewAssignments = canAssignRoles && canReadUsers;

  const rolesQuery = useInfiniteQuery({
    initialPageParam: 1,
    enabled: canReadRoles,
    queryKey: ['rbac', 'roles'],
    queryFn: ({ pageParam }) => listRoles({ page: pageParam, limit: RBAC_CATALOG_PAGE_SIZE }),
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
  });

  const permissionsQuery = useInfiniteQuery({
    initialPageParam: 1,
    enabled: canReadPermissions,
    queryKey: ['rbac', 'permissions'],
    queryFn: ({ pageParam }) => listPermissions({ page: pageParam, limit: RBAC_CATALOG_PAGE_SIZE }),
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
  });

  const roles = rolesQuery.data?.pages.flatMap(({ items }) => items) ?? [];
  const catalog = permissionsQuery.data?.pages.flatMap(({ items }) => items) ?? [];
  const roleTotal = rolesQuery.data?.pages[0]?.meta.total ?? 0;
  const permissionTotal = permissionsQuery.data?.pages[0]?.meta.total ?? 0;

  const invalidateRbac = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['rbac', 'roles'] }),
      queryClient.invalidateQueries({ queryKey: ['rbac', 'permissions'] }),
      queryClient.invalidateQueries({ queryKey: ['rbac', 'users'] }),
      queryClient.invalidateQueries({ queryKey: ['getMe'] }),
    ]);
  };

  const saveRoleMutation = useMutation({
    onError: (error) => toast.error(errorMessage(error, t.accessControl.somethingWentWrong)),
    mutationFn: saveRole,
    onSuccess: async (role) => {
      toast.success(t.accessControl.roleSaved);
      setIsCreatingRole(false);
      setSelectedRoleId(role.id);
      await invalidateRbac();
    },
  });

  const deleteRoleMutation = useMutation({
    onError: (error) => toast.error(errorMessage(error, t.accessControl.somethingWentWrong)),
    mutationFn: deleteRole,
    onSuccess: async () => {
      toast.success(t.accessControl.roleDeleted);
      setDeleteTarget(null);
      setSelectedRoleId('');
      await invalidateRbac();
    },
  });

  const savePermissionMutation = useMutation({
    onError: (error) => toast.error(errorMessage(error, t.accessControl.somethingWentWrong)),
    mutationFn: savePermission,
    onSuccess: async () => {
      toast.success(t.accessControl.permissionSaved);
      await invalidateRbac();
    },
  });

  const deletePermissionMutation = useMutation({
    onError: (error) => toast.error(errorMessage(error, t.accessControl.somethingWentWrong)),
    mutationFn: deletePermission,
    onSuccess: async () => {
      toast.success(t.accessControl.permissionDeleted);
      setDeleteTarget(null);
      await invalidateRbac();
    },
  });

  const assignRolesMutation = useMutation({
    onError: (error) => toast.error(errorMessage(error, t.accessControl.somethingWentWrong)),
    mutationFn: assignUserRoles,
    onSuccess: async () => {
      toast.success(t.accessControl.userRolesUpdated);
      await invalidateRbac();
    },
  });

  const handleCreatePermission = (values: PermissionFormValues, onSuccess: () => void) => {
    savePermissionMutation.mutate(
      {
        action: values.action.trim(),
        resource: values.resource.trim(),
        description: values.description.trim(),
      },
      { onSuccess },
    );
  };

  const handleUpdatePermission = (
    permission: RbacPermission,
    values: PermissionFormValues,
    onSuccess: () => void,
  ) => {
    savePermissionMutation.mutate(
      {
        id: permission.id,
        action: values.action.trim(),
        resource: values.resource.trim(),
        description: values.description.trim(),
      },
      { onSuccess },
    );
  };

  const isDeletePending =
    deleteTarget?.type === 'role'
      ? deleteRoleMutation.isPending
      : deleteTarget?.type === 'permission' && deletePermissionMutation.isPending;

  if (!canReadRoles) {
    return (
      <EmptyState title={t.accessControl.noPermission} icon={<ShieldCheck className="size-5" />} />
    );
  }

  if (rolesQuery.isLoading || (canReadPermissions && permissionsQuery.isLoading)) {
    return (
      <div className="mx-auto flex max-w-7xl flex-col gap-5">
        <div className="flex items-start gap-3">
          <Skeleton className="size-10 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-44" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <Skeleton className="h-14 rounded-lg sm:h-16" />
          <Skeleton className="h-14 rounded-lg sm:h-16" />
          <Skeleton className="h-14 rounded-lg sm:h-16" />
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  if (rolesQuery.error || (permissionsQuery.error && canReadPermissions)) {
    return (
      <ErrorState
        retryLabel={t.home.retry}
        onRetry={() => {
          void rolesQuery.refetch();
          if (canReadPermissions) void permissionsQuery.refetch();
        }}
        title={errorMessage(
          rolesQuery.error ?? permissionsQuery.error,
          t.accessControl.somethingWentWrong,
        )}
      />
    );
  }

  const visibleTabCount = 1 + (canViewAssignments ? 1 : 0) + (canReadPermissions ? 1 : 0);
  const tabGridCols =
    visibleTabCount === 3 ? 'grid-cols-3' : visibleTabCount === 2 ? 'grid-cols-2' : 'grid-cols-1';

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4 sm:gap-5">
      <PageHeader
        title={t.accessControl.title}
        description={t.accessControl.description}
        icon={<ShieldCheck className="size-5" />}
      />

      <Tabs className="gap-4" defaultValue={canViewAssignments ? 'users' : 'roles'}>
        <TabsList
          aria-label={t.accessControl.sectionsAriaLabel}
          className={`grid h-auto w-full items-stretch justify-stretch gap-2 bg-transparent p-0 sm:gap-3 ${tabGridCols}`}
        >
          {canViewAssignments && (
            <SectionTab
              tabValue="users"
              value={userTotal}
              label={t.accessControl.users}
              detail={t.accessControl.usersDetail}
              icon={<UsersRound className="size-4" />}
            />
          )}
          <SectionTab
            tabValue="roles"
            value={roleTotal}
            label={t.accessControl.roles}
            detail={t.accessControl.rolesDetail}
            icon={<ShieldCheck className="size-4" />}
          />
          {canReadPermissions && (
            <SectionTab
              tabValue="permissions"
              value={permissionTotal}
              label={t.accessControl.permissions}
              icon={<KeyRound className="size-4" />}
              detail={t.accessControl.permissionsDetail}
            />
          )}
        </TabsList>

        {canViewAssignments && (
          <TabsContent value="users" className="mt-0">
            <UsersTab
              roles={roles}
              isSystemAdmin={isSystemAdmin}
              hasMoreRoles={rolesQuery.hasNextPage}
              onTotalChange={handleUserTotalChange}
              isSaving={assignRolesMutation.isPending}
              onLoadMoreRoles={() => rolesQuery.fetchNextPage()}
              isFetchingMoreRoles={rolesQuery.isFetchingNextPage}
              onAssignRoles={(params, onSuccess) =>
                assignRolesMutation.mutate(params, { onSuccess })
              }
            />
          </TabsContent>
        )}

        <TabsContent value="roles" className="mt-0">
          <RolesTab
            roles={roles}
            catalog={catalog}
            canCreate={canCreateRoles}
            canDelete={canDeleteRoles}
            canUpdate={canUpdateRoles}
            isSystemAdmin={isSystemAdmin}
            isCreatingRole={isCreatingRole}
            selectedRoleId={selectedRoleId}
            isSaving={saveRoleMutation.isPending}
            hasNextRolesPage={rolesQuery.hasNextPage}
            isDeleting={deleteRoleMutation.isPending}
            onLoadMoreRoles={() => rolesQuery.fetchNextPage()}
            isFetchingNextRoles={rolesQuery.isFetchingNextPage}
            onSaveRole={(data) => saveRoleMutation.mutate(data)}
            hasNextPermissionsPage={permissionsQuery.hasNextPage}
            onLoadMorePermissions={() => permissionsQuery.fetchNextPage()}
            isFetchingNextPermissions={permissionsQuery.isFetchingNextPage}
            onStartCreateRole={() => {
              setIsCreatingRole(true);
              setSelectedRoleId('');
            }}
            onCloseMobileEditor={() => {
              setIsCreatingRole(false);
              setSelectedRoleId('');
            }}
            onSelectRole={(roleId) => {
              setIsCreatingRole(false);
              setSelectedRoleId(roleId);
            }}
            onDeleteRole={(role) =>
              setDeleteTarget({
                id: role.id,
                type: 'role',
                userCount: role._count.users,
                label: formatRoleName(role.name, t.accessControl),
              })
            }
          />
        </TabsContent>

        {canReadPermissions && (
          <TabsContent className="mt-0" value="permissions">
            <PermissionsTab
              catalog={catalog}
              canManage={canManagePermissions}
              onCreate={handleCreatePermission}
              onUpdate={handleUpdatePermission}
              hasNextPage={permissionsQuery.hasNextPage}
              isSaving={savePermissionMutation.isPending}
              isDeleting={deletePermissionMutation.isPending}
              onLoadMore={() => permissionsQuery.fetchNextPage()}
              isFetchingNextPage={permissionsQuery.isFetchingNextPage}
              onDelete={(permission) =>
                setDeleteTarget({
                  id: permission.id,
                  type: 'permission',
                  label: `${permission.resource}/${permission.action}`,
                })
              }
            />
          </TabsContent>
        )}
      </Tabs>

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteTarget?.type === 'role'
                ? t.accessControl.deleteRoleTitle
                : t.accessControl.deletePermissionTitle}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget?.type === 'role'
                ? t.accessControl.deleteRoleDescription
                    .replace('{label}', deleteTarget.label)
                    .replace('{count}', String(deleteTarget.userCount))
                : deleteTarget?.type === 'permission'
                  ? t.accessControl.deletePermissionDescription.replace(
                      '{label}',
                      deleteTarget.label,
                    )
                  : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletePending}>
              {t.accessControl.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={!deleteTarget || isDeletePending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                if (deleteTarget?.type === 'role') {
                  deleteRoleMutation.mutate({ roleId: deleteTarget.id });
                } else if (deleteTarget?.type === 'permission') {
                  deletePermissionMutation.mutate({ permissionId: deleteTarget.id });
                }
              }}
            >
              {isDeletePending ? t.accessControl.deleting : t.accessControl.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SectionTab({
  icon,
  label,
  value,
  detail,
  tabValue,
}: {
  label: string;
  detail: string;
  tabValue: string;
  value: null | number;
  icon: React.ReactNode;
}) {
  return (
    <TabsTrigger
      value={tabValue}
      className="bg-card hover:bg-accent/50 data-[state=active]:border-primary data-[state=active]:bg-primary/5 h-auto w-full min-w-0 justify-center overflow-hidden rounded-lg border px-2 py-2.5 text-left shadow-none transition-colors data-[state=active]:shadow-xs sm:justify-start sm:px-3.5 sm:py-3"
    >
      <div className="flex w-full min-w-0 flex-col items-center gap-1 sm:flex-row sm:items-center sm:gap-3">
        <div className="bg-muted text-muted-foreground hidden shrink-0 rounded-lg p-2 sm:flex">
          {icon}
        </div>
        <div className="flex min-w-0 flex-1 flex-col items-center sm:items-start">
          <div className="flex max-w-full items-center gap-1.5">
            <span className="text-muted-foreground shrink-0 sm:hidden">{icon}</span>
            <span className="truncate text-xs font-medium sm:text-sm">{label}</span>
            {value !== null && (
              <Badge
                variant="secondary"
                className="hidden h-5 min-w-5 shrink-0 px-1.5 text-[11px] tabular-nums sm:inline-flex"
              >
                {value}
              </Badge>
            )}
          </div>
          <span className="text-muted-foreground mt-0.5 hidden max-w-full truncate text-xs lg:block">
            {detail}
          </span>
        </div>
      </div>
    </TabsTrigger>
  );
}
