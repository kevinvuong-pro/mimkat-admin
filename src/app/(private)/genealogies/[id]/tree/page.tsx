'use client';

import {
  Info,
  User,
  Heart,
  Scale,
  GitFork,
  Network,
  ArrowLeft,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';

import {
  getGenealogy,
  getTraditionalTree,
  listGenealogyPersons,
  checkMaternalNavigation,
} from '@/services/giapha';
import {
  formatPersonLifespan,
  getVerificationLabel,
  getMarriageStatusLabel,
  toFriendlyVietnameseError,
} from '@/lib/giapha/vn-labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { FormField, SELECT_CLASS_NAME } from '@/components/giapha/giapha-shared';
import type { TraditionalTreeNode, MaternalGenealogyTarget } from '@/types/giapha';
import { groupChildrenByMarriage, resolveMaternalNavigationHref } from '@/lib/giapha/tree-helpers';

function MaternalNavigationButton({
  target,
  sourceGenealogyId,
}: {
  sourceGenealogyId: string;
  target: MaternalGenealogyTarget;
}) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);

  const handleOpen = async () => {
    try {
      setLoading(true);
      const verified = await checkMaternalNavigation(sourceGenealogyId, target.connectorPersonId);
      router.push(`/genealogies/${verified.genealogyId}/tree`);
    } catch (err) {
      toast.error(
        toFriendlyVietnameseError(
          err,
          'Bạn chưa được cấp quyền mở gia phả dòng họ liên quan qua cá nhân này.',
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  if (!resolveMaternalNavigationHref(target)) return null;

  return (
    <Button
      size="sm"
      type="button"
      disabled={loading}
      variant="secondary"
      onClick={handleOpen}
      title={`Mở ${target.genealogyName}`}
      className="border-primary/35 bg-primary/10 text-primary hover:bg-primary/20 h-7 border px-2.5 text-xs font-medium"
    >
      <ExternalLink className="size-3" />
      {loading ? 'Đang kiểm tra quyền...' : `Mở gia phả dòng họ (${target.genealogyName})`}
    </Button>
  );
}

function TreeNodeCard({
  node,
  depth = 0,
  genealogyId,
}: {
  depth?: number;
  genealogyId: string;
  node: TraditionalTreeNode;
}) {
  const [expanded, setExpanded] = useState(depth < 3);

  const marriageGroups = useMemo(() => groupChildrenByMarriage(node), [node]);

  const hasChildren = node.children.length > 0;
  const lifespan = formatPersonLifespan(node);

  return (
    <div className="flex flex-col gap-2.5">
      <div
        className={`bg-card flex flex-col gap-2.5 rounded-xl border p-3.5 shadow-xs transition-colors ${
          node.isLeafInTraditionalView
            ? 'bg-muted/30 border-border border-dashed'
            : 'border-l-primary border-primary/25 border-l-4'
        }`}
      >
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-2.5">
            <div
              className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1 ${
                node.isLeafInTraditionalView
                  ? 'bg-secondary text-secondary-foreground ring-border'
                  : 'bg-primary/12 text-primary ring-primary/25'
              }`}
            >
              {node.fullName.trim().slice(0, 1).toUpperCase()}
            </div>

            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {node.generationIndex !== null && (
                  <Badge className="px-2 py-0.5 text-xs">Đời thứ {node.generationIndex}</Badge>
                )}
                <Link
                  href={`/persons/${node.personId}`}
                  className="text-foreground text-sm font-semibold hover:underline"
                >
                  {node.fullName}
                </Link>
                {node.commonName && (
                  <span className="text-muted-foreground text-xs">
                    (Thường gọi: {node.commonName})
                  </span>
                )}
                {node.branchName && (
                  <Badge variant="outline" className="text-xs">
                    {node.branchName}
                  </Badge>
                )}
                {node.isLeafInTraditionalView && (
                  <Badge className="text-xs" variant="secondary">
                    Con gái trong họ (Không mở nhánh ngoại trên phả đồ nội)
                  </Badge>
                )}
                <Badge variant="outline" className="text-xs">
                  {getVerificationLabel(node.verificationStatus)}
                </Badge>
              </div>

              <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span>{lifespan}</span>
                {node.birthOrderInFamily ? <span>• Con thứ {node.birthOrderInFamily}</span> : null}
                {node.branchRole ? <span>• {node.branchRole}</span> : null}
                {node.motherName ? <span>• Mẹ: {node.motherName}</span> : null}
                {node.isLeafInTraditionalView && node.recordedChildrenCount > 0 ? (
                  <span className="text-foreground/80 font-medium">
                    • Có {node.recordedChildrenCount} người con được lưu đầy đủ trong hồ sơ
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {node.maternalGenealogy && (
              <MaternalNavigationButton
                sourceGenealogyId={genealogyId}
                target={node.maternalGenealogy}
              />
            )}
            <Button asChild size="sm" variant="outline">
              <Link href={`/persons/${node.personId}`}>
                <User className="size-3.5" />
                Xem hồ sơ
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/kinship?genealogyId=${genealogyId}&personAId=${node.personId}`}>
                <Scale className="size-3.5" />
                Tra cứu vai vế
              </Link>
            </Button>
            {node.isLeafInTraditionalView && node.recordedChildrenCount > 0 && (
              <Button asChild size="sm" variant="secondary">
                <Link href={`/genealogies/${genealogyId}/graph?centerPersonId=${node.personId}`}>
                  <Network className="size-3.5" />
                  Xem {node.recordedChildrenCount} con
                </Link>
              </Button>
            )}
            {hasChildren && !node.isLeafInTraditionalView && (
              <Button
                size="sm"
                type="button"
                variant="secondary"
                onClick={() => setExpanded((v) => !v)}
              >
                {expanded ? (
                  <>
                    <ChevronDown className="size-3.5" />
                    Thu gọn ({node.children.length} con)
                  </>
                ) : (
                  <>
                    <ChevronRight className="size-3.5" />
                    Mở xem {node.children.length} con cháu
                  </>
                )}
              </Button>
            )}
          </div>
        </div>

        {/* Danh sách vợ / chồng */}
        {node.spouses.length > 0 && (
          <div className="border-border/70 bg-muted/35 flex flex-col gap-1.5 rounded-lg border p-2.5">
            <div className="text-muted-foreground text-xs font-medium">
              {node.isLeafInTraditionalView
                ? 'Thông tin hôn nhân (Chồng):'
                : node.spouses.length > 1
                  ? `Các đời vợ / cuộc hôn nhân (${node.spouses.length}):`
                  : 'Phối ngẫu (Vợ / Chồng):'}
            </div>
            <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap">
              {node.spouses.map((s) => (
                <div
                  key={s.marriageId}
                  className="bg-card flex flex-wrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs shadow-2xs"
                >
                  <Heart className="text-primary size-3.5 shrink-0" />
                  <Link href={`/persons/${s.personId}`} className="font-semibold hover:underline">
                    {s.fullName}
                  </Link>
                  {s.marriageOrder ? (
                    <Badge className="text-xs" variant="secondary">
                      {node.gender === 'MALE'
                        ? `Vợ thứ ${s.marriageOrder}`
                        : `Đời hôn nhân thứ ${s.marriageOrder}`}
                    </Badge>
                  ) : null}
                  {s.marriageStatus && s.marriageStatus !== 'UNKNOWN' && (
                    <span className="text-muted-foreground text-xs">
                      ({getMarriageStatusLabel(s.marriageStatus)})
                    </span>
                  )}
                  {!node.isLeafInTraditionalView && (
                    <Badge variant="outline" className="text-xs">
                      {s.childrenIds.length} người con
                    </Badge>
                  )}
                  {s.maternalGenealogy && (
                    <MaternalNavigationButton
                      target={s.maternalGenealogy}
                      sourceGenealogyId={genealogyId}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Nhánh con cháu phân nhóm theo từng cuộc hôn nhân */}
      {hasChildren && expanded && !node.isLeafInTraditionalView && (
        <div className="border-primary/30 ml-4 flex flex-col gap-3 border-l-2 pl-4 sm:ml-6">
          {marriageGroups.map((group) => (
            <div key={group.key} className="flex flex-col gap-2">
              {group.title && (
                <div className="bg-accent/70 border-border flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold">
                  <span>
                    {group.title} ({group.children.length} người con)
                  </span>
                  {group.spouse?.maternalGenealogy && (
                    <MaternalNavigationButton
                      sourceGenealogyId={genealogyId}
                      target={group.spouse.maternalGenealogy}
                    />
                  )}
                </div>
              )}
              <div className="flex flex-col gap-2">
                {group.children.map((child) => (
                  <TreeNodeCard
                    node={child}
                    depth={depth + 1}
                    key={child.personId}
                    genealogyId={genealogyId}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function GenealogyTreePage() {
  const params = useParams<{ id: string }>();

  const [maxDepth, setMaxDepth] = useState(8);
  const [branchId, setBranchId] = useState('');
  const [rootPersonId, setRootPersonId] = useState('');

  const genealogyId = params.id;

  const { data: genealogy } = useQuery({
    enabled: Boolean(genealogyId),
    queryKey: ['genealogy', genealogyId],
    queryFn: () => getGenealogy(genealogyId),
  });

  const { data: personsPage } = useQuery({
    enabled: Boolean(genealogyId),
    queryKey: ['genealogy-persons', genealogyId, 'tree-roots'],
    queryFn: () => listGenealogyPersons(genealogyId, { limit: 100 }),
  });

  const { data, error, isError, refetch, isLoading } = useQuery({
    enabled: Boolean(genealogyId),
    queryKey: ['traditional-tree', genealogyId, branchId, rootPersonId, maxDepth],
    queryFn: () =>
      getTraditionalTree(genealogyId, {
        maxDepth,
        branchId: branchId || undefined,
        rootPersonId: rootPersonId || undefined,
      }),
  });

  const rootCandidates = (personsPage?.items ?? []).filter((gp) => gp.isPatrilineal);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<GitFork className="size-5" />}
        title={genealogy ? `Phả đồ dòng họ — ${genealogy.name}` : 'Phả đồ gia phả truyền thống'}
        description="Phả đồ truyền thống hiển thị theo dòng họ bên nội: con trai nối tiếp các đời sau và phân nhóm rõ con của từng bà vợ; con gái hiển thị cùng thông tin chồng. Nhấn “Mở gia phả dòng họ” tại mẹ, bà nội hoặc cụ bà để sang xem gia phả bên ngoại."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href={`/genealogies/${genealogyId}/graph`}>
                <Network className="size-4" />
                Sơ đồ quan hệ mở rộng
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/genealogies/${genealogyId}`}>
                <ArrowLeft className="size-4" />
                Về sổ gia phả
              </Link>
            </Button>
          </div>
        }
      />

      {/* Bộ chọn Cụ Tổ gốc, Chi phái và Số đời */}
      <Card className="py-4">
        <CardContent className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_170px_auto] lg:items-end">
          <FormField htmlFor="tree-root" label="Cụ Tổ gốc hiển thị">
            <select
              id="tree-root"
              value={rootPersonId}
              className={SELECT_CLASS_NAME}
              onChange={(e) => setRootPersonId(e.target.value)}
            >
              <option value="">Thủy Tổ gốc mặc định của sổ phả</option>
              {rootCandidates.map((gp) => (
                <option key={gp.personId} value={gp.personId}>
                  {gp.localName || gp.person.fullName}
                  {gp.generationIndex !== null && gp.generationIndex !== undefined
                    ? ` (Đời thứ ${gp.generationIndex})`
                    : ''}
                </option>
              ))}
            </select>
          </FormField>

          <FormField htmlFor="tree-branch" label="Lọc theo Chi / nhánh">
            <select
              id="tree-branch"
              value={branchId}
              className={SELECT_CLASS_NAME}
              onChange={(e) => setBranchId(e.target.value)}
            >
              <option value="">Toàn bộ các chi / nhánh</option>
              {(genealogy?.branches ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} {b.code ? `(${b.code})` : ''}
                </option>
              ))}
            </select>
          </FormField>

          <FormField htmlFor="tree-depth" label="Số đời hiển thị">
            <select
              id="tree-depth"
              value={maxDepth}
              className={SELECT_CLASS_NAME}
              onChange={(e) => setMaxDepth(Number(e.target.value))}
            >
              <option value={4}>Hiển thị 4 đời</option>
              <option value={8}>Hiển thị 8 đời</option>
              <option value={12}>Hiển thị 12 đời</option>
            </select>
          </FormField>

          <div className="flex items-end">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={!branchId && !rootPersonId && maxDepth === 8}
              onClick={() => {
                setBranchId('');
                setRootPersonId('');
                setMaxDepth(8);
              }}
            >
              <RotateCcw className="size-4" />
              Đặt lại mặc định
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Chú giải dễ hiểu */}
      <div className="bg-card border-border/80 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border px-4 py-2.5 text-xs">
        <span className="text-foreground inline-flex items-center gap-1.5 font-semibold">
          <Info className="text-primary size-3.5" />
          Chú giải phả đồ:
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="bg-primary inline-block h-3 w-1.5 rounded-sm" />
          Viền đỏ liền: Tộc nhân nam bên nội (có thể mở xem các đời con cháu)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="border-muted-foreground inline-block size-3 rounded-sm border border-dashed" />
          Khung nét đứt: Con gái trong họ (con cháu ghi theo họ chồng, xem đầy đủ tại trang Hồ sơ)
        </span>
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Đang dựng phả đồ dòng họ...
          </CardContent>
        </Card>
      ) : isError ? (
        <ErrorState
          retryLabel="Thử tải lại"
          onRetry={() => void refetch()}
          title="Không thể tải phả đồ gia phả"
          description={toFriendlyVietnameseError(
            error,
            'Không thể tải dữ liệu cây gia phả hoặc bạn chưa có quyền truy cập.',
          )}
        />
      ) : !data || data.roots.length === 0 ? (
        <Card>
          <EmptyState
            icon={<GitFork className="size-5" />}
            title="Chưa có dữ liệu tộc nhân trên phả đồ"
            description="Hãy mở trang Sổ chi tiết gia phả để đưa các tộc nhân vào sổ và ghi nhận quan hệ Cha mẹ – Con."
            action={
              <Button asChild size="sm">
                <Link href={`/genealogies/${genealogyId}`}>Mở sổ gia phả để cập nhật</Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <Card>
          <CardContent className="flex flex-col gap-4">
            <div className="bg-muted/40 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs">
              <span>
                Tổng số tộc nhân trong nhánh đang xem:{' '}
                <strong className="text-foreground">{data.totalPersons} người</strong>
              </span>
              <span>
                Quy tắc hiển thị:{' '}
                <strong className="text-foreground">Phả đồ truyền thống bên nội</strong>
              </span>
            </div>

            <div className="flex flex-col gap-4">
              {data.roots.map((root) => (
                <TreeNodeCard node={root} key={root.personId} genealogyId={genealogyId} />
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
