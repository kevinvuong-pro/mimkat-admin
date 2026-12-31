'use client';

import { z } from 'zod';
import Link from 'next/link';
import { toast } from 'sonner';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Send, Clock, Compass, XCircle, ArrowRight } from 'lucide-react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';

import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import {
  cancelJoinRequest,
  listMyJoinRequests,
  discoverGenealogies,
  requestJoinGenealogy,
} from '@/services/genealogy';
import {
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { PageHeader } from '@/components/ui/page-header';
import { getErrorMessage } from '@/lib/api/error-handler';
import { SearchInput } from '@/components/ui/search-input';
import { PaginationBar } from '@/components/ui/pagination-bar';
import type { DiscoverGenealogyItem } from '@/types/genealogy';
import { invalidateGenealogyScope } from '@/lib/genealogy/query-keys';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { GenealogyMonogram } from '@/components/genealogy/person-avatar';
import { useKeyboardScrollPadding } from '@/hooks/use-keyboard-scroll-padding';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';
import { MEMBERSHIP_STATUS_LABELS } from '@/components/genealogy/genealogy-labels';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

const joinRequestSchema = z.object({
  message: z.string().trim().max(500, 'Lời nhắn giới thiệu tối đa 500 ký tự'),
});

type JoinRequestFormValues = z.infer<typeof joinRequestSchema>;

export default function DiscoverGenealogiesPage() {
  const queryClient = useQueryClient();

  const joinForm = useForm<JoinRequestFormValues>({
    defaultValues: { message: '' },
    resolver: zodResolver(joinRequestSchema),
  });

  const [searchInput, setSearchInput] = useState('');
  const [discoverPage, setDiscoverPage] = useState(1);
  const [requestsPage, setRequestsPage] = useState(1);
  const [activeTab, setActiveTab] = useState('discover');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [joinTarget, setJoinTarget] = useState<null | DiscoverGenealogyItem>(null);

  const { spacerHeight, spacerClassName, scrollContainerRef } = useKeyboardScrollPadding(
    Boolean(joinTarget),
  );

  const discoverQuery = useQuery({
    placeholderData: keepPreviousData,
    queryKey: ['genealogies', 'discover', discoverPage, appliedSearch],
    queryFn: () =>
      discoverGenealogies({
        limit: 12,
        page: discoverPage,
        search: appliedSearch || undefined,
      }),
  });
  const requestsQuery = useQuery({
    placeholderData: keepPreviousData,
    queryKey: ['genealogies', 'my-requests', requestsPage],
    queryFn: () => listMyJoinRequests({ limit: 20, page: requestsPage }),
  });

  const cancelMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể hủy yêu cầu')),
    mutationFn: (genealogyId: string) => cancelJoinRequest(genealogyId),
    onSuccess: () => {
      toast.success('Đã hủy yêu cầu tham gia');
      void invalidateGenealogyScope(queryClient);
    },
  });
  const joinMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể gửi yêu cầu')),
    mutationFn: (values: JoinRequestFormValues) =>
      requestJoinGenealogy(joinTarget!.id, values.message || undefined),
    onSuccess: () => {
      toast.success('Đã gửi yêu cầu tham gia gia phả');
      setJoinTarget(null);
      joinForm.reset({ message: '' });
      void invalidateGenealogyScope(queryClient);
    },
  });

  const discoverItems = discoverQuery.data?.items ?? [];
  const discoverMeta = discoverQuery.data?.meta;
  const requestItems = requestsQuery.data?.items ?? [];
  const requestMeta = requestsQuery.data?.meta;

  return (
    <div className="@container/main flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Khám phá & gia nhập gia phả"
        icon={<Compass className="size-5" />}
        description="Tất cả nội dung gia phả đều riêng tư. Bạn chỉ thấy thông tin giới thiệu tối thiểu trước khi được duyệt tham gia."
      />

      <Tabs value={activeTab} className="space-y-4" onValueChange={setActiveTab}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="w-full sm:w-fit">
            <TabsTrigger value="discover">Danh mục gia phả</TabsTrigger>
            <TabsTrigger className="gap-1.5" value="my-requests">
              Yêu cầu của tôi
              <span className="text-muted-foreground text-[10px] tabular-nums">
                {requestMeta?.total ?? 0}
              </span>
            </TabsTrigger>
          </TabsList>

          {activeTab === 'discover' ? (
            <SearchInput
              value={searchInput}
              clearLabel="Xóa tìm kiếm"
              onChange={setSearchInput}
              containerClassName="w-full sm:max-w-sm"
              placeholder="Tìm tên dòng họ, gia phả..."
              onClear={() => {
                setSearchInput('');
                setAppliedSearch('');
                setDiscoverPage(1);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  setAppliedSearch(searchInput.trim());
                  setDiscoverPage(1);
                }
              }}
            />
          ) : null}
        </div>

        <TabsContent value="discover" className="space-y-4">
          {discoverQuery.isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-40 rounded-xl" />
              ))}
            </div>
          ) : discoverQuery.isError ? (
            <ErrorState
              retryLabel="Thử lại"
              title="Không thể tải danh mục gia phả"
              onRetry={() => void discoverQuery.refetch()}
              description={getErrorMessage(discoverQuery.error)}
            />
          ) : discoverItems.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Compass className="size-5" />}
                title="Không tìm thấy gia phả phù hợp"
                description={
                  appliedSearch
                    ? 'Hãy thử tìm kiếm với tên dòng họ hoặc từ khóa khác.'
                    : 'Hiện chưa có gia phả nào mở đăng ký trong danh mục khám phá.'
                }
                action={
                  appliedSearch ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSearchInput('');
                        setAppliedSearch('');
                        setDiscoverPage(1);
                      }}
                    >
                      Xóa tìm kiếm
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <>
              <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {discoverItems.map((item) => {
                  const status = item.myMembership?.status;
                  return (
                    <Card
                      key={item.id}
                      className="hover:border-primary/35 flex min-w-0 flex-col gap-0 overflow-hidden rounded-2xl py-0 transition-all hover:shadow-xs"
                    >
                      <div className="from-primary/70 via-primary/35 h-1.5 w-full bg-gradient-to-r to-transparent" />
                      <CardHeader className="flex flex-1 flex-row items-start gap-3 px-4 pt-4 pb-3 sm:px-5">
                        <GenealogyMonogram
                          name={item.name}
                          avatar={item.avatar}
                          className="size-11 shrink-0 rounded-xl text-sm"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <CardTitle title={item.name} className="truncate text-base">
                            {item.name}
                          </CardTitle>
                          <CardDescription className="line-clamp-2 text-xs leading-relaxed">
                            {item.description || 'Chưa có mô tả giới thiệu.'}
                          </CardDescription>
                        </div>
                      </CardHeader>
                      <CardContent className="bg-muted/20 mt-auto flex items-center justify-between gap-2 border-t px-4 py-2.5 sm:px-5">
                        <span className="text-muted-foreground min-w-0 truncate text-xs">
                          Quản lý: {item.owner.fullName || item.owner.username || '—'}
                        </span>
                        {status === 'APPROVED' ? (
                          <Button
                            asChild
                            size="sm"
                            variant="secondary"
                            className="h-8 shrink-0 text-xs"
                          >
                            <Link href={`/genealogies/${item.id}`}>
                              Đã tham gia <ArrowRight className="ml-1 size-3.5" />
                            </Link>
                          </Button>
                        ) : status === 'PENDING' ? (
                          <Badge
                            variant="outline"
                            className="shrink-0 gap-1 border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-300"
                          >
                            <Clock className="size-3" />
                            Đang chờ duyệt
                          </Badge>
                        ) : (
                          <Button
                            size="sm"
                            className="h-8 shrink-0 text-xs"
                            onClick={() => {
                              setJoinTarget(item);
                              joinForm.reset({ message: '' });
                            }}
                          >
                            <Send className="mr-1.5 size-3.5" />
                            Xin tham gia
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
              {discoverMeta && discoverMeta.totalPages > 1 ? (
                <Card className="py-0">
                  <PaginationBar
                    pageSize={12}
                    page={discoverMeta.page}
                    total={discoverMeta.total}
                    onPageChange={setDiscoverPage}
                    totalPages={discoverMeta.totalPages}
                    isFetching={discoverQuery.isFetching}
                  />
                </Card>
              ) : null}
            </>
          )}
        </TabsContent>

        <TabsContent value="my-requests" className="space-y-3">
          {requestsQuery.isLoading ? (
            <div className="grid gap-3 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-28 w-full rounded-2xl" />
              ))}
            </div>
          ) : requestsQuery.isError ? (
            <ErrorState
              retryLabel="Thử lại"
              title="Không thể tải danh sách yêu cầu"
              onRetry={() => void requestsQuery.refetch()}
              description={getErrorMessage(requestsQuery.error)}
            />
          ) : requestItems.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Send className="size-5" />}
                title="Bạn chưa gửi yêu cầu tham gia nào"
                description="Chọn một gia phả trong tab Danh mục gia phả để gửi yêu cầu tham gia."
              />
            </Card>
          ) : (
            <>
              <div className="grid min-w-0 gap-3 md:grid-cols-2">
                {requestItems.map((req) => {
                  const genealogyName = req.genealogy?.name || 'Gia phả';
                  const statusClass =
                    req.status === 'APPROVED'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : req.status === 'PENDING'
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        : req.status === 'REJECTED'
                          ? 'border-destructive/30 bg-destructive/10 text-destructive'
                          : 'text-muted-foreground';

                  return (
                    <Card
                      key={req.id}
                      className="hover:border-primary/35 flex min-w-0 flex-col gap-0 overflow-hidden rounded-2xl py-0 transition-all hover:shadow-xs"
                    >
                      <CardContent className="flex-1 space-y-2.5 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <GenealogyMonogram
                              name={genealogyName}
                              avatar={req.genealogy?.avatar}
                              className="size-10 shrink-0 rounded-xl text-xs"
                            />
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <p title={genealogyName} className="truncate text-sm font-semibold">
                                {genealogyName}
                              </p>
                              <p className="text-muted-foreground inline-flex items-center gap-1 text-xs tabular-nums">
                                <Clock className="size-3 shrink-0" />
                                Gửi ngày {new Date(req.createdAt).toLocaleDateString('vi-VN')}
                              </p>
                            </div>
                          </div>
                          <Badge
                            variant="outline"
                            className={`shrink-0 text-[10px] ${statusClass}`}
                          >
                            {MEMBERSHIP_STATUS_LABELS[req.status]}
                          </Badge>
                        </div>

                        {req.message ? (
                          <p className="bg-muted/45 rounded-lg px-3 py-2 text-xs leading-relaxed">
                            “{req.message}”
                          </p>
                        ) : null}

                        {req.rejectionReason ? (
                          <p className="text-destructive bg-destructive/5 border-destructive/20 rounded-lg border px-3 py-2 text-xs leading-relaxed">
                            <span className="font-semibold">Lý do từ chối: </span>
                            {req.rejectionReason}
                          </p>
                        ) : null}
                      </CardContent>

                      {req.status === 'PENDING' || req.status === 'APPROVED' ? (
                        <div className="bg-muted/20 flex items-center justify-end border-t px-4 py-2">
                          {req.status === 'PENDING' ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={cancelMutation.isPending}
                              onClick={() => cancelMutation.mutate(req.genealogyId)}
                              className="text-muted-foreground hover:text-destructive h-7 px-2.5 text-xs"
                            >
                              <XCircle className="mr-1 size-3.5" />
                              Hủy yêu cầu
                            </Button>
                          ) : (
                            <Button
                              asChild
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2.5 text-xs"
                            >
                              <Link href={`/genealogies/${req.genealogyId}`}>
                                Mở cây <ArrowRight className="ml-1 size-3.5" />
                              </Link>
                            </Button>
                          )}
                        </div>
                      ) : null}
                    </Card>
                  );
                })}
              </div>
              {requestMeta && requestMeta.totalPages > 1 ? (
                <Card className="py-0">
                  <PaginationBar
                    pageSize={20}
                    page={requestMeta.page}
                    total={requestMeta.total}
                    onPageChange={setRequestsPage}
                    totalPages={requestMeta.totalPages}
                    isFetching={requestsQuery.isFetching}
                  />
                </Card>
              ) : null}
            </>
          )}
        </TabsContent>
      </Tabs>

      <Sheet open={Boolean(joinTarget)} onOpenChange={(v) => !v && setJoinTarget(null)}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base">Gửi yêu cầu tham gia</SheetTitle>
            <SheetDescription className="text-xs">
              Gia phả: <strong>{joinTarget?.name}</strong>
            </SheetDescription>
          </SheetHeader>
          <Form {...joinForm}>
            <form
              noValidate
              className="flex min-h-0 flex-1 flex-col"
              onSubmit={joinForm.handleSubmit((values) => joinMutation.mutate(values))}
            >
              <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto p-5">
                <div className="space-y-4">
                  <FormField
                    name="message"
                    control={joinForm.control}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Lời nhắn giới thiệu</FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            rows={4}
                            maxLength={500}
                            placeholder="Giới thiệu mối liên hệ của bạn với dòng họ để quản trị viên dễ duyệt..."
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div
                  aria-hidden="true"
                  className={spacerClassName}
                  style={{ height: spacerHeight }}
                />
              </div>
              <SheetFooter className="flex-row items-center justify-end gap-2 border-t px-5 py-3.5">
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  disabled={joinMutation.isPending}
                  onClick={() => setJoinTarget(null)}
                >
                  Hủy
                </Button>
                <Button size="sm" type="submit" disabled={joinMutation.isPending}>
                  {joinMutation.isPending ? 'Đang gửi...' : 'Gửi yêu cầu'}
                </Button>
              </SheetFooter>
            </form>
          </Form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
