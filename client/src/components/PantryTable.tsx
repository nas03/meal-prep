import { PantryItem } from '../api/client';

interface Props {
  items: PantryItem[];
  onEdit: (item: PantryItem) => void;
  onDelete: (id: number) => void;
  onMoveToGrocery?: (item: PantryItem) => void;
  movingIds?: Set<number>;
  selectedIds: Set<number>;
  onToggleSelect: (id: number) => void;
  onToggleSelectAll: () => void;
}

function EditIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" />
    </svg>
  );
}

// Days until expiry (whole days, local midnight). Negative = already expired.
export function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export const EXPIRY_SOON_DAYS = 5;

function ExpiryBadge({ dateStr }: { dateStr: string }) {
  const days = daysUntil(dateStr);
  const dateLabel = new Date(dateStr).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });

  let cls = 'text-apple-text-secondary';
  let note = '';
  if (days < 0) {
    cls = 'text-red-700 bg-red-50 border border-red-200/60 px-2 py-0.5 rounded-pill text-[11px] font-medium';
    note = `Expired ${Math.abs(days)}d ago`;
  } else if (days === 0) {
    cls = 'text-red-700 bg-red-50 border border-red-200/60 px-2 py-0.5 rounded-pill text-[11px] font-medium';
    note = 'Expires today';
  } else if (days <= EXPIRY_SOON_DAYS) {
    cls = 'text-orange-700 bg-orange-50 border border-orange-200/60 px-2 py-0.5 rounded-pill text-[11px] font-medium';
    note = `In ${days}d`;
  }

  if (note) {
    return <span className={cls} title={dateLabel}>{note}</span>;
  }
  return <span className="text-[13px] text-apple-text-secondary">{dateLabel}</span>;
}

function CartIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.68 13.39a2 2 0 001.98 1.61h9.72a2 2 0 001.98-1.61L23 6H6" />
    </svg>
  );
}

export function PantryTable({ items, onEdit, onDelete, onMoveToGrocery, movingIds, selectedIds, onToggleSelect, onToggleSelectAll }: Props) {
  if (items.length === 0) {
    return (
      <div className="flex items-center justify-center h-40 text-[14px] text-apple-text-secondary">
        No items found.
      </div>
    );
  }

  const allSelected = items.length > 0 && items.every((i) => selectedIds.has(i.id));
  const someSelected = items.some((i) => selectedIds.has(i.id));

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-apple-border bg-apple-bg">
            <th className="w-10 px-5 py-3">
              <input
                type="checkbox"
                checked={allSelected}
                ref={(el) => { if (el) el.indeterminate = someSelected && !allSelected; }}
                onChange={onToggleSelectAll}
                className="w-4 h-4 accent-apple-blue cursor-pointer align-middle"
                title={allSelected ? 'Deselect all' : 'Select all'}
              />
            </th>
            <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Name</th>
            <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Category</th>
            <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Qty</th>
            <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Leftover</th>
            <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Always Stocked</th>
            <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Expiry</th>
            <th className="px-5 py-3" />
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr
              key={item.id}
              className={`border-b border-apple-border last:border-b-0 hover:bg-apple-bg transition-colors ${
                selectedIds.has(item.id) ? 'bg-apple-blue/8' : item.alwaysStocked ? 'bg-blue-50/60' : ''
              } ${movingIds?.has(item.id) ? 'opacity-50' : ''}`}
            >
              <td className="px-5 py-3">
                <input
                  type="checkbox"
                  checked={selectedIds.has(item.id)}
                  onChange={() => onToggleSelect(item.id)}
                  className="w-4 h-4 accent-apple-blue cursor-pointer align-middle"
                />
              </td>
              <td className="px-5 py-3 text-[13px] font-medium text-apple-text-primary">{item.name}</td>
              <td className="px-5 py-3 text-[13px] text-apple-text-secondary">{item.category}</td>
              <td className="px-5 py-3 text-[13px] text-apple-text-secondary">
                {item.quantity != null ? `${item.quantity} ${item.unit ?? ''}`.trim() : '—'}
              </td>
              <td className="px-5 py-3 text-[13px] text-apple-text-secondary">
                {item.leftover
                  ? <span className="inline-flex items-center gap-1 text-[11px] font-medium text-orange-700 bg-orange-50 px-2 py-0.5 rounded-pill border border-orange-200/60">{item.leftover} left</span>
                  : '—'}
              </td>
              <td className="px-5 py-3">
                {item.alwaysStocked && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-apple-blue bg-blue-50 px-2 py-0.5 rounded-pill">
                    ✓ Always
                  </span>
                )}
              </td>
              <td className="px-5 py-3">
                {item.expiryDate ? <ExpiryBadge dateStr={item.expiryDate} /> : <span className="text-[13px] text-apple-text-secondary">—</span>}
              </td>
              <td className="px-5 py-3">
                <div className="flex items-center gap-1 justify-end">
                  {onMoveToGrocery && (
                    <button
                      onClick={() => onMoveToGrocery(item)}
                      disabled={movingIds?.has(item.id)}
                      title="Move to grocery list"
                      className="w-7 h-7 flex items-center justify-center rounded-lg text-apple-text-secondary hover:bg-green-50 hover:text-green-600 transition-colors disabled:opacity-40"
                    >
                      <CartIcon />
                    </button>
                  )}
                  <button
                    onClick={() => onEdit(item)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-apple-text-secondary hover:bg-apple-border hover:text-apple-text-primary transition-colors"
                  >
                    <EditIcon />
                  </button>
                  <button
                    onClick={() => onDelete(item.id)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-apple-text-secondary hover:bg-red-50 hover:text-red-500 transition-colors"
                  >
                    <TrashIcon />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
