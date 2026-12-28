'use client';

import {
  Plus,
  Images,
  Pencil,
  Trash2,
  Upload,
  FileText,
  FolderOpen,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  listAlbums,
  createAlbum,
  deleteAlbum,
  updateAlbum,
  listMediaItems,
  deleteMediaItem,
  listGenealogies,
  updateMediaItem,
  uploadMediaItem,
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
import {
  FormField,
  SELECT_CLASS_NAME,
  ConfirmActionButton,
} from '@/components/giapha/giapha-shared';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { hasPermission } from '@/lib/auth/permissions';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import type { AlbumItem, MediaItem, MediaVisibility } from '@/types/giapha';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { getMediaVisibilityLabel, toFriendlyVietnameseError } from '@/lib/giapha/vn-labels';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ArchivePage() {
  const queryClient = useQueryClient();

  // Album form
  const [title, setTitle] = useState('');
  // Document / Media form
  const [docDesc, setDocDesc] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docAlbumId, setDocAlbumId] = useState('');
  const [description, setDescription] = useState('');
  const [genealogyId, setGenealogyId] = useState('');
  const [openDocSheet, setOpenDocSheet] = useState(false);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [openAlbumSheet, setOpenAlbumSheet] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<null | AlbumItem>(null);
  const [editingMedia, setEditingMedia] = useState<null | MediaItem>(null);
  const [visibility, setVisibility] = useState<MediaVisibility>('GENEALOGY');
  const [docVisibility, setDocVisibility] = useState<MediaVisibility>('GENEALOGY');

  const { data: genealogies } = useQuery({
    queryKey: ['genealogies', 'archive'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });

  const permissions = useCurrentUserStore((s) => s.currentUser?.permissions) ?? [];
  const clanList = genealogies?.items ?? [];
  const activeId = genealogyId || clanList[0]?.id || '';
  const activeGenealogy = clanList.find((g) => g.id === activeId);
  const canEdit =
    activeGenealogy?.myMembership?.role === 'ADMIN' &&
    hasPermission(permissions, 'content', 'manage');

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

  const resetAlbumForm = () => {
    setTitle('');
    setDescription('');
    setVisibility('GENEALOGY');
    setEditingAlbum(null);
  };

  const resetDocForm = () => {
    setDocTitle('');
    setDocAlbumId('');
    setDocDesc('');
    setDocFile(null);
    setDocVisibility('GENEALOGY');
    setEditingMedia(null);
  };

  const openEditAlbum = (album: AlbumItem) => {
    setEditingAlbum(album);
    setTitle(album.title);
    setDescription(album.description ?? '');
    setVisibility(album.visibility);
    setOpenAlbumSheet(true);
  };

  const openEditMedia = (item: MediaItem) => {
    setEditingMedia(item);
    setDocTitle(item.title ?? '');
    setDocAlbumId(item.album?.id ?? '');
    setDocDesc(item.description ?? '');
    setDocVisibility(item.visibility);
    setDocFile(null);
    setOpenDocSheet(true);
  };

  const saveAlbumMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu bộ sưu tập.')),
    mutationFn: () => {
      if (editingAlbum) {
        return updateAlbum(editingAlbum.id, {
          visibility,
          title: title.trim(),
          description: description.trim() || null,
        });
      }
      return createAlbum({
        visibility,
        title: title.trim(),
        genealogyId: activeId,
        description: description.trim() || undefined,
      });
    },
    onSuccess: () => {
      toast.success(
        editingAlbum ? 'Đã cập nhật bộ sưu tập tư liệu' : 'Đã tạo bộ sưu tập tư liệu mới',
      );
      setOpenAlbumSheet(false);
      resetAlbumForm();
      void queryClient.invalidateQueries({ queryKey: ['albums', activeId] });
    },
  });

  const deleteAlbumMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể xóa bộ sưu tập.')),
    mutationFn: (id: string) => deleteAlbum(id),
    onSuccess: () => {
      toast.success('Đã xóa bộ sưu tập');
      void queryClient.invalidateQueries({ queryKey: ['albums', activeId] });
      void queryClient.invalidateQueries({ queryKey: ['media-items', activeId] });
    },
  });

  const saveDocMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu tư liệu.')),
    mutationFn: () => {
      if (editingMedia) {
        return updateMediaItem(editingMedia.id, {
          title: docTitle.trim(),
          visibility: docVisibility,
          albumId: docAlbumId || null,
          description: docDesc.trim() || null,
        });
      }
      if (!docFile) {
        throw new Error('Vui lòng chọn tệp tài liệu hoặc hình ảnh để tải lên.');
      }
      return uploadMediaItem({
        file: docFile,
        genealogyId: activeId,
        title: docTitle.trim(),
        visibility: docVisibility,
        albumId: docAlbumId || undefined,
        description: docDesc.trim() || undefined,
      });
    },
    onSuccess: () => {
      toast.success(
        editingMedia
          ? 'Đã cập nhật thông tin tài liệu'
          : 'Đã tải lên và lưu tài liệu vào kho lưu trữ dòng họ',
      );
      setOpenDocSheet(false);
      resetDocForm();
      void queryClient.invalidateQueries({ queryKey: ['media-items', activeId] });
      void queryClient.invalidateQueries({ queryKey: ['albums', activeId] });
    },
  });

  const deleteMediaMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể xóa tài liệu.')),
    mutationFn: (id: string) => deleteMediaItem(id),
    onSuccess: () => {
      toast.success('Đã xóa tài liệu khỏi kho lưu trữ');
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

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Tư liệu & Gia phả lưu trữ"
        icon={<FolderOpen className="size-5" />}
        description="Lưu giữ sắc phong, bản chụp gia phả cổ chữ Hán – Nôm, hình ảnh từ đường, mộ Tổ và tư liệu quý của dòng họ theo từng mức quyền xem an toàn."
        actions={
          canEdit ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  resetAlbumForm();
                  setOpenAlbumSheet(true);
                }}
              >
                <Images className="size-4" />
                Tạo bộ sưu tập
              </Button>
              <Button
                onClick={() => {
                  resetDocForm();
                  setOpenDocSheet(true);
                }}
              >
                <Plus className="size-4" />
                Tải lên tài liệu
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
                ? 'Nhấn “Tạo bộ sưu tập” hoặc “Tải lên tài liệu” để đưa bản chụp gia phả cũ, sắc phong và hình ảnh từ đường vào lưu giữ.'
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
                        <div className="flex items-center gap-1">
                          <Badge variant="secondary" className="shrink-0 text-xs">
                            {album._count?.media ?? 0} tư liệu
                          </Badge>
                          {canEdit && (
                            <>
                              <Button
                                size="icon"
                                type="button"
                                variant="ghost"
                                className="size-7"
                                aria-label="Sửa bộ sưu tập"
                                onClick={() => openEditAlbum(album)}
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              <ConfirmActionButton
                                label=""
                                variant="ghost"
                                confirmLabel="Xóa"
                                className="size-7 px-0"
                                title="Xác nhận xóa bộ sưu tập?"
                                icon={<Trash2 className="size-3.5" />}
                                disabled={deleteAlbumMutation.isPending}
                                onConfirm={() => deleteAlbumMutation.mutate(album.id)}
                                description={`Bộ sưu tập "${album.title}" sẽ bị xóa. Các tài liệu bên trong vẫn được giữ lại.`}
                              />
                            </>
                          )}
                        </div>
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
                      <TableHead className="px-4">Dung lượng</TableHead>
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

                        <TableCell className="text-muted-foreground px-4 text-xs">
                          {formatFileSize(m.sizeBytes)}
                        </TableCell>

                        <TableCell className="px-4">
                          <Badge variant="outline" className="text-xs">
                            {getMediaVisibilityLabel(m.visibility)}
                          </Badge>
                        </TableCell>

                        <TableCell className="px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void handleOpenSigned(m.id)}
                            >
                              <ExternalLink className="size-3.5" />
                              Mở xem
                            </Button>
                            {canEdit && (
                              <>
                                <Button
                                  size="icon"
                                  type="button"
                                  variant="ghost"
                                  className="size-8"
                                  aria-label="Sửa tài liệu"
                                  onClick={() => openEditMedia(m)}
                                >
                                  <Pencil className="size-3.5" />
                                </Button>
                                <ConfirmActionButton
                                  label=""
                                  variant="ghost"
                                  confirmLabel="Xóa"
                                  className="size-8 px-0"
                                  title="Xác nhận xóa tài liệu?"
                                  icon={<Trash2 className="size-3.5" />}
                                  disabled={deleteMediaMutation.isPending}
                                  onConfirm={() => deleteMediaMutation.mutate(m.id)}
                                  description={`Tài liệu "${m.title || 'Tài liệu dòng họ'}" sẽ bị gỡ khỏi kho lưu trữ.`}
                                />
                              </>
                            )}
                          </div>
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

      {/* Ngăn kéo Thêm / Sửa bộ sưu tập */}
      <Sheet
        open={openAlbumSheet}
        onOpenChange={(open) => {
          setOpenAlbumSheet(open);
          if (!open) resetAlbumForm();
        }}
      >
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              {editingAlbum ? 'Chỉnh sửa bộ sưu tập' : 'Tạo bộ sưu tập ảnh / tư liệu mới'}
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
              saveAlbumMutation.mutate();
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
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setOpenAlbumSheet(false);
                  resetAlbumForm();
                }}
              >
                Hủy bỏ
              </Button>
              <Button
                type="submit"
                disabled={!activeId || !title.trim() || saveAlbumMutation.isPending}
              >
                {saveAlbumMutation.isPending
                  ? 'Đang lưu...'
                  : editingAlbum
                    ? 'Lưu thay đổi'
                    : 'Lưu bộ sưu tập'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      {/* Ngăn kéo Tải lên / Chỉnh sửa tài liệu lưu trữ */}
      <Sheet
        open={openDocSheet}
        onOpenChange={(open) => {
          setOpenDocSheet(open);
          if (!open) resetDocForm();
        }}
      >
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              {editingMedia
                ? 'Chỉnh sửa thông tin tài liệu'
                : 'Tải lên tài liệu / hình ảnh tư liệu'}
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              {editingMedia
                ? 'Cập nhật tiêu đề, bộ sưu tập và phạm vi được phép xem của tài liệu.'
                : 'Chọn tệp ảnh (JPG, PNG, WebP, GIF) hoặc tài liệu (PDF, DOC, DOCX), tối đa 20MB.'}
            </SheetDescription>
          </SheetHeader>
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (!activeId || !docTitle.trim()) return;
              if (!editingMedia && !docFile) return;
              saveDocMutation.mutate();
            }}
          >
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              {!editingMedia && (
                <FormField
                  required
                  htmlFor="doc-file"
                  label="Chọn tệp từ thiết bị"
                  hint="Hỗ trợ ảnh JPG/PNG/WebP/GIF, PDF hoặc Word (.doc, .docx) tối đa 20MB."
                >
                  <label
                    htmlFor="doc-file"
                    className="border-input hover:bg-muted/40 flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-5 text-center transition-colors"
                  >
                    <Upload className="text-primary size-5" />
                    <span className="text-sm font-medium">
                      {docFile ? docFile.name : 'Nhấn để chọn tệp tài liệu hoặc hình ảnh'}
                    </span>
                    {docFile && (
                      <span className="text-muted-foreground text-xs">
                        {formatFileSize(docFile.size)}
                      </span>
                    )}
                    <input
                      required
                      type="file"
                      id="doc-file"
                      className="sr-only"
                      accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.doc,.docx"
                      onChange={(e) => {
                        const selected = e.target.files?.[0] ?? null;
                        setDocFile(selected);
                        if (selected && !docTitle.trim()) {
                          setDocTitle(selected.name.replace(/\.[^.]+$/, ''));
                        }
                      }}
                    />
                  </label>
                </FormField>
              )}

              <FormField required htmlFor="doc-title" label="Tên tài liệu / tư liệu">
                <Input
                  required
                  id="doc-title"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Ví dụ: Bản dịch Phả ký Họ Nguyễn năm Cảnh Hưng"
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
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setOpenDocSheet(false);
                  resetDocForm();
                }}
              >
                Hủy bỏ
              </Button>
              <Button
                type="submit"
                disabled={
                  !activeId ||
                  !docTitle.trim() ||
                  (!editingMedia && !docFile) ||
                  saveDocMutation.isPending
                }
              >
                {saveDocMutation.isPending
                  ? editingMedia
                    ? 'Đang lưu...'
                    : 'Đang tải lên...'
                  : editingMedia
                    ? 'Lưu thay đổi'
                    : 'Tải lên kho tư liệu'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
