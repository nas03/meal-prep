import { useEffect, useState } from 'react';
import { PantryItem } from '../api/client';

const CATEGORIES = ['Staples', 'Spices', 'Proteins', 'Vegetables', 'Dairy', 'Canned goods', 'Other'];

interface Props {
  item?: PantryItem | null;
  onSave: (data: Omit<PantryItem, 'id' | 'updatedAt'>) => void;
  onClose: () => void;
}

export function PantryModal({ item, onSave, onClose }: Props) {
  const [name, setName] = useState(item?.name ?? '');
  const [category, setCategory] = useState(item?.category ?? 'Staples');
  const [quantity, setQuantity] = useState(item?.quantity?.toString() ?? '');
  const [unit, setUnit] = useState(item?.unit ?? '');
  const [leftover, setLeftover] = useState(item?.leftover ?? '');
  const [alwaysStocked, setAlwaysStocked] = useState(item?.alwaysStocked ?? false);
  const [expiryDate, setExpiryDate] = useState(item?.expiryDate ? item.expiryDate.split('T')[0] : '');

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave({
      name,
      category,
      quantity: quantity ? parseFloat(quantity) : null,
      unit: unit || null,
      leftover: leftover || null,
      alwaysStocked,
      expiryDate: expiryDate || null,
    });
  }

  const inputCls = 'w-full border border-hairlineControl rounded-control px-3 py-2 text-[14px] bg-surface focus:outline-none focus:ring-2 focus:ring-herb';
  const labelCls = 'block text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-1';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-surfaceWarmLight rounded-card shadow-modal border border-hairlineControl w-full max-w-md mx-4 p-6" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display text-[20px] font-medium text-ink mb-5">{item ? 'Edit item' : 'Add item'}</h3>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className={labelCls}>Name *</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required className={inputCls} placeholder="e.g. Brown rice" />
          </div>
          <div>
            <label className={labelCls}>Category *</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Quantity</label>
              <input type="number" value={quantity} onChange={(e) => setQuantity(e.target.value)} min="0" step="any" className={inputCls} placeholder="e.g. 2" />
            </div>
            <div>
              <label className={labelCls}>Unit</label>
              <input value={unit} onChange={(e) => setUnit(e.target.value)} className={inputCls} placeholder="e.g. kg" />
            </div>
          </div>
          <div>
            <label className={labelCls}>Leftover</label>
            <input value={leftover} onChange={(e) => setLeftover(e.target.value)} className={inputCls} placeholder="e.g. 0.5kg, half a can" />
          </div>
          <div>
            <label className={labelCls}>Expiry date</label>
            <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className={inputCls} />
          </div>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={alwaysStocked} onChange={(e) => setAlwaysStocked(e.target.checked)} className="w-4 h-4 accent-herb" />
            <span className="text-[14px] text-ink">Always stocked</span>
          </label>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 rounded-control border border-hairlineControl text-[14px] text-muted hover:bg-surfaceWarm transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={!name} className="flex-1 py-2 rounded-control bg-herb text-white text-[14px] font-medium hover:bg-herb-ink transition-colors disabled:opacity-40">
              {item ? 'Save changes' : 'Add item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
