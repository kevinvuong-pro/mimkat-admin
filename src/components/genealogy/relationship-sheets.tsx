'use client';

import { z } from 'zod';
import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useMutation } from '@tanstack/react-query';

import type {
  Gender,
  MarriageItem,
  PersonRecord,
  MarriageStatus,
  GraphPersonNode,
} from '@/types/genealogy';
import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import {
  addMarriage,
  listPersons,
  addParentChild,
  submitProposal,
  updateMarriage,
} from '@/services/genealogy';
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
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { getErrorMessage } from '@/lib/api/error-handler';
import { SearchInput } from '@/components/ui/search-input';
import { genealogyKeys } from '@/lib/genealogy/query-keys';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { parseStrictOptionalInt } from '@/lib/validation/genealogy';
import { useKeyboardScrollPadding } from '@/hooks/use-keyboard-scroll-padding';

const spouseFormSchema = z
  .object({
    endYear: z.string(),
    startYear: z.string(),
    spousePersonId: z.string(),
    mode: z.enum(['linked', 'external']),
    spouseGender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNKNOWN']),
    notes: z.string().trim().max(1000, 'Ghi chú tối đa 1000 ký tự'),
    spouseName: z.string().trim().max(160, 'Họ và tên tối đa 160 ký tự'),
    status: z.enum(['CURRENT', 'DIVORCED', 'WIDOWED', 'SEPARATED', 'ENDED']),
  })
  .superRefine((values, ctx) => {
    if (values.mode === 'linked' && !values.spousePersonId) {
      ctx.addIssue({
        path: ['spousePersonId'],
        code: z.ZodIssueCode.custom,
        message: 'Vui lòng chọn thành viên trong gia phả',
      });
    }
    if (values.mode === 'external' && !values.spouseName) {
      ctx.addIssue({
        path: ['spouseName'],
        code: z.ZodIssueCode.custom,
        message: 'Vui lòng nhập họ tên vợ/chồng',
      });
    }

    const startRes = parseStrictOptionalInt(values.startYear, 'Năm kết hôn', 1, 9999);
    if (startRes.error) {
      ctx.addIssue({
        path: ['startYear'],
        message: startRes.error,
        code: z.ZodIssueCode.custom,
      });
    }
    const endRes = parseStrictOptionalInt(values.endYear, 'Năm kết thúc', 1, 9999);
    if (endRes.error) {
      ctx.addIssue({
        path: ['endYear'],
        message: endRes.error,
        code: z.ZodIssueCode.custom,
      });
    } else if (startRes.value !== null && endRes.value !== null && endRes.value < startRes.value) {
      ctx.addIssue({
        path: ['endYear'],
        code: z.ZodIssueCode.custom,
        message: 'Năm kết thúc không thể nhỏ hơn năm kết hôn',
      });
    }
  });

type SpouseFormValues = z.infer<typeof spouseFormSchema>;

const childFormSchema = z.object({
  selectedId: z.string().min(1, 'Vui lòng chọn con'),
  relType: z.enum(['BIOLOGICAL', 'ADOPTED', 'STEP', 'OTHER']),
  notes: z.string().trim().max(500, 'Ghi chú tối đa 500 ký tự'),
});

type ChildFormValues = z.infer<typeof childFormSchema>;

const parentFormSchema = z
  .object({
    fatherId: z.string(),
    motherId: z.string(),
    relType: z.enum(['BIOLOGICAL', 'ADOPTED', 'STEP', 'OTHER']),
    notes: z.string().trim().max(500, 'Ghi chú tối đa 500 ký tự'),
  })
  .superRefine((values, ctx) => {
    const father = values.fatherId !== 'NONE' ? values.fatherId : '';
    const mother = values.motherId !== 'NONE' ? values.motherId : '';
    if (!father && !mother) {
      ctx.addIssue({
        path: ['fatherId'],
        code: z.ZodIssueCode.custom,
        message: 'Vui lòng chọn ít nhất bố hoặc mẹ',
      });
      return;
    }
    if (father && mother && father === mother) {
      ctx.addIssue({
        path: ['motherId'],
        code: z.ZodIssueCode.custom,
        message: 'Bố và mẹ không thể là cùng một thành viên',
      });
    }
  });

