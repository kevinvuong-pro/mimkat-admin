'use client';

import { useState } from 'react';

import type {
  Gender,
  PersonItem,
  LivingStatus,
  MarriageStatus,
  ParentChildType,
  PersonDetailItem,
} from '@/types/giapha';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { SheetFooter } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { FormField, SELECT_CLASS_NAME } from '@/components/giapha/giapha-shared';
import { PARENT_CHILD_LABELS, MARRIAGE_STATUS_LABELS } from '@/lib/giapha/vn-labels';

interface MemberEditFormProps {
  isAdmin: boolean;
  isPending: boolean;
  onCancel: () => void;
  data: PersonDetailItem;
  onSubmit: (payload: Record<string, unknown>, reason: string) => void;
}

export function MemberEditForm({
  data,
  isAdmin,
  onCancel,
  onSubmit,
  isPending,
}: MemberEditFormProps) {
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState(data.notes ?? '');
  const [fullName, setFullName] = useState(data.fullName);
  const [gender, setGender] = useState<Gender>(data.gender);
  const [hometown, setHometown] = useState(data.hometown ?? '');
  const [biography, setBiography] = useState(data.biography ?? '');
  const [birthPlace, setBirthPlace] = useState(data.birthPlace ?? '');
  const [commonName, setCommonName] = useState(data.commonName ?? '');
  const [generationIndex, setGenerationIndex] = useState(
    data.generationIndex != null ? String(data.generationIndex) : '',
  );
  const [occupation, setOccupation] = useState(data.occupation ?? '');
  const [burialPlace, setBurialPlace] = useState(data.burialPlace ?? '');
  const [birthOrderInFamily, setBirthOrderInFamily] = useState(
    data.birthOrderInFamily != null ? String(data.birthOrderInFamily) : '',
  );
  const [courtesyName, setCourtesyName] = useState(data.courtesyName ?? '');
  const [livingStatus, setLivingStatus] = useState<LivingStatus>(data.livingStatus);
  const [birthYear, setBirthYear] = useState(data.birthYear ? String(data.birthYear) : '');
  const [deathYear, setDeathYear] = useState(data.deathYear ? String(data.deathYear) : '');

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (!fullName.trim()) return;
        onSubmit(
          {
            gender,
            livingStatus,
            fullName: fullName.trim(),
            notes: notes.trim() || null,
            hometown: hometown.trim() || null,
            biography: biography.trim() || null,
            birthPlace: birthPlace.trim() || null,
            commonName: commonName.trim() || null,
            occupation: occupation.trim() || null,
            burialPlace: burialPlace.trim() || null,
            courtesyName: courtesyName.trim() || null,
            birthYear: birthYear ? Number(birthYear) : null,
            deathYear: deathYear ? Number(deathYear) : null,
            generationIndex: generationIndex ? Number(generationIndex) : null,
            birthOrderInFamily: birthOrderInFamily ? Number(birthOrderInFamily) : null,
          },
          reason.trim() || 'Đề xuất chỉnh sửa thông tin cá nhân',
        );
      }}
    >
      <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField required htmlFor="mp-name" label="Họ và tên" className="sm:col-span-2">
            <Input
              required
              id="mp-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </FormField>
          <FormField label="Giới tính" htmlFor="mp-gender">
            <select
              id="mp-gender"
              value={gender}
              className={SELECT_CLASS_NAME}
              onChange={(e) => setGender(e.target.value as Gender)}
            >
              <option value="MALE">Nam</option>
              <option value="FEMALE">Nữ</option>
              <option value="OTHER">Khác</option>
              <option value="UNKNOWN">Chưa rõ</option>
            </select>
          </FormField>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField htmlFor="mp-common" label="Tên thường gọi">
            <Input
              id="mp-common"
              value={commonName}
              onChange={(e) => setCommonName(e.target.value)}
            />
          </FormField>
          <FormField htmlFor="mp-courtesy" label="Tên tự / Tên hiệu">
            <Input
              id="mp-courtesy"
              value={courtesyName}
              onChange={(e) => setCourtesyName(e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Tình trạng" htmlFor="mp-living">
            <select
              id="mp-living"
              value={livingStatus}
              className={SELECT_CLASS_NAME}
              onChange={(e) => setLivingStatus(e.target.value as LivingStatus)}
            >
              <option value="ALIVE">Còn sống</option>
              <option value="DECEASED">Đã mất</option>
              <option value="UNKNOWN">Chưa rõ</option>
            </select>
          </FormField>
          <FormField label="Năm sinh" htmlFor="mp-byear">
            <Input
              id="mp-byear"
              type="number"
              value={birthYear}
              onChange={(e) => setBirthYear(e.target.value)}
            />
          </FormField>
          <FormField label="Năm mất" htmlFor="mp-dyear">
            <Input
              id="mp-dyear"
              type="number"
              value={deathYear}
              onChange={(e) => setDeathYear(e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Đời thứ" htmlFor="mp-gen">
            <Input
              id="mp-gen"
              type="number"
              value={generationIndex}
              onChange={(e) => setGenerationIndex(e.target.value)}
            />
          </FormField>
          <FormField htmlFor="mp-order" label="Thứ tự sinh (con thứ)">
            <Input
              min={1}
              id="mp-order"
              type="number"
              value={birthOrderInFamily}
              onChange={(e) => setBirthOrderInFamily(e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Quê quán" htmlFor="mp-hometown">
            <Input
              id="mp-hometown"
              value={hometown}
              onChange={(e) => setHometown(e.target.value)}
            />
          </FormField>
          <FormField htmlFor="mp-occ" label="Nghề nghiệp / Học vị">
            <Input id="mp-occ" value={occupation} onChange={(e) => setOccupation(e.target.value)} />
          </FormField>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Nơi sinh" htmlFor="mp-bplace">
            <Input
              id="mp-bplace"
              value={birthPlace}
              onChange={(e) => setBirthPlace(e.target.value)}
            />
          </FormField>
          <FormField htmlFor="mp-burial" label="Nơi an táng">
            <Input
              id="mp-burial"
              value={burialPlace}
              onChange={(e) => setBurialPlace(e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Tiểu sử" htmlFor="mp-bio">
          <Textarea
            rows={3}
            id="mp-bio"
            value={biography}
            onChange={(e) => setBiography(e.target.value)}
          />
        </FormField>
        <FormField label="Ghi chú" htmlFor="mp-notes">
          <Textarea
            rows={2}
            id="mp-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </FormField>
        {!isAdmin && (
          <FormField htmlFor="mp-reason" label="Lý do đề xuất chỉnh sửa">
            <Textarea
              rows={2}
              id="mp-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ghi rõ căn cứ hoặc nguồn tư liệu để Quản trị viên dễ duyệt..."
            />
          </FormField>
        )}
      </div>
      <SheetFooter className="border-t px-5 py-3">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" disabled={!fullName.trim() || isPending}>
          {isPending ? 'Đang xử lý...' : isAdmin ? 'Lưu thay đổi' : 'Gửi đề xuất'}
        </Button>
      </SheetFooter>
    </form>
  );
}

interface MarriageFormProps {
  isAdmin: boolean;
  isPending: boolean;
  mode: 'add' | 'edit';
  onCancel: () => void;
  roster: PersonItem[];
  person: PersonDetailItem;
  editingMarriage?: PersonDetailItem['marriages'][number];
  onSubmit: (payload: Record<string, unknown>, reason: string) => void;
}

export function MarriageForm({
  mode,
  person,
  roster,
  isAdmin,
  onCancel,
  onSubmit,
  isPending,
  editingMarriage,
}: MarriageFormProps) {
  const [reason, setReason] = useState('');
  const [spouseName, setSpouseName] = useState('');
  const [spouseBirthYear, setSpouseBirthYear] = useState('');
  const [selectedSpouseId, setSelectedSpouseId] = useState('');
  const [notes, setNotes] = useState(editingMarriage?.notes ?? '');
  const [endYear, setEndYear] = useState(
    editingMarriage?.endYear ? String(editingMarriage.endYear) : '',
  );
  const [startYear, setStartYear] = useState(
    editingMarriage?.startYear ? String(editingMarriage.startYear) : '',
  );
  const [sourceMode, setSourceMode] = useState<'new' | 'existing'>('new');
  const [order, setOrder] = useState(
    editingMarriage?.marriageOrder ? String(editingMarriage.marriageOrder) : '',
  );
  const [spouseGender, setSpouseGender] = useState<Gender>(
    person.gender === 'MALE' ? 'FEMALE' : person.gender === 'FEMALE' ? 'MALE' : 'UNKNOWN',
  );
  const [status, setStatus] = useState<MarriageStatus>(editingMarriage?.status ?? 'CURRENT');

  const availableSpouses = roster.filter((p) => p.id !== person.id);
  const canSubmit =
    mode === 'edit' ||
    (sourceMode === 'existing' ? Boolean(selectedSpouseId) : Boolean(spouseName.trim()));

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (!canSubmit) return;
        if (mode === 'add') {
          onSubmit(
            {
              status,
              personAId: person.id,
              notes: notes.trim() || undefined,
              endYear: endYear ? Number(endYear) : undefined,
              marriageOrderA: order ? Number(order) : undefined,
              startYear: startYear ? Number(startYear) : undefined,
              ...(sourceMode === 'existing'
                ? { personBId: selectedSpouseId }
                : {
                    spouseGender,
                    spouseName: spouseName.trim(),
                    spouseBirthYear: spouseBirthYear ? Number(spouseBirthYear) : undefined,
                  }),
            },
            reason.trim() || 'Đề xuất thêm mới hôn nhân',
          );
        } else {
          onSubmit(
            {
              status,
              notes: notes.trim() || null,
              endYear: endYear ? Number(endYear) : null,
              startYear: startYear ? Number(startYear) : null,
              marriageOrderA: order ? Number(order) : undefined,
            },
            reason.trim() || 'Đề xuất chỉnh sửa hôn nhân',
          );
        }
      }}
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {mode === 'add' && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Button
                size="sm"
                type="button"
                onClick={() => setSourceMode('new')}
                variant={sourceMode === 'new' ? 'default' : 'outline'}
              >
                Nhập người mới
              </Button>
              <Button
                size="sm"
                type="button"
                onClick={() => setSourceMode('existing')}
                variant={sourceMode === 'existing' ? 'default' : 'outline'}
              >
                Chọn người đã có
              </Button>
            </div>

            {sourceMode === 'existing' ? (
              <FormField required htmlFor="m-existing-spouse" label="Chọn vợ/chồng đã có trong sổ">
                <select
                  required
                  id="m-existing-spouse"
                  value={selectedSpouseId}
                  className={SELECT_CLASS_NAME}
                  onChange={(e) => setSelectedSpouseId(e.target.value)}
                >
                  <option value="">-- Chọn thành viên --</option>
                  {availableSpouses.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName}
                      {p.generationIndex ? ` (Đời ${p.generationIndex})` : ''}
                      {p.birthYear ? ` — Sinh ${p.birthYear}` : ''}
                    </option>
                  ))}
                </select>
              </FormField>
            ) : (
              <>
                <FormField required htmlFor="m-spouse-name" label="Họ và tên vợ/chồng">
                  <Input
                    required
                    id="m-spouse-name"
                    value={spouseName}
                    onChange={(e) => setSpouseName(e.target.value)}
                    placeholder="Nhập họ và tên người phối ngẫu..."
                  />
                </FormField>
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="Giới tính" htmlFor="m-spouse-gender">
                    <select
                      id="m-spouse-gender"
                      value={spouseGender}
                      className={SELECT_CLASS_NAME}
                      onChange={(e) => setSpouseGender(e.target.value as Gender)}
                    >
                      <option value="MALE">Nam</option>
                      <option value="FEMALE">Nữ</option>
                      <option value="OTHER">Khác</option>
                      <option value="UNKNOWN">Chưa rõ</option>
                    </select>
                  </FormField>
                  <FormField htmlFor="m-spouse-byear" label="Năm sinh (tùy chọn)">
                    <Input
                      type="number"
                      id="m-spouse-byear"
                      value={spouseBirthYear}
                      placeholder="Ví dụ: 1965"
                      onChange={(e) => setSpouseBirthYear(e.target.value)}
                    />
                  </FormField>
                </div>
              </>
            )}
          </>
        )}

        <FormField htmlFor="m-status" label="Tình trạng hôn nhân">
          <select
            id="m-status"
            value={status}
            className={SELECT_CLASS_NAME}
            onChange={(e) => setStatus(e.target.value as MarriageStatus)}
          >
            {Object.entries(MARRIAGE_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </FormField>

        <div className="grid gap-3 sm:grid-cols-3">
          <FormField htmlFor="m-order" label="Thứ tự đời vợ/chồng">
            <Input
              min={1}
              id="m-order"
              type="number"
              value={order}
              onChange={(e) => setOrder(e.target.value)}
            />
          </FormField>
          <FormField htmlFor="m-start" label="Năm kết hôn">
            <Input
              id="m-start"
              type="number"
              value={startYear}
              onChange={(e) => setStartYear(e.target.value)}
            />
          </FormField>
          <FormField htmlFor="m-end" label="Năm kết thúc">
            <Input
              id="m-end"
              type="number"
              value={endYear}
              onChange={(e) => setEndYear(e.target.value)}
            />
          </FormField>
        </div>

        <FormField htmlFor="m-notes" label="Ghi chú hôn nhân">
          <Textarea
            rows={2}
            id="m-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </FormField>
        {!isAdmin && (
          <FormField htmlFor="m-reason" label="Lý do đề xuất">
            <Textarea
              rows={2}
              id="m-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </FormField>
        )}
      </div>

      <SheetFooter className="border-t px-5 py-3">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" disabled={!canSubmit || isPending}>
          {isPending ? 'Đang lưu...' : isAdmin ? 'Lưu hôn nhân' : 'Gửi đề xuất'}
        </Button>
      </SheetFooter>
    </form>
  );
}

interface ParentChildFormProps {
  isAdmin: boolean;
  isPending: boolean;
  mode: 'add' | 'edit';
  onCancel: () => void;
  roster: PersonItem[];
  person: PersonDetailItem;
  onSubmit: (payload: Record<string, unknown>, reason: string) => void;
  editingRel?: {
    id: string;
    notes?: null | string;
    birthOrder?: null | number;
    marriageId?: null | string;
    relationType: ParentChildType;
  };
}

export function ParentChildForm({
  mode,
  person,
  roster,
  isAdmin,
  onCancel,
  onSubmit,
  isPending,
  editingRel,
}: ParentChildFormProps) {
  const [reason, setReason] = useState('');
  const [newName, setNewName] = useState('');
  const [newBirthYear, setNewBirthYear] = useState('');
  const [notes, setNotes] = useState(editingRel?.notes ?? '');
  const [existingTargetId, setExistingTargetId] = useState('');
  const [newGender, setNewGender] = useState<Gender>('UNKNOWN');
  const [birthOrder, setBirthOrder] = useState(
    editingRel?.birthOrder != null ? String(editingRel.birthOrder) : '',
  );
  const [direction, setDirection] = useState<'CHILD' | 'PARENT'>('CHILD');
  const [sourceMode, setSourceMode] = useState<'new' | 'existing'>('new');
  const [marriageId, setMarriageId] = useState(editingRel?.marriageId ?? '');
  const [relType, setRelType] = useState<ParentChildType>(
    editingRel?.relationType ??
      (person.gender === 'FEMALE' ? 'BIOLOGICAL_MOTHER' : 'BIOLOGICAL_FATHER'),
  );

  const availableTargets = roster.filter((p) => p.id !== person.id);
  const canSubmit =
    mode === 'edit' ||
    (sourceMode === 'existing' ? Boolean(existingTargetId) : Boolean(newName.trim()));

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (!canSubmit) return;
        if (mode === 'add') {
          onSubmit(
            {
              relationType: relType,
              notes: notes.trim() || undefined,
              marriageId: marriageId || undefined,
              birthOrder: birthOrder ? Number(birthOrder) : undefined,
              ...(direction === 'CHILD'
                ? {
                    parentId: person.id,
                    ...(sourceMode === 'existing' ? { childId: existingTargetId } : {}),
                  }
                : {
                    childId: person.id,
                    ...(sourceMode === 'existing' ? { parentId: existingTargetId } : {}),
                  }),
              ...(sourceMode === 'new'
                ? {
                    newPersonGender: newGender,
                    newPersonName: newName.trim(),
                    newPersonBirthYear: newBirthYear ? Number(newBirthYear) : undefined,
                  }
                : {}),
            },
            reason.trim() || 'Đề xuất thêm mới quan hệ huyết thống',
          );
        } else {
          onSubmit(
            {
              relationType: relType,
              notes: notes.trim() || null,
              marriageId: marriageId || null,
              birthOrder: birthOrder ? Number(birthOrder) : null,
            },
            reason.trim() || 'Đề xuất chỉnh sửa quan hệ huyết thống',
          );
        }
      }}
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {mode === 'add' && (
          <>
            <FormField htmlFor="pc-dir" label="Vai trò của người hiện tại">
              <select
                id="pc-dir"
                value={direction}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setDirection(e.target.value as 'CHILD' | 'PARENT')}
              >
                <option value="CHILD">{person.fullName} là CHA/MẸ của người được thêm</option>
                <option value="PARENT">{person.fullName} là CON của người được thêm</option>
              </select>
            </FormField>

            <div className="grid grid-cols-2 gap-2">
              <Button
                size="sm"
                type="button"
                onClick={() => setSourceMode('new')}
                variant={sourceMode === 'new' ? 'default' : 'outline'}
              >
                Nhập người mới
              </Button>
              <Button
                size="sm"
                type="button"
                onClick={() => setSourceMode('existing')}
                variant={sourceMode === 'existing' ? 'default' : 'outline'}
              >
                Chọn người đã có
              </Button>
            </div>

            {sourceMode === 'existing' ? (
              <FormField
                required
                htmlFor="pc-existing-target"
                label={direction === 'CHILD' ? 'Chọn người Con đã có' : 'Chọn Cha/Mẹ đã có'}
              >
                <select
                  required
                  id="pc-existing-target"
                  value={existingTargetId}
                  className={SELECT_CLASS_NAME}
                  onChange={(e) => setExistingTargetId(e.target.value)}
                >
                  <option value="">-- Chọn thành viên --</option>
                  {availableTargets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName}
                      {p.generationIndex ? ` (Đời ${p.generationIndex})` : ''}
                      {p.birthYear ? ` — Sinh ${p.birthYear}` : ''}
                    </option>
                  ))}
                </select>
              </FormField>
            ) : (
              <>
                <FormField
                  required
                  htmlFor="pc-target-name"
                  label={direction === 'CHILD' ? 'Họ và tên người Con' : 'Họ và tên Cha/Mẹ'}
                >
                  <Input
                    required
                    value={newName}
                    id="pc-target-name"
                    placeholder="Nhập họ và tên..."
                    onChange={(e) => setNewName(e.target.value)}
                  />
                </FormField>
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="Giới tính" htmlFor="pc-target-gender">
                    <select
                      value={newGender}
                      id="pc-target-gender"
                      className={SELECT_CLASS_NAME}
                      onChange={(e) => setNewGender(e.target.value as Gender)}
                    >
                      <option value="MALE">Nam</option>
                      <option value="FEMALE">Nữ</option>
                      <option value="OTHER">Khác</option>
                      <option value="UNKNOWN">Chưa rõ</option>
                    </select>
                  </FormField>
                  <FormField htmlFor="pc-target-byear" label="Năm sinh (tùy chọn)">
                    <Input
                      type="number"
                      id="pc-target-byear"
                      value={newBirthYear}
                      placeholder="Ví dụ: 1995"
                      onChange={(e) => setNewBirthYear(e.target.value)}
                    />
                  </FormField>
                </div>
              </>
            )}
          </>
        )}

        <FormField htmlFor="pc-type" label="Loại quan hệ huyết thống">
          <select
            id="pc-type"
            value={relType}
            className={SELECT_CLASS_NAME}
            onChange={(e) => setRelType(e.target.value as ParentChildType)}
          >
            {Object.entries(PARENT_CHILD_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </FormField>

        {person.marriages.length > 0 && (
          <FormField htmlFor="pc-marriage" label="Thuộc cuộc hôn nhân (tùy chọn)">
            <select
              id="pc-marriage"
              value={marriageId}
              className={SELECT_CLASS_NAME}
              onChange={(e) => setMarriageId(e.target.value)}
            >
              <option value="">-- Không gắn cuộc hôn nhân cụ thể --</option>
              {person.marriages.map((m) => (
                <option key={m.id} value={m.id}>
                  Với {m.spouse.fullName}
                </option>
              ))}
            </select>
          </FormField>
        )}

        <FormField htmlFor="pc-order" label="Thứ tự sinh (con thứ)">
          <Input
            min={1}
            id="pc-order"
            type="number"
            value={birthOrder}
            onChange={(e) => setBirthOrder(e.target.value)}
          />
        </FormField>

        <FormField label="Ghi chú" htmlFor="pc-notes">
          <Textarea
            rows={2}
            id="pc-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </FormField>

        {!isAdmin && (
          <FormField htmlFor="pc-reason" label="Lý do đề xuất">
            <Textarea
              rows={2}
              id="pc-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </FormField>
        )}
      </div>

      <SheetFooter className="border-t px-5 py-3">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" disabled={!canSubmit || isPending}>
          {isPending ? 'Đang lưu...' : isAdmin ? 'Lưu quan hệ' : 'Gửi đề xuất'}
        </Button>
      </SheetFooter>
    </form>
  );
}
