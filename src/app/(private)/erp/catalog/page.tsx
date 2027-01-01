'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Car, Plus, Power, Layers, Package } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  createAccessory,
  listAccessories,
  updateAccessory,
  listVehicleBrands,
  listVehicleModels,
  createVehicleBrand,
  createVehicleModel,
  updateVehicleBrand,
  updateVehicleModel,
  listVehicleVersions,
  createVehicleVersion,
  updateVehicleVersion,
} from '@/services/erp';
import {
  Table,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
} from '@/components/ui/table';
import {
  Dialog,
  DialogTitle,
  DialogFooter,
  DialogHeader,
  DialogContent,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectItem,
  SelectValue,
  SelectContent,
  SelectTrigger,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatVnd } from '@/lib/formatting/formatters';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';

const FUEL_LABELS: Record<string, string> = {
  PHEV: 'PHEV',
  DIESEL: 'Dầu',
  ELECTRIC: 'Điện',
  GASOLINE: 'Xăng',
  HYBRID: 'Hybrid',
};

const TRANS_LABELS: Record<string, string> = {
  CVT: 'CVT',
  MT: 'Số sàn',
  AT: 'Tự động',
  DCT: 'Ly hợp kép',
  SINGLE_SPEED: '1 cấp (EV)',
};

export default function ErpCatalogPage() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [accCode, setAccCode] = useState('');
  const [accName, setAccName] = useState('');
  const [tab, setTab] = useState('versions');
  const [verCode, setVerCode] = useState('');
  const [verName, setVerName] = useState('');
  const [accPrice, setAccPrice] = useState('');
  // Create Accessory
  const [accOpen, setAccOpen] = useState(false);
  // Create Version
  const [verOpen, setVerOpen] = useState(false);
  const [brandCode, setBrandCode] = useState('');
  const [brandName, setBrandName] = useState('');
  const [modelCode, setModelCode] = useState('');
  const [modelName, setModelName] = useState('');
  const [verYear, setVerYear] = useState('2026');
  const [verModelId, setVerModelId] = useState('');
  // Create Brand
  const [brandOpen, setBrandOpen] = useState(false);
  // Create Model
  const [modelOpen, setModelOpen] = useState(false);
  const [accCategory, setAccCategory] = useState('');
  const [brandCountry, setBrandCountry] = useState('');
  const [modelBrandId, setModelBrandId] = useState('');
  const [modelSegment, setModelSegment] = useState('');
  const [verListPrice, setVerListPrice] = useState('');
  const [verPromoPrice, setVerPromoPrice] = useState('');
  const [verTrans, setVerTrans] = useState<'AT' | 'MT' | 'CVT' | 'DCT' | 'SINGLE_SPEED'>('CVT');
  const [verFuel, setVerFuel] = useState<'PHEV' | 'DIESEL' | 'HYBRID' | 'ELECTRIC' | 'GASOLINE'>(
    'GASOLINE',
  );

  const brandsQuery = useQuery({
    queryKey: ['erp', 'catalog', 'brands'],
    queryFn: () => listVehicleBrands({ page: 1, limit: 50 }),
  });
  const accessoriesQuery = useQuery({
    queryKey: ['erp', 'catalog', 'accessories', search],
    queryFn: () => listAccessories({ page: 1, limit: 50, search: search || undefined }),
  });
  const modelsQuery = useQuery({
    queryKey: ['erp', 'catalog', 'models', search],
    queryFn: () => listVehicleModels({ page: 1, limit: 50, search: search || undefined }),
  });
  const versionsQuery = useQuery({
    queryKey: ['erp', 'catalog', 'versions', search],
    queryFn: () => listVehicleVersions({ page: 1, limit: 50, search: search || undefined }),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['erp', 'catalog'] });

  const toggleBrandMut = useMutation({
    mutationFn: (b: { id: string; isActive: boolean }) =>
      updateVehicleBrand(b.id, { isActive: !b.isActive }),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái hãng xe');
      refresh();
    },
  });

  const toggleModelMut = useMutation({
    mutationFn: (m: { id: string; isActive: boolean }) =>
      updateVehicleModel(m.id, { isActive: !m.isActive }),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái dòng xe');
      refresh();
    },
  });

  const toggleVerMut = useMutation({
    mutationFn: (v: { id: string; isActive: boolean }) =>
      updateVehicleVersion(v.id, { isActive: !v.isActive }),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái phiên bản');
      refresh();
    },
  });

  const toggleAccMut = useMutation({
    mutationFn: (a: { id: string; isActive: boolean }) =>
      updateAccessory(a.id, { isActive: !a.isActive }),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái phụ kiện');
      refresh();
    },
  });

  const createBrandMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi thêm hãng xe'),
    mutationFn: () =>
      createVehicleBrand({
        code: brandCode,
        name: brandName,
        country: brandCountry || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã thêm hãng xe mới');
      setBrandOpen(false);
      setBrandCode('');
      setBrandName('');
      setBrandCountry('');
      refresh();
    },
  });

  const createModelMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi thêm dòng xe'),
    mutationFn: () =>
      createVehicleModel({
        code: modelCode,
        name: modelName,
        brandId: modelBrandId,
        segment: modelSegment || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã thêm dòng xe mới');
      setModelOpen(false);
      setModelCode('');
      setModelName('');
      setModelSegment('');
      refresh();
    },
  });

  const createVerMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi thêm phiên bản'),
    mutationFn: () =>
      createVehicleVersion({
        code: verCode,
        name: verName,
        fuelType: verFuel,
        modelId: verModelId,
        transmission: verTrans,
        modelYear: Number(verYear),
        listPrice: Number(verListPrice),
        promoPrice: verPromoPrice ? Number(verPromoPrice) : undefined,
      }),
    onSuccess: () => {
      toast.success('Đã thêm phiên bản xe mới');
      setVerOpen(false);
      setVerCode('');
      setVerName('');
      setVerListPrice('');
      setVerPromoPrice('');
      refresh();
    },
  });

  const createAccMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi thêm phụ kiện'),
    mutationFn: () =>
      createAccessory({
        code: accCode,
        name: accName,
        unitPrice: Number(accPrice),
        category: accCategory || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã thêm phụ kiện mới');
      setAccOpen(false);
      setAccCode('');
      setAccName('');
      setAccCategory('');
      setAccPrice('');
      refresh();
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Danh mục xe & phụ kiện"
        icon={<Car className="size-5" />}
        description="Quản lý hãng xe, dòng xe, phiên bản, thông số kỹ thuật, giá niêm yết (VND) và phụ kiện."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              className="w-56"
              onChange={setSearch}
              clearLabel="Xóa tìm kiếm"
              onClear={() => setSearch('')}
              placeholder="Tìm xe, phiên bản, phụ kiện..."
            />
            {tab === 'brands' && (
              <Dialog open={brandOpen} onOpenChange={setBrandOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="size-4" />
                    Thêm hãng xe
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Thêm hãng xe</DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-3 py-2">
                    <div className="grid gap-1.5">
                      <Label>Mã hãng *</Label>
                      <Input value={brandCode} onChange={(e) => setBrandCode(e.target.value)} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Tên hãng *</Label>
                      <Input value={brandName} onChange={(e) => setBrandName(e.target.value)} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Xuất xứ</Label>
                      <Input
                        value={brandCountry}
                        onChange={(e) => setBrandCountry(e.target.value)}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setBrandOpen(false)}>
                      Hủy
                    </Button>
                    <Button
                      onClick={() => createBrandMut.mutate()}
                      disabled={!brandCode.trim() || !brandName.trim() || createBrandMut.isPending}
                    >
                      Lưu
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
            {tab === 'models' && (
              <Dialog open={modelOpen} onOpenChange={setModelOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="size-4" />
                    Thêm dòng xe
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Thêm dòng xe</DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-3 py-2">
                    <div className="grid gap-1.5">
                      <Label>Hãng xe *</Label>
                      <Select value={modelBrandId} onValueChange={setModelBrandId}>
                        <SelectTrigger>
                          <SelectValue placeholder="Chọn hãng xe" />
                        </SelectTrigger>
                        <SelectContent>
                          {brandsQuery.data?.items.map((b) => (
                            <SelectItem key={b.id} value={b.id}>
                              {b.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Mã dòng xe *</Label>
                      <Input value={modelCode} onChange={(e) => setModelCode(e.target.value)} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Tên dòng xe *</Label>
                      <Input value={modelName} onChange={(e) => setModelName(e.target.value)} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Phân khúc</Label>
                      <Input
                        value={modelSegment}
                        onChange={(e) => setModelSegment(e.target.value)}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setModelOpen(false)}>
                      Hủy
                    </Button>
                    <Button
                      onClick={() => createModelMut.mutate()}
                      disabled={
                        !modelBrandId ||
                        !modelCode.trim() ||
                        !modelName.trim() ||
                        createModelMut.isPending
                      }
                    >
                      Lưu
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
            {tab === 'versions' && (
              <Dialog open={verOpen} onOpenChange={setVerOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="size-4" />
                    Thêm phiên bản
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Thêm phiên bản xe</DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-3 py-2">
                    <div className="grid gap-1.5">
                      <Label>Dòng xe *</Label>
                      <Select value={verModelId} onValueChange={setVerModelId}>
                        <SelectTrigger>
                          <SelectValue placeholder="Chọn dòng xe" />
                        </SelectTrigger>
                        <SelectContent>
                          {modelsQuery.data?.items.map((m) => (
                            <SelectItem key={m.id} value={m.id}>
                              {m.brand.name} {m.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-1.5">
                        <Label>Mã phiên bản *</Label>
                        <Input value={verCode} onChange={(e) => setVerCode(e.target.value)} />
                      </div>
                      <div className="grid gap-1.5">
                        <Label>Năm SX</Label>
                        <Input
                          type="number"
                          value={verYear}
                          onChange={(e) => setVerYear(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Tên phiên bản *</Label>
                      <Input value={verName} onChange={(e) => setVerName(e.target.value)} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-1.5">
                        <Label>Hộp số</Label>
                        <Select
                          value={verTrans}
                          onValueChange={(v) => setVerTrans(v as typeof verTrans)}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(TRANS_LABELS).map(([k, label]) => (
                              <SelectItem key={k} value={k}>
                                {label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-1.5">
                        <Label>Nhiên liệu</Label>
                        <Select
                          value={verFuel}
                          onValueChange={(v) => setVerFuel(v as typeof verFuel)}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(FUEL_LABELS).map(([k, label]) => (
                              <SelectItem key={k} value={k}>
                                {label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-1.5">
                        <Label>Giá niêm yết (VND) *</Label>
                        <Input
                          type="number"
                          value={verListPrice}
                          onChange={(e) => setVerListPrice(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label>Giá KM (VND)</Label>
                        <Input
                          type="number"
                          value={verPromoPrice}
                          onChange={(e) => setVerPromoPrice(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setVerOpen(false)}>
                      Hủy
                    </Button>
                    <Button
                      onClick={() => createVerMut.mutate()}
                      disabled={
                        !verModelId ||
                        !verCode.trim() ||
                        !verName.trim() ||
                        !verListPrice ||
                        createVerMut.isPending
                      }
                    >
                      Lưu
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
            {tab === 'accessories' && (
              <Dialog open={accOpen} onOpenChange={setAccOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="size-4" />
                    Thêm phụ kiện
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Thêm phụ kiện</DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-3 py-2">
                    <div className="grid gap-1.5">
                      <Label>Mã phụ kiện *</Label>
                      <Input value={accCode} onChange={(e) => setAccCode(e.target.value)} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Tên phụ kiện *</Label>
                      <Input value={accName} onChange={(e) => setAccName(e.target.value)} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-1.5">
                        <Label>Nhóm</Label>
                        <Input
                          value={accCategory}
                          onChange={(e) => setAccCategory(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label>Giá bán (VND) *</Label>
                        <Input
                          type="number"
                          value={accPrice}
                          onChange={(e) => setAccPrice(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setAccOpen(false)}>
                      Hủy
                    </Button>
                    <Button
                      onClick={() => createAccMut.mutate()}
                      disabled={
                        !accCode.trim() || !accName.trim() || !accPrice || createAccMut.isPending
                      }
                    >
                      Lưu
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        }
      />

      <Tabs value={tab} className="space-y-4" onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="versions" className="gap-1.5">
            <Car className="size-4" />
            Phiên bản & Giá
          </TabsTrigger>
          <TabsTrigger value="brands" className="gap-1.5">
            <Layers className="size-4" />
            Hãng xe
          </TabsTrigger>
          <TabsTrigger value="models" className="gap-1.5">
            <Car className="size-4" />
            Dòng xe
          </TabsTrigger>
          <TabsTrigger className="gap-1.5" value="accessories">
            <Package className="size-4" />
            Phụ kiện
          </TabsTrigger>
        </TabsList>

        <TabsContent value="versions">
          <Card>
            <CardContent className="p-0">
              {versionsQuery.isLoading ? (
                <div className="space-y-2 p-6">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : versionsQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    onRetry={() => versionsQuery.refetch()}
                    title="Không tải được danh sách phiên bản xe"
                  />
                </div>
              ) : !versionsQuery.data?.items.length ? (
                <EmptyState title="Chưa có phiên bản xe phù hợp" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mã</TableHead>
                      <TableHead>Xe & Phiên bản</TableHead>
                      <TableHead>Năm</TableHead>
                      <TableHead>Động cơ / Hộp số</TableHead>
                      <TableHead>Nhiên liệu</TableHead>
                      <TableHead className="text-right">Giá niêm yết</TableHead>
                      <TableHead className="text-right">Giá khuyến mãi</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {versionsQuery.data.items.map((v) => (
                      <TableRow key={v.id} className={!v.isActive ? 'opacity-60' : undefined}>
                        <TableCell className="font-mono text-xs">{v.code}</TableCell>
                        <TableCell>
                          <div className="font-medium">
                            {v.model.brand.name} {v.model.name} {v.name}
                          </div>
                          <div className="text-muted-foreground text-xs">
                            {v.model.segment ?? '—'} · {v.seats ?? '—'} chỗ
                          </div>
                        </TableCell>
                        <TableCell>{v.modelYear}</TableCell>
                        <TableCell className="text-xs">
                          <div>{v.engineSpec ?? '—'}</div>
                          <div className="text-muted-foreground">
                            {TRANS_LABELS[v.transmission] ?? v.transmission}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{FUEL_LABELS[v.fuelType] ?? v.fuelType}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatVnd(v.listPrice)}
                        </TableCell>
                        <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                          {v.promoPrice ? formatVnd(v.promoPrice) : '—'}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleVerMut.mutate(v)}
                            className={v.isActive ? 'text-destructive' : 'text-emerald-600'}
                          >
                            <Power className="size-3.5" />
                            {v.isActive ? 'Ngừng' : 'Mở lại'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="brands">
          <Card>
            <CardContent className="p-0">
              {brandsQuery.isLoading ? (
                <div className="p-6">
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : !brandsQuery.data?.items.length ? (
                <EmptyState title="Chưa có hãng xe" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mã</TableHead>
                      <TableHead>Hãng xe</TableHead>
                      <TableHead>Xuất xứ</TableHead>
                      <TableHead className="text-right">Số dòng xe</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {brandsQuery.data.items.map((b) => (
                      <TableRow key={b.id} className={!b.isActive ? 'opacity-60' : undefined}>
                        <TableCell className="font-mono text-xs">{b.code}</TableCell>
                        <TableCell className="font-medium">{b.name}</TableCell>
                        <TableCell>{b.country ?? '—'}</TableCell>
                        <TableCell className="text-right">{b._count.models}</TableCell>
                        <TableCell>
                          <Badge variant={b.isActive ? 'default' : 'secondary'}>
                            {b.isActive ? 'Đang bán' : 'Ngừng'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleBrandMut.mutate(b)}
                            className={b.isActive ? 'text-destructive' : 'text-emerald-600'}
                          >
                            <Power className="size-3.5" />
                            {b.isActive ? 'Ngừng' : 'Mở lại'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="models">
          <Card>
            <CardContent className="p-0">
              {modelsQuery.isLoading ? (
                <div className="p-6">
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : !modelsQuery.data?.items.length ? (
                <EmptyState title="Chưa có dòng xe" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mã</TableHead>
                      <TableHead>Hãng</TableHead>
                      <TableHead>Dòng xe</TableHead>
                      <TableHead>Phân khúc</TableHead>
                      <TableHead className="text-right">Số phiên bản</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {modelsQuery.data.items.map((m) => (
                      <TableRow key={m.id} className={!m.isActive ? 'opacity-60' : undefined}>
                        <TableCell className="font-mono text-xs">{m.code}</TableCell>
                        <TableCell>{m.brand.name}</TableCell>
                        <TableCell className="font-medium">{m.name}</TableCell>
                        <TableCell>{m.segment ?? '—'}</TableCell>
                        <TableCell className="text-right">{m._count.versions}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleModelMut.mutate(m)}
                            className={m.isActive ? 'text-destructive' : 'text-emerald-600'}
                          >
                            <Power className="size-3.5" />
                            {m.isActive ? 'Ngừng' : 'Mở lại'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="accessories">
          <Card>
            <CardContent className="p-0">
              {accessoriesQuery.isLoading ? (
                <div className="p-6">
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : !accessoriesQuery.data?.items.length ? (
                <EmptyState title="Chưa có phụ kiện" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mã</TableHead>
                      <TableHead>Tên phụ kiện</TableHead>
                      <TableHead>Nhóm</TableHead>
                      <TableHead className="text-right">Giá bán</TableHead>
                      <TableHead className="text-right">Giá vốn</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {accessoriesQuery.data.items.map((a) => (
                      <TableRow key={a.id} className={!a.isActive ? 'opacity-60' : undefined}>
                        <TableCell className="font-mono text-xs">{a.code}</TableCell>
                        <TableCell className="font-medium">{a.name}</TableCell>
                        <TableCell>{a.category ?? '—'}</TableCell>
                        <TableCell className="text-right font-medium">
                          {formatVnd(a.unitPrice)}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-right">
                          {a.costPrice ? formatVnd(a.costPrice) : '—'}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleAccMut.mutate(a)}
                            className={a.isActive ? 'text-destructive' : 'text-emerald-600'}
                          >
                            <Power className="size-3.5" />
                            {a.isActive ? 'Ngừng' : 'Mở lại'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
