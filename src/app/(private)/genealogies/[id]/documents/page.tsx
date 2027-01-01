'use client';

import {
  Eye,
  Lock,
  User,
  Globe,
  Users,
  Folder,
  Pencil,
  Trash2,
  Upload,
  Loader2,
  Download,
  FileText,
  FileImage,
  FolderPlus,
  FileSpreadsheet,
  File as FileIcon,
} from 'lucide-react';
import { z } from 'zod';
import Image from 'next/image';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { useParams } from 'next/navigation';
import { useRef, useState, useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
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
  listPersons,
  listDocuments,
  deleteDocument,
  updateDocument,
  uploadDocument,
  getGenealogyById,
  downloadDocumentBlob,
  createDocumentCategory,
  deleteDocumentCategory,
  listDocumentCategories,
} from '@/services/genealogy';
import {
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  Select,
  SelectItem,
  SelectValue,
  SelectContent,
  SelectTrigger,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogTitle,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogDescription,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { downloadBlobAsFile } from '@/lib/download-blob';
import { getErrorMessage } from '@/lib/api/error-handler';
import { SearchInput } from '@/components/ui/search-input';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import type { DocumentItem, DocumentCategoryItem } from '@/types/genealogy';
import { PersonMultiSelect } from '@/components/genealogy/person-multi-select';
import { useKeyboardScrollPadding } from '@/hooks/use-keyboard-scroll-padding';
import { genealogyKeys, invalidateGenealogyScope } from '@/lib/genealogy/query-keys';
import { formatFileSize, ACCESS_LEVEL_LABELS } from '@/components/genealogy/genealogy-labels';
import { GenealogyNavTabs, GenealogyAccessDenied } from '@/components/genealogy/genealogy-nav-tabs';

const MAX_DOCUMENT_SIZE_BYTES = 20 * 1024 * 1024;
const ALLOWED_DOCUMENT_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.txt',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
];

const documentCategoryFormSchema = z.object({
  description: z.string().max(500, 'Mô tả không được vượt quá 500 ký tự.'),
  name: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên danh mục.')
    .max(120, 'Tên danh mục không được vượt quá 120 ký tự.'),
});

const editDocumentFormSchema = z.object({
  categoryId: z.string(),
  accessLevel: z.enum(['ALL_MEMBERS', 'ADMINS_ONLY']),
  description: z.string().max(1000, 'Mô tả không được vượt quá 1000 ký tự.'),
  relatedPersons: z.object({
    allPersons: z.boolean(),
    personIds: z.array(z.string()),
  }),
  name: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên tài liệu.')
    .max(200, 'Tên tài liệu không được vượt quá 200 ký tự.'),
});

const uploadDocumentFormSchema = editDocumentFormSchema.extend({
  file: z
    .custom<File | null>((value) => value === null || value instanceof File)
    .superRefine((file, ctx) => {
      if (!file) {
        ctx.addIssue({
          code: 'custom',
          message: 'Vui lòng chọn file tài liệu.',
        });
        return;
      }
      if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
        ctx.addIssue({
          code: 'custom',
          message: 'Kích thước file không được vượt quá 20MB.',
        });
        return;
      }
      const dotIndex = file.name.lastIndexOf('.');
      const extension = dotIndex >= 0 ? file.name.slice(dotIndex).toLowerCase() : '';
      if (!ALLOWED_DOCUMENT_EXTENSIONS.includes(extension)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Định dạng file không được hỗ trợ.',
        });
      }
    }),
});

type EditDocumentFormValues = z.infer<typeof editDocumentFormSchema>;
type UploadDocumentFormValues = z.infer<typeof uploadDocumentFormSchema>;
type DocumentCategoryFormValues = z.infer<typeof documentCategoryFormSchema>;

const DEFAULT_CATEGORY_VALUES: DocumentCategoryFormValues = {
  name: '',
  description: '',
};

const DEFAULT_UPLOAD_VALUES: UploadDocumentFormValues = {
  name: '',
  file: null,
  description: '',
  categoryId: 'NONE',
  accessLevel: 'ALL_MEMBERS',
  relatedPersons: { personIds: [], allPersons: false },
};

const DEFAULT_EDIT_VALUES: EditDocumentFormValues = {
  name: '',
  description: '',
  categoryId: 'NONE',
  accessLevel: 'ALL_MEMBERS',
  relatedPersons: { personIds: [], allPersons: false },
};

