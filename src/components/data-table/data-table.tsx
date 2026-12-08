import {
  useSensor,
  DndContext,
  useSensors,
  MouseSensor,
  TouchSensor,
  closestCenter,
  KeyboardSensor,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import * as React from 'react';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { arrayMove, SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { flexRender, type ColumnDef, type Table as TanStackTable } from '@tanstack/react-table';

import {
  Table,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
} from '@/components/ui/table';
import { DraggableRow } from './draggable-row';
import { useI18n } from '@/providers/i18n-provider';

interface DataTableProps<TData, TValue> {
  dndEnabled?: boolean;
  table: TanStackTable<TData>;
  columns: ColumnDef<TData, TValue>[];
  onReorder?: (newData: TData[]) => void;
}

function renderTableBody<TData, TValue>({
  table,
  columns,
  dataIds,
  dndEnabled,
  noResultsText,
}: {
  dndEnabled: boolean;
  noResultsText: string;
  dataIds: UniqueIdentifier[];
  table: TanStackTable<TData>;
  columns: ColumnDef<TData, TValue>[];
}) {
  if (!table.getRowModel().rows.length) {
    return (
      <TableRow>
        <TableCell colSpan={columns.length} className="h-24 text-center">
          {noResultsText}
        </TableCell>
      </TableRow>
    );
  }

  if (dndEnabled) {
    return (
      <SortableContext items={dataIds} strategy={verticalListSortingStrategy}>
        {table.getRowModel().rows.map((row) => (
          <DraggableRow row={row} key={row.id} />
        ))}
      </SortableContext>
    );
  }

  return table.getRowModel().rows.map((row) => (
    <TableRow key={row.id} data-state={row.getIsSelected() && 'selected'}>
      {row.getVisibleCells().map((cell) => (
        <TableCell key={cell.id}>
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </TableCell>
      ))}
    </TableRow>
  ));
}

export function DataTable<TData, TValue>({
  table,
  columns,
  onReorder,
  dndEnabled = false,
}: DataTableProps<TData, TValue>) {
  const { t } = useI18n();

  const sortableId = React.useId();

  const sensors = useSensors(
    useSensor(MouseSensor, {}),
    useSensor(TouchSensor, {}),
    useSensor(KeyboardSensor, {}),
  );

  const dataIds: UniqueIdentifier[] = table
    .getRowModel()
    .rows.map((row) => Number(row.id) as UniqueIdentifier);

  function handleDragEnd(event: DragEndEvent) {
    const { over, active } = event;
    if (active && over && active.id !== over.id && onReorder) {
      const oldIndex = dataIds.indexOf(active.id);
      const newIndex = dataIds.indexOf(over.id);

      // Call parent with new data order (parent manages state)
      const newData = arrayMove(table.options.data, oldIndex, newIndex);
      onReorder(newData);
    }
  }

  const tableContent = (
    <Table>
      <TableHeader className="bg-muted sticky top-0 z-10">
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow key={headerGroup.id}>
            {headerGroup.headers.map((header) => {
              return (
                <TableHead key={header.id} colSpan={header.colSpan}>
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              );
            })}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody className="**:data-[slot=table-cell]:first:w-8">
        {renderTableBody({ table, columns, dataIds, dndEnabled, noResultsText: t.table.noResults })}
      </TableBody>
    </Table>
  );

  if (dndEnabled) {
    return (
      <DndContext
        id={sortableId}
        sensors={sensors}
        onDragEnd={handleDragEnd}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis]}
      >
        {tableContent}
      </DndContext>
    );
  }

  return tableContent;
}
