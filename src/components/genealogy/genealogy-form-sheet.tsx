'use client';

import { z } from 'zod';
import { toast } from 'sonner';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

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
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { GenealogyMonogram } from './person-avatar';
import { Textarea } from '@/components/ui/textarea';
import { ImageUploadField } from './image-upload-field';
import { getErrorMessage } from '@/lib/api/error-handler';
import { useKeyboardScrollPadding } from '@/hooks/use-keyboard-scroll-padding';
import { createGenealogy, updateGenealogy, uploadGenealogyAvatar } from '@/services/genealogy';

const genealogyFormSchema = z.object({
  isDiscoverable: z.boolean(),
  description: z.string().trim().max(2000, 'Mô tả giới thiệu tối đa 2000 ký tự'),
  name: z
    .string()
    .trim()
    .min(2, 'Tên gia phả phải có ít nhất 2 ký tự')
    .max(120, 'Tên gia phả tối đa 120 ký tự'),
});

type GenealogyFormValues = z.infer<typeof genealogyFormSchema>;

interface GenealogyFormInitial {
  id: string;
  name: string;
  version: number;
  avatar?: null | string;
  isDiscoverable: boolean;
  description: null | string;
}

interface GenealogyFormSheetProps {
  open: boolean;
  onSaved: () => void;
  initial?: null | GenealogyFormInitial;
  onOpenChange: (open: boolean) => void;
}

function GenealogyFormBody({
  initial,
  onSaved,
  onOpenChange,
  spacerHeight,
  spacerClassName,
  scrollContainerRef,
}: {
  onSaved: () => void;
  spacerHeight: number;
  spacerClassName: string;
  initial?: null | GenealogyFormInitial;
  onOpenChange: (open: boolean) => void;
  scrollContainerRef: (node: null | HTMLDivElement) => void;
}) {
  const form = useForm<GenealogyFormValues>({
    resolver: zodResolver(genealogyFormSchema),
    defaultValues: {
      name: initial?.name ?? '',
      description: initial?.description ?? '',
      isDiscoverable: initial?.isDiscoverable ?? true,
    },
  });

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [removedExistingAvatar, setRemovedExistingAvatar] = useState(false);

  const watchedName = useWatch({ name: 'name', control: form.control }) ?? '';

  const isEditing = Boolean(initial);

  const mutation = useMutation({
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Không thể lưu gia phả'));
    },
    mutationFn: async (values: GenealogyFormValues) => {
      const normalizedDesc = values.description ? values.description : null;

      if (isEditing && initial) {
        const updated = await updateGenealogy(initial.id, {
          name: values.name,
          description: normalizedDesc,
          expectedVersion: initial.version,
          isDiscoverable: values.isDiscoverable,
          ...(removedExistingAvatar && !selectedFile ? { avatar: null } : {}),
        });
        if (selectedFile) {
          await uploadGenealogyAvatar(initial.id, selectedFile);
        }
        return updated;
      }

      const created = await createGenealogy({
        name: values.name,
        description: normalizedDesc,
        isDiscoverable: values.isDiscoverable,
      });
      if (selectedFile) {
        try {
          await uploadGenealogyAvatar(created.id, selectedFile);
        } catch (err) {
          toast.warning(
            getErrorMessage(err, 'Đã tạo gia phả nhưng tải ảnh biểu trưng chưa thành công'),
          );
        }
      }
      return created;
    },
    onSuccess: () => {
      toast.success(isEditing ? 'Đã cập nhật gia phả' : 'Đã tạo gia phả mới');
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
            <FormField
              name="name"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tên gia phả *</FormLabel>
                  <FormControl>
                    <Input {...field} maxLength={120} placeholder="VD: Gia phả họ Nguyễn Đức" />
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
                  <FormLabel>Mô tả giới thiệu</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={4}
                      maxLength={2000}
                      placeholder="Nguồn gốc dòng họ, chi nhánh, lời giới thiệu ngắn..."
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <ImageUploadField
              label="Ảnh biểu trưng"
              id="genealogy-avatar-file"
              disabled={mutation.isPending}
              onClearExisting={() => setRemovedExistingAvatar(true)}
              existingUrl={removedExistingAvatar ? null : (initial?.avatar ?? null)}
              onFileChange={(file) => {
                setSelectedFile(file);
                if (file) setRemovedExistingAvatar(false);
              }}
              renderPreview={(preview) => (
                <GenealogyMonogram
                  avatar={preview}
                  className="size-14 shrink-0 rounded-xl text-base"
                  name={watchedName.trim() || initial?.name || 'Gia phả'}
                />
              )}
            />

            <FormField
              name="isDiscoverable"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border p-3">
                      <input
                        type="checkbox"
                        checked={field.value}
                        className="accent-primary size-4 shrink-0"
                        onChange={(e) => field.onChange(e.target.checked)}
                      />
                      <span className="space-y-0.5">
                        <span className="block text-[13px] leading-snug font-medium">
                          Cho phép tìm thấy trong danh mục khám phá
                        </span>
                        <span className="text-muted-foreground block text-xs">
                          Người ngoài chỉ thấy tên, mô tả giới thiệu.
                        </span>
                      </span>
                    </label>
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
            {mutation.isPending ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Tạo gia phả'}
          </Button>
        </SheetFooter>
      </form>
    </Form>
  );
}

export function GenealogyFormSheet({
  open,
  initial,
  onSaved,
  onOpenChange,
}: GenealogyFormSheetProps) {
  const { spacerHeight, spacerClassName, scrollContainerRef } = useKeyboardScrollPadding(open);

  const isEditing = Boolean(initial);
  const formKey = `${open ? 'open' : 'closed'}-${initial?.id ?? 'new'}-${initial?.version ?? 0}`;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
          <SheetTitle className="text-base">
            {isEditing ? 'Chỉnh sửa gia phả' : 'Tạo gia phả mới'}
          </SheetTitle>
          <SheetDescription className="text-xs sm:text-sm">
            Tất cả dữ liệu nội dung gia phả luôn ở chế độ riêng tư. Chỉ thành viên được duyệt mới có
            thể xem cây gia phả.
          </SheetDescription>
        </SheetHeader>

        {open ? (
          <GenealogyFormBody
            key={formKey}
            initial={initial}
            onSaved={onSaved}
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
