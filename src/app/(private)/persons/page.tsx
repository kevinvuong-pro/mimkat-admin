'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Users } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/state-display';
import { listPersons, createPerson } from '@/services/giapha';
import type { Gender, CalendarType, LivingStatus } from '@/types/giapha';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function PersonsPage() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [fullName, setFullName] = useState('');
  const [hometown, setHometown] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [commonName, setCommonName] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [birthDateText, setBirthDateText] = useState('');
  const [gender, setGender] = useState<Gender>('UNKNOWN');
  const [birthCalendar, setBirthCalendar] = useState<CalendarType>('SOLAR');
  const [livingStatus, setLivingStatus] = useState<LivingStatus>('UNKNOWN');

  const { data, isLoading } = useQuery({
    queryKey: ['persons', search],
    queryFn: () => listPersons({ limit: 50, search: search || undefined }),
  });

  const createMutation = useMutation({
    onError: (err: Error) => toast.error(err.message || 'Không thể tạo hồ sơ'),
    mutationFn: () =>
      createPerson({
        gender,
        livingStatus,
        birthCalendar,
        fullName: fullName.trim(),
        hometown: hometown.trim() || undefined,
        commonName: commonName.trim() || undefined,
        birthDateText: birthDateText.trim() || undefined,
        birthYear: birthYear ? Number(birthYear) : undefined,
      }),
    onSuccess: () => {
      toast.success('Đã tạo hồ sơ cá nhân');
      setShowCreate(false);
      setFullName('');
      setCommonName('');
      setBirthYear('');
      setBirthDateText('');
      setHometown('');
      void queryClient.invalidateQueries({ queryKey: ['persons'] });
    },
  });

  const items = data?.items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Hồ sơ cá nhân (Person)"
        icon={<Users className="size-5" />}
        description="Danh tính cá nhân tách biệt với tài khoản đăng nhập, hỗ trợ ngày sinh/mất Âm–Dương lịch không đầy đủ."
        actions={
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="mr-1.5 size-4" /> Thêm cá nhân
          </Button>
        }
      />

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tạo hồ sơ Person mới</CardTitle>
            <CardDescription>
              Không ép buộc điền đầy đủ ngày tháng năm sinh hoặc quan hệ.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              value={fullName}
              placeholder="Họ và tên *"
              onChange={(e) => setFullName(e.target.value)}
            />
            <Input
              value={commonName}
              placeholder="Tên thường gọi"
              onChange={(e) => setCommonName(e.target.value)}
            />
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as Gender)}
              className="border-input bg-background h-9 rounded-md border px-3 text-sm"
            >
              <option value="UNKNOWN">Giới tính chưa rõ</option>
              <option value="MALE">Nam</option>
              <option value="FEMALE">Nữ</option>
              <option value="OTHER">Khác</option>
            </select>
            <select
              value={livingStatus}
              onChange={(e) => setLivingStatus(e.target.value as LivingStatus)}
              className="border-input bg-background h-9 rounded-md border px-3 text-sm"
            >
              <option value="UNKNOWN">Tình trạng chưa rõ</option>
              <option value="ALIVE">Còn sống</option>
              <option value="DECEASED">Đã mất</option>
            </select>
            <select
              value={birthCalendar}
              onChange={(e) => setBirthCalendar(e.target.value as CalendarType)}
              className="border-input bg-background h-9 rounded-md border px-3 text-sm"
            >
              <option value="SOLAR">Dương lịch</option>
              <option value="LUNAR">Âm lịch</option>
            </select>
            <Input
              type="number"
              value={birthYear}
              placeholder="Năm sinh (vd: 1952)"
              onChange={(e) => setBirthYear(e.target.value)}
            />
            <Input
              value={birthDateText}
              placeholder="Ghi chú ngày sinh (vd: khoảng 1950)"
              onChange={(e) => setBirthDateText(e.target.value)}
            />
            <Input
              value={hometown}
              placeholder="Quê quán"
              onChange={(e) => setHometown(e.target.value)}
            />
            <Button
              className="sm:col-span-2 lg:col-span-1"
              onClick={() => createMutation.mutate()}
              disabled={!fullName.trim() || createMutation.isPending}
            >
              {createMutation.isPending ? 'Đang lưu...' : 'Lưu hồ sơ'}
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="flex max-w-sm">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo họ tên, tên thường gọi..."
        />
      </div>

      {isLoading ? (
        <div className="text-muted-foreground text-sm">Đang tải...</div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState title="Chưa có hồ sơ cá nhân" icon={<Users className="size-5" />} />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <Card key={p.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{p.fullName}</CardTitle>
                  <Badge variant="outline">{p.gender}</Badge>
                </div>
                <CardDescription>
                  {[
                    p.birthYear || p.deathYear
                      ? `${p.birthYear ?? '?'} – ${p.deathYear ?? (p.livingStatus === 'ALIVE' ? 'nay' : '?')}`
                      : p.birthDateText,
                    p.hometown,
                  ]
                    .filter(Boolean)
                    .join(' • ') || 'Chưa rõ năm sinh'}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-center gap-2 text-xs">
                <Badge variant="secondary">{p.livingStatus}</Badge>
                <Badge variant="outline">{p.verificationStatus}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
