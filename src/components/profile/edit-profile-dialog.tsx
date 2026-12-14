'use client';

import { z } from 'zod';
import { toast } from 'sonner';
import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';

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
import { updateProfile } from '@/services/users';
import { useI18n } from '@/providers/i18n-provider';
import { CurrentUser, UpdateProfileRequest } from '@/types';
import { USERNAME_VALIDATION_REGEX } from '@/lib/validation/password';

interface EditProfileDialogProps {
  open: boolean;
  currentUser: CurrentUser;
  onOpenChange: (open: boolean) => void;
  onProfileUpdated?: (data: UpdateProfileRequest) => void;
  onBeforeProfileRefresh?: (data: UpdateProfileRequest) => void;
}

const phonePattern = /^[0-9+\-\s()]*$/;
const usernamePattern = USERNAME_VALIDATION_REGEX;

export function EditProfileDialog({
  open,
  currentUser,
  onOpenChange,
  onProfileUpdated,
  onBeforeProfileRefresh,
}: EditProfileDialogProps) {
  const { t } = useI18n();

  const queryClient = useQueryClient();

  const { mutate, isPending } = useMutation({
    onError: (err) => toast.error(err.message),
    mutationFn: (data: UpdateProfileRequest) => updateProfile(data),
    onSuccess: async (_, updatedProfile) => {
      onBeforeProfileRefresh?.(updatedProfile);
      await queryClient.invalidateQueries({ queryKey: ['getMe'] });
      onOpenChange(false);
      onProfileUpdated?.(updatedProfile);
      toast.success(t.editProfile.updateSuccess);
    },
  });

  const formSchema = z.object({
    fullName: z.string().max(100),
    phoneNumber: z
      .string()
      .refine(
        (value) => !value || (value.length >= 10 && value.length <= 20 && phonePattern.test(value)),
        { message: t.editProfile.phoneNumberPattern },
      ),
    username: z
      .string()
      .refine(
        (value) =>
          !value || (value.length >= 3 && value.length <= 20 && usernamePattern.test(value)),
        { message: t.editProfile.usernamePattern },
      ),
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      fullName: currentUser.fullName ?? '',
      username: currentUser.username ?? '',
      phoneNumber: currentUser.phoneNumber ?? '',
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      fullName: currentUser.fullName ?? '',
      username: currentUser.username ?? '',
      phoneNumber: currentUser.phoneNumber ?? '',
    });
  }, [open, currentUser.fullName, currentUser.username, currentUser.phoneNumber, form]);

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const updateData: UpdateProfileRequest = {};

    if (values.fullName !== (currentUser.fullName ?? '')) {
      updateData.fullName = values.fullName;
    }

    if (values.username !== (currentUser.username ?? '')) {
      updateData.username = values.username;
    }

    if (values.phoneNumber !== (currentUser.phoneNumber ?? '')) {
      updateData.phoneNumber = values.phoneNumber;
    }

    if (Object.keys(updateData).length === 0) {
      toast.info(t.editProfile.noChanges);
      return;
    }

    mutate(updateData);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isPending) return;
        onOpenChange(nextOpen);
      }}
    >
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
          <SheetTitle className="text-base">{t.editProfile.title}</SheetTitle>
          <SheetDescription className="text-xs sm:text-sm">
            {t.editProfile.description}
          </SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
              <FormField
                name="fullName"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.editProfile.fullName}</FormLabel>
                    <FormControl>
                      <Input {...field} autoComplete="name" placeholder={t.editProfile.fullName} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                name="username"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.editProfile.username}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        autoCorrect="off"
                        spellCheck={false}
                        autoCapitalize="none"
                        autoComplete="username"
                        placeholder={t.editProfile.username}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                name="phoneNumber"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.editProfile.phoneNumber}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder={t.editProfile.phoneNumber}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => onOpenChange(false)}
              >
                {t.editProfile.cancel}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="size-4 animate-spin" />}
                {t.editProfile.submit}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
