'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Scale, Network, ArrowLeft } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/state-display';
import { listPersons, getRelationshipGraph } from '@/services/giapha';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function GenealogyGraphPage() {
  const params = useParams<{ id: string }>();

  const [depth, setDepth] = useState(2);
  const [includeCross, setIncludeCross] = useState(false);
  const [centerPersonId, setCenterPersonId] = useState('');

  const { data: personsData } = useQuery({
    queryKey: ['persons', 'graph-select'],
    queryFn: () => listPersons({ limit: 100 }),
  });

  const genealogyId = params.id;
  const { isLoading, data: graph } = useQuery({
    enabled: Boolean(centerPersonId),
    queryKey: ['relationship-graph', genealogyId, centerPersonId, depth, includeCross],
    queryFn: () =>
      getRelationshipGraph(centerPersonId, {
        depth,
        genealogyId,
        includeCrossGenealogy: includeCross,
      }),
  });

  const persons = personsData?.items ?? [];
  const nodeName = (id: string) =>
    graph?.nodes.find((n) => n.id === id)?.fullName ??
    persons.find((p) => p.id === id)?.fullName ??
    id.slice(0, 8);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<Network className="size-5" />}
        title="Đồ thị quan hệ (Relationship Graph)"
        description="Hiển thị đầy đủ quan hệ huyết thống, hôn nhân và anh chị em quanh một cá nhân trung tâm (bao gồm cả hậu duệ của con gái)."
        actions={
          <Button asChild variant="outline">
            <Link href={`/genealogies/${genealogyId}`}>
              <ArrowLeft className="mr-1.5 size-4" /> Quay lại gia phả
            </Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 pt-6">
          <select
            value={centerPersonId}
            onChange={(e) => setCenterPersonId(e.target.value)}
            className="border-input bg-background h-9 min-w-[220px] rounded-md border px-3 text-sm"
          >
            <option value="">Chọn cá nhân trung tâm...</option>
            {persons.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName}
              </option>
            ))}
          </select>
          <select
            value={depth}
            onChange={(e) => setDepth(Number(e.target.value))}
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
          >
            <option value={1}>Độ sâu: 1 bước</option>
            <option value={2}>Độ sâu: 2 bước</option>
            <option value={3}>Độ sâu: 3 bước</option>
          </select>
          <label className="text-muted-foreground flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={includeCross}
              onChange={(e) => setIncludeCross(e.target.checked)}
            />
            Mở rộng liên gia phả (theo quyền)
          </label>
        </CardContent>
      </Card>

      {!centerPersonId ? (
        <Card>
          <EmptyState
            icon={<Network className="size-5" />}
            title="Chọn một cá nhân để xem đồ thị quan hệ"
          />
        </Card>
      ) : isLoading ? (
        <div className="text-muted-foreground text-sm">Đang tải đồ thị...</div>
      ) : !graph || graph.nodes.length === 0 ? (
        <Card>
          <EmptyState title="Không có quan hệ hiển thị" icon={<Network className="size-5" />} />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Nút cá nhân ({graph.nodes.length})</CardTitle>
              <CardDescription>Tâm đồ thị: {nodeName(graph.centerPersonId)}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {graph.nodes.map((n) => (
                <div
                  key={n.id}
                  className="flex items-center justify-between rounded-lg border p-2.5 text-sm"
                >
                  <div>
                    <Link href={`/persons/${n.id}`} className="font-medium hover:underline">
                      {n.fullName}
                    </Link>
                    <div className="text-muted-foreground text-xs">
                      {n.gender} • {n.livingStatus}
                    </div>
                  </div>
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/kinship?personAId=${n.id}&personBId=${graph.centerPersonId}`}>
                      <Scale className="mr-1 size-3.5" /> Vai vế
                    </Link>
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cạnh quan hệ ({graph.edges.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {graph.edges.map((e) => (
                <div
                  key={e.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5"
                >
                  <div>
                    <strong>{nodeName(e.source)}</strong> → <strong>{nodeName(e.target)}</strong>
                  </div>
                  <div className="flex gap-1.5">
                    <Badge variant="outline">{e.kind}</Badge>
                    <Badge variant="secondary">{e.label}</Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
