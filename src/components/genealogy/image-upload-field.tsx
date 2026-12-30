'use client';

import { toast } from 'sonner';
import { X, ImagePlus } from 'lucide-react';
import { useRef, useState, useEffect, type ReactNode } from 'react';

import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

interface ImageUploadFieldProps {
  id: string;
  label: string;
  disabled?: boolean;
  existingUrl?: null | string;
  onClearExisting: () => void;
  onFileChange: (file: File | null) => void;
  renderPreview: (previewUrl: null | string) => ReactNode;
}

/**
 * Reusable image picker with live ObjectURL preview, MIME/size validation, and safe cleanup.
 */
export function ImageUploadField({
  id,
  label,
  disabled,
  existingUrl,
  onFileChange,
  renderPreview,
  onClearExisting,
}: ImageUploadFieldProps) {
  const previewUrlRef = useRef<null | string>(null);
  const fileInputRef = useRef<null | HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<null | string>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const effectiveUrl = previewUrl ?? existingUrl ?? null;

  const handleSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_UPLOAD_TYPES.includes(file.type)) {
      toast.error('Chỉ hỗ trợ ảnh JPG, PNG, WebP hoặc GIF');
      return;
    }
    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      toast.error('Dung lượng ảnh tối đa là 5MB');
      return;
    }

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    previewUrlRef.current = nextUrl;
    setSelectedFile(file);
    setPreviewUrl(nextUrl);
    onFileChange(file);
  };

  const handleClear = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    onFileChange(null);
    onClearExisting();
  };

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="bg-surface-elevated flex items-center gap-3 rounded-lg border p-3">
        {renderPreview(effectiveUrl)}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              id={id}
              type="file"
              className="hidden"
              ref={fileInputRef}
              onChange={handleSelect}
              accept={ALLOWED_IMAGE_UPLOAD_TYPES.join(',')}
            />
            <Button
              size="sm"
              type="button"
              variant="outline"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus className="size-3.5" />
              {effectiveUrl ? 'Đổi ảnh' : 'Chọn ảnh'}
            </Button>
          </div>
          <p className="text-muted-foreground truncate text-xs">
            {selectedFile
              ? `Đã chọn: ${selectedFile.name}`
              : 'Hỗ trợ JPG, PNG, WebP, GIF (tối đa 5MB).'}
          </p>
        </div>
        {effectiveUrl ? (
          <Button
            size="sm"
            type="button"
            variant="ghost"
            disabled={disabled}
            onClick={handleClear}
            className="text-destructive hover:text-destructive shrink-0"
          >
            <X className="size-3.5" />
            Xóa ảnh
          </Button>
        ) : null}
      </div>
    </div>
  );
}