function getFileExtensionLabel(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex < 0 || dotIndex === fileName.length - 1) return 'FILE';
  return fileName
    .slice(dotIndex + 1)
    .toUpperCase()
    .slice(0, 5);
}

function getFileTypeBoxClass(mimeType: string): string {
  if (mimeType.startsWith('image/'))
    return 'bg-sky-500/10 ring-sky-500/20 text-sky-700 dark:text-sky-300';
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel'))
    return 'bg-emerald-500/10 ring-emerald-500/20 text-emerald-700 dark:text-emerald-300';
  if (mimeType === 'application/pdf')
    return 'bg-rose-500/10 ring-rose-500/20 text-rose-700 dark:text-rose-300';
  return 'bg-muted/70 ring-border/70 text-muted-foreground';
}

function FileTypeIcon({ mimeType }: { mimeType: string }) {
  if (mimeType.startsWith('image/'))
    return <FileImage className="size-7 text-sky-600 dark:text-sky-400" />;
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel'))
    return <FileSpreadsheet className="size-7 text-emerald-600 dark:text-emerald-400" />;
  if (mimeType === 'application/pdf')
    return <FileText className="size-7 text-rose-600 dark:text-rose-400" />;
  return <FileIcon className="text-muted-foreground size-7" />;
}

export default function GenealogyDocumentsPage() {
  const { id: genealogyId } = useParams<{ id: string }>();

  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [appliedSearch, setAppliedSearch] = useState('');
  const [catSheetOpen, setCatSheetOpen] = useState(false);
  const [busyDocAction, setBusyDocAction] = useState<null | {
    id: string;
    mode: 'preview' | 'download';
  }>(null);
  const [editingDoc, setEditingDoc] = useState<null | DocumentItem>(null);
  const [deletingDoc, setDeletingDoc] = useState<null | DocumentItem>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [deletingCategory, setDeletingCategory] = useState<null | DocumentCategoryItem>(null);
  const [previewDoc, setPreviewDoc] = useState<null | { url: string; item: DocumentItem }>(null);

  const editForm = useForm<EditDocumentFormValues>({
    defaultValues: DEFAULT_EDIT_VALUES,
    resolver: zodResolver(editDocumentFormSchema),
  });
  const catForm = useForm<DocumentCategoryFormValues>({
    defaultValues: DEFAULT_CATEGORY_VALUES,
    resolver: zodResolver(documentCategoryFormSchema),
  });
  const uploadForm = useForm<UploadDocumentFormValues>({
    defaultValues: DEFAULT_UPLOAD_VALUES,
    resolver: zodResolver(uploadDocumentFormSchema),
  });

  const previewUrlRef = useRef<null | string>(null);

  const { spacerHeight, spacerClassName, scrollContainerRef } = useKeyboardScrollPadding(
    catSheetOpen || uploadOpen || Boolean(editingDoc),
  );

  // Guarantee ObjectURL cleanup on unmount or replacement
  useEffect(() => {
    const prev = previewUrlRef.current;
    if (prev && prev !== previewDoc?.url) {
      URL.revokeObjectURL(prev);
    }
    previewUrlRef.current = previewDoc?.url ?? null;
  }, [previewDoc]);
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const infoQuery = useQuery({
    queryKey: genealogyKeys.info(genealogyId),
    queryFn: () => getGenealogyById(genealogyId),
  });
  const categoriesQuery = useQuery({
    queryKey: genealogyKeys.docCategories(genealogyId),
    queryFn: () => listDocumentCategories(genealogyId),
  });
  const docsQuery = useQuery({
    placeholderData: keepPreviousData,
    queryKey: genealogyKeys.documents(genealogyId, {
      page,
      search: appliedSearch,
      categoryId: selectedCategoryId,
    }),
    queryFn: () =>
      listDocuments(genealogyId, {
        page,
        limit: 20,
        search: appliedSearch || undefined,
        categoryId: selectedCategoryId === 'ALL' ? undefined : selectedCategoryId,
      }),
  });

  const createCatMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể tạo danh mục')),
    mutationFn: (values: DocumentCategoryFormValues) =>
      createDocumentCategory(genealogyId, {
        name: values.name.trim(),
        description: values.description.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã tạo danh mục tài liệu');
      setCatSheetOpen(false);
      catForm.reset(DEFAULT_CATEGORY_VALUES);
      void queryClient.invalidateQueries({ queryKey: genealogyKeys.docCategories(genealogyId) });
    },
  });

  const isAdmin = infoQuery.data?.myRole === 'OWNER' || infoQuery.data?.myRole === 'ADMIN';

  const personsQuery = useQuery({
    enabled: isAdmin && (uploadOpen || Boolean(editingDoc)),
    queryKey: genealogyKeys.persons(genealogyId, { limit: 100 }),
    queryFn: () => listPersons(genealogyId, { page: 1, limit: 100 }),
  });

  const refresh = () => {
    void invalidateGenealogyScope(queryClient, genealogyId);
  };

  const deleteCatMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể xóa danh mục')),
    mutationFn: (categoryId: string) => deleteDocumentCategory(genealogyId, categoryId),
    onSuccess: (_, categoryId) => {
      toast.success('Đã xóa danh mục tài liệu');
      if (selectedCategoryId === categoryId) setSelectedCategoryId('ALL');
      setDeletingCategory(null);
      refresh();
    },
  });

  const uploadMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể tải tài liệu lên')),
    mutationFn: (values: UploadDocumentFormValues) => {
      const formData = new FormData();
      formData.append('name', values.name.trim());
      if (values.description.trim()) formData.append('description', values.description.trim());
      if (values.categoryId !== 'NONE') formData.append('categoryId', values.categoryId);
      formData.append('allPersons', String(values.relatedPersons.allPersons));
      if (!values.relatedPersons.allPersons && values.relatedPersons.personIds.length > 0) {
        formData.append('personIds', JSON.stringify(values.relatedPersons.personIds));
      }
      formData.append('accessLevel', values.accessLevel);
      if (values.file) formData.append('file', values.file);
      return uploadDocument(genealogyId, formData);
    },
    onSuccess: () => {
      toast.success('Đã tải tài liệu lên cloud thành công');
      setUploadOpen(false);
      uploadForm.reset(DEFAULT_UPLOAD_VALUES);
      refresh();
    },
  });

  const updateDocMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể cập nhật tài liệu')),
    mutationFn: (values: EditDocumentFormValues) =>
      updateDocument(genealogyId, editingDoc!.id, {
        name: values.name.trim(),
        accessLevel: values.accessLevel,
        allPersons: values.relatedPersons.allPersons,
        description: values.description.trim() || null,
        categoryId: values.categoryId === 'NONE' ? null : values.categoryId,
        personIds: values.relatedPersons.allPersons ? [] : values.relatedPersons.personIds,
      }),
    onSuccess: () => {
      toast.success('Đã cập nhật thông tin tài liệu');
      setEditingDoc(null);
      refresh();
    },
  });

  const deleteDocMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể xóa tài liệu')),
    mutationFn: (docId: string) => deleteDocument(genealogyId, docId),
    onSuccess: () => {
      toast.success('Đã xóa tài liệu');
      setDeletingDoc(null);
      refresh();
    },
  });

  const openCatSheet = () => {
    catForm.reset(DEFAULT_CATEGORY_VALUES);
    setCatSheetOpen(true);
  };

  const openUploadSheet = () => {
    uploadForm.reset(DEFAULT_UPLOAD_VALUES);
    setUploadOpen(true);
  };

  const openEditDoc = (doc: DocumentItem) => {
    setEditingDoc(doc);
    const linkedIds =
      doc.persons && doc.persons.length > 0
        ? doc.persons.map((p) => p.id)
        : doc.person
          ? [doc.person.id]
          : [];
    editForm.reset({
      name: doc.name,
      accessLevel: doc.accessLevel,
      description: doc.description ?? '',
      categoryId: doc.category?.id ?? 'NONE',
      relatedPersons: {
        allPersons: Boolean(doc.allPersons),
        personIds: doc.allPersons ? [] : linkedIds,
      },
    });
  };

  const handleDownload = async (docId: string, fileName: string) => {
    if (busyDocAction) return;
    setBusyDocAction({ id: docId, mode: 'download' });
    try {
      const blob = await downloadDocumentBlob(genealogyId, docId);
      downloadBlobAsFile(blob, fileName);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải tài liệu'));
    } finally {
      setBusyDocAction(null);
    }
  };

  const handlePreview = async (item: DocumentItem) => {
    if (busyDocAction) return;
    setBusyDocAction({ id: item.id, mode: 'preview' });
    try {
      const blob = await downloadDocumentBlob(genealogyId, item.id, true);
      const url = URL.createObjectURL(blob);
      setPreviewDoc({ url, item });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể xem trước tài liệu'));
    } finally {
      setBusyDocAction(null);
    }
  };

  const categories = categoriesQuery.data ?? [];
  const docs = docsQuery.data?.items ?? [];
  const meta = docsQuery.data?.meta;
  const activeSelectedCategory = categories.find((c) => c.id === selectedCategoryId) ?? null;

  if (infoQuery.isError) {
    return <GenealogyAccessDenied error={infoQuery.error} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon={<FileText className="size-5" />}
        title={infoQuery.data?.name || 'Thư viện tài liệu'}
        description="Lưu trữ riêng tư trên cloud và kiểm tra quyền thành viên khi xem hoặc tải xuống."
        actions={
          isAdmin ? (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={openCatSheet}>
                <FolderPlus className="mr-1.5 size-4" />
                Tạo danh mục
              </Button>
              <Button size="sm" onClick={openUploadSheet}>
                <Upload className="mr-1.5 size-4" />
                Tải tài liệu
              </Button>
            </div>
          ) : null
        }
      />

      <GenealogyNavTabs active="documents" info={infoQuery.data} genealogyId={genealogyId} />

      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <SearchInput
          value={searchInput}
          clearLabel="Xóa tìm kiếm"
          onChange={setSearchInput}
          placeholder="Tìm tài liệu..."
          containerClassName="min-w-0 flex-1 sm:max-w-sm"
          onSubmit={() => {
            setAppliedSearch(searchInput.trim());
            setPage(1);
          }}
          onClear={() => {
            setSearchInput('');
            setAppliedSearch('');
            setPage(1);
          }}
        />

        <div className="flex shrink-0 items-center gap-1.5">
          <Select
            value={selectedCategoryId}
            onValueChange={(value) => {
              setSelectedCategoryId(value);
              setPage(1);
            }}
          >
            <SelectTrigger
              aria-label="Lọc danh mục tài liệu"
              className="bg-surface-elevated w-[156px] shrink-0 sm:w-[220px]"
            >
              <SelectValue placeholder="Tất cả danh mục" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả danh mục</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name} ({cat._count?.documents ?? 0})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isAdmin && activeSelectedCategory ? (
            <Button
              size="icon"
              variant="outline"
              title="Xóa danh mục đang chọn"
              aria-label="Xóa danh mục đang chọn"
              onClick={() => setDeletingCategory(activeSelectedCategory)}
              className="text-destructive hover:text-destructive size-9 shrink-0"
            >
              <Trash2 className="size-4" />
            </Button>
          ) : null}
        </div>
      </div>

      {activeSelectedCategory && activeSelectedCategory.description?.trim() && docs.length > 0 ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-sky-500/20 bg-sky-500/5 px-3.5 py-2.5 text-xs">
          <Folder className="mt-0.5 size-4 shrink-0 text-sky-600 dark:text-sky-400" />
          <div className="min-w-0 flex-1">
            <span className="font-semibold text-sky-900 dark:text-sky-200">
              {activeSelectedCategory.name}:{' '}
            </span>
            <span className="text-muted-foreground">{activeSelectedCategory.description}</span>
          </div>
        </div>
      ) : null}

      {docsQuery.isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : docsQuery.isError ? (
        <ErrorState
          retryLabel="Thử lại"
          onRetry={() => void docsQuery.refetch()}
          title="Không thể tải danh sách tài liệu"
          description={getErrorMessage(docsQuery.error)}
        />
      ) : docs.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FileText className="size-5" />}
            title={
              appliedSearch
                ? 'Không tìm thấy tài liệu phù hợp'
                : activeSelectedCategory
                  ? `Danh mục "${activeSelectedCategory.name}" chưa có tài liệu nào`
                  : 'Chưa có tài liệu nào'
            }
            description={
              appliedSearch
                ? 'Thử thay đổi từ khóa tìm kiếm hoặc chọn danh mục khác.'
                : activeSelectedCategory?.description?.trim() ||
                  'Tải lên bản chụp gia phả, văn tự cổ hoặc hình ảnh lưu niệm của dòng họ.'
            }
            action={
              appliedSearch ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                    setSelectedCategoryId('ALL');
                    setPage(1);
                  }}
                >
                  Xóa bộ lọc
                </Button>
              ) : isAdmin ? (
                <Button size="sm" onClick={openUploadSheet}>
                  <Upload className="mr-1.5 size-4" />
                  Tải tài liệu đầu tiên
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid min-w-0 gap-3 md:grid-cols-2">
            {docs.map((doc) => {
              const canPreview =
                doc.mimeType.startsWith('image/') || doc.mimeType === 'application/pdf';
              const isPreviewing = busyDocAction?.id === doc.id && busyDocAction.mode === 'preview';
              const isDownloading =
                busyDocAction?.id === doc.id && busyDocAction.mode === 'download';

              return (
                <Card
                  key={doc.id}
                  className="hover:border-primary/35 flex min-w-0 flex-col gap-0 overflow-hidden rounded-2xl py-0 transition-all hover:shadow-xs"
                >
                  <CardContent className="flex min-w-0 flex-1 items-start gap-3.5 p-4">
                    <div
                      className={`flex size-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl ring-1 ${getFileTypeBoxClass(
                        doc.mimeType,
                      )}`}
                    >
                      <FileTypeIcon mimeType={doc.mimeType} />
                      <span className="text-[9px] leading-none font-bold tracking-wide opacity-80">
                        {getFileExtensionLabel(doc.originalFileName)}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p title={doc.name} className="truncate text-sm leading-snug font-semibold">
                        {doc.name}
                      </p>
                      <p
                        title={doc.originalFileName}
                        className="text-muted-foreground truncate text-xs tabular-nums"
                      >
                        {formatFileSize(doc.fileSize)} •{' '}
                        {new Date(doc.createdAt).toLocaleDateString('vi-VN')}
                        {` • ${doc.originalFileName}`}
                      </p>
                      {doc.description ? (
                        <p className="text-muted-foreground line-clamp-2 pt-0.5 text-xs leading-relaxed">
                          {doc.description}
                        </p>
                      ) : null}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <Badge
                          variant="outline"
                          title="Quyền truy cập"
                          className={
                            doc.accessLevel === 'ADMINS_ONLY'
                              ? 'gap-1 border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-300'
                              : 'gap-1 border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-300'
                          }
                        >
                          {doc.accessLevel === 'ADMINS_ONLY' ? (
                            <Lock className="size-3 shrink-0" />
                          ) : (
                            <Globe className="size-3 shrink-0" />
                          )}
                          {ACCESS_LEVEL_LABELS[doc.accessLevel]}
                        </Badge>
                        {doc.category ? (
                          <Badge
                            title="Danh mục"
                            variant="outline"
                            className="gap-1 border-sky-500/30 bg-sky-500/10 text-[10px] text-sky-700 dark:text-sky-300"
                          >
                            <Folder className="size-3 shrink-0" />
                            {doc.category.name}
                          </Badge>
                        ) : null}
                        {doc.allPersons ? (
                          <Badge
                            variant="outline"
                            title="Thành viên liên quan"
                            className="gap-1 border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-700 dark:text-violet-300"
                          >
                            <Users className="size-3 shrink-0" />
                            Tất cả thành viên
                          </Badge>
                        ) : doc.persons && doc.persons.length > 0 ? (
                          <>
                            {doc.persons.slice(0, 2).map((p) => (
                              <Badge
                                key={p.id}
                                variant="outline"
                                title="Thành viên liên quan"
                                className="gap-1 border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-700 dark:text-violet-300"
                              >
                                <User className="size-3 shrink-0" />
                                {p.fullName}
                              </Badge>
                            ))}
                            {doc.persons.length > 2 ? (
                              <Badge
                                variant="outline"
                                title="Thành viên liên quan khác"
                                className="border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-700 dark:text-violet-300"
                              >
                                +{doc.persons.length - 2}
                              </Badge>
                            ) : null}
                          </>
                        ) : doc.person ? (
                          <Badge
                            variant="outline"
                            title="Thành viên liên quan"
                            className="gap-1 border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-700 dark:text-violet-300"
                          >
                            <User className="size-3 shrink-0" />
                            {doc.person.fullName}
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </CardContent>

                  <div className="bg-muted/20 flex items-center justify-between gap-2 border-t px-3 py-2">
                    <div className="flex items-center gap-1">
                      {canPreview ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2.5 text-xs"
                          disabled={Boolean(busyDocAction)}
                          onClick={() => void handlePreview(doc)}
                        >
                          {isPreviewing ? (
                            <Loader2 className="mr-1 size-3.5 animate-spin" />
                          ) : (
                            <Eye className="mr-1 size-3.5" />
                          )}
                          Xem trước
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2.5 text-xs"
                        disabled={Boolean(busyDocAction)}
                        onClick={() => void handleDownload(doc.id, doc.originalFileName)}
                      >
                        {isDownloading ? (
                          <Loader2 className="mr-1 size-3.5 animate-spin" />
                        ) : (
                          <Download className="mr-1 size-3.5" />
                        )}
                        Tải xuống
                      </Button>
                    </div>
                    {isAdmin ? (
                      <div className="flex items-center gap-0.5">
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Chỉnh sửa"
                          onClick={() => openEditDoc(doc)}
                          aria-label={`Chỉnh sửa ${doc.name}`}
                          className="text-muted-foreground hover:text-foreground size-7"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          title="Xóa"
                          variant="ghost"
                          aria-label={`Xóa ${doc.name}`}
                          onClick={() => setDeletingDoc(doc)}
                          className="text-muted-foreground hover:text-destructive size-7"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </Card>
              );
            })}
          </div>

          {meta && meta.totalPages > 1 ? (
            <Card className="py-0">
              <PaginationBar
                pageSize={20}
                page={meta.page}
                total={meta.total}
                onPageChange={setPage}
                totalPages={meta.totalPages}
                isFetching={docsQuery.isFetching}
              />
            </Card>
          ) : null}
        </>
      )}

      {/* Preview Sheet */}
      <Sheet open={Boolean(previewDoc)} onOpenChange={(v) => !v && setPreviewDoc(null)}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl">
          <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
            <SheetTitle className="truncate text-base">{previewDoc?.item.name}</SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              {previewDoc?.item.originalFileName}
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-auto px-4 py-4 sm:px-6">
            {previewDoc?.item.mimeType.startsWith('image/') ? (
              <Image
                unoptimized
                height={900}
                width={1200}
                src={previewDoc.url}
                alt={previewDoc.item.name}
                className="mx-auto max-h-[75vh] w-auto rounded-lg object-contain"
              />
            ) : previewDoc?.item.mimeType === 'application/pdf' ? (
              <iframe
                src={previewDoc.url}
                title={previewDoc.item.name}
                className="h-[75vh] w-full rounded-lg border"
              />
            ) : null}
          </div>
        </SheetContent>
      </Sheet>

      {/* Category Sheet */}
      <Sheet open={catSheetOpen} onOpenChange={setCatSheetOpen}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
            <SheetTitle className="text-base">Tạo danh mục tài liệu</SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Phân nhóm tài liệu gia phả để dễ tra cứu.
            </SheetDescription>
          </SheetHeader>
          <Form {...catForm}>
            <form
              noValidate
              className="flex min-h-0 flex-1 flex-col"
              onSubmit={catForm.handleSubmit((values) => createCatMutation.mutate(values))}
            >
              <div
                ref={scrollContainerRef}
                className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6"
              >
                <div className="space-y-4">
                  <FormField
                    name="name"
                    control={catForm.control}
                    render={({ field }) => (
                      <FormItem className="grid gap-1.5">
                        <FormLabel htmlFor="doc-cat-name">Tên danh mục *</FormLabel>
                        <FormControl>
                          <Input {...field} maxLength={120} id="doc-cat-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    name="description"
                    control={catForm.control}
                    render={({ field }) => (
                      <FormItem className="grid gap-1.5">
                        <FormLabel htmlFor="doc-cat-desc">Mô tả</FormLabel>
                        <FormControl>
                          <Textarea {...field} rows={3} maxLength={500} id="doc-cat-desc" />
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
              <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
                <Button
                  type="button"
                  variant="outline"
                  disabled={createCatMutation.isPending}
                  onClick={() => setCatSheetOpen(false)}
                >
                  Hủy
                </Button>
                <Button type="submit" disabled={createCatMutation.isPending}>
                  {createCatMutation.isPending ? 'Đang lưu...' : 'Lưu danh mục'}
                </Button>
              </SheetFooter>
            </form>
          </Form>
        </SheetContent>
      </Sheet>

      {/* Upload Sheet */}
      <Sheet open={uploadOpen} onOpenChange={setUploadOpen}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
            <SheetTitle className="text-base">Tải tài liệu</SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Hỗ trợ PDF, Word, Excel, TXT, JPG, PNG, WebP, GIF (tối đa 20MB).
            </SheetDescription>
          </SheetHeader>
          <Form {...uploadForm}>
            <form
              noValidate
              className="flex min-h-0 flex-1 flex-col"
              onSubmit={uploadForm.handleSubmit((values) => uploadMutation.mutate(values))}
            >
              <div
                ref={scrollContainerRef}
                className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6"
              >
                <div className="space-y-4">
                  <FormField
                    name="name"
                    control={uploadForm.control}
                    render={({ field }) => (
                      <FormItem className="grid gap-1.5">
                        <FormLabel htmlFor="doc-upload-name">Tên tài liệu *</FormLabel>
                        <FormControl>
                          <Input {...field} maxLength={200} id="doc-upload-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    name="file"
                    control={uploadForm.control}
                    render={({ field, fieldState }) => {
                      const selectedFile = field.value;
                      return (
                        <FormItem className="grid gap-1.5">
                          <FormLabel htmlFor="doc-upload-file">File *</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <input
                                type="file"
                                className="sr-only"
                                id="doc-upload-file"
                                accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.webp,.gif"
                                onChange={(e) => {
                                  field.onChange(e.target.files?.[0] ?? null);
                                  e.target.value = '';
                                }}
                              />
                              <label
                                htmlFor="doc-upload-file"
                                className={`bg-surface-elevated hover:border-primary/50 hover:bg-accent/40 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed px-4 py-3.5 transition-colors ${
                                  fieldState.invalid ? 'border-destructive' : ''
                                }`}
                              >
                                <div className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
                                  {selectedFile ? (
                                    <FileText className="size-5" />
                                  ) : (
                                    <Upload className="size-5" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  {selectedFile ? (
                                    <>
                                      <p className="truncate text-sm font-medium">
                                        {selectedFile.name}
                                      </p>
                                      <p className="text-muted-foreground text-xs tabular-nums">
                                        {formatFileSize(selectedFile.size)} • Nhấn để đổi file
                                      </p>
                                    </>
                                  ) : (
                                    <>
                                      <p className="text-sm font-medium">Chọn file tài liệu</p>
                                      <p className="text-muted-foreground text-xs">
                                        PDF, Word, Excel, TXT, ảnh • tối đa 20MB
                                      </p>
                                    </>
                                  )}
                                </div>
                                {selectedFile ? (
                                  <Button
                                    size="icon"
                                    type="button"
                                    variant="ghost"
                                    aria-label="Bỏ chọn file"
                                    className="text-muted-foreground hover:text-destructive size-8 shrink-0"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      field.onChange(null);
                                    }}
                                  >
                                    <Trash2 className="size-4" />
                                  </Button>
                                ) : null}
                              </label>
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      );
                    }}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      name="categoryId"
                      control={uploadForm.control}
                      render={({ field }) => (
                        <FormItem className="grid min-w-0 gap-1.5">
                          <FormLabel htmlFor="doc-upload-category">Danh mục</FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger className="w-full" id="doc-upload-category">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="NONE">Không phân loại</SelectItem>
                              {categories.map((c) => (
                                <SelectItem key={c.id} value={c.id}>
                                  {c.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      name="accessLevel"
                      control={uploadForm.control}
                      render={({ field }) => (
                        <FormItem className="grid min-w-0 gap-1.5">
                          <FormLabel htmlFor="doc-upload-access">Quyền truy cập</FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger className="w-full" id="doc-upload-access">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="ALL_MEMBERS">Tất cả thành viên</SelectItem>
                              <SelectItem value="ADMINS_ONLY">Chỉ quản trị viên</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    name="relatedPersons"
                    control={uploadForm.control}
                    render={({ field }) => (
                      <FormItem className="grid gap-1.5">
                        <FormLabel htmlFor="doc-upload-person">Thành viên liên quan</FormLabel>
                        <FormControl>
                          <PersonMultiSelect
                            value={field.value}
                            id="doc-upload-person"
                            onChange={field.onChange}
                            persons={personsQuery.data?.items ?? []}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    name="description"
                    control={uploadForm.control}
                    render={({ field }) => (
                      <FormItem className="grid gap-1.5">
                        <FormLabel htmlFor="doc-upload-desc">Mô tả</FormLabel>
                        <FormControl>
                          <Textarea {...field} rows={2} maxLength={1000} id="doc-upload-desc" />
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
              <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
                <Button
                  type="button"
                  variant="outline"
                  disabled={uploadMutation.isPending}
                  onClick={() => setUploadOpen(false)}
                >
                  Hủy
                </Button>
                <Button type="submit" disabled={uploadMutation.isPending}>
                  {uploadMutation.isPending ? 'Đang tải lên...' : 'Tải lên'}
                </Button>
              </SheetFooter>
            </form>
          </Form>
        </SheetContent>
      </Sheet>

      {/* Edit Document Sheet */}
      <Sheet open={Boolean(editingDoc)} onOpenChange={(v) => !v && setEditingDoc(null)}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
            <SheetTitle className="text-base">Chỉnh sửa thông tin tài liệu</SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              {editingDoc?.originalFileName}
            </SheetDescription>
          </SheetHeader>
          <Form {...editForm}>
            <form
              noValidate
              className="flex min-h-0 flex-1 flex-col"
              onSubmit={editForm.handleSubmit((values) => updateDocMutation.mutate(values))}
            >
              <div
                ref={scrollContainerRef}
                className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6"
              >
                <div className="space-y-4">
                  <FormField
                    name="name"
                    control={editForm.control}
                    render={({ field }) => (
                      <FormItem className="grid gap-1.5">
                        <FormLabel htmlFor="doc-edit-name">Tên tài liệu *</FormLabel>
                        <FormControl>
                          <Input {...field} maxLength={200} id="doc-edit-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      name="categoryId"
                      control={editForm.control}
                      render={({ field }) => (
                        <FormItem className="grid min-w-0 gap-1.5">
                          <FormLabel htmlFor="doc-edit-category">Danh mục</FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger className="w-full" id="doc-edit-category">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="NONE">Không phân loại</SelectItem>
                              {categories.map((c) => (
                                <SelectItem key={c.id} value={c.id}>
                                  {c.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      name="accessLevel"
                      control={editForm.control}
                      render={({ field }) => (
                        <FormItem className="grid min-w-0 gap-1.5">
                          <FormLabel htmlFor="doc-edit-access">Quyền truy cập</FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger className="w-full" id="doc-edit-access">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="ALL_MEMBERS">Tất cả thành viên</SelectItem>
                              <SelectItem value="ADMINS_ONLY">Chỉ quản trị viên</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    name="relatedPersons"
                    control={editForm.control}
                    render={({ field }) => (
                      <FormItem className="grid gap-1.5">
                        <FormLabel htmlFor="doc-edit-person">Thành viên liên quan</FormLabel>
                        <FormControl>
                          <PersonMultiSelect
                            value={field.value}
                            id="doc-edit-person"
                            onChange={field.onChange}
                            persons={personsQuery.data?.items ?? []}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    name="description"
                    control={editForm.control}
                    render={({ field }) => (
                      <FormItem className="grid gap-1.5">
                        <FormLabel htmlFor="doc-edit-desc">Mô tả</FormLabel>
                        <FormControl>
                          <Textarea {...field} rows={2} maxLength={1000} id="doc-edit-desc" />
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
              <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingDoc(null)}
                  disabled={updateDocMutation.isPending}
                >
                  Hủy
                </Button>
                <Button type="submit" disabled={updateDocMutation.isPending}>
                  {updateDocMutation.isPending ? 'Đang lưu...' : 'Lưu cập nhật'}
                </Button>
              </SheetFooter>
            </form>
          </Form>
        </SheetContent>
      </Sheet>

      {/* Delete Document Confirmation */}
      <AlertDialog
        open={Boolean(deletingDoc)}
        onOpenChange={(v) => !v && !deleteDocMutation.isPending && setDeletingDoc(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa tài liệu?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn sắp xóa tài liệu <strong>{deletingDoc?.name}</strong> khỏi thư viện gia phả.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteDocMutation.isPending}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteDocMutation.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (deletingDoc) deleteDocMutation.mutate(deletingDoc.id);
              }}
            >
              {deleteDocMutation.isPending ? 'Đang xóa...' : 'Xác nhận xóa'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Category Confirmation */}
      <AlertDialog
        open={Boolean(deletingCategory)}
        onOpenChange={(v) => !v && !deleteCatMutation.isPending && setDeletingCategory(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa danh mục?</AlertDialogTitle>
            <AlertDialogDescription>
              Danh mục <strong>{deletingCategory?.name}</strong> sẽ bị xóa. Các tài liệu bên trong
              sẽ chuyển về trạng thái &ldquo;Không phân loại&rdquo; và không bị mất.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteCatMutation.isPending}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteCatMutation.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (deletingCategory) deleteCatMutation.mutate(deletingCategory.id);
              }}
            >
              {deleteCatMutation.isPending ? 'Đang xóa...' : 'Xác nhận xóa'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
