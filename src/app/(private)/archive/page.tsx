'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Images, FileText, FolderOpen, ExternalLink } from 'lucide-react';

import {
  listAlbums,
  createAlbum,
  getGenealogy,
  listMediaItems,
  createMediaItem,
  listGenealogies,
  buildSignedMediaUrl,
  createMediaSignedUrl,
} from '@/services/giapha';
import {
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  Table,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import type { MediaVisibility } from '@/types/giapha';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { FormField, SELECT_CLASS_NAME } from '@/components/giapha/giapha-shared';
import { getMediaVisibilityLabel, toFriendlyVietnameseError } from '@/lib/giapha/vn-labels';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function ArchivePage() {
  const queryClient = useQueryClient();

  // Album form
  const [title, setTitle] = useState('');
  const [docKey, setDocKey] = useState('');
  const [docDesc, setDocDesc] = useState('');
  // Document form
  const [docTitle, setDocTitle] = useState('');
  const [docAlbumId, setDocAlbumId] = useState('');
  const [description, setDescription] = useState('');
  const [genealogyId, setGenealogyId] = useState('');
  const [openDocModal, setOpenDocModal] = useState(false);
  const [openAlbumModal, setOpenAlbumModal] = useState(false);
  const [visibility, setVisibility] = useState<MediaVisibility>('GENEALOGY');
  const [docVisibility, setDocVisibility] = useState<MediaVisibility>('GENEALOGY');

  const { data: genealogies } = useQuery({
    queryKey: ['genealogies', 'archive'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });

  const activeId = genealogyId || genealogies?.items[0]?.id || '';

  const { data: activeGenealogy } = useQuery({
    enabled: Boolean(activeId),
    queryKey: ['genealogy', activeId],
    queryFn: () => getGenealogy(activeId),
  });

  const canEdit =
    activeGenealogy?.accessLevel === 'ADMIN' ||
    activeGenealogy?.accessLevel === 'EDITOR' ||
    (activeGenealogy?.editableBranchIds?.length ?? 0) > 0;

  const {
    error,
    isError,
    refetch,
    isLoading,
    data: albums = [],
  } = useQuery({
    enabled: Boolean(activeId),
    queryKey: ['albums', activeId],
    queryFn: () => listAlbums(activeId),
  });

  const { data: mediaItems = [] } = useQuery({
    enabled: Boolean(activeId),
    queryKey: ['media-items', activeId],
    queryFn: () => listMediaItems(activeId),
  });

  const addAlbumMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể tạo bộ sưu tập mới.')),
    mutationFn: () =>
      createAlbum({
        visibility,
        title: title.trim(),
        genealogyId: activeId,
        description: description.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã tạo bộ sưu tập tư liệu mới');
      setOpenAlbumModal(false);
      setTitle('');
      setDescription('');
      void queryClient.invalidateQueries({ queryKey: ['albums', activeId] });
    },
  });

  const addDocMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu tư liệu mới.')),
    mutationFn: () =>
      createMediaItem({
        sizeBytes: 0,
        isDocument: true,
        genealogyId: activeId,
        title: docTitle.trim(),
        storageKey: docKey.trim(),
        visibility: docVisibility,
        mimeType: 'application/pdf',
        albumId: docAlbumId || undefined,
        description: docDesc.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã lưu tài liệu vào kho lưu trữ dòng họ');
      setOpenDocModal(false);
      setDocTitle('');
      setDocKey('');
      setDocAlbumId('');
      setDocDesc('');
      void queryClient.invalidateQueries({ queryKey: ['media-items', activeId] });
      void queryClient.invalidateQueries({ queryKey: ['albums', activeId] });
    },
  });

  const handleOpenSigned = async (mediaId: string) => {
    try {
      const signed = await createMediaSignedUrl(mediaId);
      window.open(buildSignedMediaUrl(signed.url), '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(toFriendlyVietnameseError(err, 'Bạn chưa được cấp quyền mở xem tài liệu này.'));
    }
  };

  const clanList = genealogies?.items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Tư liệu & Gia phả lưu trữ"
        icon={<FolderOpen className="size-5" />}
        description="Lưu giữ sắc phong, bản chụp gia phả cổ chữ Hán – Nôm, hình ảnh từ đường, mộ Tổ và tư liệu quý của dòng họ theo từng mức quyền xem an toàn."
        actions={
          canEdit ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setOpenAlbumModal(true)}>
                <Images className="size-4" />
                Tạo bộ sưu tập
              </Button>
              <Button onClick={() => setOpenDocModal(true)}>
                <Plus className="size-4" />
                Thêm tài liệu lưu trữ
              </Button>
            </div>
          ) : undefined
        }
      />

      {clanList.length > 0 && (
        <Card className="py-4">
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <Label htmlFor="archive-genealogy" className="shrink-0 text-sm font-medium">
                Sổ gia phả đang xem:
              </Label>
              <select
                value={activeId}
                id="archive-genealogy"
                onChange={(e) => setGenealogyId(e.target.value)}
                className={`${SELECT_CLASS_NAME} sm:w-72 md:w-80`}
              >
                {clanList.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-muted-foreground text-xs sm:text-sm">
              <strong className="text-foreground">{albums.length}</strong> bộ sưu tập •{' '}
              <strong className="text-foreground">{mediaItems.length}</strong> tài liệu
            </p>
          </CardContent>
        </Card>
      )}

      {clanList.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FolderOpen className="size-5" />}
            title="Chưa có sổ gia phả nào để mở kho lưu trữ"
            description="Hãy lập sổ gia phả hoặc liên hệ Ban quản trị dòng họ để được cấp quyền truy cập."
          />
        </Card>
      ) : isLoading ? (
        <Card>
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Đang mở kho tư liệu dòng họ...
          </CardContent>
        </Card>
      ) : isError ? (
        <ErrorState
          retryLabel="Thử tải lại"
          onRetry={() => void refetch()}
          title="Không thể tải kho tư liệu"
          description={toFriendlyVietnameseError(error, 'Vui lòng kiểm tra kết nối và thử lại.')}
        />
      ) : albums.length === 0 && mediaItems.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FolderOpen className="size-5" />}
            title="Kho lưu trữ của dòng họ chưa có tài liệu nào"
            description={
              canEdit
                ? 'Nhấn “Tạo bộ sưu tập” hoặc “Thêm tài liệu lưu trữ” để đưa bản chụp gia phả cũ, sắc phong và hình ảnh từ đường vào lưu giữ.'
                : 'Ban quản trị dòng họ hiện chưa đăng tải tư liệu nào trong phạm vi bạn được xem.'
            }
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          {albums.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-foreground text-base font-semibold">
                Bộ sưu tập ảnh & Tư liệu ({albums.length})
              </h2>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {albums.map((album) => (
                  <Card key={album.id} className="border-t-primary/75 border-t-4">
                    <CardHeader className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="flex items-center gap-2 text-base font-semibold">
                          <Images className="text-primary size-4 shrink-0" />
                          {album.title}
                        </CardTitle>
                        <Badge variant="secondary" className="shrink-0 text-xs">
                          {album._count?.media ?? 0} tư liệu
                        </Badge>
                      </div>
                      <CardDescription className="text-xs leading-relaxed">
                        {album.description || 'Bộ sưu tập tư liệu của dòng họ'}
                      </CardDescription>
                      <div className="pt-0.5">
                        <Badge variant="outline" className="text-xs">
                          Phạm vi xem: {getMediaVisibilityLabel(album.visibility)}
                        </Badge>
                      </div>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {mediaItems.length > 0 && (
            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle className="text-base">
                  Danh mục tài liệu & Hình ảnh được phép xem ({mediaItems.length})
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Mỗi lần mở xem đều được hệ thống kiểm tra quyền truy cập để bảo đảm an toàn tư
                  liệu dòng tộc.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-4">Tên tư liệu / Tài liệu</TableHead>
                      <TableHead className="px-4">Bộ sưu tập & Cá nhân liên quan</TableHead>
                      <TableHead className="px-4">Phạm vi được xem</TableHead>
                      <TableHead className="px-4 text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mediaItems.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="px-4 whitespace-normal">
                          <div className="flex items-center gap-2 text-sm font-medium">
                            <FileText className="text-primary size-4 shrink-0" />
                            <span>{m.title || 'Tài liệu dòng họ'}</span>
                          </div>
                          {m.description && (
                            <p className="text-muted-foreground mt-0.5 text-xs">{m.description}</p>
                          )}
                        </TableCell>

                        <TableCell className="text-muted-foreground px-4 text-xs whitespace-normal sm:text-sm">
                          {[
                            m.album ? `Bộ sưu tập: ${m.album.title}` : null,
                            m.person ? `Gắn với: ${m.person.fullName}` : null,
                          ]
                            .filter(Boolean)
                            .join(' • ') || 'Tư liệu chung của dòng họ'}
                        </TableCell>

                        <TableCell className="px-4">
                          <Badge variant="outline" className="text-xs">
                            {getMediaVisibilityLabel(m.visibility)}
                          </Badge>
                        </TableCell>

                        <TableCell className="px-4 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleOpenSigned(m.id)}
                          >
                            <ExternalLink className="size-3.5" />
                            Mở xem tư liệu
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Ngăn kéo Tạo bộ sưu tập */}
      <Sheet open={openAlbumModal} onOpenChange={setOpenAlbumModal}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              Tạo bộ sưu tập ảnh / tư liệu mới
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Phân nhóm các tư liệu theo chủ đề (ví dụ: Sắc phong cổ, Ảnh lễ Giỗ Tổ, Từ đường dòng
              họ...).
            </SheetDescription>
          </SheetHeader>
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (!activeId || !title.trim()) return;
              addAlbumMutation.mutate();
            }}
          >
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              <FormField required htmlFor="alb-title" label="Tên bộ sưu tập">
                <Input
                  required
                  value={title}
                  id="alb-title"
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Gia phả chữ Hán năm 1920"
                />
              </FormField>

              <FormField htmlFor="alb-vis" label="Ai được quyền xem bộ sưu tập này?">
                <select
                  id="alb-vis"
                  value={visibility}
                  className={SELECT_CLASS_NAME}
                  onChange={(e) => setVisibility(e.target.value as MediaVisibility)}
                >
                  <option value="GENEALOGY">Thành viên trong dòng họ</option>
                  <option value="BRANCH">Trong phạm vi chi / nhánh</option>
                  <option value="ADMIN_ONLY">Chỉ Ban quản trị dòng họ</option>
                  <option value="PUBLIC">Công khai cho mọi người</option>
                </select>
              </FormField>

              <FormField htmlFor="alb-desc" label="Mô tả bộ sưu tập">
                <Textarea
                  rows={3}
                  id="alb-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ghi chú xuất xứ hoặc nội dung bộ sưu tập..."
                />
              </FormField>
            </div>

            <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
              <Button type="button" variant="outline" onClick={() => setOpenAlbumModal(false)}>
                Hủy bỏ
              </Button>
              <Button
                type="submit"
                disabled={!activeId || !title.trim() || addAlbumMutation.isPending}
              >
                {addAlbumMutation.isPending ? 'Đang tạo...' : 'Lưu bộ sưu tập'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      {/* Ngăn kéo Thêm tài liệu lưu trữ */}
      <Sheet open={openDocModal} onOpenChange={setOpenDocModal}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              Thêm tài liệu lịch sử / gia phả số hóa
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Đăng ký tệp tài liệu, bản chụp phả cũ hoặc hình ảnh vào kho lưu trữ của dòng họ.
            </SheetDescription>
          </SheetHeader>
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (!activeId || !docTitle.trim() || !docKey.trim()) return;
              addDocMutation.mutate();
            }}
          >
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              <FormField required htmlFor="doc-title" label="Tên tài liệu / tư liệu">
                <Input
                  required
                  id="doc-title"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Ví dụ: Bản dịch Phả ký Họ Nguyễn năm Cảnh Hưng"
                />
              </FormField>

              <FormField
                required
                htmlFor="doc-key"
                label="Mã tệp hoặc đường dẫn lưu trữ"
                hint="Nhập tên tệp đã số hóa trong kho lưu trữ (ví dụ: sac-phong-1890.pdf)."
              >
                <Input
                  required
                  id="doc-key"
                  value={docKey}
                  placeholder="Ví dụ: pha-ky-1920.pdf"
                  onChange={(e) => setDocKey(e.target.value)}
                />
              </FormField>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField htmlFor="doc-album" label="Thuộc bộ sưu tập (tùy chọn)">
                  <select
                    id="doc-album"
                    value={docAlbumId}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setDocAlbumId(e.target.value)}
                  >
                    <option value="">Không gắn bộ sưu tập</option>
                    {albums.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField htmlFor="doc-vis" label="Phạm vi được xem">
                  <select
                    id="doc-vis"
                    value={docVisibility}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setDocVisibility(e.target.value as MediaVisibility)}
                  >
                    <option value="GENEALOGY">Thành viên trong dòng họ</option>
                    <option value="BRANCH">Trong phạm vi chi / nhánh</option>
                    <option value="ADMIN_ONLY">Chỉ Ban quản trị dòng họ</option>
                    <option value="PRIVATE">Riêng tư</option>
                  </select>
                </FormField>
              </div>

              <FormField htmlFor="doc-desc" label="Ghi chú nội dung tư liệu">
                <Textarea
                  rows={2}
                  id="doc-desc"
                  value={docDesc}
                  onChange={(e) => setDocDesc(e.target.value)}
                  placeholder="Mô tả ngắn gọn về nguồn gốc, người giữ bản gốc..."
                />
              </FormField>
            </div>

            <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
              <Button type="button" variant="outline" onClick={() => setOpenDocModal(false)}>
                Hủy bỏ
              </Button>
              <Button
                type="submit"
                disabled={
                  !activeId || !docTitle.trim() || !docKey.trim() || addDocMutation.isPending
                }
              >
                {addDocMutation.isPending ? 'Đang lưu...' : 'Lưu vào kho tư liệu'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
