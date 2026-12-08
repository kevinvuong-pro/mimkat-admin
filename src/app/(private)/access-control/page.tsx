'use client';

import {
  Plus,
  Save,
  Search,
  Trash2,
  KeyRound,
  UsersRound,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react';
import { z } from 'zod';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { useRef, useState, useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';

import {
  saveRole,
  listRoles,
  listUsers,
  deleteRole,
  savePermission,
  assignUserRoles,
  listPermissions,
  deletePermission,
} from '@/services/rbac';
import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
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
import type { Messages } from '@/types/i18n';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import type { RbacRole, RbacUser, RbacPermission } from '@/types/rbac';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

const RBAC_PAGE_SIZE = 25;

const errorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error) return error.message;
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }
  return fallback;
};

const permissionResourceId = (resource: string) =>
  `permission-resource-${encodeURIComponent(resource)}`;

const createPermissionSchema = (messages: Messages['accessControl']) =>
  z.object({
    description: z.string().max(200, messages.descriptionMax),
    action: z
      .string()
      .min(1, messages.actionRequired)
      .max(50, messages.actionMax)
      .regex(/^[a-z][a-z0-9_-]*$/, messages.identifierPattern),
    resource: z
      .string()
      .min(1, messages.resourceRequired)
      .max(50, messages.resourceMax)
      .regex(/^[a-z][a-z0-9_-]*$/, messages.identifierPattern),
  });

const createRoleSchema = (messages: Messages['accessControl']) =>
  z.object({
    description: z.string().max(200, messages.descriptionMax),
    name: z.string().trim().min(2, messages.roleNameMin).max(50, messages.roleNameMax),
  });

type RoleFormValues = z.infer<ReturnType<typeof createRoleSchema>>;
type PermissionFormValues = z.infer<ReturnType<typeof createPermissionSchema>>;

