import { CSS } from '@dnd-kit/utilities';
import { useSortable } from '@dnd-kit/sortable';
import { type Row, flexRender } from '@tanstack/react-table';

import { TableRow, TableCell } from '@/components/ui/table';

export function DraggableRow<TData>({ row }: { row: Row<TData> }) {
  const { transform, transition, setNodeRef, isDragging } = useSortable({
    id: (row.original as { id: number }).id,
  });

  return (
    <TableRow
      ref={setNodeRef}
      data-dragging={isDragging}
      data-state={row.getIsSelected() && 'selected'}
      style={{
        transition: transition,
        transform: CSS.Transform.toString(transform),
      }}
      className="relative z-0 data-[dragging=true]:z-10 data-[dragging=true]:opacity-80"
    >
      {row.getVisibleCells().map((cell) => (
        <TableCell key={cell.id}>
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </TableCell>
      ))}
    </TableRow>
  );
}
