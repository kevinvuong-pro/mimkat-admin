'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { User, Scale, Network, ArrowLeft } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { getPerson } from '@/services/giapha';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function PersonDetailPage() {
  const params = useParams<{ id: string }>();

  const personId = params.id;

  const { isLoading, data: person } = useQuery({
    enabled: Boolean(personId),
    queryKey: ['person', personId],
    queryFn: () => getPerson(personId),
  });

  if (isLoading) return <div className="text-muted-foreground text-sm">Đang tải hồ sơ...</div>;
  if (!person)
    return (
      <div className="text-destructive text-sm">
        Không tìm thấy hồ sơ hoặc bạn không có quyền xem.
      </div>
    );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={person.fullName}
        icon={<User className="size-5" />}
        description={person.commonName || person.courtesyName || 'Hồ sơ cá nhân'}
        actions={
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link href="/persons">
                <ArrowLeft className="mr-1.5 size-4" /> Danh sách
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/kinship?personAId=${person.id}`}>
                <Scale className="mr-1.5 size-4" /> Tra cứu vai vế
              </Link>
            </Button>
            <Button asChild>
              <Link href={`/cross-genealogy?centerPersonId=${person.id}`}>
                <Network className="mr-1.5 size-4" /> Đồ thị quan hệ
              </Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Thông tin nhận diện</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">{person.gender}</Badge>
              <Badge variant="secondary">{person.livingStatus}</Badge>
              <Badge variant="outline">{person.verificationStatus}</Badge>
            </div>
            <div>
              <span className="text-muted-foreground">Sinh: </span>
              {person.birthDateText || person.birthYear || 'Chưa rõ'} (
              {person.birthCalendar ?? 'SOLAR'})
            </div>
            <div>
              <span className="text-muted-foreground">Mất: </span>
              {person.deathDateText ||
                person.deathYear ||
                (person.livingStatus === 'ALIVE' ? 'Còn sống' : 'Chưa rõ')}
            </div>
            {person.hometown && (
              <div>
                <span className="text-muted-foreground">Quê quán: </span>
                {person.hometown}
              </div>
            )}
            {person.occupation && (
              <div>
                <span className="text-muted-foreground">Nghề nghiệp: </span>
                {person.occupation}
              </div>
            )}
            {person.biography && (
              <p className="text-muted-foreground pt-2 leading-relaxed">{person.biography}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Các gia phả liên kết</CardTitle>
            <CardDescription>
              Một cá nhân có thể xuất hiện trong nhiều gia phả mà bạn được cấp quyền.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {(person.genealogyProfiles ?? []).length === 0 ? (
              <div className="text-muted-foreground text-sm">Chưa liên kết gia phả nào.</div>
            ) : (
              person.genealogyProfiles!.map((gp) => (
                <Link
                  key={gp.id}
                  href={`/genealogies/${gp.genealogyId}`}
                  className="hover:bg-accent flex items-center justify-between rounded-lg border p-3 text-sm"
                >
                  <div>
                    <div className="font-medium">{gp.genealogy?.name ?? gp.genealogyId}</div>
                    <div className="text-muted-foreground text-xs">
                      {gp.branch?.name ? `${gp.branch.name} • ` : ''}
                      {gp.generationIndex !== null && gp.generationIndex !== undefined
                        ? `Đời ${gp.generationIndex}`
                        : 'Chưa rõ đời'}
                    </div>
                  </div>
                  <Badge variant="outline">Xem</Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