type ParentFormValues = z.infer<typeof parentFormSchema>;

type PersonOption = Pick<PersonRecord, 'id' | 'fullName' | 'birthYear'>;

function useSearchableCandidates(
  genealogyId: string,
  personId: string,
  availablePersons: GraphPersonNode[],
  search: string,
  enabled: boolean,
): PersonOption[] {
  const debouncedSearch = useDebouncedValue(search.trim(), 250);

  const remoteQuery = useQuery({
    enabled: enabled && debouncedSearch.length >= 1,
    queryKey: genealogyKeys.persons(genealogyId, { limit: 30, search: debouncedSearch }),
    queryFn: () => listPersons(genealogyId, { page: 1, limit: 30, search: debouncedSearch }),
  });

  return useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<string, PersonOption>();

    for (const p of availablePersons) {
      if (p.id === personId) continue;
      if (!q || p.fullName.toLowerCase().includes(q)) {
        map.set(p.id, p);
      }
    }
    for (const p of remoteQuery.data?.items ?? []) {
      if (p.id === personId) continue;
      if (!q || p.fullName.toLowerCase().includes(q)) {
        map.set(p.id, p);
      }
    }

    return [...map.values()].slice(0, 150);
  }, [availablePersons, personId, remoteQuery.data?.items, search]);
}

interface SpouseSheetProps {
  open: boolean;
  isAdmin: boolean;
  personId: string;
  personName: string;
  genealogyId: string;
  onSaved: () => void;
  availablePersons: GraphPersonNode[];
  initialMarriage?: null | MarriageItem;
  onOpenChange: (open: boolean) => void;
}

