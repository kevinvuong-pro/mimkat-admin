'use client';

import { useId, useMemo, useState } from 'react';
import { X, Check, Users, Search, ChevronsUpDown } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export interface PersonOption {
  id: string;
  fullName: string;
  birthYear?: null | number;
}

export interface PersonMultiSelectValue {
  allPersons: boolean;
  personIds: string[];
}

interface PersonMultiSelectProps {
  id?: string;
  disabled?: boolean;
  placeholder?: string;
  persons: PersonOption[];
  value: PersonMultiSelectValue;
  onChange: (next: PersonMultiSelectValue) => void;
}

function normalizeVietnamese(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function PersonMultiSelect({
  id,
  value,
  persons,
  onChange,
  disabled = false,
  placeholder = 'Không một ai',
}: PersonMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const listboxId = useId();

  const personById = useMemo(() => {
    const map = new Map<string, PersonOption>();
    for (const person of persons) {
      map.set(person.id, person);
    }
    return map;
  }, [persons]);
  const selectedSet = useMemo(() => new Set(value.personIds), [value.personIds]);
  const filteredPersons = useMemo(() => {
    const keyword = normalizeVietnamese(search.trim());
    if (!keyword) return persons;
    return persons.filter((person) => normalizeVietnamese(person.fullName).includes(keyword));
  }, [persons, search]);

  const hasSelection = value.allPersons || value.personIds.length > 0;

  const togglePerson = (personId: string) => {
    if (value.allPersons) {
      onChange({ allPersons: false, personIds: [personId] });
      return;
    }
    if (selectedSet.has(personId)) {
      onChange({
        allPersons: false,
        personIds: value.personIds.filter((item) => item !== personId),
      });
    } else {
      onChange({
        allPersons: false,
        personIds: [...value.personIds, personId],
      });
    }
  };

  const removePerson = (personId: string) => {
    onChange({
      allPersons: false,
      personIds: value.personIds.filter((item) => item !== personId),
    });
  };

  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <div
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-disabled={disabled}
          aria-controls={listboxId}
          tabIndex={disabled ? -1 : 0}
          onKeyDown={(e) => {
            if (disabled) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpen((prev) => !prev);
            }
          }}
          className={`border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 flex min-h-9 w-full items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] ${
            disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
          }`}
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            {value.allPersons ? (
              <Badge variant="secondary" className="gap-1 pr-1 text-xs font-normal">
                <Users className="size-3 shrink-0" />
                <span>Tất cả thành viên</span>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label="Bỏ chọn tất cả thành viên"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="text-muted-foreground hover:text-foreground hover:bg-muted ml-0.5 rounded-full p-0.5"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange({ personIds: [], allPersons: false });
                  }}
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ) : hasSelection ? (
              value.personIds.map((personId) => {
                const person = personById.get(personId);
                if (!person) return null;
                return (
                  <Badge
                    key={personId}
                    variant="secondary"
                    className="max-w-full gap-1 pr-1 text-xs font-normal"
                  >
                    <span className="max-w-[180px] truncate">{person.fullName}</span>
                    <button
                      type="button"
                      disabled={disabled}
                      aria-label={`Bỏ chọn ${person.fullName}`}
                      onPointerDown={(e) => e.stopPropagation()}
                      className="text-muted-foreground hover:text-foreground hover:bg-muted ml-0.5 rounded-full p-0.5"
                      onClick={(e) => {
                        e.stopPropagation();
                        removePerson(personId);
                      }}
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                );
              })
            ) : (
              <span className="text-muted-foreground truncate px-0.5 text-sm">{placeholder}</span>
            )}
          </div>
          <ChevronsUpDown className="text-muted-foreground size-4 shrink-0 opacity-60" />
        </div>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] min-w-[260px] p-0"
      >
        <div className="border-b p-2">
          <div className="relative">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
            <Input
              value={search}
              className="h-8 pr-7 pl-8 text-xs"
              placeholder="Tìm thành viên theo tên..."
              onChange={(e) => setSearch(e.target.value)}
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        <div
          role="radiogroup"
          aria-label="Chọn nhanh thành viên"
          className="grid grid-cols-2 gap-1.5 border-b p-1.5"
        >
          <button
            role="radio"
            type="button"
            aria-checked={value.allPersons}
            onClick={() => {
              onChange({ personIds: [], allPersons: true });
              setOpen(false);
            }}
            className={`hover:bg-accent hover:text-accent-foreground flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium transition-colors ${
              value.allPersons ? 'bg-accent/70 text-foreground' : 'text-muted-foreground'
            }`}
          >
            <span
              className={`flex size-3.5 shrink-0 items-center justify-center rounded-full border ${
                value.allPersons ? 'border-primary' : 'border-muted-foreground/50'
              }`}
            >
              {value.allPersons ? <span className="bg-primary size-2 rounded-full" /> : null}
            </span>
            <span className="truncate">Tất cả thành viên</span>
          </button>
          <button
            role="radio"
            type="button"
            aria-checked={!value.allPersons && value.personIds.length === 0}
            onClick={() => {
              onChange({ personIds: [], allPersons: false });
              setOpen(false);
            }}
            className={`hover:bg-accent hover:text-accent-foreground flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium transition-colors ${
              !value.allPersons && value.personIds.length === 0
                ? 'bg-accent/70 text-foreground'
                : 'text-muted-foreground'
            }`}
          >
            <span
              className={`flex size-3.5 shrink-0 items-center justify-center rounded-full border ${
                !value.allPersons && value.personIds.length === 0
                  ? 'border-primary'
                  : 'border-muted-foreground/50'
              }`}
            >
              {!value.allPersons && value.personIds.length === 0 ? (
                <span className="bg-primary size-2 rounded-full" />
              ) : null}
            </span>
            <span className="truncate">Không một ai</span>
          </button>
        </div>

        <div
          id={listboxId}
          role="listbox"
          aria-multiselectable="true"
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          className="max-h-56 overflow-y-auto overscroll-contain p-1.5"
        >
          {filteredPersons.length === 0 ? (
            <p className="text-muted-foreground py-4 text-center text-xs">
              Không tìm thấy thành viên phù hợp
            </p>
          ) : (
            filteredPersons.map((person) => {
              const isSelected = !value.allPersons && selectedSet.has(person.id);
              return (
                <button
                  type="button"
                  key={person.id}
                  onClick={() => togglePerson(person.id)}
                  className="hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors"
                >
                  <span
                    className={`flex size-4 shrink-0 items-center justify-center rounded border ${
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-muted-foreground/40'
                    }`}
                  >
                    {isSelected ? <Check className="size-3" /> : null}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {person.fullName}
                    {person.birthYear ? (
                      <span className="text-muted-foreground ml-1 text-xs">
                        ({person.birthYear})
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