export default function AccessControlPage() {
  const { t } = useI18n();

  const queryClient = useQueryClient();

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const [userSearch, setUserSearch] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [userSearchInput, setUserSearchInput] = useState('');
  const [isCreatingRole, setIsCreatingRole] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<
    | null
    | { id: string; label: string; type: 'permission' }
    | { id: string; type: 'role'; label: string; userCount: number }
  >(null);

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

  const usersQuery = useInfiniteQuery({
    initialPageParam: 1,
    enabled: canAssignRoles && canReadUsers,
    queryKey: ['rbac', 'users', userSearch],
    queryFn: ({ pageParam }) =>
      listUsers({ page: pageParam, search: userSearch, limit: RBAC_PAGE_SIZE }),
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
  });
  const permissionsQuery = useInfiniteQuery({
    initialPageParam: 1,
    queryKey: ['rbac', 'permissions'],
    enabled: hasPermission(permissions, 'permissions', 'read'),
    queryFn: ({ pageParam }) => listPermissions({ page: pageParam, limit: RBAC_PAGE_SIZE }),
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
  });
  const rolesQuery = useInfiniteQuery({
    initialPageParam: 1,
    enabled: canReadRoles,
    queryKey: ['rbac', 'roles'],
    queryFn: ({ pageParam }) => listRoles({ page: pageParam, limit: RBAC_PAGE_SIZE }),
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
  });

  const roles = rolesQuery.data?.pages.flatMap(({ items }) => items) ?? [];
  const users = usersQuery.data?.pages.flatMap(({ items }) => items) ?? [];
  const catalog = permissionsQuery.data?.pages.flatMap(({ items }) => items) ?? [];

  const canViewAssignments = canAssignRoles && canReadUsers;
  const roleTotal = rolesQuery.data?.pages[0]?.meta.total ?? 0;
  const userTotal = usersQuery.data?.pages[0]?.meta.total ?? 0;
  const selectedRole = roles.find((role) => role.id === selectedRoleId);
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

  const isDeletePending =
    deleteTarget?.type === 'role'
      ? deleteRoleMutation.isPending
      : deleteTarget?.type === 'permission' && deletePermissionMutation.isPending;

  const handleCreatePermission = (permission: PermissionFormValues, onSuccess: () => void) => {
    savePermissionMutation.mutate(permission, { onSuccess });
  };

  const handlePermissionUpdate = (
    permission: { id: string; action: string; resource: string; description: null | string },
    values: PermissionFormValues,
  ) => {
    savePermissionMutation.mutate({
      id: permission.id,
      action: values.action.trim(),
      resource: values.resource.trim(),
      description: values.description.trim(),
    });
  };

  if (!canReadRoles) {
    return (
      <p role="alert" className="text-muted-foreground">
        {t.accessControl.noPermission}
      </p>
    );
  }

  if (
    rolesQuery.isLoading ||
    (canReadPermissions && permissionsQuery.isLoading) ||
    (canViewAssignments && usersQuery.isLoading)
  ) {
    return (
      <div className="flex h-full min-h-[calc(100dvh-8rem)] items-center justify-center">
        <p className="text-muted-foreground">{t.accessControl.loading}</p>
      </div>
    );
  }

  if (rolesQuery.error || (permissionsQuery.error && canReadPermissions)) {
    return (
      <p role="alert" className="text-destructive">
        {errorMessage(
          rolesQuery.error ?? permissionsQuery.error,
          t.accessControl.somethingWentWrong,
        )}
      </p>
    );
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="bg-primary/10 text-primary mt-0.5 rounded-xl p-2.5">
            <ShieldCheck className="size-6" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{t.accessControl.title}</h1>
            <p className="text-muted-foreground mt-1 text-sm">{t.accessControl.description}</p>
          </div>
        </div>
      </header>

      <Tabs className="gap-5" defaultValue={canViewAssignments ? 'users' : 'roles'}>
        <TabsList
          aria-label={t.accessControl.sectionsAriaLabel}
          className="grid h-auto w-full grid-cols-1 items-stretch justify-stretch gap-3 bg-transparent p-0 sm:grid-cols-2 lg:grid-cols-3"
        >
          {canViewAssignments && (
            <SummaryCard
              tabValue="users"
              value={userTotal}
              icon={<UsersRound />}
              label={t.accessControl.users}
              detail={t.accessControl.usersDetail}
            />
          )}
          <SummaryCard
            tabValue="roles"
            value={roleTotal}
            icon={<ShieldCheck />}
            label={t.accessControl.roles}
            detail={t.accessControl.rolesDetail}
          />
          {canReadPermissions && (
            <SummaryCard
              icon={<KeyRound />}
              tabValue="permissions"
              value={permissionTotal}
              label={t.accessControl.permissions}
              detail={t.accessControl.permissionsDetail}
            />
          )}
        </TabsList>

        <TabsContent value="roles" className="mt-0">
          <section className="grid gap-3 xl:grid-cols-[minmax(18rem,0.66fr)_minmax(0,1.34fr)]">
            <Card className="gap-0 self-start py-0">
              <CardHeader className="flex flex-row items-center justify-between border-b py-4">
                <div>
                  <CardTitle>{t.accessControl.roles}</CardTitle>
                  <CardDescription className="mt-1">
                    {t.accessControl.rolesCardDescription}
                  </CardDescription>
                </div>
                {canCreateRoles && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setIsCreatingRole(true);
                      setSelectedRoleId('');
                    }}
                  >
                    <Plus />
                    {t.accessControl.newRole}
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-3">
                <div className="space-y-2">
                  {roles.map((role: RbacRole) => (
                    <button
                      key={role.id}
                      type="button"
                      aria-pressed={selectedRoleId === role.id && !isCreatingRole}
                      onClick={() => {
                        setIsCreatingRole(false);
                        setSelectedRoleId(role.id);
                      }}
                      className={`hover:bg-accent/60 w-full rounded-lg border p-3 text-left transition-colors ${
                        selectedRoleId === role.id && !isCreatingRole
                          ? 'border-primary/50 bg-accent'
                          : 'border-transparent'
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-medium">
                          {formatRoleName(role.name, t.accessControl)}
                        </span>
                        {role.isSystem && (
                          <Badge variant="outline">{t.accessControl.systemBadge}</Badge>
                        )}
                      </span>
                      <span className="text-muted-foreground mt-1 block text-sm">
                        {role.description || t.accessControl.noDescription}
                      </span>
                      <span className="mt-3 flex items-center gap-3 text-xs">
                        <span className="text-muted-foreground">
                          {role._count.users}{' '}
                          {role._count.users === 1
                            ? t.accessControl.userSingular
                            : t.accessControl.userPlural}
                        </span>
                        <span className="text-muted-foreground">
                          {role.permissions.length}{' '}
                          {role.permissions.length === 1
                            ? t.accessControl.permissionSingular
                            : t.accessControl.permissionPlural}
                        </span>
                      </span>
                    </button>
                  ))}
                  {!roles.length && (
                    <p className="text-muted-foreground px-3 py-8 text-center text-sm">
                      {t.accessControl.noRoles}
                    </p>
                  )}
                  <LoadMoreTrigger
                    hasNextPage={rolesQuery.hasNextPage}
                    onLoadMore={() => rolesQuery.fetchNextPage()}
                    isFetchingNextPage={rolesQuery.isFetchingNextPage}
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="gap-0 py-0">
              <CardHeader className="gap-1 border-b py-4">
                <CardTitle>
                  {isCreatingRole
                    ? t.accessControl.createRole
                    : selectedRole
                      ? formatRoleName(selectedRole.name, t.accessControl)
                      : t.accessControl.roleDetails}
                </CardTitle>
                <CardDescription>
                  {isCreatingRole
                    ? t.accessControl.createRoleDescription
                    : selectedRole
                      ? t.accessControl.editRoleDescription
                      : t.accessControl.selectRoleDescription}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5">
                {isCreatingRole || selectedRole ? (
                  <RoleEditor
                    catalog={catalog}
                    isSaving={saveRoleMutation.isPending}
                    isDeleting={deleteRoleMutation.isPending}
                    hasNextPage={permissionsQuery.hasNextPage}
                    role={isCreatingRole ? null : selectedRole!}
                    onLoadMore={() => permissionsQuery.fetchNextPage()}
                    canDelete={canDeleteRoles && !selectedRole?.isSystem}
                    isFetchingNextPage={permissionsQuery.isFetchingNextPage}
                    canSave={isCreatingRole ? canCreateRoles : canUpdateRoles}
                    mayEdit={
                      !selectedRole?.isSystem ||
                      (isSystemAdmin && selectedRole?.name !== 'system-admin')
                    }
                    onSave={(data) =>
                      saveRoleMutation.mutate({
                        ...data,
                        id: isCreatingRole ? undefined : selectedRoleId,
                      })
                    }
                    key={
                      isCreatingRole
                        ? 'new-role'
                        : `${selectedRole!.id}:${selectedRole!.permissions
                            .map(({ permission }) => permission.id)
                            .join(',')}`
                    }
                    onDelete={() => {
                      if (selectedRole) {
                        setDeleteTarget({
                          type: 'role',
                          id: selectedRole.id,
                          userCount: selectedRole._count.users,
                          label: formatRoleName(selectedRole.name, t.accessControl),
                        });
                      }
                    }}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                    <ShieldCheck className="text-muted-foreground/50 size-10" />
                    <p className="text-muted-foreground max-w-xs text-sm">
                      {t.home.selectRolePrompt}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        </TabsContent>

        {canReadPermissions && (
          <TabsContent className="mt-0" value="permissions">
            <PermissionsPanel
              catalog={catalog}
              canManage={canManagePermissions}
              onCreate={handleCreatePermission}
              onUpdate={handlePermissionUpdate}
              hasNextPage={permissionsQuery.hasNextPage}
              isSaving={savePermissionMutation.isPending}
              isDeleting={deletePermissionMutation.isPending}
              onLoadMore={() => permissionsQuery.fetchNextPage()}
              isFetchingNextPage={permissionsQuery.isFetchingNextPage}
              onDelete={(permission) => {
                setDeleteTarget({
                  id: permission.id,
                  type: 'permission',
                  label: `${permission.resource}/${permission.action}`,
                });
              }}
            />
          </TabsContent>
        )}

        {canViewAssignments && (
          <TabsContent value="users" className="mt-0">
            <Card className="gap-0 py-0">
              <CardHeader className="flex flex-col gap-4 border-b py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>{t.accessControl.usersAndRoles}</CardTitle>
                  <CardDescription className="mt-1">
                    {t.accessControl.usersAndRolesDescription}
                  </CardDescription>
                </div>
                <form
                  className="relative w-full sm:max-w-xs"
                  onSubmit={(event) => {
                    event.preventDefault();
                    setUserSearch(userSearchInput.trim());
                  }}
                >
                  <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                  <Input
                    className="pl-9"
                    value={userSearchInput}
                    aria-label={t.accessControl.searchUsers}
                    placeholder={t.accessControl.searchUsersPlaceholder}
                    onChange={(event) => setUserSearchInput(event.target.value)}
                  />
                </form>
              </CardHeader>
              <CardContent className="p-4">
                {usersQuery.error && (
                  <p role="alert" className="text-destructive mb-3 text-sm">
                    {errorMessage(usersQuery.error, t.accessControl.somethingWentWrong)}
                  </p>
                )}
                <div className="space-y-3">
                  {users.map((user: RbacUser) => (
                    <UserRoleAssignment
                      user={user}
                      roles={roles}
                      hideSystemAdminRole={!isSystemAdmin}
                      isSaving={assignRolesMutation.isPending}
                      key={`${user.id}:${user.roles
                        .map(({ role }) => role.id)
                        .sort()
                        .join(',')}`}
                      onSave={(roleIds) =>
                        assignRolesMutation.mutate({
                          roleIds,
                          userId: user.id,
                        })
                      }
                    />
                  ))}
                  {!users.length && (
                    <div className="text-muted-foreground flex flex-col items-center gap-2 py-12 text-center">
                      <UsersRound className="size-8 opacity-50" />
                      <p className="text-sm">
                        {userSearch ? t.accessControl.noMatchingUsers : t.accessControl.noUsers}
                      </p>
                    </div>
                  )}
                  <LoadMoreTrigger
                    hasNextPage={usersQuery.hasNextPage}
                    onLoadMore={() => usersQuery.fetchNextPage()}
                    isFetchingNextPage={usersQuery.isFetchingNextPage}
                  />
                </div>
              </CardContent>
            </Card>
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
              className="bg-destructive hover:bg-destructive/90 text-white"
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

function formatRoleName(name: string, messages: Messages['accessControl']) {
  const builtInNames: Record<string, string> = {
    user: messages.roleUser,
    admin: messages.roleAdmin,
    'system-admin': messages.roleSystemAdmin,
  };
  return builtInNames[name] ?? name;
}

function LoadMoreTrigger({
  onLoadMore,
  hasNextPage,
  isFetchingNextPage,
}: {
  hasNextPage: boolean;
  onLoadMore: () => void;
  isFetchingNextPage: boolean;
}) {
  const { t } = useI18n();

  const onLoadMoreRef = useRef(onLoadMore);
  const triggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);
  useEffect(() => {
    const trigger = triggerRef.current;
    if (!trigger || !hasNextPage || isFetchingNextPage) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) onLoadMoreRef.current();
      },
      { rootMargin: '200px' },
    );
    observer.observe(trigger);

    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage]);

  if (!hasNextPage && !isFetchingNextPage) return null;

  return (
    <div
      ref={triggerRef}
      aria-live="polite"
      className="text-muted-foreground py-3 text-center text-sm"
    >
      {isFetchingNextPage ? t.accessControl.loadingMore : t.accessControl.scrollToLoadMore}
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  detail,
  tabValue,
}: {
  label: string;
  value: number;
  detail: string;
  tabValue: string;
  icon: React.ReactNode;
}) {
  return (
    <TabsTrigger
      value={tabValue}
      className="bg-card hover:bg-accent/50 data-[state=active]:border-primary data-[state=active]:bg-primary/5 h-auto min-h-20 w-full justify-start rounded-lg border p-4 text-left shadow-none data-[state=active]:shadow-sm"
    >
      <div className="flex w-full items-center gap-3">
        <div className="bg-muted text-muted-foreground rounded-lg p-2">{icon}</div>
        <div className="min-w-0 flex-1">
          <p className="text-muted-foreground text-sm">{label}</p>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">{value}</span>
            <span className="text-muted-foreground truncate text-xs">{detail}</span>
          </div>
        </div>
      </div>
    </TabsTrigger>
  );
}

function PermissionsPanel({
  catalog,
  isSaving,
  onCreate,
  onDelete,
  onUpdate,
  canManage,
  isDeleting,
  onLoadMore,
  hasNextPage,
  isFetchingNextPage,
}: {
  isSaving: boolean;
  canManage: boolean;
  isDeleting: boolean;
  hasNextPage: boolean;
  onLoadMore: () => void;
  catalog: RbacPermission[];
  isFetchingNextPage: boolean;
  onCreate: (permission: PermissionFormValues, onSuccess: () => void) => void;
  onDelete: (permission: {
    id: string;
    action: string;
    resource: string;
    description: null | string;
  }) => void;
  onUpdate: (
    permission: { id: string; action: string; resource: string; description: null | string },
    values: PermissionFormValues,
  ) => void;
}) {
  const { t } = useI18n();

  const createForm = useForm<PermissionFormValues>({
    defaultValues: { action: '', resource: '', description: '' },
    resolver: zodResolver(createPermissionSchema(t.accessControl)),
  });

  const groupedPermissions = catalog.reduce<Record<string, typeof catalog>>(
    (groups, permission) => {
      (groups[permission.resource] ??= []).push(permission);
      return groups;
    },
    {},
  );

  return (
    <div className="space-y-5">
      <Card className="gap-0 py-0">
        <CardHeader className="border-b py-4">
          <CardTitle>{t.accessControl.permissionCatalog}</CardTitle>
          <CardDescription>{t.accessControl.permissionCatalogDescription}</CardDescription>
        </CardHeader>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-2">
            {Object.entries(groupedPermissions).map(([resource, resourcePermissions]) => (
              <Badge asChild key={resource} variant="secondary" className="px-2.5 py-1">
                <button
                  type="button"
                  aria-label={t.accessControl.goToPermissions.replace('{resource}', resource)}
                  className="focus-visible:ring-ring/50 cursor-pointer focus-visible:ring-[3px] focus-visible:outline-none"
                  onClick={() =>
                    document
                      .getElementById(permissionResourceId(resource))
                      ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
                  }
                >
                  {resource}
                  <span className="text-muted-foreground ml-1">{resourcePermissions.length}</span>
                </button>
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {canManage && (
        <Card className="gap-0 py-0">
          <CardHeader className="border-b py-4">
            <CardTitle className="text-base">{t.accessControl.addPermissionTitle}</CardTitle>
            <CardDescription>{t.accessControl.addPermissionDescription}</CardDescription>
          </CardHeader>
          <CardContent className="p-4">
            <Form {...createForm}>
              <form
                noValidate
                className="grid gap-3 md:grid-cols-[1fr_1fr_2fr_auto]"
                onSubmit={createForm.handleSubmit((values) =>
                  onCreate(values, () =>
                    createForm.reset({ action: '', resource: '', description: '' }),
                  ),
                )}
              >
                <FormField
                  name="resource"
                  control={createForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="sr-only">{t.accessControl.resourceAriaLabel}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          maxLength={50}
                          aria-label={t.accessControl.resourceAriaLabel}
                          placeholder={t.accessControl.resourcePlaceholder}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="action"
                  control={createForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="sr-only">{t.accessControl.actionAriaLabel}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          maxLength={50}
                          aria-label={t.accessControl.actionAriaLabel}
                          placeholder={t.accessControl.actionPlaceholder}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="description"
                  control={createForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="sr-only">
                        {t.accessControl.descriptionAriaLabel}
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          maxLength={200}
                          aria-label={t.accessControl.descriptionAriaLabel}
                          placeholder={t.accessControl.descriptionPlaceholder}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" disabled={isSaving}>
                  <Plus />
                  {t.accessControl.addPermission}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}

      {Object.entries(groupedPermissions).map(([resource, resourcePermissions]) => (
        <Card
          key={resource}
          className="scroll-mt-24 gap-0 py-0"
          id={permissionResourceId(resource)}
        >
          <CardHeader className="flex flex-row items-center justify-between border-b py-4">
            <div>
              <CardTitle className="font-mono text-base">{resource}</CardTitle>
              <CardDescription className="mt-1">
                {resourcePermissions.length}{' '}
                {resourcePermissions.length === 1
                  ? t.accessControl.permissionSingular
                  : t.accessControl.permissionPlural}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="divide-y p-0">
            {resourcePermissions.map((permission) => (
              <PermissionRow
                isSaving={isSaving}
                key={permission.id}
                onUpdate={onUpdate}
                canManage={canManage}
                isDeleting={isDeleting}
                permission={permission}
                onDelete={() => onDelete(permission)}
              />
            ))}
          </CardContent>
        </Card>
      ))}

      {!catalog.length && (
        <Card>
          <CardContent className="text-muted-foreground py-12 text-center text-sm">
            {t.accessControl.noPermissionsAvailable}
          </CardContent>
        </Card>
      )}
      <LoadMoreTrigger
        onLoadMore={onLoadMore}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
      />
    </div>
  );
}

function PermissionRow({
  isSaving,
  onDelete,
  onUpdate,
  canManage,
  isDeleting,
  permission,
}: {
  isSaving: boolean;
  canManage: boolean;
  isDeleting: boolean;
  onDelete: () => void;
  permission: { id: string; action: string; resource: string; description: null | string };
  onUpdate: (
    permission: { id: string; action: string; resource: string; description: null | string },
    values: PermissionFormValues,
  ) => void;
}) {
  const { t } = useI18n();

  const form = useForm<PermissionFormValues>({
    resolver: zodResolver(createPermissionSchema(t.accessControl)),
    defaultValues: {
      action: permission.action,
      resource: permission.resource,
      description: permission.description ?? '',
    },
  });

  const isReservedSystemPermission = permission.resource === '*' && permission.action === '*';

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => onUpdate(permission, values))}
        className="grid gap-3 p-4 md:grid-cols-[minmax(8rem,0.7fr)_minmax(8rem,0.7fr)_minmax(12rem,2fr)_auto]"
      >
        <FormField
          name="resource"
          control={form.control}
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-muted-foreground text-xs">
                {t.accessControl.resourceLabel}
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  maxLength={50}
                  className="font-mono"
                  aria-label={t.accessControl.resourceAriaLabel}
                  disabled={!canManage || isReservedSystemPermission}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          name="action"
          control={form.control}
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-muted-foreground text-xs">
                {t.accessControl.actionLabel}
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  maxLength={50}
                  className="font-mono"
                  aria-label={t.accessControl.actionAriaLabel}
                  disabled={!canManage || isReservedSystemPermission}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          name="description"
          control={form.control}
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-muted-foreground text-xs">
                {t.accessControl.descriptionLabel}
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  maxLength={200}
                  placeholder={t.accessControl.noDescription}
                  aria-label={t.accessControl.descriptionAriaLabel}
                  disabled={!canManage || isReservedSystemPermission}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {isReservedSystemPermission ? (
          <Badge variant="outline" className="self-end">
            {t.accessControl.systemOnly}
          </Badge>
        ) : (
          canManage && (
            <div className="flex items-end gap-2">
              <Button
                size="icon"
                type="submit"
                variant="outline"
                disabled={isSaving}
                aria-label={t.accessControl.savePermission}
              >
                <Save />
              </Button>
              <Button
                size="icon"
                type="button"
                variant="outline"
                onClick={onDelete}
                disabled={isDeleting}
                aria-label={t.accessControl.deletePermission}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 />
              </Button>
            </div>
          )
        )}
      </form>
    </Form>
  );
}

function RoleEditor({
  role,
  onSave,
  canSave,
  catalog,
  mayEdit,
  isSaving,
  onDelete,
  canDelete,
  isDeleting,
  onLoadMore,
  hasNextPage,
  isFetchingNextPage,
}: {
  canSave: boolean;
  mayEdit: boolean;
  isSaving: boolean;
  canDelete: boolean;
  isDeleting: boolean;
  hasNextPage: boolean;
  onDelete: () => void;
  role: null | RbacRole;
  onLoadMore: () => void;
  catalog: RbacPermission[];
  isFetchingNextPage: boolean;
  onSave: (data: { name: string; description: string; permissionIds: string[] }) => void;
}) {
  const { t } = useI18n();

  const form = useForm<RoleFormValues>({
    resolver: zodResolver(createRoleSchema(t.accessControl)),
    defaultValues: {
      name: role?.name ?? '',
      description: role?.description ?? '',
    },
  });

  const [permissionIds, setPermissionIds] = useState(
    role?.permissions.map(({ permission }) => permission.id) ?? [],
  );

  const permissionsByResource = catalog.reduce<Record<string, typeof catalog>>(
    (groups, permission) => {
      (groups[permission.resource] ??= []).push(permission);
      return groups;
    },
    {},
  );

  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-6"
        onSubmit={form.handleSubmit(({ name, description }) =>
          onSave({ name, permissionIds, description: description.trim() }),
        )}
      >
        {!mayEdit && role?.isSystem && (
          <div className="bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-lg border p-3 text-sm">
            <LockKeyhole className="mt-0.5 size-4 shrink-0" />
            <p>
              {role.name === 'system-admin'
                ? t.accessControl.systemAdminProtected
                : t.accessControl.systemRolesProtected}
            </p>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            name="name"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm font-medium">{t.accessControl.roleName}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    maxLength={50}
                    disabled={!canSave || !mayEdit}
                    placeholder={t.accessControl.roleNamePlaceholder}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            name="description"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm font-medium">
                  {t.accessControl.descriptionLabel}
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    maxLength={200}
                    disabled={!canSave || !mayEdit}
                    placeholder={t.accessControl.roleDescriptionPlaceholder}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <fieldset className="space-y-3" disabled={!canSave || !mayEdit}>
          <div className="flex items-end justify-between gap-3">
            <div>
              <legend className="font-medium">{t.accessControl.permissionsLegend}</legend>
              <p className="text-muted-foreground mt-1 text-sm">
                {t.accessControl.permissionsHint}
              </p>
            </div>
            <Badge variant="secondary">
              {t.accessControl.selectedCount.replace('{count}', String(permissionIds.length))}
            </Badge>
          </div>
          <div className="space-y-3">
            {Object.entries(permissionsByResource).map(([resource, resourcePermissions]) => {
              const selectedInGroup = resourcePermissions.filter(({ id }) =>
                permissionIds.includes(id),
              ).length;
              const allSelected = selectedInGroup === resourcePermissions.length;

              return (
                <section key={resource} className="overflow-hidden rounded-lg border">
                  <header className="bg-muted/40 flex items-center justify-between gap-3 border-b px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-medium">{resource}</span>
                      <Badge variant="outline" className="font-normal">
                        {selectedInGroup}/{resourcePermissions.length}
                      </Badge>
                    </div>
                    {canSave && mayEdit && (
                      <button
                        type="button"
                        className="text-primary text-xs font-medium hover:underline"
                        onClick={() =>
                          setPermissionIds((current) => {
                            const withoutGroup = current.filter(
                              (id) =>
                                !resourcePermissions.some((permission) => permission.id === id),
                            );
                            return allSelected
                              ? withoutGroup
                              : [...withoutGroup, ...resourcePermissions.map(({ id }) => id)];
                          })
                        }
                      >
                        {allSelected ? t.accessControl.clearAll : t.accessControl.selectAll}
                      </button>
                    )}
                  </header>
                  <div className="divide-y">
                    {resourcePermissions.map((permission) => (
                      <label
                        key={permission.id}
                        className={`hover:bg-muted/30 flex items-start gap-3 px-3 py-3 ${
                          permission.resource === '*' && permission.action === '*'
                            ? 'cursor-not-allowed'
                            : 'cursor-pointer'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={permissionIds.includes(permission.id)}
                          className="accent-primary mt-1 size-4 shrink-0"
                          disabled={permission.resource === '*' && permission.action === '*'}
                          onChange={(event) =>
                            setPermissionIds((current) =>
                              event.target.checked
                                ? [...current, permission.id]
                                : current.filter((id) => id !== permission.id),
                            )
                          }
                        />
                        <span className="min-w-0">
                          <span className="font-mono text-sm font-medium">
                            {permission.resource}/{permission.action}
                          </span>
                          {permission.description && (
                            <span className="text-muted-foreground mt-0.5 block text-sm">
                              {permission.description}
                            </span>
                          )}
                          {permission.resource === '*' && permission.action === '*' && (
                            <span className="text-muted-foreground mt-0.5 block text-xs">
                              {t.accessControl.reservedSystemAdmin}
                            </span>
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                </section>
              );
            })}
            <LoadMoreTrigger
              onLoadMore={onLoadMore}
              hasNextPage={hasNextPage}
              isFetchingNextPage={isFetchingNextPage}
            />
            {!catalog.length && (
              <p className="text-muted-foreground rounded-lg border border-dashed py-8 text-center text-sm">
                {t.accessControl.noAssignablePermissions}
              </p>
            )}
          </div>
        </fieldset>

        <div className="flex flex-wrap justify-between gap-2 border-t pt-4">
          <span className="text-muted-foreground self-center text-xs">
            {role
              ? t.accessControl.usersWithRole.replace('{count}', String(role._count.users))
              : t.accessControl.changesImmediate}
          </span>
          <div className="flex gap-2">
            {role && canDelete && (
              <Button type="button" onClick={onDelete} disabled={isDeleting} variant="destructive">
                <Trash2 />
                {t.accessControl.deleteRole}
              </Button>
            )}
            {canSave && mayEdit && (
              <Button type="submit" disabled={isSaving}>
                <Save />
                {isSaving ? t.accessControl.saving : t.accessControl.saveRole}
              </Button>
            )}
          </div>
        </div>
      </form>
    </Form>
  );
}

function UserRoleAssignment({
  user,
  roles,
  onSave,
  isSaving,
  hideSystemAdminRole,
}: {
  user: RbacUser;
  isSaving: boolean;
  roles: RbacRole[];
  hideSystemAdminRole: boolean;
  onSave: (roleIds: string[]) => void;
}) {
  const { t } = useI18n();

  const [roleIds, setRoleIds] = useState(user.roles.map(({ role }) => role.id));

  const currentRoleIds = user.roles.map(({ role }) => role.id).sort();
  const hasChanges =
    roleIds.length !== currentRoleIds.length ||
    [...roleIds].sort().some((roleId, index) => roleId !== currentRoleIds[index]);
  const isProtectedSystemAdmin =
    hideSystemAdminRole && user.roles.some(({ role }) => role.name === 'system-admin');
  const availableRoles = roles.filter(
    (role) => !hideSystemAdminRole || role.name !== 'system-admin',
  );

  return (
    <Card className="gap-0 py-0">
      <CardContent className="grid gap-4 p-4 lg:grid-cols-[minmax(12rem,0.65fr)_minmax(0,1.6fr)_auto] lg:items-center">
        <div className="min-w-0">
          <p className="truncate font-medium">{user.fullName || user.username || user.email}</p>
          <p className="text-muted-foreground mt-0.5 truncate text-sm">{user.email}</p>
          {user.username && user.fullName && (
            <p className="text-muted-foreground mt-0.5 text-xs">@{user.username}</p>
          )}
        </div>
        <fieldset disabled={isProtectedSystemAdmin} className="grid gap-2 sm:grid-cols-2">
          <legend className="sr-only">
            {t.accessControl.rolesForUser.replace('{email}', user.email)}
          </legend>
          {availableRoles.map((role) => (
            <label
              key={role.id}
              className={`flex cursor-pointer items-start gap-2 rounded-md border p-2.5 text-sm transition-colors ${
                roleIds.includes(role.id) ? 'border-primary/40 bg-primary/5' : 'hover:bg-muted/50'
              }`}
            >
              <input
                type="checkbox"
                checked={roleIds.includes(role.id)}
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
                <span className="flex w-full items-center gap-1.5 font-medium">
                  {formatRoleName(role.name, t.accessControl)}
                  {role.isSystem && (
                    <Badge variant="outline" className="ml-auto shrink-0">
                      {t.accessControl.systemBadge}
                    </Badge>
                  )}
                </span>
                <span className="text-muted-foreground mt-0.5 block text-xs">
                  {role.permissions.length}{' '}
                  {role.permissions.length === 1
                    ? t.accessControl.permissionSingular
                    : t.accessControl.permissionPlural}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        <Button
          type="button"
          onClick={() => onSave(roleIds)}
          disabled={isSaving || isProtectedSystemAdmin || !hasChanges}
        >
          <Save />
          {t.accessControl.save}
        </Button>
        {isProtectedSystemAdmin && (
          <p className="text-muted-foreground text-sm lg:col-start-2">
            {t.accessControl.onlySystemAdminChangeRoles}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
