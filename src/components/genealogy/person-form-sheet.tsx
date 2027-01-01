'use client';

import { z } from 'zod';
import { toast } from 'sonner';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Sun, Moon, AlertCircle, ChevronDown, ChevronRight } from 'lucide-react';

import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import {
  createPerson,
  updatePerson,
  submitProposal,
  type PersonInput,
  uploadPersonAvatar,
  uploadProposalAvatar,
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
import { PersonAvatar } from './person-avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ImageUploadField } from './image-upload-field';
import { getErrorMessage } from '@/lib/api/error-handler';
import type { Gender, PersonRecord } from '@/types/genealogy';
import { useKeyboardScrollPadding } from '@/hooks/use-keyboard-scroll-padding';
import { validatePartialDateFields, validateChronologicalDates } from '@/lib/validation/genealogy';

const personFormSchema = z
  .object({
    birthDay: z.string(),
    deathDay: z.string(),
    birthYear: z.string(),
    deathYear: z.string(),
    birthMonth: z.string(),
    deathMonth: z.string(),
    isDeceased: z.boolean(),
    birthLunarDay: z.string(),
    deathLunarDay: z.string(),
    birthLunarYear: z.string(),
    deathLunarYear: z.string(),
    birthLunarMonth: z.string(),
    deathLunarMonth: z.string(),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNKNOWN']),
    notes: z.string().trim().max(2000, 'Ghi chú tối đa 2000 ký tự'),
    deathPlace: z.string().trim().max(200, 'Nơi mất tối đa 200 ký tự'),
    biography: z.string().trim().max(5000, 'Tiểu sử tối đa 5000 ký tự'),
    birthPlace: z.string().trim().max(200, 'Nơi sinh tối đa 200 ký tự'),
    reason: z.string().trim().max(1000, 'Lý do đề xuất tối đa 1000 ký tự'),
    fullName: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập họ và tên thành viên')
      .max(160, 'Họ và tên tối đa 160 ký tự'),
  })
  .superRefine((values, ctx) => {
    const birthCheck = validatePartialDateFields(
      { isLunar: false, day: values.birthDay, year: values.birthYear, month: values.birthMonth },
      'Ngày sinh (Dương lịch)',
    );
    if (birthCheck.error) {
      ctx.addIssue({
        path: ['birthYear'],
        message: birthCheck.error,
        code: z.ZodIssueCode.custom,
      });
    }

    const birthLunarCheck = validatePartialDateFields(
      {
        isLunar: true,
        day: values.birthLunarDay,
        year: values.birthLunarYear,
        month: values.birthLunarMonth,
      },
      'Ngày sinh (Âm lịch)',
    );
    if (birthLunarCheck.error) {
      ctx.addIssue({
        path: ['birthLunarYear'],
        code: z.ZodIssueCode.custom,
        message: birthLunarCheck.error,
      });
    }

    if (values.isDeceased) {
      const deathCheck = validatePartialDateFields(
        { isLunar: false, day: values.deathDay, year: values.deathYear, month: values.deathMonth },
        'Ngày mất (Dương lịch)',
      );
      if (deathCheck.error) {
        ctx.addIssue({
          path: ['deathYear'],
          message: deathCheck.error,
          code: z.ZodIssueCode.custom,
        });
      } else if (birthCheck.date && deathCheck.date) {
        const chronoError = validateChronologicalDates(
          birthCheck.date,
          deathCheck.date,
          'Ngày sinh (Dương lịch)',
          'Ngày mất (Dương lịch)',
        );
        if (chronoError) {
          ctx.addIssue({
            path: ['deathYear'],
            message: chronoError,
            code: z.ZodIssueCode.custom,
          });
        }
      }

      const deathLunarCheck = validatePartialDateFields(
        {
          isLunar: true,
          day: values.deathLunarDay,
          year: values.deathLunarYear,
          month: values.deathLunarMonth,
        },
        'Ngày mất (Âm lịch)',
      );
      if (deathLunarCheck.error) {
        ctx.addIssue({
          path: ['deathLunarYear'],
          code: z.ZodIssueCode.custom,
          message: deathLunarCheck.error,
        });
      } else if (birthLunarCheck.date && deathLunarCheck.date) {
        const chronoLunarError = validateChronologicalDates(
          birthLunarCheck.date,
          deathLunarCheck.date,
          'Ngày sinh (Âm lịch)',
          'Ngày mất (Âm lịch)',
        );
        if (chronoLunarError) {
          ctx.addIssue({
            path: ['deathLunarYear'],
            message: chronoLunarError,
            code: z.ZodIssueCode.custom,
          });
        }
      }
    }
  });

type PersonFormValues = z.infer<typeof personFormSchema>;

interface PersonFormSheetProps {
  open: boolean;
  isAdmin: boolean;
  genealogyId: string;
  onSaved: () => void;
  initial?: null | PersonRecord;
  onOpenChange: (open: boolean) => void;
}

function extractChangedPersonFields(
  next: PersonInput,
  initial: PersonRecord,
): Record<string, unknown> {
  const diff: Record<string, unknown> = {};
  const compareKeys: Array<keyof PersonInput & keyof PersonRecord> = [
    'fullName',
    'gender',
    'avatar',
    'isDeceased',
    'birthYear',
    'birthMonth',
    'birthDay',
    'birthLunarYear',
    'birthLunarMonth',
    'birthLunarDay',
    'deathYear',
    'deathMonth',
    'deathDay',
    'deathLunarYear',
    'deathLunarMonth',
    'deathLunarDay',
    'birthPlace',
    'deathPlace',
    'biography',
    'notes',
  ];

  for (const key of compareKeys) {
    const nextVal = next[key] ?? null;
    const prevVal = initial[key] ?? null;
    if (nextVal !== prevVal) {
      diff[key] = next[key];
    }
  }

  return diff;
}

function PersonFormBody({
  initial,
  isAdmin,
  onSaved,
  genealogyId,
  onOpenChange,
  spacerHeight,
  spacerClassName,
  scrollContainerRef,
}: {
  isAdmin: boolean;
  genealogyId: string;
  onSaved: () => void;
  spacerHeight: number;
  spacerClassName: string;
  initial?: null | PersonRecord;
  onOpenChange: (open: boolean) => void;
  scrollContainerRef: (node: null | HTMLDivElement) => void;
}) {
  const form = useForm<PersonFormValues>({
    resolver: zodResolver(personFormSchema),
    defaultValues: {
      reason: '',
      notes: initial?.notes ?? '',
      fullName: initial?.fullName ?? '',
      biography: initial?.biography ?? '',
      birthPlace: initial?.birthPlace ?? '',
      deathPlace: initial?.deathPlace ?? '',
      isDeceased: initial?.isDeceased ?? false,
      gender: (initial?.gender ?? 'UNKNOWN') as Gender,
      birthDay: !initial?.birthIsLunar && initial?.birthDay ? String(initial.birthDay) : '',
      deathDay: !initial?.deathIsLunar && initial?.deathDay ? String(initial.deathDay) : '',
      birthYear: !initial?.birthIsLunar && initial?.birthYear ? String(initial.birthYear) : '',
      deathYear: !initial?.deathIsLunar && initial?.deathYear ? String(initial.deathYear) : '',
      birthMonth: !initial?.birthIsLunar && initial?.birthMonth ? String(initial.birthMonth) : '',
      deathMonth: !initial?.deathIsLunar && initial?.deathMonth ? String(initial.deathMonth) : '',
      birthLunarDay: initial?.birthLunarDay
        ? String(initial.birthLunarDay)
        : initial?.birthIsLunar && initial.birthDay
          ? String(initial.birthDay)
          : '',
      deathLunarDay: initial?.deathLunarDay
        ? String(initial.deathLunarDay)
        : initial?.deathIsLunar && initial.deathDay
          ? String(initial.deathDay)
          : '',
      birthLunarYear: initial?.birthLunarYear
        ? String(initial.birthLunarYear)
        : initial?.birthIsLunar && initial.birthYear
          ? String(initial.birthYear)
          : '',
      deathLunarYear: initial?.deathLunarYear
        ? String(initial.deathLunarYear)
        : initial?.deathIsLunar && initial.deathYear
          ? String(initial.deathYear)
          : '',
      birthLunarMonth: initial?.birthLunarMonth
        ? String(initial.birthLunarMonth)
        : initial?.birthIsLunar && initial.birthMonth
          ? String(initial.birthMonth)
          : '',
      deathLunarMonth: initial?.deathLunarMonth
        ? String(initial.deathLunarMonth)
        : initial?.deathIsLunar && initial.deathMonth
          ? String(initial.deathMonth)
          : '',
    },
  });

  const watchedGender = useWatch({ name: 'gender', control: form.control });
  const watchedIsDeceased = useWatch({ name: 'isDeceased', control: form.control });

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [removedExistingAvatar, setRemovedExistingAvatar] = useState(false);

  const hasInitialLunarBirth = Boolean(
    initial?.birthLunarYear ||
    initial?.birthLunarMonth ||
    initial?.birthLunarDay ||
    initial?.birthIsLunar,
  );
  const hasInitialLunarDeath = Boolean(
    initial?.deathLunarYear ||
    initial?.deathLunarMonth ||
    initial?.deathLunarDay ||
    initial?.deathIsLunar,
  );
  const hasInitialDeathInfo = Boolean(
    initial?.isDeceased &&
    (initial?.deathYear ||
      initial?.deathMonth ||
      initial?.deathDay ||
      initial?.deathLunarYear ||
      initial?.deathLunarMonth ||
      initial?.deathLunarDay ||
      initial?.deathPlace),
  );
  const [showLunarBirth, setShowLunarBirth] = useState(hasInitialLunarBirth);
  const [showLunarDeath, setShowLunarDeath] = useState(hasInitialLunarDeath);

  const watchedFullName = useWatch({ name: 'fullName', control: form.control }) ?? '';
  const isEditing = Boolean(initial);

  const buildPayloadFromValues = (values: PersonFormValues): PersonInput => {
    const birthCheck = validatePartialDateFields(
      { isLunar: false, day: values.birthDay, year: values.birthYear, month: values.birthMonth },
      'Ngày sinh (Dương lịch)',
    );
    const birthLunarCheck = validatePartialDateFields(
      {
        isLunar: true,
        day: values.birthLunarDay,
        year: values.birthLunarYear,
        month: values.birthLunarMonth,
      },
      'Ngày sinh (Âm lịch)',
    );
    const deathCheck = values.isDeceased
      ? validatePartialDateFields(
          {
            isLunar: false,
            day: values.deathDay,
            year: values.deathYear,
            month: values.deathMonth,
          },
          'Ngày mất (Dương lịch)',
        )
      : { date: { day: null, year: null, month: null } };
    const deathLunarCheck = values.isDeceased
      ? validatePartialDateFields(
          {
            isLunar: true,
            day: values.deathLunarDay,
            year: values.deathLunarYear,
            month: values.deathLunarMonth,
          },
          'Ngày mất (Âm lịch)',
        )
      : { date: { day: null, year: null, month: null } };

    const avatarValue = removedExistingAvatar && !selectedFile ? null : (initial?.avatar ?? null);

    return {
      avatar: avatarValue,
      gender: values.gender,
      fullName: values.fullName,
      notes: values.notes || null,
      isDeceased: values.isDeceased,
      biography: values.biography || null,
      birthPlace: values.birthPlace || null,
      birthDay: birthCheck.date?.day ?? null,
      deathDay: deathCheck.date?.day ?? null,
      birthYear: birthCheck.date?.year ?? null,
      deathYear: deathCheck.date?.year ?? null,
      birthMonth: birthCheck.date?.month ?? null,
      deathMonth: deathCheck.date?.month ?? null,
      birthLunarDay: birthLunarCheck.date?.day ?? null,
      deathLunarDay: deathLunarCheck.date?.day ?? null,
      birthLunarYear: birthLunarCheck.date?.year ?? null,
      deathLunarYear: deathLunarCheck.date?.year ?? null,
      birthLunarMonth: birthLunarCheck.date?.month ?? null,
      deathLunarMonth: deathLunarCheck.date?.month ?? null,
      deathPlace: values.isDeceased ? values.deathPlace || null : null,
    };
  };

  const mutation = useMutation({
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Không thể lưu thông tin thành viên'));
    },
    mutationFn: async ({
      reason,
      payload,
    }: {
      reason: string;
      payload: PersonInput;
    }): Promise<unknown> => {
      if (isAdmin) {
        const adminPayload: PersonInput = { ...payload };
        if (selectedFile) {
          delete adminPayload.avatar;
        } else if (removedExistingAvatar) {
          adminPayload.avatar = null;
        }

        const saved =
          isEditing && initial
            ? await updatePerson(genealogyId, initial.id, {
                ...adminPayload,
                expectedVersion: initial.version,
              })
            : await createPerson(genealogyId, adminPayload);

        if (selectedFile && saved?.id) {
          try {
            await uploadPersonAvatar(genealogyId, saved.id, selectedFile);
          } catch (err) {
            toast.warning(
              getErrorMessage(err, 'Đã lưu thông tin nhưng tải ảnh chân dung chưa thành công'),
            );
          }
        }
        return saved;
      }

      const proposalPayload: PersonInput = { ...payload };
      if (selectedFile) {
        const uploaded = await uploadProposalAvatar(genealogyId, selectedFile);
        proposalPayload.avatar = uploaded.avatar;
      }

      if (isEditing && initial) {
        const changedPayload = extractChangedPersonFields(proposalPayload, initial);
        return submitProposal(genealogyId, {
          type: 'UPDATE_PERSON',
          payload: changedPayload,
          targetEntityId: initial.id,
          reason: reason || undefined,
          baseVersion: initial.version,
          title: `Đề xuất sửa: ${proposalPayload.fullName}`,
        });
      }

      return submitProposal(genealogyId, {
        type: 'CREATE_PERSON',
        reason: reason || undefined,
        title: `Đề xuất thêm: ${proposalPayload.fullName}`,
        payload: proposalPayload as unknown as Record<string, unknown>,
      });
    },
    onSuccess: () => {
      if (isAdmin) {
        toast.success(isEditing ? 'Đã cập nhật thành viên' : 'Đã thêm thành viên vào cây gia phả');
      } else {
        toast.success(
          'Đã gửi đề xuất! Thay đổi sẽ được cập nhật vào cây sau khi Quản trị viên phê duyệt.',
        );
      }
      onOpenChange(false);
      onSaved();
    },
  });

  const onSubmit = (values: PersonFormValues) => {
    const payload = buildPayloadFromValues(values);
    if (!isAdmin && isEditing && initial && !selectedFile) {
      const changed = extractChangedPersonFields(payload, initial);
      if (Object.keys(changed).length === 0) {
        toast.info('Chưa có thông tin nào thay đổi so với hồ sơ hiện tại');
        return;
      }
    }
    mutation.mutate({ payload, reason: values.reason });
  };

  const birthError =
    form.formState.errors.birthYear?.message ?? form.formState.errors.birthLunarYear?.message;
  const deathError =
    form.formState.errors.deathYear?.message ?? form.formState.errors.deathLunarYear?.message;

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          <div className="space-y-4">
            <FormField
              name="fullName"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Họ và tên *</FormLabel>
                  <FormControl>
                    <Input {...field} maxLength={160} placeholder="VD: Nguyễn Đức Minh" />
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
            </div>

            {isEditing && hasInitialDeathInfo && !watchedIsDeceased ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300"
              >
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  Khi chuyển sang <strong>Còn sống</strong> và lưu, thông tin ngày mất và nơi mất đã
                  lưu trước đó sẽ bị xóa.
                </span>
              </div>
            ) : null}

            <ImageUploadField
              label="Ảnh chân dung"
              id="person-avatar-file"
              disabled={mutation.isPending}
              onClearExisting={() => setRemovedExistingAvatar(true)}
              existingUrl={removedExistingAvatar ? null : (initial?.avatar ?? null)}
              onFileChange={(file) => {
                setSelectedFile(file);
                if (file) setRemovedExistingAvatar(false);
              }}
              renderPreview={(preview) => (
                <PersonAvatar
                  size="lg"
                  avatar={preview}
                  gender={watchedGender}
                  isDeceased={watchedIsDeceased}
                  name={watchedFullName.trim() || initial?.fullName || 'Thành viên'}
                />
              )}
            />

            <fieldset className="space-y-3 rounded-lg border px-3.5 pt-2 pb-3.5">
              <legend className="px-1 text-xs font-semibold">Ngày sinh</legend>
              <div className="space-y-1.5">
                <span className="text-muted-foreground flex items-center gap-1 text-xs font-medium">
                  <Sun className="size-3.5 text-amber-500" />
                  Dương lịch (bỏ trống phần chưa rõ)
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <FormField
                    name="birthDay"
                    control={form.control}
                    render={({ field }) => (
                      <div className="space-y-1">
                        <span className="text-muted-foreground text-[11px]">Ngày</span>
                        <Input
                          {...field}
                          inputMode="numeric"
                          placeholder="VD: 15"
                          aria-label="Ngày sinh dương lịch"
                        />
                      </div>
                    )}
                  />
                  <FormField
                    name="birthMonth"
                    control={form.control}
                    render={({ field }) => (
                      <div className="space-y-1">
                        <span className="text-muted-foreground text-[11px]">Tháng</span>
                        <Input
                          {...field}
                          inputMode="numeric"
                          placeholder="VD: 8"
                          aria-label="Tháng sinh dương lịch"
                        />
                      </div>
                    )}
                  />
                  <FormField
                    name="birthYear"
                    control={form.control}
                    render={({ field }) => (
                      <div className="space-y-1">
                        <span className="text-muted-foreground text-[11px]">Năm</span>
                        <Input
                          {...field}
                          inputMode="numeric"
                          placeholder="VD: 1965"
                          aria-label="Năm sinh dương lịch"
                        />
                      </div>
                    )}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLunarBirth((prev) => !prev)}
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs font-medium transition-colors"
              >
                {showLunarBirth ? (
                  <ChevronDown className="size-3.5" />
                ) : (
                  <ChevronRight className="size-3.5" />
                )}
                <Moon className="size-3.5 text-indigo-400" />
                {showLunarBirth ? 'Ẩn ngày sinh âm lịch' : 'Thêm ngày sinh âm lịch (nếu có)'}
              </button>
              {showLunarBirth ? (
                <div className="grid grid-cols-3 gap-2">
                  <FormField
                    name="birthLunarDay"
                    control={form.control}
                    render={({ field }) => (
                      <div className="space-y-1">
                        <span className="text-muted-foreground text-[11px]">Ngày (ÂL)</span>
                        <Input
                          {...field}
                          placeholder="1–30"
                          inputMode="numeric"
                          aria-label="Ngày sinh âm lịch"
                        />
                      </div>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="birthLunarMonth"
                    render={({ field }) => (
                      <div className="space-y-1">
                        <span className="text-muted-foreground text-[11px]">Tháng (ÂL)</span>
                        <Input
                          {...field}
                          placeholder="1–12"
                          inputMode="numeric"
                          aria-label="Tháng sinh âm lịch"
                        />
                      </div>
                    )}
                  />
                  <FormField
                    name="birthLunarYear"
                    control={form.control}
                    render={({ field }) => (
                      <div className="space-y-1">
                        <span className="text-muted-foreground text-[11px]">Năm (ÂL)</span>
                        <Input
                          {...field}
                          inputMode="numeric"
                          placeholder="VD: 1965"
                          aria-label="Năm sinh âm lịch"
                        />
                      </div>
                    )}
                  />
                </div>
              ) : null}
              {birthError ? (
                <p role="alert" className="text-destructive text-xs">
                  {birthError}
                </p>
              ) : null}
            </fieldset>

            {watchedIsDeceased ? (
              <fieldset className="space-y-3 rounded-lg border px-3.5 pt-2 pb-3.5">
                <legend className="px-1 text-xs font-semibold">Ngày mất</legend>
                <div className="space-y-1.5">
                  <span className="text-muted-foreground flex items-center gap-1 text-xs font-medium">
                    <Sun className="size-3.5 text-amber-500" />
                    Dương lịch (bỏ trống phần chưa rõ)
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <FormField
                      name="deathDay"
                      control={form.control}
                      render={({ field }) => (
                        <div className="space-y-1">
                          <span className="text-muted-foreground text-[11px]">Ngày</span>
                          <Input
                            {...field}
                            inputMode="numeric"
                            placeholder="VD: 12"
                            aria-label="Ngày mất dương lịch"
                          />
                        </div>
                      )}
                    />
                    <FormField
                      name="deathMonth"
                      control={form.control}
                      render={({ field }) => (
                        <div className="space-y-1">
                          <span className="text-muted-foreground text-[11px]">Tháng</span>
                          <Input
                            {...field}
                            inputMode="numeric"
                            placeholder="VD: 4"
                            aria-label="Tháng mất dương lịch"
                          />
                        </div>
                      )}
                    />
                    <FormField
                      name="deathYear"
                      control={form.control}
                      render={({ field }) => (
                        <div className="space-y-1">
                          <span className="text-muted-foreground text-[11px]">Năm</span>
                          <Input
                            {...field}
                            inputMode="numeric"
                            placeholder="VD: 2020"
                            aria-label="Năm mất dương lịch"
                          />
                        </div>
                      )}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLunarDeath((prev) => !prev)}
                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs font-medium transition-colors"
                >
                  {showLunarDeath ? (
                    <ChevronDown className="size-3.5" />
                  ) : (
                    <ChevronRight className="size-3.5" />
                  )}
                  <Moon className="size-3.5 text-indigo-400" />
                  {showLunarDeath ? 'Ẩn ngày mất âm lịch' : 'Thêm ngày mất âm lịch / ngày giỗ'}
                </button>
                {showLunarDeath ? (
                  <div className="grid grid-cols-3 gap-2">
                    <FormField
                      name="deathLunarDay"
                      control={form.control}
                      render={({ field }) => (
                        <div className="space-y-1">
                          <span className="text-muted-foreground text-[11px]">Ngày (ÂL)</span>
                          <Input
                            {...field}
                            placeholder="1–30"
                            inputMode="numeric"
                            aria-label="Ngày mất âm lịch"
                          />
                        </div>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="deathLunarMonth"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <span className="text-muted-foreground text-[11px]">Tháng (ÂL)</span>
                          <Input
                            {...field}
                            placeholder="1–12"
                            inputMode="numeric"
                            aria-label="Tháng mất âm lịch"
                          />
                        </div>
                      )}
                    />
                    <FormField
                      name="deathLunarYear"
                      control={form.control}
                      render={({ field }) => (
                        <div className="space-y-1">
                          <span className="text-muted-foreground text-[11px]">Năm (ÂL)</span>
                          <Input
                            {...field}
                            inputMode="numeric"
                            placeholder="VD: 2020"
                            aria-label="Năm mất âm lịch"
                          />
                        </div>
                      )}
                    />
                  </div>
                ) : null}
                {deathError ? (
                  <p role="alert" className="text-destructive text-xs">
                    {deathError}
                  </p>
                ) : null}
              </fieldset>
            ) : null}

            <div className="grid gap-4">
              <FormField
                name="birthPlace"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nơi sinh</FormLabel>
                    <FormControl>
                      <Input {...field} maxLength={200} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {watchedIsDeceased ? (
                <FormField
                  name="deathPlace"
                  control={form.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nơi mất</FormLabel>
                      <FormControl>
                        <Input {...field} maxLength={200} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}
            </div>

            <FormField
              name="biography"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tiểu sử</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={3} maxLength={5000} />
                  </FormControl>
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
                    <Textarea {...field} rows={2} maxLength={2000} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {!isAdmin ? (
              <FormField
                name="reason"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Lý do</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={2}
                        maxLength={1000}
                        placeholder="Giải thích nguồn thông tin để quản trị viên dễ kiểm tra..."
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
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
            {mutation.isPending ? 'Đang gửi...' : isAdmin ? 'Lưu thành viên' : 'Gửi đề xuất'}
          </Button>
        </SheetFooter>
      </form>
    </Form>
  );
}

export function PersonFormSheet({
  open,
  initial,
  isAdmin,
  onSaved,
  genealogyId,
  onOpenChange,
}: PersonFormSheetProps) {
  const { spacerHeight, spacerClassName, scrollContainerRef } = useKeyboardScrollPadding(open);

  const isEditing = Boolean(initial);
  const formKey = `${open ? 'open' : 'closed'}-${initial?.id ?? 'new'}-${initial?.version ?? 0}`;

  const title = isAdmin
    ? isEditing
      ? 'Chỉnh sửa thành viên'
      : 'Thêm thành viên mới'
    : isEditing
      ? 'Đề xuất chỉnh sửa thành viên'
      : 'Đề xuất thêm thành viên mới';

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
          <SheetTitle className="text-base">{title}</SheetTitle>
          <SheetDescription className="text-xs sm:text-sm">
            {isAdmin
              ? 'Hỗ trợ nhập ngày tháng không đầy đủ (chỉ cần năm sinh nếu không rõ ngày/tháng).'
              : 'Đề xuất sẽ được lưu ở trạng thái chờ duyệt và không thay đổi cây gia phả chính thức cho đến khi được phê duyệt.'}
          </SheetDescription>
        </SheetHeader>

        {open ? (
          <PersonFormBody
            key={formKey}
            initial={initial}
            isAdmin={isAdmin}
            onSaved={onSaved}
            genealogyId={genealogyId}
            onOpenChange={onOpenChange}
            spacerHeight={spacerHeight}
            spacerClassName={spacerClassName}
            scrollContainerRef={scrollContainerRef}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
