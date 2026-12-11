'use client';

import { useForm } from 'react-hook-form';
import { useMemo, useState, useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, Plus, Save, Pencil, Search, Trash2, Loader2, KeyRound } from 'lucide-react';

import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import {
  Table,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
} from '@/components/ui/table';
import {
  Dialog,
  DialogTitle,
  DialogFooter,
  DialogHeader,
  DialogContent,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Select,
  SelectItem,
  SelectValue,
  SelectContent,
  SelectTrigger,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PaginationBar } from './pagination-bar';
import type { RbacPermission } from '@/types/rbac';
import { useI18n } from '@/providers/i18n-provider';
import { createPermissionSchema, type PermissionFormValues } from './shared';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

interface PermissionsTabProps {
  isSaving: boolean;
  canManage: boolean;
  isDeleting: boolean;
  hasNextPage: boolean;
  onLoadMore: () => void;
  catalog: RbacPermission[];
  isFetchingNextPage: boolean;
  onDelete: (permission: RbacPermission) => void;
  onCreate: (values: PermissionFormValues, onSuccess: () => void) => void;
  onUpdate: (
    permission: RbacPermission,
    values: PermissionFormValues,
    onSuccess: () => void,
  ) => void;
}

export function PermissionsTab({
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
}: PermissionsTabProps) {
  const { t } = useI18n();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState(15);
  const [resourceFilter, setResourceFilter] = useState('__all__');
  const [dialogMode, setDialogMode] = useState<
    null | { type: 'create' } | { type: 'edit'; permission: RbacPermission }
  >(null);

  const resourceCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const permission of catalog) {
      counts.set(permission.resource, (counts.get(permission.resource) ?? 0) + 1);
    }
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [catalog]);
  const filteredPermissions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return catalog.filter((permission) => {
      if (resourceFilter !== '__all__' && permission.resource !== resourceFilter) {
        return false;
      }
      if (!query) return true;
      return (
        permission.resource.toLowerCase().includes(query) ||
        permission.action.toLowerCase().includes(query) ||
        `${permission.resource}/${permission.action}`.toLowerCase().includes(query) ||
        (permission.description ?? '').toLowerCase().includes(query)
      );
    });
  }, [catalog, resourceFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredPermissions.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedPermissions = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredPermissions.slice(start, start + pageSize);
  }, [filteredPermissions, safePage, pageSize]);

  return (
    <>
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="flex flex-col gap-3 border-b px-4 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <CardTitle className="text-base">{t.accessControl.permissionCatalog}</CardTitle>
              <CardDescription className="mt-0.5 text-xs sm:text-sm">
                {t.accessControl.permissionCatalogDescription}
              </CardDescription>
            </div>
            {canManage && (
              <Button
                size="sm"
                className="w-full shrink-0 sm:w-auto"
                onClick={() => setDialogMode({ type: 'create' })}
              >
                <Plus className="size-4" />
                {t.accessControl.addPermission}
              </Button>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
              <Input
                value={search}
                className="h-9 pr-8 pl-8 text-sm"
                placeholder={t.accessControl.searchPermissionsPlaceholder}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
              {search && (
                <button
                  type="button"
                  aria-label={t.accessControl.clearSearch}
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2 rounded-xs p-0.5"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            <Select
              value={resourceFilter}
              onValueChange={(value) => {
                setResourceFilter(value);
                setPage(1);
              }}
            >
              <SelectTrigger
                className="h-9 w-full text-sm sm:w-52"
                aria-label={t.accessControl.filterByResource}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">
                  {t.accessControl.allResources} ({catalog.length})
                </SelectItem>
                {resourceCounts.map(([resource, count]) => (
                  <SelectItem key={resource} value={resource}>
                    <span className="font-mono">{resource}</span> ({count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {!paginatedPermissions.length ? (
            <div className="text-muted-foreground flex flex-col items-center gap-2.5 px-4 py-12 text-center">
              <KeyRound className="size-8 opacity-40" />
              <p className="text-sm">
                {search || resourceFilter !== '__all__'
                  ? t.accessControl.noMatchingPermissions
                  : t.accessControl.noPermissionsAvailable}
              </p>
              {(search || resourceFilter !== '__all__') && (
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSearch('');
                    setResourceFilter('__all__');
                    setPage(1);
                  }}
                >
                  {t.shell.clearFilters}
                </Button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop compact table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="w-[12rem] pl-4">
                        {t.accessControl.resourceLabel}
                      </TableHead>
                      <TableHead className="w-[12rem]">{t.accessControl.actionLabel}</TableHead>
                      <TableHead>{t.accessControl.descriptionLabel}</TableHead>
                      {canManage && (
                        <TableHead className="w-[7rem] pr-4 text-right">
                          {t.accessControl.actionsColumn}
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedPermissions.map((permission) => {
                      const isReserved = permission.resource === '*' && permission.action === '*';

                      return (
                        <TableRow key={permission.id}>
                          <TableCell className="py-2.5 pl-4">
                            <Badge variant="secondary" className="font-mono font-normal">
                              {permission.resource}
                            </Badge>
                          </TableCell>
                          <TableCell className="py-2.5 font-mono text-sm font-medium">
                            {permission.action}
                          </TableCell>
                          <TableCell className="text-muted-foreground max-w-md truncate py-2.5 text-sm">
                            {permission.description || t.accessControl.noDescription}
                          </TableCell>
                          {canManage && (
                            <TableCell className="py-2.5 pr-4 text-right">
                              {isReserved ? (
                                <Badge variant="outline" className="text-[11px]">
                                  {t.accessControl.systemOnly}
                                </Badge>
                              ) : (
                                <div className="inline-flex items-center justify-end gap-1">
                                  <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    aria-label={t.accessControl.editPermission}
                                    onClick={() => setDialogMode({ permission, type: 'edit' })}
                                  >
                                    <Pencil className="size-3.5" />
                                  </Button>
                                  <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    disabled={isDeleting}
                                    onClick={() => onDelete(permission)}
                                    aria-label={t.accessControl.deletePermission}
                                    className="text-destructive hover:text-destructive"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </Button>
                                </div>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile compact list */}
              <div className="divide-y md:hidden">
                {paginatedPermissions.map((permission) => {
                  const isReserved = permission.resource === '*' && permission.action === '*';

                  return (
                    <div
                      key={permission.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-mono text-sm font-medium">
                            {permission.resource}/{permission.action}
                          </span>
                          {isReserved && (
                            <Badge variant="outline" className="shrink-0 px-1.5 py-0 text-[10px]">
                              {t.accessControl.systemOnly}
                            </Badge>
                          )}
                        </div>
                        <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs">
                          {permission.description || t.accessControl.noDescription}
                        </p>
                      </div>
                      {canManage && !isReserved && (
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={t.accessControl.editPermission}
                            onClick={() => setDialogMode({ permission, type: 'edit' })}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            disabled={isDeleting}
                            onClick={() => onDelete(permission)}
                            aria-label={t.accessControl.deletePermission}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {hasNextPage && (
            <div className="border-t px-4 py-2.5 text-center">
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

          <PaginationBar
            page={safePage}
            pageSize={pageSize}
            onPageChange={setPage}
            totalPages={totalPages}
            total={filteredPermissions.length}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </CardContent>
      </Card>

      <PermissionDialog
        mode={dialogMode}
        isSaving={isSaving}
        onClose={() => setDialogMode(null)}
        onSubmit={(values) => {
          if (dialogMode?.type === 'create') {
            onCreate(values, () => setDialogMode(null));
          } else if (dialogMode?.type === 'edit') {
            onUpdate(dialogMode.permission, values, () => setDialogMode(null));
          }
        }}
      />
    </>
  );
}

interface PermissionDialogProps {
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (values: PermissionFormValues) => void;
  mode: null | { type: 'create' } | { type: 'edit'; permission: RbacPermission };
}

function PermissionDialog({ mode, onClose, isSaving, onSubmit }: PermissionDialogProps) {
  const { t } = useI18n();

  const form = useForm<PermissionFormValues>({
    defaultValues: { action: '', resource: '', description: '' },
    resolver: zodResolver(createPermissionSchema(t.accessControl)),
  });

  useEffect(() => {
    if (mode?.type === 'edit') {
      form.reset({
        action: mode.permission.action,
        resource: mode.permission.resource,
        description: mode.permission.description ?? '',
      });
    } else if (mode?.type === 'create') {
      form.reset({ action: '', resource: '', description: '' });
    }
  }, [mode, form]);

  const isEdit = mode?.type === 'edit';

  return (
    <Dialog
      open={mode !== null}
      onOpenChange={(open) => {
        if (!open && !isSaving) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? t.accessControl.editPermissionTitle : t.accessControl.addPermissionTitle}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? t.accessControl.editPermissionDescription
              : t.accessControl.addPermissionDescription}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form noValidate className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                name="resource"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.accessControl.resourceLabel}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={50}
                        className="font-mono text-sm"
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
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.accessControl.actionLabel}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={50}
                        className="font-mono text-sm"
                        aria-label={t.accessControl.actionAriaLabel}
                        placeholder={t.accessControl.actionPlaceholder}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              name="description"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t.accessControl.descriptionLabel}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      maxLength={200}
                      className="text-sm"
                      aria-label={t.accessControl.descriptionAriaLabel}
                      placeholder={t.accessControl.descriptionPlaceholder}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" onClick={onClose} variant="outline" disabled={isSaving}>
                {t.accessControl.cancel}
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : isEdit ? (
                  <Save className="size-4" />
                ) : (
                  <Plus className="size-4" />
                )}
                {isSaving
                  ? t.accessControl.saving
                  : isEdit
                    ? t.accessControl.save
                    : t.accessControl.addPermission}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
