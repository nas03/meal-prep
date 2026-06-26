import { PantryItem } from '../api/client';

interface Props {
  items: PantryItem[];
  onEdit: (item: PantryItem) => void;
  onDelete: (id: number) => void;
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

export function PantryTable({ items, onEdit, onDelete }: Props) {
  if (items.length === 0) {
    return (
      <div className="flex items-center justify-center h-40 text-[14px] text-apple-text-secondary">
        No items found.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-apple-border bg-apple-bg">
            <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Name</th>
            <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Category</th>
            <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Qty</th>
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
                item.alwaysStocked ? 'bg-blue-50/60' : ''
              }`}
            >
              <td className="px-5 py-3 text-[13px] font-medium text-apple-text-primary">{item.name}</td>
              <td className="px-5 py-3 text-[13px] text-apple-text-secondary">{item.category}</td>
              <td className="px-5 py-3 text-[13px] text-apple-text-secondary">
                {item.quantity != null ? `${item.quantity} ${item.unit ?? ''}`.trim() : '—'}
              </td>
              <td className="px-5 py-3">
                {item.alwaysStocked && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-apple-blue bg-blue-50 px-2 py-0.5 rounded-pill">
                    ✓ Always
                  </span>
                )}
              </td>
              <td className="px-5 py-3 text-[13px] text-apple-text-secondary">
                {item.expiryDate
                  ? new Date(item.expiryDate).toLocaleDateString('en-AU', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : '—'}
              </td>
              <td className="px-5 py-3">
                <div className="flex items-center gap-1 justify-end">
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
