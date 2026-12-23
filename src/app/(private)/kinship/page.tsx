'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Scale, AlertTriangle, ArrowLeftRight } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import type { RegionCode, KinshipResolutionResult } from '@/types/giapha';
import { listPersons, resolveKinship, listGenealogies } from '@/services/giapha';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function KinshipLookupPage() {
  const [personAId, setPersonAId] = useState('');
  const [personBId, setPersonBId] = useState('');
  const [genealogyId, setGenealogyId] = useState('');
  const [includeCross, setIncludeCross] = useState(true);
  const [regionCode, setRegionCode] = useState<RegionCode>('vi-north');
  const [result, setResult] = useState<null | KinshipResolutionResult>(null);

  const { data: personsData } = useQuery({
    queryKey: ['persons', 'kinship-select'],
    queryFn: () => listPersons({ limit: 100 }),
  });
  const { data: genealogiesData } = useQuery({
    queryKey: ['genealogies', 'kinship-select'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });

  const resolveMutation = useMutation({
    onError: (err: Error) => toast.error(err.message || 'Không thể tra cứu vai vế'),
    mutationFn: () =>
      resolveKinship({
        personAId,
        personBId,
        regionCode,
        includeCrossGenealogy: includeCross,
        genealogyId: genealogyId || undefined,
      }),
    onSuccess: (res) => setResult(res),
  });

  const persons = personsData?.items ?? [];
  const genealogies = genealogiesData?.items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<Scale className="size-5" />}
        title="Tra cứu vai vế & cách xưng hô"
        description="Phân tích hai chiều dựa trên huyết thống, thế hệ, nhánh nội/ngoại, thứ tự sinh và quy tắc vùng miền. Chỉ sử dụng dữ liệu bạn có quyền truy cập."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Chọn hai cá nhân cần đối chiếu</CardTitle>
          <CardDescription>
            Hệ thống sẽ tính cách B gọi A, A gọi B, đường dẫn quan hệ và mức độ tin cậy.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <select
            value={personAId}
            onChange={(e) => setPersonAId(e.target.value)}
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
          >
            <option value="">Chọn người A...</option>
            {persons.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} {p.birthYear ? `(${p.birthYear})` : ''}
              </option>
            ))}
          </select>

          <select
            value={personBId}
            onChange={(e) => setPersonBId(e.target.value)}
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
          >
            <option value="">Chọn người B (mốc)...</option>
            {persons.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} {p.birthYear ? `(${p.birthYear})` : ''}
              </option>
            ))}
          </select>

          <select
            value={genealogyId}
            onChange={(e) => setGenealogyId(e.target.value)}
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
          >
            <option value="">Tất cả gia phả được phép</option>
            {genealogies.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          <select
            value={regionCode}
            onChange={(e) => setRegionCode(e.target.value as RegionCode)}
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
          >
            <option value="vi-north">Phổ thông Bắc Bộ</option>
            <option value="vi-central">Phổ thông Trung Bộ</option>
            <option value="vi-south">Phổ thông Nam Bộ</option>
          </select>

          <Button
            onClick={() => resolveMutation.mutate()}
            disabled={!personAId || !personBId || resolveMutation.isPending}
          >
            <ArrowLeftRight className="mr-1.5 size-4" />
            {resolveMutation.isPending ? 'Đang phân tích...' : 'Tra cứu'}
          </Button>

          <label className="text-muted-foreground flex items-center gap-2 text-xs md:col-span-2">
            <input
              type="checkbox"
              checked={includeCross}
              onChange={(e) => setIncludeCross(e.target.checked)}
            />
            Kết hợp liên gia phả (bên nội, bên ngoại, thông gia được cấp quyền)
          </label>
        </CardContent>
      </Card>

      {result && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">Kết quả xưng hô hai chiều</CardTitle>
                <Badge>{result.confidence}</Badge>
              </div>
              <CardDescription>Quy tắc áp dụng: {result.ruleSource}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <div className="bg-primary/5 rounded-lg border p-3">
                <div className="text-muted-foreground text-xs">B gọi A là</div>
                <div className="text-lg font-semibold">
                  {result.bCallsA}{' '}
                  <span className="text-muted-foreground text-sm font-normal">
                    ({result.relationAOfB}, xưng {result.bSelfToA})
                  </span>
                </div>
              </div>
              <div className="bg-muted/40 rounded-lg border p-3">
                <div className="text-muted-foreground text-xs">A gọi B là</div>
                <div className="text-lg font-semibold">
                  {result.aCallsB}{' '}
                  <span className="text-muted-foreground text-sm font-normal">
                    ({result.relationBOfA}, xưng {result.aSelfToB})
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant="outline">
                  Chênh lệch đời:{' '}
                  {result.generationDelta > 0
                    ? `+${result.generationDelta}`
                    : result.generationDelta}
                </Badge>
                <Badge variant="outline">Nhánh: {result.lineageSide}</Badge>
                <Badge variant="outline">Vai vế A: {result.seniorityA}</Badge>
                {result.isCrossGenealogy && <Badge variant="secondary">Liên gia phả</Badge>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Đường dẫn & Giải thích căn cứ</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              {result.pathText && (
                <div className="rounded-lg border p-3 font-medium">{result.pathText}</div>
              )}
              <p className="text-muted-foreground leading-relaxed">{result.explanation}</p>

              {result.missingData.length > 0 && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
                  <div className="mb-1 flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="size-3.5" /> Dữ liệu còn thiếu / chưa chắc chắn
                  </div>
                  <ul className="list-inside list-disc space-y-0.5">
                    {result.missingData.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.possibleAlternatives.length > 0 && (
                <div className="space-y-1.5 text-xs">
                  <div className="font-semibold">Các khả năng khác:</div>
                  {result.possibleAlternatives.map((alt, i) => (
                    <div key={i} className="rounded border p-2">
                      <strong>{alt.relationLabel}</strong> — B gọi A: {alt.bCallsA}, A gọi B:{' '}
                      {alt.aCallsB} ({alt.reason})
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
