'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { cn } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogTitle,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogTrigger,
  AlertDialogDescription,
} from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

export const SELECT_CLASS_NAME =
  'border-input bg-background text-foreground focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 h-9 w-full rounded-md border px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50';

interface FormFieldProps {
  hint?: string;
  label: string;
  htmlFor?: string;
  className?: string;
  required?: boolean;
  children: React.ReactNode;
}

export function FormField({ hint, label, htmlFor, children, required, className }: FormFieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={htmlFor} className="text-foreground text-sm font-medium">
        {label}
        {required && <span className="text-destructive ml-0.5">*</span>}
      </Label>
      {children}
      {hint && <p className="text-muted-foreground text-xs leading-relaxed">{hint}</p>}
    </div>
  );
}

interface PaginationBarProps {
  page: number;
  total: number;
  itemLabel?: string;
  totalPages: number;
  isLoading?: boolean;
  onPageChange: (nextPage: number) => void;
}

export function PaginationBar({
  page,
  total,
  isLoading,
  totalPages,
  onPageChange,
  itemLabel = 'mục',
}: PaginationBarProps) {
  if (total <= 0 && totalPages <= 1) return null;
  const safeTotalPages = Math.max(1, totalPages);

  return (
    <div className="bg-card border-border/80 flex flex-col items-center justify-between gap-2.5 rounded-xl border px-4 py-2.5 sm:flex-row">
      <p className="text-muted-foreground text-xs sm:text-sm">
        Trang <strong className="text-foreground">{page}</strong> /{' '}
        <strong className="text-foreground">{safeTotalPages}</strong>
        {' • '}Tổng số <strong className="text-foreground">{total}</strong> {itemLabel}
      </p>
      {safeTotalPages > 1 && (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            type="button"
            variant="outline"
            disabled={page <= 1 || isLoading}
            onClick={() => onPageChange(Math.max(1, page - 1))}
          >
            <ChevronLeft className="size-3.5" />
            Trang trước
          </Button>
          <Button
            size="sm"
            type="button"
            variant="outline"
            disabled={page >= safeTotalPages || isLoading}
            onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          >
            Trang sau
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}

interface ConfirmActionButtonProps {
  label: string;
  title: string;
  className?: string;
  disabled?: boolean;
  description: string;
  confirmLabel?: string;
  icon?: React.ReactNode;
  onConfirm: () => void | Promise<void>;
  variant?: 'ghost' | 'outline' | 'destructive';
}

export function ConfirmActionButton({
  icon,
  label,
  title,
  disabled,
  className,
  onConfirm,
  description,
  variant = 'outline',
  confirmLabel = 'Đồng ý thực hiện',
}: ConfirmActionButtonProps) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          size="sm"
          type="button"
          variant={variant}
          disabled={disabled}
          className={cn(
            variant !== 'destructive' &&
              'text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive',
            className,
          )}
        >
          {icon}
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-base font-semibold">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-sm leading-relaxed">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Hủy bỏ</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => void onConfirm()}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
