'use client';

import {
  X,
  Plus,
  Save,
  Search,
  Trash2,
  Loader2,
  KeyRound,
  RotateCcw,
  UsersRound,
  ChevronDown,
  LockKeyhole,
  ShieldCheck,
  ChevronRight,
  ChevronsUpDown,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo, useState, useSyncExternalStore } from 'react';

import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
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
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { ErrorState } from '@/components/ui/state-display';
import type { RbacRole, RbacPermission } from '@/types/rbac';
import { errorMessage, formatRoleName, createRoleSchema, type RoleFormValues } from './shared';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

const LG_MEDIA_QUERY = '(min-width: 1024px)';

function subscribeLg(onChange: () => void) {
  const mql = window.matchMedia(LG_MEDIA_QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

function getLgSnapshot() {
  return window.matchMedia(LG_MEDIA_QUERY).matches;
}

function useIsDesktopLg() {
  return useSyncExternalStore(subscribeLg, getLgSnapshot, () => true);
}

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

  const isDesktopLg = useIsDesktopLg();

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
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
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
    const trimmed = roleSearch.trim();
    if (!trimmed) return;
    setSubmittedRoleSearch(trimmed);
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
        {/* Left Pane: Searchable Roles List */}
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

        {/* Right Pane: Desktop Role Editor */}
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

      {/* Mobile / Tablet Role Editor Sheet */}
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

interface RoleEditorProps {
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
}: RoleEditorProps) {
  const { t } = useI18n();

  const form = useForm<RoleFormValues>({
    resolver: zodResolver(createRoleSchema(t.accessControl)),
    defaultValues: {
      name: role?.name ?? '',
      description: role?.description ?? '',
    },
  });

  const initialPermissionIds = useMemo(
    () => (role?.permissions.map(({ permission }) => permission.id) ?? []).sort(),
    [role],
  );

  const [permSearch, setPermSearch] = useState('');
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);
  const [permissionIds, setPermissionIds] = useState<string[]>(initialPermissionIds);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const permissionIdSet = useMemo(() => new Set(permissionIds), [permissionIds]);
  const permissionsByResource = useMemo(() => {
    const query = permSearch.trim().toLowerCase();
    const groups: Record<string, RbacPermission[]> = {};

    for (const permission of catalog) {
      if (showSelectedOnly && !permissionIdSet.has(permission.id)) continue;
      if (query) {
        const matches =
          permission.resource.toLowerCase().includes(query) ||
          permission.action.toLowerCase().includes(query) ||
          `${permission.resource}/${permission.action}`.toLowerCase().includes(query) ||
          (permission.description ?? '').toLowerCase().includes(query);
        if (!matches) continue;
      }
      (groups[permission.resource] ??= []).push(permission);
    }

    return Object.entries(groups);
  }, [catalog, permSearch, showSelectedOnly, permissionIdSet]);

  const allCollapsed =
    permissionsByResource.length > 0 &&
    permissionsByResource.every(([resource]) => collapsedGroups[resource]);

  const toggleAllGroups = () => {
    if (allCollapsed) {
      setCollapsedGroups({});
    } else {
      const next: Record<string, boolean> = {};
      for (const [resource] of permissionsByResource) next[resource] = true;
      setCollapsedGroups(next);
    }
  };

  const permissionsChanged =
    permissionIds.length !== initialPermissionIds.length ||
    [...permissionIds].sort().some((id, index) => id !== initialPermissionIds[index]);
  const hasUnsavedChanges = form.formState.isDirty || permissionsChanged;

  return (
    <Form {...form}>
      <form
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={form.handleSubmit(({ name, description }) =>
          onSave({ name, permissionIds, description: description.trim() }),
        )}
      >
        {/* Scrollable editor body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {!mayEdit && role?.isSystem && (
            <div className="bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-lg border p-3 text-xs sm:text-sm">
              <LockKeyhole className="mt-0.5 size-4 shrink-0" />
              <p>
                {role.name === 'system-admin'
                  ? t.accessControl.systemAdminProtected
                  : t.accessControl.systemRolesProtected}
              </p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField
              name="name"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-medium">{t.accessControl.roleName}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      maxLength={50}
                      className="h-9 text-sm"
                      placeholder={t.accessControl.roleNamePlaceholder}
                      disabled={!canSave || !mayEdit || Boolean(role?.isSystem)}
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
                  <FormLabel className="text-xs font-medium">
                    {t.accessControl.descriptionLabel}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      maxLength={200}
                      className="h-9 text-sm"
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <legend className="text-sm font-medium">{t.accessControl.permissionsLegend}</legend>
                <p className="text-muted-foreground text-xs">{t.accessControl.permissionsHint}</p>
              </div>
              <Badge variant="secondary" className="tabular-nums">
                {t.accessControl.selectedCount.replace('{count}', String(permissionIds.length))}
              </Badge>
            </div>

            {/* Permission filter bar */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                <Input
                  disabled={false}
                  value={permSearch}
                  className="h-8 pr-7 pl-8 text-xs sm:text-sm"
                  onChange={(event) => setPermSearch(event.target.value)}
                  placeholder={t.accessControl.searchPermissionsPlaceholder}
                />
                {permSearch && (
                  <button
                    type="button"
                    onClick={() => setPermSearch('')}
                    aria-label={t.accessControl.clearSearch}
                    className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2 rounded-xs p-0.5"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <div className="bg-muted inline-flex rounded-md p-0.5">
                  <button
                    type="button"
                    onClick={() => setShowSelectedOnly(false)}
                    className={`rounded-sm px-2.5 py-1 text-xs font-medium transition-colors ${
                      !showSelectedOnly
                        ? 'bg-background text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t.accessControl.showAll}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSelectedOnly(true)}
                    className={`rounded-sm px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
                      showSelectedOnly
                        ? 'bg-background text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t.accessControl.selectedOnly.replace('{count}', String(permissionIds.length))}
                  </button>
                </div>
                {permissionsByResource.length > 1 && (
                  <Button
                    size="sm"
                    type="button"
                    disabled={false}
                    variant="outline"
                    onClick={toggleAllGroups}
                    className="h-7 px-2 text-xs"
                  >
                    <ChevronsUpDown className="size-3.5" />
                    <span className="hidden sm:inline">
                      {allCollapsed ? t.accessControl.expandAll : t.accessControl.collapseAll}
                    </span>
                  </Button>
                )}
              </div>
            </div>

            {/* Collapsible permission groups */}
            <div className="space-y-2.5">
              {permissionsByResource.map(([resource, resourcePermissions]) => {
                const selectablePerms = resourcePermissions.filter(
                  (p) => !(p.resource === '*' && p.action === '*'),
                );
                const selectedInGroup = resourcePermissions.filter(({ id }) =>
                  permissionIdSet.has(id),
                ).length;
                const allSelectableSelected =
                  selectablePerms.length > 0 &&
                  selectablePerms.every(({ id }) => permissionIdSet.has(id));
                const isOpen = !collapsedGroups[resource];

                return (
                  <Collapsible
                    open={isOpen}
                    key={resource}
                    className="overflow-hidden rounded-lg border"
                    onOpenChange={(open) =>
                      setCollapsedGroups((prev) => ({ ...prev, [resource]: !open }))
                    }
                  >
                    <div className="bg-muted/40 flex items-center justify-between gap-2 px-3 py-2">
                      <CollapsibleTrigger asChild>
                        <button
                          type="button"
                          disabled={false}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <ChevronDown
                            className={`text-muted-foreground size-4 shrink-0 transition-transform ${
                              isOpen ? '' : '-rotate-90'
                            }`}
                          />
                          <span className="truncate font-mono text-xs font-semibold sm:text-sm">
                            {resource}
                          </span>
                          <Badge
                            variant={selectedInGroup > 0 ? 'secondary' : 'outline'}
                            className="px-1.5 py-0 text-[11px] font-normal tabular-nums"
                          >
                            {selectedInGroup}/{resourcePermissions.length}
                          </Badge>
                        </button>
                      </CollapsibleTrigger>
                      {canSave && mayEdit && selectablePerms.length > 0 && (
                        <button
                          type="button"
                          className="text-primary shrink-0 text-xs font-medium hover:underline"
                          onClick={() =>
                            setPermissionIds((current) => {
                              const selectableIds = new Set(selectablePerms.map(({ id }) => id));
                              const withoutGroup = current.filter((id) => !selectableIds.has(id));
                              return allSelectableSelected
                                ? withoutGroup
                                : [...withoutGroup, ...selectablePerms.map(({ id }) => id)];
                            })
                          }
                        >
                          {allSelectableSelected
                            ? t.accessControl.clearAll
                            : t.accessControl.selectAll}
                        </button>
                      )}
                    </div>

                    <CollapsibleContent>
                      <div className="grid gap-1.5 border-t p-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                        {resourcePermissions.map((permission) => {
                          const isReserved =
                            permission.resource === '*' && permission.action === '*';
                          const checked = permissionIdSet.has(permission.id);
                          return (
                            <label
                              key={permission.id}
                              className={`flex items-start gap-2.5 rounded-md border px-2.5 py-2 transition-colors ${
                                isReserved
                                  ? 'bg-muted/30 cursor-not-allowed opacity-75'
                                  : checked
                                    ? 'border-primary/40 bg-primary/5 cursor-pointer'
                                    : 'hover:bg-muted/40 cursor-pointer border-transparent'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={isReserved || !canSave || !mayEdit}
                                className="accent-primary mt-0.5 size-4 shrink-0"
                                onChange={(event) =>
                                  setPermissionIds((current) =>
                                    event.target.checked
                                      ? [...current, permission.id]
                                      : current.filter((id) => id !== permission.id),
                                  )
                                }
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-mono text-xs font-medium sm:text-sm">
                                  {permission.action}
                                </span>
                                {permission.description && (
                                  <span className="text-muted-foreground mt-0.5 line-clamp-2 block text-xs">
                                    {permission.description}
                                  </span>
                                )}
                                {isReserved && (
                                  <span className="text-muted-foreground mt-0.5 block text-[11px]">
                                    {t.accessControl.reservedSystemAdmin}
                                  </span>
                                )}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                );
              })}

              {!permissionsByResource.length && (
                <p className="text-muted-foreground rounded-lg border border-dashed py-8 text-center text-sm">
                  {permSearch || showSelectedOnly
                    ? t.accessControl.noMatchingPermissions
                    : t.accessControl.noAssignablePermissions}
                </p>
              )}

              {hasNextPage && (
                <div className="pt-1 text-center">
                  <Button
                    size="sm"
                    type="button"
                    variant="outline"
                    onClick={onLoadMore}
                    disabled={isFetchingNextPage}
                  >
                    {isFetchingNextPage && <Loader2 className="size-3.5 animate-spin" />}
                    {isFetchingNextPage ? t.accessControl.loadingMore : t.accessControl.loadMore}
                  </Button>
                </div>
              )}
            </div>
          </fieldset>
        </div>

        {/* Sticky action footer */}
        <div className="bg-background flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">
              {role
                ? t.accessControl.usersWithRole.replace('{count}', String(role._count.users))
                : t.accessControl.changesImmediate}
            </span>
            {hasUnsavedChanges && canSave && mayEdit && (
              <Badge variant="secondary" className="text-[11px]">
                {t.accessControl.unsavedChanges}
              </Badge>
            )}
          </div>
          <div className="ml-auto flex items-center gap-2">
            {hasUnsavedChanges && canSave && mayEdit && (
              <Button
                size="sm"
                type="button"
                variant="ghost"
                disabled={isSaving}
                onClick={() => {
                  form.reset({
                    name: role?.name ?? '',
                    description: role?.description ?? '',
                  });
                  setPermissionIds(initialPermissionIds);
                }}
              >
                <RotateCcw className="size-3.5" />
                {t.shell.discardChanges}
              </Button>
            )}
            {role && canDelete && (
              <Button
                size="sm"
                type="button"
                onClick={onDelete}
                disabled={isDeleting}
                variant="destructive"
              >
                <Trash2 className="size-3.5" />
                {t.accessControl.deleteRole}
              </Button>
            )}
            {canSave && mayEdit && (
              <Button size="sm" type="submit" disabled={isSaving}>
                {isSaving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                {isSaving ? t.accessControl.saving : t.accessControl.saveRole}
              </Button>
            )}
          </div>
        </div>
      </form>
    </Form>
  );
}
