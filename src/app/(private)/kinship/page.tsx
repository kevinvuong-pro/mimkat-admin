'use client';

import { toast } from 'sonner';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Scale, Repeat, AlertTriangle, ArrowLeftRight } from 'lucide-react';

import {
  getSeniorityLabel,
  getLineageSideLabel,
  getVerificationLabel,
  toFriendlyVietnameseError,
} from '@/lib/giapha/vn-labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import type { RegionCode, KinshipResolutionResult } from '@/types/giapha';
import { FormField, SELECT_CLASS_NAME } from '@/components/giapha/giapha-shared';
import { listPersons, resolveKinship, listGenealogies } from '@/services/giapha';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

function KinshipLookupContent() {
  const searchParams = useSearchParams();

  const [includeCross, setIncludeCross] = useState(true);
  const [regionCode, setRegionCode] = useState<RegionCode>('vi-north');
  const [result, setResult] = useState<null | KinshipResolutionResult>(null);
  const [personAId, setPersonAId] = useState(searchParams.get('personAId') ?? '');
  const [personBId, setPersonBId] = useState(searchParams.get('personBId') ?? '');
  const [genealogyId, setGenealogyId] = useState(searchParams.get('genealogyId') ?? '');

  const { data: genealogiesData } = useQuery({
    queryKey: ['genealogies', 'kinship-select'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });
  const { data: personsData, isLoading: loadingPersons } = useQuery({
    queryKey: ['persons', 'kinship-select'],
    queryFn: () => listPersons({ limit: 100 }),
  });

  const resolveMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể tra cứu vai vế giữa hai cá nhân.')),
    mutationFn: (pair?: { a: string; b: string }) =>
      resolveKinship({
        regionCode,
        personAId: pair?.a ?? personAId,
        personBId: pair?.b ?? personBId,
        includeCrossGenealogy: includeCross,
        genealogyId: genealogyId || undefined,
      }),
    onSuccess: (res) => setResult(res),
  });

  const handleSwap = () => {
    const nextA = personBId;
    const nextB = personAId;
    setPersonAId(nextA);
    setPersonBId(nextB);
    if (nextA && nextB) {
      resolveMutation.mutate({ a: nextA, b: nextB });
    }
  };

  const persons = personsData?.items ?? [];
  const genealogies = genealogiesData?.items ?? [];
  const personNameById = new Map(persons.map((p) => [p.id, p.fullName]));

  const nameA = personNameById.get(result?.personAId ?? personAId) ?? 'Người A';
  const nameB = personNameById.get(result?.personBId ?? personBId) ?? 'Người B';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<Scale className="size-5" />}
        title="Tra cứu vai vế & Cách xưng hô trong họ"
        description="Chọn hai người bất kỳ để biết chính xác quan hệ họ hàng, vai trên – vai dưới và cách xưng hô hai chiều theo đúng thứ tự thế hệ, nhánh nội – ngoại và thứ tự sinh."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Chọn hai người cần tra cứu cách xưng hô</CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            {loadingPersons
              ? 'Đang mở danh sách thành viên...'
              : 'Mẹo: Bạn có thể chọn bản thân ở ô “Người thứ hai (B)” để xem ngay mình cần gọi người kia là gì.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3.5 sm:grid-cols-[1fr_auto_1fr]">
          <FormField required htmlFor="kin-a" label="Người thứ nhất (A)">
            <select
              id="kin-a"
              value={personAId}
              className={SELECT_CLASS_NAME}
              onChange={(e) => setPersonAId(e.target.value)}
            >
              <option value="">-- Chọn người thứ nhất (A) --</option>
              {persons.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} {p.birthYear ? `(Sinh ${p.birthYear})` : ''}
                </option>
              ))}
            </select>
          </FormField>

          <Button
            size="icon"
            type="button"
            variant="outline"
            onClick={handleSwap}
            title="Đổi chiều hai người"
            aria-label="Đổi chiều hai người"
            disabled={!personAId && !personBId}
            className="justify-self-center sm:self-end"
          >
            <Repeat className="size-4" />
          </Button>

          <FormField required htmlFor="kin-b" label="Người thứ hai / Bản thân (B)">
            <select
              id="kin-b"
              value={personBId}
              className={SELECT_CLASS_NAME}
              onChange={(e) => setPersonBId(e.target.value)}
            >
              <option value="">-- Chọn người thứ hai (B) --</option>
              {persons.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} {p.birthYear ? `(Sinh ${p.birthYear})` : ''}
                </option>
              ))}
            </select>
          </FormField>

          <FormField htmlFor="kin-gen" label="Phạm vi sổ gia phả ưu tiên">
            <select
              id="kin-gen"
              value={genealogyId}
              className={SELECT_CLASS_NAME}
              onChange={(e) => setGenealogyId(e.target.value)}
            >
              <option value="">Tất cả các sổ gia phả bạn được quyền xem</option>
              {genealogies.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            htmlFor="kin-region"
            className="sm:col-start-3"
            label="Tập quán xưng hô phổ thông"
          >
            <select
              id="kin-region"
              value={regionCode}
              className={SELECT_CLASS_NAME}
              onChange={(e) => setRegionCode(e.target.value as RegionCode)}
            >
              <option value="vi-north">Phổ thông Bắc Bộ</option>
              <option value="vi-central">Phổ thông Trung Bộ</option>
              <option value="vi-south">Phổ thông Nam Bộ</option>
            </select>
          </FormField>

          <div className="sm:col-span-3">
            <label className="text-foreground flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={includeCross}
                className="accent-primary size-4 rounded"
                onChange={(e) => setIncludeCross(e.target.checked)}
              />
              Tra cứu kết nối qua cả gia phả bên nội, bên ngoại và thông gia trong phạm vi được cấp
              quyền
            </label>
          </div>

          <div className="flex flex-wrap gap-2 pt-1 sm:col-span-3">
            <Button
              type="button"
              onClick={() => resolveMutation.mutate(undefined)}
              disabled={!personAId || !personBId || resolveMutation.isPending}
            >
              <ArrowLeftRight className="size-4" />
              {resolveMutation.isPending ? 'Đang tính vai vế...' : 'Tra cứu vai vế & xưng hô'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {result && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="border-t-primary border-t-4">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">Kết quả vai vế & Cách xưng hô hai chiều</CardTitle>
                <Badge variant={result.confidence === 'CONFLICTED' ? 'destructive' : 'secondary'}>
                  {getVerificationLabel(result.confidence)}
                </Badge>
              </div>
              <CardDescription className="text-xs sm:text-sm">
                Áp dụng quy tắc: {result.ruleSource}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <div className="border-primary/30 bg-primary/8 space-y-1 rounded-xl border p-3.5">
                <div className="text-muted-foreground text-xs font-medium">
                  Cách <strong className="text-foreground">{nameB}</strong> gọi{' '}
                  <strong className="text-foreground">{nameA}</strong>:
                </div>
                <div className="text-primary text-lg font-bold capitalize">{result.bCallsA}</div>
                <p className="text-foreground/90 text-sm">
                  {nameA} là <strong>{result.relationAOfB}</strong> của {nameB} • {nameB} xưng là{' '}
                  <strong>“{result.bSelfToA}”</strong>
                </p>
              </div>

              <div className="bg-muted/45 space-y-1 rounded-xl border p-3.5">
                <div className="text-muted-foreground text-xs font-medium">
                  Cách <strong className="text-foreground">{nameA}</strong> gọi{' '}
                  <strong className="text-foreground">{nameB}</strong>:
                </div>
                <div className="text-foreground text-lg font-bold capitalize">{result.aCallsB}</div>
                <p className="text-foreground/90 text-sm">
                  {nameB} là <strong>{result.relationBOfA}</strong> của {nameA} • {nameA} xưng là{' '}
                  <strong>“{result.aSelfToB}”</strong>
                </p>
              </div>

              <div className="bg-card grid gap-2.5 rounded-xl border p-3.5 text-sm sm:grid-cols-2">
                <div>
                  <span className="text-muted-foreground block text-xs">Vai vế của {nameA}</span>
                  <strong>{getSeniorityLabel(result.seniorityA)}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">Vai vế của {nameB}</span>
                  <strong>{getSeniorityLabel(result.seniorityB)}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">Khoảng cách thế hệ</span>
                  <strong>
                    {result.generationDelta === 0
                      ? 'Ngang đời (Cùng thế hệ)'
                      : result.generationDelta > 0
                        ? `${nameA} trên ${nameB} ${result.generationDelta} đời`
                        : `${nameA} dưới ${nameB} ${Math.abs(result.generationDelta)} đời`}
                  </strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">Nhánh quan hệ</span>
                  <strong>{getLineageSideLabel(result.lineageSide)}</strong>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Giải thích phả hệ & Các bậc trung gian nối kết
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Minh bạch từng bước kết nối từ người thứ nhất tới người thứ hai.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              {result.pathText && (
                <div className="bg-muted/40 rounded-xl border p-3 font-medium">
                  {result.pathText}
                </div>
              )}

              {(result.path?.length ?? 0) > 0 && (
                <div className="space-y-1">
                  <div className="text-foreground text-xs font-semibold">
                    Các bước liên hệ gia đình:
                  </div>
                  <ol className="text-muted-foreground list-inside list-decimal space-y-0.5 text-xs sm:text-sm">
                    {result.path!.map((step, idx) => (
                      <li key={idx}>{step.stepLabel}</li>
                    ))}
                  </ol>
                </div>
              )}

              {result.intermediatePersonIds.length > 0 && (
                <div className="bg-muted/25 rounded-lg border p-2.5 text-xs">
                  <span className="text-muted-foreground">Người thân trung gian trên nhánh: </span>
                  <strong className="text-foreground">
                    {result.intermediatePersonIds
                      .map((id) => personNameById.get(id) ?? 'Thành viên dòng họ')
                      .join(' → ')}
                  </strong>
                </div>
              )}

              <p className="text-muted-foreground text-sm leading-relaxed">{result.explanation}</p>

              {result.missingData.length > 0 && (
                <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 p-3 text-xs">
                  <div className="mb-1 flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="size-3.5 shrink-0" />
                    Lưu ý thông tin phả hệ còn thiếu
                  </div>
                  <ul className="list-inside list-disc space-y-0.5">
                    {result.missingData.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.possibleAlternatives.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold">Các khả năng xưng hô có thể xảy ra:</div>
                  {result.possibleAlternatives.map((alt, i) => (
                    <div key={i} className="bg-muted/25 rounded-lg border p-2.5 text-xs">
                      <strong>{alt.relationLabel}</strong> — {nameB} gọi {nameA}:{' '}
                      <strong>{alt.bCallsA}</strong>; {nameA} gọi {nameB}:{' '}
                      <strong>{alt.aCallsB}</strong>
                      <p className="text-muted-foreground mt-0.5">Lý do: {alt.reason}</p>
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

export default function KinshipLookupPage() {
  return (
    <Suspense
      fallback={
        <div className="text-muted-foreground py-10 text-center text-sm">
          Đang mở công cụ tra cứu vai vế...
        </div>
      }
    >
      <KinshipLookupContent />
    </Suspense>
  );
}
