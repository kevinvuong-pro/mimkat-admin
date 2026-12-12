'use client';

import { useForm } from 'react-hook-form';
import { useState, useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Plus, Save, Pencil, Trash2, Loader2, KeyRound } from 'lucide-react';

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
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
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
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { listPermissions, listPermissionResources } from '@/services/rbac';
import { errorMessage, createPermissionSchema, type PermissionFormValues } from './shared';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

interface PermissionsTabProps {
  isSaving: boolean;
  canManage: boolean;
  isDeleting: boolean;
  onDelete: (permission: RbacPermission) => void;
  onCreate: (values: PermissionFormValues, onSuccess: () => void) => void;
  onUpdate: (
    permission: RbacPermission,
    values: PermissionFormValues,
    onSuccess: () => void,
  ) => void;
}

export function PermissionsTab({
  isSaving,
  onCreate,
  onDelete,
  onUpdate,
  canManage,
  isDeleting,
}: PermissionsTabProps) {
  const { t } = useI18n();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [resourceFilter, setResourceFilter] = useState('__all__');
  const [dialogMode, setDialogMode] = useState<
    null | { type: 'create' } | { type: 'edit'; permission: RbacPermission }
  >(null);

  const resourcesQuery = useQuery({
    queryKey: ['rbac', 'permissions', 'resources'],
    queryFn: listPermissionResources,
  });

  const selectedResource = resourceFilter === '__all__' ? undefined : resourceFilter;

  const permissionsQuery = useQuery({
    placeholderData: keepPreviousData,
    queryKey: ['rbac', 'permissions', 'list', { page, pageSize, resource: selectedResource }],
    queryFn: () =>
      listPermissions({
        page,
        limit: pageSize,
        resource: selectedResource,
      }),
  });

  const permissions = permissionsQuery.data?.items ?? [];
  const meta = permissionsQuery.data?.meta;
  const total = meta?.total ?? 0;
  const totalPages = meta?.totalPages ?? 1;
  const resourceOptions = resourcesQuery.data ?? [];
  const allResourcesCount = resourceOptions.reduce((sum, item) => sum + item.count, 0);

  useEffect(() => {
    if (meta?.totalPages !== undefined && meta.totalPages > 0 && page > meta.totalPages) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPage(meta.totalPages);
    }
  }, [meta?.totalPages, page]);

  return (
    <>
      <Card className="max-w-full min-w-0 gap-0 overflow-hidden py-0">
        <CardHeader className="flex flex-col gap-3 border-b px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0">
            <CardTitle className="text-base">{t.accessControl.permissionCatalog}</CardTitle>
            <CardDescription className="mt-0.5 text-xs sm:text-sm">
              {t.accessControl.permissionCatalogDescription}
            </CardDescription>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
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
                  {t.accessControl.allResources}
                  {resourcesQuery.data ? ` (${allResourcesCount})` : ''}
                </SelectItem>
                {resourceOptions.map(({ count, resource }) => (
                  <SelectItem key={resource} value={resource}>
                    <span className="font-mono">{resource}</span> ({count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {canManage && (
              <Button
                size="sm"
                className="h-9 w-full shrink-0 sm:w-auto"
                onClick={() => setDialogMode({ type: 'create' })}
              >
                <Plus className="size-4" />
                {t.accessControl.addPermission}
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="p-4 sm:p-5">
            {permissionsQuery.error && (
              <p role="alert" className="text-destructive mb-4 text-sm">
                {errorMessage(permissionsQuery.error, t.accessControl.somethingWentWrong)}
              </p>
            )}

            {permissionsQuery.isLoading ? (
              <div className="divide-y rounded-lg border">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="flex items-center justify-between gap-4 px-4 py-3">
                    <div className="flex items-center gap-4">
                      <Skeleton className="h-6 w-24" />
                      <Skeleton className="h-5 w-24" />
                    </div>
                    <Skeleton className="hidden h-4 flex-1 md:block" />
                    <Skeleton className="h-8 w-16" />
                  </div>
                ))}
              </div>
            ) : !permissions.length ? (
              <div className="text-muted-foreground flex flex-col items-center gap-2.5 rounded-lg border px-4 py-12 text-center">
                <KeyRound className="size-8 opacity-40" />
                <p className="text-sm">
                  {resourceFilter !== '__all__'
                    ? t.accessControl.noMatchingPermissions
                    : t.accessControl.noPermissionsAvailable}
                </p>
              </div>
            ) : (
              <div
                className={`transition-opacity ${permissionsQuery.isPlaceholderData ? 'opacity-60' : ''}`}
              >
                {/* Desktop compact table */}
                <div className="hidden max-w-full overflow-x-auto rounded-lg border md:block">
                  <Table>
                    <TableHeader className="bg-muted">
                      <TableRow>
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
                      {permissions.map((permission) => {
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
                <div className="divide-y rounded-lg border md:hidden">
                  {permissions.map((permission) => {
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
              </div>
            )}
          </div>

          <PaginationBar
            page={page}
            total={total}
            pageSize={pageSize}
            onPageChange={setPage}
            totalPages={totalPages}
            isFetching={permissionsQuery.isFetching}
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
    <Sheet
      open={mode !== null}
      onOpenChange={(open) => {
        if (!open && !isSaving) onClose();
      }}
    >
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
          <SheetTitle className="text-base">
            {isEdit ? t.accessControl.editPermissionTitle : t.accessControl.addPermissionTitle}
          </SheetTitle>
          <SheetDescription className="text-xs sm:text-sm">
            {isEdit
              ? t.accessControl.editPermissionDescription
              : t.accessControl.addPermissionDescription}
          </SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form
            noValidate
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={form.handleSubmit(onSubmit)}
          >
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
              <div className="grid gap-4 sm:grid-cols-2">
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
                          autoCorrect="off"
                          spellCheck={false}
                          autoCapitalize="none"
                          className="font-mono md:text-sm"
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
                          autoCorrect="off"
                          spellCheck={false}
                          autoCapitalize="none"
                          className="font-mono md:text-sm"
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
                        className="md:text-sm"
                        aria-label={t.accessControl.descriptionAriaLabel}
                        placeholder={t.accessControl.descriptionPlaceholder}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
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
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
