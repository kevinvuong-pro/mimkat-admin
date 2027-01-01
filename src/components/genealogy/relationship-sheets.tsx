'use client';

import { z } from 'zod';
import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import { Search, AlertCircle } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import type {
  Gender,
  GraphEdge,
  MarriageItem,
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
  createPerson,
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
import {
  filterPersonsByQuery,
  computeRelatedExclusions,
} from '@/lib/genealogy/relationship-candidates';
import { Textarea } from '@/components/ui/textarea';
import { getErrorMessage } from '@/lib/api/error-handler';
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

const childLinkSchema = z.object({
  selectedId: z.string().min(1, 'Vui lòng chọn con'),
  notes: z.string().trim().max(500, 'Ghi chú tối đa 500 ký tự'),
  relType: z.enum(['BIOLOGICAL', 'ADOPTED', 'STEP', 'FOSTER', 'OTHER']),
});

type ChildLinkValues = z.infer<typeof childLinkSchema>;

const childCreateSchema = z
  .object({
    birthYear: z.string(),
    isDeceased: z.boolean(),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNKNOWN']),
    notes: z.string().trim().max(500, 'Ghi chú tối đa 500 ký tự'),
    relType: z.enum(['BIOLOGICAL', 'ADOPTED', 'STEP', 'FOSTER', 'OTHER']),
    fullName: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập họ và tên con')
      .max(160, 'Họ và tên tối đa 160 ký tự'),
  })
  .superRefine((values, ctx) => {
    const yearRes = parseStrictOptionalInt(values.birthYear, 'Năm sinh', 1, 9999);
    if (yearRes.error) {
      ctx.addIssue({
        path: ['birthYear'],
        message: yearRes.error,
        code: z.ZodIssueCode.custom,
      });
    }
  });

type ChildCreateValues = z.infer<typeof childCreateSchema>;

const parentFormSchema = z
  .object({
    fatherId: z.string(),
    motherId: z.string(),
    notes: z.string().trim().max(500, 'Ghi chú tối đa 500 ký tự'),
    relType: z.enum(['BIOLOGICAL', 'ADOPTED', 'STEP', 'FOSTER', 'OTHER']),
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

function CandidateSearchInput({
  value,
  onChange,
  placeholder = 'Tìm theo tên hoặc năm sinh...',
}: {
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative">
      <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
      <Input
        value={value}
        aria-label={placeholder}
        placeholder={placeholder}
        className="h-8 pl-8 text-xs"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

interface SpouseSheetProps {
  open: boolean;
  isAdmin: boolean;
  personId: string;
  personName: string;
  edges?: GraphEdge[];
  genealogyId: string;
  onSaved: () => void;
  availablePersons: GraphPersonNode[];
  initialMarriage?: null | MarriageItem;
  onOpenChange: (open: boolean) => void;
}

function SpouseFormBody({
  edges,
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

  const [searchQuery, setSearchQuery] = useState('');

  const mode = useWatch({ name: 'mode', control: form.control });
  const status = useWatch({ name: 'status', control: form.control });
  const spousePersonId = useWatch({ control: form.control, name: 'spousePersonId' });

  const exclusions = useMemo(
    () => computeRelatedExclusions(personId, edges ?? []),
    [edges, personId],
  );
  const selectedCandidate = useMemo(
    () => availablePersons.find((c) => c.id === spousePersonId),
    [availablePersons, spousePersonId],
  );
  const candidates = useMemo(() => {
    const filtered = availablePersons.filter((p) => {
      if (p.id === personId) return false;
      // Keep currently edited spouse selectable
      if (initialMarriage?.spousePersonId === p.id) return true;
      if (exclusions.ancestorIds.has(p.id) || exclusions.descendantIds.has(p.id)) return false;
      if (status === 'CURRENT' && exclusions.activeSpouseIds.has(p.id)) return false;
      return true;
    });
    return filterPersonsByQuery(filtered, searchQuery);
  }, [
    availablePersons,
    exclusions.activeSpouseIds,
    exclusions.ancestorIds,
    exclusions.descendantIds,
    initialMarriage?.spousePersonId,
    personId,
    searchQuery,
    status,
  ]);

  const isEditing = Boolean(initialMarriage);
  const isInverseEdit = Boolean(initialMarriage && initialMarriage.direction === 'inverse');

  const mutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể lưu quan hệ vợ/chồng')),
    mutationFn: (values: SpouseFormValues) => {
      const startRes = parseStrictOptionalInt(values.startYear, 'Năm kết hôn', 1, 9999);
      const endRes = parseStrictOptionalInt(values.endYear, 'Năm kết thúc', 1, 9999);

      if (isEditing && initialMarriage) {
        // When editing an inverse marriage (stored on the other person's row as personId),
        // omit spousePersonId/spouseName/spouseGender so we never trigger self-marriage error.
        const updatePayload = isInverseEdit
          ? {
              endYear: endRes.value,
              status: values.status,
              startYear: startRes.value,
              notes: values.notes || null,
            }
          : {
              endYear: endRes.value,
              status: values.status,
              startYear: startRes.value,
              notes: values.notes || null,
              spousePersonId:
                values.mode === 'linked' && values.spousePersonId ? values.spousePersonId : null,
              spouseGender:
                values.mode === 'external'
                  ? values.spouseGender
                  : (selectedCandidate?.gender ?? values.spouseGender),
              spouseName:
                values.mode === 'external'
                  ? values.spouseName
                  : (selectedCandidate?.fullName ?? (values.spouseName || null)),
            };

        if (isAdmin) {
          return updateMarriage(genealogyId, initialMarriage.id, {
            ...updatePayload,
            expectedVersion: initialMarriage.version,
          });
        }
        return submitProposal(genealogyId, {
          type: 'UPDATE_SPOUSE',
          payload: updatePayload,
          targetEntityId: initialMarriage.id,
          baseVersion: initialMarriage.version,
          title: `Đề xuất cập nhật hôn nhân: ${personName} & ${
            initialMarriage.spouseName ?? selectedCandidate?.fullName ?? ''
          }`,
        });
      }

      const resolvedSpouseName =
        values.mode === 'external'
          ? values.spouseName
          : (selectedCandidate?.fullName ?? (values.spouseName || null));
      const resolvedSpouseGender =
        values.mode === 'external'
          ? values.spouseGender
          : (selectedCandidate?.gender ?? values.spouseGender);

      const createPayload = {
        personId,
        endYear: endRes.value,
        status: values.status,
        startYear: startRes.value,
        notes: values.notes || null,
        spouseName: resolvedSpouseName,
        spouseGender: resolvedSpouseGender,
        spousePersonId:
          values.mode === 'linked' && values.spousePersonId ? values.spousePersonId : null,
      };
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
        <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          <div className="space-y-4">
            {isInverseEdit ? (
              <div className="bg-muted/60 rounded-lg border px-3 py-2 text-xs">
                <span className="text-muted-foreground">Đang cập nhật quan hệ hôn nhân với </span>
                <strong>{initialMarriage?.spouseName || 'Thành viên trong cây'}</strong>
              </div>
            ) : (
              <>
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
                    Liên kết người có sẵn
                  </Button>
                </div>

                {mode === 'linked' ? (
                  <div className="space-y-2">
                    <CandidateSearchInput
                      value={searchQuery}
                      onChange={setSearchQuery}
                      placeholder="Tìm thành viên theo tên hoặc năm sinh..."
                    />
                    <FormField
                      name="spousePersonId"
                      control={form.control}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Chọn thành viên trong cây *</FormLabel>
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
                                      ? 'Không có thành viên phù hợp'
                                      : 'Chọn người trong cây gia phả'
                                  }
                                />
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
                  </div>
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

        <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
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
  edges,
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
        <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
          <SheetTitle className="text-base">
            {isAdmin
              ? isEditing
                ? 'Cập nhật hôn nhân'
                : 'Thêm vợ/chồng'
              : isEditing
                ? 'Đề xuất cập nhật hôn nhân'
                : 'Đề xuất thêm vợ/chồng'}
          </SheetTitle>
          <SheetDescription className="text-xs sm:text-sm">
            Cho <strong>{personName}</strong>. Vợ/chồng ngoài gia phả hiển thị trực tiếp trong thẻ
            thành viên, không tự động tạo node mới.
          </SheetDescription>
        </SheetHeader>

        {open ? (
          <SpouseFormBody
            edges={edges}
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
  edges?: GraphEdge[];
  genealogyId: string;
  onSaved: () => void;
  existingChildIds?: string[];
  existingParentIds?: string[];
  direction: 'child' | 'parent';
  availablePersons: GraphPersonNode[];
  onOpenChange: (open: boolean) => void;
}

function ParentFormBody({
  edges,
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
  const exclusions = useMemo(
    () => computeRelatedExclusions(personId, edges ?? []),
    [edges, personId],
  );
  const existingParentSet = useMemo(
    () => new Set([...(existingParentIds ?? []), ...exclusions.existingParentIds]),
    [exclusions.existingParentIds, existingParentIds],
  );

  const [searchQuery, setSearchQuery] = useState('');

  const validBaseCandidates = useMemo(() => {
    const filtered = availablePersons.filter(
      (p) =>
        p.id !== personId &&
        !existingParentSet.has(p.id) &&
        !exclusions.spouseIds.has(p.id) &&
        !exclusions.descendantIds.has(p.id),
    );
    return filterPersonsByQuery(filtered, searchQuery);
  }, [
    availablePersons,
    exclusions.descendantIds,
    exclusions.spouseIds,
    existingParentSet,
    personId,
    searchQuery,
  ]);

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

  const hasMaxBioParents = exclusions.biologicalParentCount >= 2;

  const form = useForm<ParentFormValues>({
    resolver: zodResolver(parentFormSchema),
    defaultValues: {
      notes: '',
      fatherId: 'NONE',
      motherId: 'NONE',
      relType: hasMaxBioParents ? 'ADOPTED' : 'BIOLOGICAL',
    },
  });

  const selectedFatherId = useWatch({ name: 'fatherId', control: form.control });
  const selectedMotherId = useWatch({ name: 'motherId', control: form.control });
  const selectedRelType = useWatch({ name: 'relType', control: form.control });

  const fatherCandidates = useMemo(
    () =>
      validBaseCandidates.filter(
        (p) =>
          p.id !== selectedMotherId &&
          (p.gender === 'MALE' || p.gender === 'UNKNOWN' || p.gender === 'OTHER'),
      ),
    [selectedMotherId, validBaseCandidates],
  );
  const motherCandidates = useMemo(
    () =>
      validBaseCandidates.filter(
        (p) =>
          p.id !== selectedFatherId &&
          (p.gender === 'FEMALE' || p.gender === 'UNKNOWN' || p.gender === 'OTHER'),
      ),
    [selectedFatherId, validBaseCandidates],
  );

  const selectedCount =
    (selectedFatherId && selectedFatherId !== 'NONE' ? 1 : 0) +
    (selectedMotherId && selectedMotherId !== 'NONE' ? 1 : 0);
  const exceedsBioLimit =
    selectedRelType === 'BIOLOGICAL' && exclusions.biologicalParentCount + selectedCount > 2;

  return (
    <Form {...form}>
      <form
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          <div className="space-y-4">
            {hasMaxBioParents ? (
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  Thành viên này đã có đủ 2 bố/mẹ ruột. Bạn vẫn có thể liên kết thêm bố/mẹ nuôi,
                  dượng/kế hoặc đỡ đầu.
                </span>
              </div>
            ) : null}

            <CandidateSearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Lọc danh sách bố/mẹ theo tên hoặc năm sinh..."
            />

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
                      <SelectItem value="FOSTER">Bố/mẹ đỡ đầu</SelectItem>
                      <SelectItem value="OTHER">Khác</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {exceedsBioLimit ? (
              <p role="alert" className="text-destructive text-xs">
                Mỗi người tối đa 2 bố/mẹ ruột. Hãy bỏ chọn bớt hoặc đổi sang loại quan hệ khác.
              </p>
            ) : null}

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

        <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button type="submit" disabled={mutation.isPending || exceedsBioLimit}>
            {mutation.isPending ? 'Đang lưu...' : isAdmin ? 'Liên kết' : 'Gửi đề xuất'}
          </Button>
        </SheetFooter>
      </form>
    </Form>
  );
}

function ChildLinkFormBody({
  edges,
  isAdmin,
  onSaved,
  personId,
  personName,
  genealogyId,
  modeSwitcher,
  onOpenChange,
  spacerHeight,
  spacerClassName,
  availablePersons,
  existingChildIds,
  scrollContainerRef,
}: {
  spacerHeight: number;
  spacerClassName: string;
  modeSwitcher: React.ReactNode;
  scrollContainerRef: (node: null | HTMLDivElement) => void;
} & Omit<ParentChildSheetProps, 'open' | 'direction'>) {
  const form = useForm<ChildLinkValues>({
    resolver: zodResolver(childLinkSchema),
    defaultValues: {
      notes: '',
      selectedId: '',
      relType: 'BIOLOGICAL',
    },
  });

  const [searchQuery, setSearchQuery] = useState('');

  const exclusions = useMemo(
    () => computeRelatedExclusions(personId, edges ?? []),
    [edges, personId],
  );
  const existingChildSet = useMemo(
    () => new Set([...(existingChildIds ?? []), ...exclusions.existingChildIds]),
    [exclusions.existingChildIds, existingChildIds],
  );
  const candidates = useMemo(() => {
    const filtered = availablePersons.filter(
      (p) =>
        p.id !== personId &&
        !existingChildSet.has(p.id) &&
        !exclusions.spouseIds.has(p.id) &&
        !exclusions.ancestorIds.has(p.id),
    );
    return filterPersonsByQuery(filtered, searchQuery);
  }, [
    availablePersons,
    exclusions.ancestorIds,
    exclusions.spouseIds,
    existingChildSet,
    personId,
    searchQuery,
  ]);

  const selectedId = useWatch({ name: 'selectedId', control: form.control });

  const selectedPerson = useMemo(
    () => availablePersons.find((c) => c.id === selectedId),
    [availablePersons, selectedId],
  );

  const mutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể thiết lập quan hệ con')),
    mutationFn: (values: ChildLinkValues) => {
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
        <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          <div className="space-y-4">
            {modeSwitcher}

            <CandidateSearchInput value={searchQuery} onChange={setSearchQuery} />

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
                              ? 'Không còn thành viên phù hợp để liên kết'
                              : 'Chọn thành viên...'
                          }
                        />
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
                      <SelectItem value="FOSTER">Con đỡ đầu</SelectItem>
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

        <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button type="submit" disabled={mutation.isPending || candidates.length === 0}>
            {mutation.isPending ? 'Đang lưu...' : isAdmin ? 'Liên kết' : 'Gửi đề xuất'}
          </Button>
        </SheetFooter>
      </form>
    </Form>
  );
}

function ChildCreateFormBody({
  isAdmin,
  onSaved,
  personId,
  personName,
  genealogyId,
  modeSwitcher,
  onOpenChange,
  spacerHeight,
  spacerClassName,
  scrollContainerRef,
}: {
  spacerHeight: number;
  spacerClassName: string;
  modeSwitcher: React.ReactNode;
  scrollContainerRef: (node: null | HTMLDivElement) => void;
} & Pick<
  ParentChildSheetProps,
  'isAdmin' | 'onSaved' | 'personId' | 'personName' | 'genealogyId' | 'onOpenChange'
>) {
  const form = useForm<ChildCreateValues>({
    resolver: zodResolver(childCreateSchema),
    defaultValues: {
      notes: '',
      fullName: '',
      birthYear: '',
      gender: 'UNKNOWN',
      isDeceased: false,
      relType: 'BIOLOGICAL',
    },
  });

  const mutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể tạo và liên kết con mới')),
    mutationFn: async (values: ChildCreateValues) => {
      const birthYear = parseStrictOptionalInt(values.birthYear, 'Năm sinh', 1, 9999).value;
      if (isAdmin) {
        const created = await createPerson(genealogyId, {
          birthYear,
          gender: values.gender,
          fullName: values.fullName,
          isDeceased: values.isDeceased,
        });
        try {
          await addParentChild(genealogyId, {
            parentId: personId,
            childId: created.id,
            type: values.relType,
            notes: values.notes || undefined,
          });
        } catch (err) {
          onSaved();
          throw err;
        }
        return created;
      }

      // Non-admin: submit a single atomic CREATE_PERSON proposal linked to parentId
      return submitProposal(genealogyId, {
        type: 'CREATE_PERSON',
        title: `Đề xuất thêm con mới: ${values.fullName} (con của ${personName})`,
        payload: {
          birthYear,
          gender: values.gender,
          parentIds: [personId],
          fullName: values.fullName,
          isDeceased: values.isDeceased,
          notes: values.notes || undefined,
        },
      });
    },
    onSuccess: () => {
      toast.success(
        isAdmin ? 'Đã tạo thành viên mới và liên kết làm con' : 'Đã gửi đề xuất thêm con mới',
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
        <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          <div className="space-y-4">
            {modeSwitcher}

            <FormField
              name="fullName"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Họ và tên con *</FormLabel>
                  <FormControl>
                    <Input {...field} maxLength={160} placeholder="VD: Nguyễn Minh Anh" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                name="gender"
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
                        <SelectItem value="MALE">Nam</SelectItem>
                        <SelectItem value="FEMALE">Nữ</SelectItem>
                        <SelectItem value="OTHER">Khác</SelectItem>
                        <SelectItem value="UNKNOWN">Chưa rõ</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                name="birthYear"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Năm sinh</FormLabel>
                    <FormControl>
                      <Input {...field} inputMode="numeric" placeholder="VD: 2010" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              name="isDeceased"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Trạng thái</FormLabel>
                  <Select
                    value={field.value ? 'DECEASED' : 'LIVING'}
                    onValueChange={(v) => field.onChange(v === 'DECEASED')}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="LIVING">Còn sống</SelectItem>
                      <SelectItem value="DECEASED">Đã mất</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {isAdmin ? (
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
                        <SelectItem value="FOSTER">Con đỡ đầu</SelectItem>
                        <SelectItem value="OTHER">Khác</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : (
              <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-2 text-xs">
                Đề xuất thêm người mới sẽ được liên kết mặc định là <strong>con ruột</strong> của{' '}
                <strong>{personName}</strong>.
              </p>
            )}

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

        <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Đang lưu...' : isAdmin ? 'Tạo & liên kết' : 'Gửi đề xuất'}
          </Button>
        </SheetFooter>
      </form>
    </Form>
  );
}

function ChildSheetBody({
  edges,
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
  const [childMode, setChildMode] = useState<'link' | 'create'>('create');

  const modeSwitcher = (
    <div className="grid grid-cols-2 gap-2">
      <Button
        type="button"
        onClick={() => setChildMode('create')}
        variant={childMode === 'create' ? 'default' : 'outline'}
      >
        Tạo con mới
      </Button>
      <Button
        type="button"
        onClick={() => setChildMode('link')}
        variant={childMode === 'link' ? 'default' : 'outline'}
      >
        Liên kết người có sẵn
      </Button>
    </div>
  );

  return childMode === 'create' ? (
    <ChildCreateFormBody
      isAdmin={isAdmin}
      onSaved={onSaved}
      personId={personId}
      personName={personName}
      genealogyId={genealogyId}
      modeSwitcher={modeSwitcher}
      onOpenChange={onOpenChange}
      spacerHeight={spacerHeight}
      spacerClassName={spacerClassName}
      scrollContainerRef={scrollContainerRef}
    />
  ) : (
    <ChildLinkFormBody
      edges={edges}
      isAdmin={isAdmin}
      onSaved={onSaved}
      personId={personId}
      personName={personName}
      genealogyId={genealogyId}
      modeSwitcher={modeSwitcher}
      onOpenChange={onOpenChange}
      spacerHeight={spacerHeight}
      spacerClassName={spacerClassName}
      availablePersons={availablePersons}
      existingChildIds={existingChildIds}
      scrollContainerRef={scrollContainerRef}
    />
  );
}

export function ParentChildSheet({
  open,
  edges,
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
        <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
          <SheetTitle className="text-base">
            {isAdmin
              ? isParent
                ? 'Thêm bố/mẹ'
                : 'Thêm con'
              : isParent
                ? 'Đề xuất thêm bố/mẹ'
                : 'Đề xuất thêm con'}
          </SheetTitle>
          <SheetDescription className="text-xs sm:text-sm">
            {isParent ? (
              <>
                Chọn bố/mẹ đã có trong gia phả để liên kết với <strong>{personName}</strong>. Hệ
                thống tự động chặn trùng lặp, vợ/chồng và vòng lặp tổ tiên.
              </>
            ) : (
              <>
                Tạo thành viên mới hoặc chọn người đã có trong gia phả làm con của{' '}
                <strong>{personName}</strong>.
              </>
            )}
          </SheetDescription>
        </SheetHeader>

        {open ? (
          isParent ? (
            <ParentFormBody
              edges={edges}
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
            <ChildSheetBody
              edges={edges}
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
