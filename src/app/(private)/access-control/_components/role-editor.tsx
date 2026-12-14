'use client';

import {
  Save,
  Trash2,
  Loader2,
  RotateCcw,
  ChevronDown,
  LockKeyhole,
  ChevronsUpDown,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';
import { SearchInput } from '@/components/ui/search-input';
import type { RbacRole, RbacPermission } from '@/types/rbac';
import { createRoleSchema, type RoleFormValues } from './shared';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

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

export function RoleEditor({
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

  const mergedCatalog = useMemo(() => {
    const byId = new Map<string, RbacPermission>();
    for (const permission of catalog) {
      byId.set(permission.id, permission);
    }
    for (const entry of role?.permissions ?? []) {
      if (!byId.has(entry.permission.id)) {
        byId.set(entry.permission.id, entry.permission);
      }
    }
    return Array.from(byId.values());
  }, [catalog, role]);
  const initialPermissionIds = useMemo(
    () => (role?.permissions.map(({ permission }) => permission.id) ?? []).sort(),
    [role],
  );
  const schema = useMemo(() => createRoleSchema(t.accessControl), [t.accessControl]);

  const form = useForm<RoleFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: role?.name ?? '',
      description: role?.description ?? '',
    },
  });

  const [permSearch, setPermSearch] = useState('');
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);
  const [permissionIds, setPermissionIds] = useState<string[]>(initialPermissionIds);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const permissionIdSet = useMemo(() => new Set(permissionIds), [permissionIds]);
  const permissionsByResource = useMemo(() => {
    const query = permSearch.trim().toLowerCase();
    const groups: Record<string, RbacPermission[]> = {};

    for (const permission of mergedCatalog) {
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
  }, [mergedCatalog, permSearch, showSelectedOnly, permissionIdSet]);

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
  const isEditable = canSave && mayEdit;

  return (
    <Form {...form}>
      <form
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={form.handleSubmit(({ name, description }) =>
          onSave({ name, permissionIds, description: description.trim() }),
        )}
      >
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
                      disabled={!isEditable || Boolean(role?.isSystem)}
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
                  <FormLabel className="text-xs font-medium">
                    {t.accessControl.descriptionLabel}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      maxLength={200}
                      disabled={!isEditable}
                      className="h-9 text-sm"
                      placeholder={t.accessControl.roleDescriptionPlaceholder}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div role="group" className="space-y-3" aria-label={t.accessControl.permissionsLegend}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium">{t.accessControl.permissionsLegend}</p>
                <p className="text-muted-foreground text-xs">{t.accessControl.permissionsHint}</p>
              </div>
              <Badge variant="secondary" className="tabular-nums">
                {t.accessControl.selectedCount.replace('{count}', String(permissionIds.length))}
              </Badge>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <SearchInput
                value={permSearch}
                onChange={setPermSearch}
                onClear={() => setPermSearch('')}
                className="h-8 text-xs sm:text-sm"
                containerClassName="min-w-0 flex-1"
                clearLabel={t.accessControl.clearSearch}
                placeholder={t.accessControl.searchPermissionsPlaceholder}
              />
              <div className="bg-muted inline-flex shrink-0 rounded-md p-0.5">
                <button
                  type="button"
                  aria-pressed={!showSelectedOnly}
                  onClick={() => setShowSelectedOnly(false)}
                  className={`rounded-sm px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors sm:px-2.5 ${
                    !showSelectedOnly
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {t.accessControl.showAll}
                </button>
                <button
                  type="button"
                  aria-pressed={showSelectedOnly}
                  onClick={() => setShowSelectedOnly(true)}
                  className={`rounded-sm px-2 py-1 text-xs font-medium whitespace-nowrap tabular-nums transition-colors sm:px-2.5 ${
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
                  variant="outline"
                  onClick={toggleAllGroups}
                  className="h-8 shrink-0 px-2 text-xs"
                  aria-label={
                    allCollapsed ? t.accessControl.expandAll : t.accessControl.collapseAll
                  }
                >
                  <ChevronsUpDown className="size-3.5" />
                  <span className="hidden sm:inline">
                    {allCollapsed ? t.accessControl.expandAll : t.accessControl.collapseAll}
                  </span>
                </Button>
              )}
            </div>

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
                      {isEditable && selectablePerms.length > 0 && (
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
                          const disabled = isReserved || !isEditable;
                          return (
                            <label
                              key={permission.id}
                              className={`flex items-start gap-2.5 rounded-md border px-2.5 py-2 transition-colors ${
                                disabled
                                  ? 'bg-muted/30 cursor-not-allowed opacity-75'
                                  : checked
                                    ? 'border-primary/40 bg-primary/5 cursor-pointer'
                                    : 'hover:bg-muted/40 cursor-pointer border-transparent'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={disabled}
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
          </div>
        </div>

        <div className="bg-background flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">
              {role
                ? t.accessControl.usersWithRole.replace('{count}', String(role._count?.users ?? 0))
                : t.accessControl.changesImmediate}
            </span>
            {hasUnsavedChanges && isEditable && (
              <Badge variant="secondary" className="text-[11px]">
                {t.accessControl.unsavedChanges}
              </Badge>
            )}
          </div>
          <div className="ml-auto flex items-center gap-2">
            {hasUnsavedChanges && isEditable && (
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
            {isEditable && (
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
