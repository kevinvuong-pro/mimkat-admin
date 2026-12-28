'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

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
import { Textarea } from '@/components/ui/textarea';
import { addGenealogyPerson } from '@/services/giapha';
import type { Gender, LivingStatus } from '@/types/giapha';
import { toFriendlyVietnameseError } from '@/lib/giapha/vn-labels';
import { FormField, SELECT_CLASS_NAME } from '@/components/giapha/giapha-shared';

interface AddMemberSheetProps {
  open: boolean;
  genealogyId: string;
  onAdded?: (personId: string) => void;
  onOpenChange: (open: boolean) => void;
}

function getApiErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const e = err as { status?: number; statusCode?: number; response?: { status?: number } };
  return e.statusCode ?? e.status ?? e.response?.status;
}

export function AddMemberSheet({ open, onAdded, genealogyId, onOpenChange }: AddMemberSheetProps) {
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState('');
  const [hometown, setHometown] = useState('');
  const [biography, setBiography] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [occupation, setOccupation] = useState('');
  const [gender, setGender] = useState<Gender>('MALE');
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [livingStatus, setLivingStatus] = useState<LivingStatus>('ALIVE');
  const [duplicateWarning, setDuplicateWarning] = useState<null | string>(null);

  const isAlive = livingStatus === 'ALIVE';

  const resetForm = () => {
    setFullName('');
    setGender('MALE');
    setLivingStatus('ALIVE');
    setBirthYear('');
    setDeathYear('');
    setHometown('');
    setOccupation('');
    setBiography('');
    setDuplicateWarning(null);
    setAllowDuplicate(false);
  };

  const addMutation = useMutation({
    onError: (err: unknown) => {
      const status = getApiErrorStatus(err);
      const msg = toFriendlyVietnameseError(err, 'Không thể thêm thành viên vào sổ gia phả.');
      if (status === 409) {
        setDuplicateWarning(msg);
      } else {
        toast.error(msg);
      }
    },
    mutationFn: () =>
      addGenealogyPerson(genealogyId, {
        gender,
        livingStatus,
        allowDuplicate,
        fullName: fullName.trim(),
        positionType: 'STANDALONE',
        hometown: hometown.trim() || undefined,
        biography: biography.trim() || undefined,
        occupation: occupation.trim() || undefined,
        birthYear: birthYear ? Number(birthYear) : undefined,
        deathYear: !isAlive && deathYear ? Number(deathYear) : undefined,
      }),
    onSuccess: (created) => {
      toast.success('Đã thêm thành viên mới vào sổ gia phả');
      void queryClient.invalidateQueries({ queryKey: ['genealogy', genealogyId] });
      void queryClient.invalidateQueries({ queryKey: ['genealogy-persons', genealogyId] });
      void queryClient.invalidateQueries({ queryKey: ['tree', genealogyId] });
      resetForm();
      onOpenChange(false);
      onAdded?.(created.id);
    },
  });

  const canSubmit = Boolean(fullName.trim()) && !addMutation.isPending;

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);
        if (!nextOpen) {
          setDuplicateWarning(null);
          setAllowDuplicate(false);
        }
      }}
    >
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="border-b px-5 py-4 pr-10">
          <SheetTitle className="text-base font-semibold">Thêm thành viên mới</SheetTitle>
          <SheetDescription className="text-xs sm:text-sm">
            Tạo hồ sơ thành viên mới trong sổ gia phả. Sau đó nhấn vào thành viên trên cây để nối
            cha/mẹ, con cái hoặc thêm vợ/chồng.
          </SheetDescription>
        </SheetHeader>

        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            if (!canSubmit) return;
            addMutation.mutate();
          }}
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <FormField required label="Họ và tên" htmlFor="am-fullname" className="sm:col-span-2">
                <Input
                  required
                  id="am-fullname"
                  value={fullName}
                  placeholder="Ví dụ: Nguyễn Văn An"
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (duplicateWarning) {
                      setAllowDuplicate(false);
                      setDuplicateWarning(null);
                    }
                  }}
                />
              </FormField>

              <FormField label="Giới tính" htmlFor="am-gender">
                <select
                  id="am-gender"
                  value={gender}
                  className={SELECT_CLASS_NAME}
                  onChange={(e) => setGender(e.target.value as Gender)}
                >
                  <option value="MALE">Nam</option>
                  <option value="FEMALE">Nữ</option>
                </select>
              </FormField>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <FormField label="Tình trạng" htmlFor="am-living">
                <select
                  id="am-living"
                  value={livingStatus}
                  className={SELECT_CLASS_NAME}
                  onChange={(e) => {
                    const next = e.target.value as LivingStatus;
                    setLivingStatus(next);
                    if (next === 'ALIVE') setDeathYear('');
                  }}
                >
                  <option value="ALIVE">Còn sống</option>
                  <option value="DECEASED">Đã mất</option>
                  <option value="UNKNOWN">Chưa rõ</option>
                </select>
              </FormField>
              <FormField label="Năm sinh" htmlFor="am-byear">
                <Input
                  id="am-byear"
                  type="number"
                  value={birthYear}
                  placeholder="Ví dụ: 1965"
                  onChange={(e) => {
                    setBirthYear(e.target.value);
                    if (duplicateWarning) {
                      setAllowDuplicate(false);
                      setDuplicateWarning(null);
                    }
                  }}
                />
              </FormField>
              <FormField label="Năm mất" htmlFor="am-dyear">
                <Input
                  id="am-dyear"
                  type="number"
                  value={deathYear}
                  disabled={isAlive}
                  onChange={(e) => setDeathYear(e.target.value)}
                  placeholder={isAlive ? 'Đang còn sống' : 'Ví dụ: 2020'}
                />
              </FormField>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Quê quán" htmlFor="am-hometown">
                <Input
                  id="am-hometown"
                  value={hometown}
                  placeholder="Ví dụ: Nam Trực, Nam Định"
                  onChange={(e) => setHometown(e.target.value)}
                />
              </FormField>
              <FormField htmlFor="am-occ" label="Nghề nghiệp">
                <Input
                  id="am-occ"
                  value={occupation}
                  placeholder="Ví dụ: Giáo viên, Bác sĩ..."
                  onChange={(e) => setOccupation(e.target.value)}
                />
              </FormField>
            </div>

            <FormField htmlFor="am-bio" label="Tiểu sử">
              <Textarea
                rows={3}
                id="am-bio"
                value={biography}
                placeholder="Thông tin bổ sung nếu có..."
                onChange={(e) => setBiography(e.target.value)}
              />
            </FormField>

            {duplicateWarning && (
              <div className="space-y-2 rounded-xl border border-amber-500/45 bg-amber-500/10 p-3.5 text-sm">
                <div className="flex items-start gap-2 font-medium text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                  <span>{duplicateWarning}</span>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={allowDuplicate}
                    className="accent-primary size-4"
                    onChange={(e) => setAllowDuplicate(e.target.checked)}
                  />
                  Tôi xác nhận đây là người khác trùng tên và vẫn muốn thêm vào sổ gia phả.
                </label>
              </div>
            )}
          </div>

          <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy bỏ
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {addMutation.isPending ? 'Đang lưu...' : 'Lưu thành viên'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