function SpouseFormBody({
  isAdmin,
  onSaved,
  personId,
  personName,
  genealogyId,
  onOpenChange,
  spacerHeight,
  initialMarriage,
  spacerClassName,
  availablePersons,
  scrollContainerRef,
}: {
  spacerHeight: number;
  spacerClassName: string;
  scrollContainerRef: (node: null | HTMLDivElement) => void;
} & Omit<SpouseSheetProps, 'open'>) {
  const [search, setSearch] = useState('');

  const form = useForm<SpouseFormValues>({
    resolver: zodResolver(spouseFormSchema),
    defaultValues: {
      notes: initialMarriage?.notes ?? '',
      spouseName: initialMarriage?.spouseName ?? '',
      spousePersonId: initialMarriage?.spousePersonId ?? '',
      mode: initialMarriage?.spousePersonId ? 'linked' : 'external',
      status: (initialMarriage?.status ?? 'CURRENT') as MarriageStatus,
      spouseGender: (initialMarriage?.spouseGender ?? 'UNKNOWN') as Gender,
      endYear: initialMarriage?.endYear ? String(initialMarriage.endYear) : '',
      startYear: initialMarriage?.startYear ? String(initialMarriage.startYear) : '',
    },
  });

  const mode = useWatch({ name: 'mode', control: form.control });
  const spousePersonId = useWatch({ control: form.control, name: 'spousePersonId' });

  const candidates = useSearchableCandidates(
    genealogyId,
    personId,
    availablePersons,
    search,
    mode === 'linked',
  );

  const selectedCandidate = useMemo(
    () =>
      candidates.find((c) => c.id === spousePersonId) ??
      availablePersons.find((c) => c.id === spousePersonId),
    [availablePersons, candidates, spousePersonId],
  );

  const isEditing = Boolean(initialMarriage);
  const mutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể lưu quan hệ vợ/chồng')),
    mutationFn: (values: SpouseFormValues) => {
      const startRes = parseStrictOptionalInt(values.startYear, 'Năm kết hôn', 1, 9999);
      const endRes = parseStrictOptionalInt(values.endYear, 'Năm kết thúc', 1, 9999);
      const resolvedSpouseName =
        values.mode === 'external'
          ? values.spouseName
          : (selectedCandidate?.fullName ?? (values.spouseName || null));

      const basePayload = {
        endYear: endRes.value,
        status: values.status,
        startYear: startRes.value,
        notes: values.notes || null,
        spouseName: resolvedSpouseName,
        spouseGender: values.spouseGender,
        spousePersonId:
          values.mode === 'linked' && values.spousePersonId ? values.spousePersonId : null,
      };

      if (isEditing && initialMarriage) {
        if (isAdmin) {
          return updateMarriage(genealogyId, initialMarriage.id, {
            ...basePayload,
            expectedVersion: initialMarriage.version,
          });
        }
        return submitProposal(genealogyId, {
          payload: basePayload,
          type: 'UPDATE_SPOUSE',
          targetEntityId: initialMarriage.id,
          baseVersion: initialMarriage.version,
          title: `Đề xuất cập nhật hôn nhân: ${personName} & ${resolvedSpouseName ?? ''}`,
        });
      }

      const createPayload = { ...basePayload, personId };
      if (isAdmin) return addMarriage(genealogyId, createPayload);
      return submitProposal(genealogyId, {
        type: 'ADD_SPOUSE',
        payload: createPayload,
        targetEntityId: personId,
        title: `Đề xuất thêm vợ/chồng: ${personName} & ${resolvedSpouseName ?? ''}`,
      });
    },
    onSuccess: () => {
      toast.success(
        isAdmin
          ? isEditing
            ? 'Đã cập nhật thông tin hôn nhân'
            : 'Đã thêm quan hệ vợ/chồng'
          : 'Đã gửi đề xuất quan hệ vợ/chồng',
      );
      onOpenChange(false);
      onSaved();
    },
  });

  return (
    <Form {...form}>
      <form
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="space-y-4">
            {!isEditing || initialMarriage?.direction === 'primary' ? (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={mode === 'external' ? 'default' : 'outline'}
                  onClick={() => form.setValue('mode', 'external', { shouldValidate: true })}
                >
                  Ngoài gia phả
                </Button>
                <Button
                  type="button"
                  variant={mode === 'linked' ? 'default' : 'outline'}
                  onClick={() => form.setValue('mode', 'linked', { shouldValidate: true })}
                >
                  Liên kết node có sẵn
                </Button>
              </div>
            ) : null}

            {mode === 'linked' ? (
              <FormField
                name="spousePersonId"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Chọn thành viên trong cây *</FormLabel>
                    <SearchInput
                      value={search}
                      onChange={setSearch}
                      clearLabel="Xóa tìm kiếm"
                      onClear={() => setSearch('')}
                      placeholder="Tìm theo tên thành viên..."
                    />
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={isEditing && initialMarriage?.direction === 'inverse'}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Chọn người trong cây gia phả" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {candidates.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.fullName} {p.birthYear ? `(${p.birthYear})` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : (
              <>
                <FormField
                  name="spouseName"
                  control={form.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Họ và tên vợ/chồng *</FormLabel>
                      <FormControl>
                        <Input {...field} maxLength={160} placeholder="VD: Trần Thị Thu" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="spouseGender"
                  control={form.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Giới tính</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="FEMALE">Nữ</SelectItem>
                          <SelectItem value="MALE">Nam</SelectItem>
                          <SelectItem value="OTHER">Khác</SelectItem>
                          <SelectItem value="UNKNOWN">Chưa rõ</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </>
            )}

            <FormField
              name="status"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Trạng thái hôn nhân</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="CURRENT">Hiện tại</SelectItem>
                      <SelectItem value="WIDOWED">Góa</SelectItem>
                      <SelectItem value="DIVORCED">Đã ly hôn</SelectItem>
                      <SelectItem value="SEPARATED">Ly thân</SelectItem>
                      <SelectItem value="ENDED">Đã kết thúc</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                name="startYear"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Năm kết hôn</FormLabel>
                    <FormControl>
                      <Input {...field} inputMode="numeric" placeholder="VD: 1995" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                name="endYear"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Năm kết thúc</FormLabel>
                    <FormControl>
                      <Input {...field} inputMode="numeric" placeholder="Nếu có" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              name="notes"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ghi chú</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={2} maxLength={1000} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div aria-hidden="true" className={spacerClassName} style={{ height: spacerHeight }} />
        </div>

        <SheetFooter className="flex-row items-center justify-end gap-2 border-t px-5 py-3.5">
          <Button
            size="sm"
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button size="sm" type="submit" disabled={mutation.isPending}>
            {mutation.isPending
              ? 'Đang lưu...'
              : isAdmin
                ? isEditing
                  ? 'Lưu cập nhật'
                  : 'Thêm vợ/chồng'
                : 'Gửi đề xuất'}
          </Button>
        </SheetFooter>
      </form>
    </Form>
  );
}

export function SpouseSheet({
  open,
  isAdmin,
  onSaved,
  personId,
  personName,
  genealogyId,
  onOpenChange,
  initialMarriage,
  availablePersons,
}: SpouseSheetProps) {
  const { spacerHeight, spacerClassName, scrollContainerRef } = useKeyboardScrollPadding(open);

  const isEditing = Boolean(initialMarriage);
  const formKey = `${open ? 'open' : 'closed'}-${personId}-${initialMarriage?.id ?? 'new'}-${initialMarriage?.version ?? 0}`;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b px-5 py-4 pr-10">
          <SheetTitle className="text-base">
            {isAdmin
              ? isEditing
                ? 'Cập nhật hôn nhân'
                : 'Thêm vợ/chồng'
              : isEditing
                ? 'Đề xuất cập nhật hôn nhân'
                : 'Đề xuất thêm vợ/chồng'}
          </SheetTitle>
          <SheetDescription className="text-xs">
            Cho <strong>{personName}</strong>. Vợ/chồng ngoài gia phả sẽ hiển thị trực tiếp trong
            thẻ thành viên, không tự động tạo node mới.
          </SheetDescription>
        </SheetHeader>

        {open ? (
          <SpouseFormBody
            key={formKey}
            isAdmin={isAdmin}
            onSaved={onSaved}
            personId={personId}
            personName={personName}
            genealogyId={genealogyId}
            onOpenChange={onOpenChange}
            spacerHeight={spacerHeight}
            initialMarriage={initialMarriage}
            spacerClassName={spacerClassName}
            availablePersons={availablePersons}
            scrollContainerRef={scrollContainerRef}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

interface ParentChildSheetProps {
  open: boolean;
  isAdmin: boolean;
  personId: string;
  personName: string;
  genealogyId: string;
  onSaved: () => void;
  existingChildIds?: string[];
  existingParentIds?: string[];
  direction: 'child' | 'parent';
  availablePersons: GraphPersonNode[];
  onOpenChange: (open: boolean) => void;
}

function ParentFormBody({
  isAdmin,
  onSaved,
  personId,
  personName,
  genealogyId,
  onOpenChange,
  spacerHeight,
  spacerClassName,
  availablePersons,
  existingParentIds,
  scrollContainerRef,
}: {
  spacerHeight: number;
  spacerClassName: string;
  scrollContainerRef: (node: null | HTMLDivElement) => void;
} & Omit<ParentChildSheetProps, 'open' | 'direction'>) {
  const form = useForm<ParentFormValues>({
    resolver: zodResolver(parentFormSchema),
    defaultValues: {
      notes: '',
      fatherId: 'NONE',
      motherId: 'NONE',
      relType: 'BIOLOGICAL',
    },
  });

  const existingParentSet = useMemo(() => new Set(existingParentIds ?? []), [existingParentIds]);
  const fatherCandidates = useMemo(
    () =>
      availablePersons.filter(
        (p) =>
          p.id !== personId &&
          !existingParentSet.has(p.id) &&
          (p.gender === 'MALE' || p.gender === 'UNKNOWN'),
      ),
    [availablePersons, existingParentSet, personId],
  );
  const motherCandidates = useMemo(
    () =>
      availablePersons.filter(
        (p) =>
          p.id !== personId &&
          !existingParentSet.has(p.id) &&
          (p.gender === 'FEMALE' || p.gender === 'UNKNOWN'),
      ),
    [availablePersons, existingParentSet, personId],
  );

  const mutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể thiết lập quan hệ bố/mẹ')),
    mutationFn: async (values: ParentFormValues) => {
      const selections: { id: string; roleLabel: string }[] = [];
      if (values.fatherId && values.fatherId !== 'NONE') {
        selections.push({ roleLabel: 'bố', id: values.fatherId });
      }
      if (values.motherId && values.motherId !== 'NONE') {
        selections.push({ roleLabel: 'mẹ', id: values.motherId });
      }

      let savedCount = 0;
      try {
        for (const sel of selections) {
          const selectedLabel =
            availablePersons.find((p) => p.id === sel.id)?.fullName ?? 'thành viên đã chọn';
          if (isAdmin) {
            await addParentChild(genealogyId, {
              parentId: sel.id,
              childId: personId,
              type: values.relType,
              notes: values.notes || undefined,
            });
          } else {
            await submitProposal(genealogyId, {
              targetEntityId: personId,
              type: 'ADD_PARENT_RELATIONSHIP',
              title: `Đề xuất thêm ${sel.roleLabel}: ${selectedLabel} → ${personName}`,
              payload: {
                parentId: sel.id,
                childId: personId,
                type: values.relType,
                notes: values.notes || undefined,
              },
            });
          }
          savedCount += 1;
        }
      } catch (err) {
        if (savedCount > 0) {
          // Ensure UI reflects the first relationship that succeeded before the second failed
          onSaved();
        }
        throw err;
      }
    },
    onSuccess: () => {
      toast.success(isAdmin ? 'Đã liên kết bố/mẹ' : 'Đã gửi đề xuất liên kết bố/mẹ');
      onOpenChange(false);
      onSaved();
    },
  });

  return (
    <Form {...form}>
      <form
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="space-y-4">
            <FormField
              name="fatherId"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bố</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Chọn bố..." />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="NONE">Không chọn</SelectItem>
                      {fatherCandidates.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.fullName} {p.birthYear ? `(${p.birthYear})` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              name="motherId"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mẹ</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Chọn mẹ..." />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="NONE">Không chọn</SelectItem>
                      {motherCandidates.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.fullName} {p.birthYear ? `(${p.birthYear})` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              name="relType"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Loại quan hệ</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="BIOLOGICAL">Bố/mẹ ruột</SelectItem>
                      <SelectItem value="ADOPTED">Bố/mẹ nuôi</SelectItem>
                      <SelectItem value="STEP">Bố dượng / Mẹ kế</SelectItem>
                      <SelectItem value="OTHER">Khác</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              name="notes"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ghi chú</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={2} maxLength={500} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div aria-hidden="true" className={spacerClassName} style={{ height: spacerHeight }} />
        </div>

        <SheetFooter className="flex-row items-center justify-end gap-2 border-t px-5 py-3.5">
          <Button
            size="sm"
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button size="sm" type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Đang lưu...' : isAdmin ? 'Liên kết' : 'Gửi đề xuất'}
          </Button>
        </SheetFooter>
      </form>
    </Form>
  );
}

function ChildFormBody({
  isAdmin,
  onSaved,
  personId,
  personName,
  genealogyId,
  onOpenChange,
  spacerHeight,
  spacerClassName,
  availablePersons,
  existingChildIds,
  scrollContainerRef,
}: {
  spacerHeight: number;
  spacerClassName: string;
  scrollContainerRef: (node: null | HTMLDivElement) => void;
} & Omit<ParentChildSheetProps, 'open' | 'direction'>) {
  const form = useForm<ChildFormValues>({
    resolver: zodResolver(childFormSchema),
    defaultValues: {
      notes: '',
      selectedId: '',
      relType: 'BIOLOGICAL',
    },
  });

  const existingChildSet = useMemo(() => new Set(existingChildIds ?? []), [existingChildIds]);
  const candidates = useMemo(
    () => availablePersons.filter((p) => p.id !== personId && !existingChildSet.has(p.id)),
    [availablePersons, existingChildSet, personId],
  );

  const selectedId = useWatch({ name: 'selectedId', control: form.control });

  const selectedPerson = useMemo(
    () => candidates.find((c) => c.id === selectedId),
    [candidates, selectedId],
  );

  const mutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể thiết lập quan hệ con')),
    mutationFn: (values: ChildFormValues) => {
      const selectedLabel = selectedPerson?.fullName ?? 'thành viên đã chọn';

      if (isAdmin) {
        return addParentChild(genealogyId, {
          parentId: personId,
          type: values.relType,
          childId: values.selectedId,
          notes: values.notes || undefined,
        });
      }
      return submitProposal(genealogyId, {
        targetEntityId: personId,
        type: 'ADD_CHILD_RELATIONSHIP',
        title: `Đề xuất thêm con: ${personName} → ${selectedLabel}`,
        payload: {
          parentId: personId,
          type: values.relType,
          childId: values.selectedId,
          notes: values.notes || undefined,
        },
      });
    },
    onSuccess: () => {
      toast.success(isAdmin ? 'Đã liên kết con' : 'Đã gửi đề xuất liên kết con');
      onOpenChange(false);
      onSaved();
    },
  });

  return (
    <Form {...form}>
      <form
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="space-y-4">
            <FormField
              name="selectedId"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Chọn con *</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={candidates.length === 0}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue
                          placeholder={
                            candidates.length === 0
                              ? 'Không còn thành viên nào chưa có bố/mẹ'
                              : 'Chọn thành viên...'
                          }
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {candidates.length === 0 ? (
                        <div className="text-muted-foreground px-2 py-2 text-xs">
                          Không còn thành viên nào để liên kết
                        </div>
                      ) : (
                        candidates.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.fullName} {p.birthYear ? `(${p.birthYear})` : ''}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              name="relType"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Loại quan hệ</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="BIOLOGICAL">Con ruột</SelectItem>
                      <SelectItem value="ADOPTED">Con nuôi</SelectItem>
                      <SelectItem value="STEP">Con riêng</SelectItem>
                      <SelectItem value="OTHER">Khác</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              name="notes"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ghi chú</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={2} maxLength={500} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div aria-hidden="true" className={spacerClassName} style={{ height: spacerHeight }} />
        </div>

        <SheetFooter className="flex-row items-center justify-end gap-2 border-t px-5 py-3.5">
          <Button
            size="sm"
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button size="sm" type="submit" disabled={mutation.isPending || candidates.length === 0}>
            {mutation.isPending ? 'Đang lưu...' : isAdmin ? 'Liên kết' : 'Gửi đề xuất'}
          </Button>
        </SheetFooter>
      </form>
    </Form>
  );
}

export function ParentChildSheet({
  open,
  isAdmin,
  onSaved,
  personId,
  direction,
  personName,
  genealogyId,
  onOpenChange,
  availablePersons,
  existingChildIds,
  existingParentIds,
}: ParentChildSheetProps) {
  const { spacerHeight, spacerClassName, scrollContainerRef } = useKeyboardScrollPadding(open);

  const isParent = direction === 'parent';
  const formKey = `${open ? 'open' : 'closed'}-${personId}-${direction}`;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b px-5 py-4 pr-10">
          <SheetTitle className="text-base">
            {isAdmin
              ? isParent
                ? 'Thêm bố/mẹ'
                : 'Thêm con'
              : isParent
                ? 'Đề xuất thêm bố/mẹ'
                : 'Đề xuất thêm con'}
          </SheetTitle>
          <SheetDescription className="text-xs">
            Chọn thành viên đã có trong cùng gia phả để liên kết với <strong>{personName}</strong>.
            Hệ thống tự động chặn trùng lặp và vòng lặp tổ tiên.
          </SheetDescription>
        </SheetHeader>

        {open ? (
          isParent ? (
            <ParentFormBody
              key={formKey}
              isAdmin={isAdmin}
              onSaved={onSaved}
              personId={personId}
              personName={personName}
              genealogyId={genealogyId}
              onOpenChange={onOpenChange}
              spacerHeight={spacerHeight}
              spacerClassName={spacerClassName}
              availablePersons={availablePersons}
              existingParentIds={existingParentIds}
              scrollContainerRef={scrollContainerRef}
            />
          ) : (
            <ChildFormBody
              key={formKey}
              isAdmin={isAdmin}
              onSaved={onSaved}
              personId={personId}
              personName={personName}
              genealogyId={genealogyId}
              onOpenChange={onOpenChange}
              spacerHeight={spacerHeight}
              spacerClassName={spacerClassName}
              availablePersons={availablePersons}
              existingChildIds={existingChildIds}
              scrollContainerRef={scrollContainerRef}
            />
          )
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
