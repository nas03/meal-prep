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
  const [expiryDate, setExpiryDate] = useState(
    item?.expiryDate ? item.expiryDate.split('T')[0] : ''
  );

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-card shadow-card w-full max-w-md mx-4 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-[17px] font-semibold text-apple-text-primary mb-5">
          {item ? 'Edit Item' : 'Add Item'}
        </h3>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-[12px] font-medium text-apple-text-secondary uppercase tracking-wider mb-1">
              Name *
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full border border-apple-border rounded-btn px-3 py-2 text-[14px] focus:outline-none focus:ring-2 focus:ring-apple-blue"
              placeholder="e.g. Brown rice"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-apple-text-secondary uppercase tracking-wider mb-1">
              Category *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full border border-apple-border rounded-btn px-3 py-2 text-[14px] focus:outline-none focus:ring-2 focus:ring-apple-blue bg-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-apple-text-secondary uppercase tracking-wider mb-1">
                Quantity
              </label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                min="0"
                step="any"
                className="w-full border border-apple-border rounded-btn px-3 py-2 text-[14px] focus:outline-none focus:ring-2 focus:ring-apple-blue"
                placeholder="e.g. 2"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-apple-text-secondary uppercase tracking-wider mb-1">
                Unit
              </label>
              <input
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full border border-apple-border rounded-btn px-3 py-2 text-[14px] focus:outline-none focus:ring-2 focus:ring-apple-blue"
                placeholder="e.g. kg"
              />
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-apple-text-secondary uppercase tracking-wider mb-1">
              Leftover
            </label>
            <input
              value={leftover}
              onChange={(e) => setLeftover(e.target.value)}
              className="w-full border border-apple-border rounded-btn px-3 py-2 text-[14px] focus:outline-none focus:ring-2 focus:ring-apple-blue"
              placeholder="e.g. 0.5kg, half a can"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-apple-text-secondary uppercase tracking-wider mb-1">
              Expiry Date
            </label>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full border border-apple-border rounded-btn px-3 py-2 text-[14px] focus:outline-none focus:ring-2 focus:ring-apple-blue"
            />
          </div>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={alwaysStocked}
              onChange={(e) => setAlwaysStocked(e.target.checked)}
              className="w-4 h-4 accent-apple-blue"
            />
            <span className="text-[14px] text-apple-text-primary">Always stocked</span>
          </label>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 rounded-btn border border-apple-border text-[14px] text-apple-text-secondary hover:bg-apple-bg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name}
              className="flex-1 py-2 rounded-btn bg-apple-blue text-white text-[14px] font-medium hover:bg-apple-blue-hover transition-colors disabled:opacity-40"
            >
              {item ? 'Save Changes' : 'Add Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
