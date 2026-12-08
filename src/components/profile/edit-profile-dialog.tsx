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
  Dialog,
  DialogTitle,
  DialogHeader,
  DialogContent,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { updateProfile } from '@/services/users';
import { useI18n } from '@/providers/i18n-provider';
import { CurrentUser, UpdateProfileRequest } from '@/types';

interface EditProfileDialogProps {
  open: boolean;
  currentUser: CurrentUser;
  onOpenChange: (open: boolean) => void;
  onProfileUpdated?: (data: UpdateProfileRequest) => void;
  onBeforeProfileRefresh?: (data: UpdateProfileRequest) => void;
}

const phonePattern = /^[0-9+\-\s()]*$/;
const usernamePattern = /^[a-zA-Z0-9]([._](?![._])|[a-zA-Z0-9]){1,18}[a-zA-Z0-9]$/;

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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.editProfile.title}</DialogTitle>
          <DialogDescription>{t.editProfile.description}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form className="space-y-1" onSubmit={form.handleSubmit(onSubmit)}>
            <FormField
              name="fullName"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t.editProfile.fullName}</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder={t.editProfile.fullName} />
                  </FormControl>
                  <div className="min-h-[20px]">
                    <FormMessage />
                  </div>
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
                    <Input {...field} placeholder={t.editProfile.username} />
                  </FormControl>
                  <div className="min-h-[20px]">
                    <FormMessage />
                  </div>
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
                    <Input {...field} placeholder={t.editProfile.phoneNumber} />
                  </FormControl>
                  <div className="min-h-[20px]">
                    <FormMessage />
                  </div>
                </FormItem>
              )}
            />
            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                disabled={isPending}
                onClick={() => onOpenChange(false)}
              >
                {t.editProfile.cancel}
              </Button>
              <Button type="submit" className="flex-1" disabled={isPending}>
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t.editProfile.submit}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
