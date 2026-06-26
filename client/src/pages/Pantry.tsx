import { useEffect, useMemo, useState } from 'react';
import { api, PantryItem } from '../api/client';
import { PantryTable } from '../components/PantryTable';
import { PantryModal } from '../components/PantryModal';

const CATEGORIES = ['All', 'Staples', 'Spices', 'Proteins', 'Vegetables', 'Dairy', 'Canned goods', 'Other'];

export function Pantry() {
  const [items, setItems] = useState<PantryItem[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [modalItem, setModalItem] = useState<PantryItem | null | undefined>(undefined);

  useEffect(() => {
    api.pantry.list().then(setItems).catch(console.error);
  }, []);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = category === 'All' || item.category === category;
      return matchesSearch && matchesCategory;
    });
  }, [items, search, category]);

  async function handleSave(data: Omit<PantryItem, 'id' | 'updatedAt'>) {
    if (modalItem) {
      const updated = await api.pantry.update(modalItem.id, data);
      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
    } else {
      const created = await api.pantry.create(data);
      setItems((prev) => [...prev, created]);
    }
    setModalItem(undefined);
  }

  async function handleDelete(id: number) {
    if (!confirm('Delete this item?')) return;
    await api.pantry.delete(id);
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  return (
    <div className="flex flex-col h-screen">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-6 py-4 bg-white border-b border-apple-border flex-wrap">
        <input
          type="search"
          placeholder="Search pantry…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="text-[13px] border border-apple-border rounded-btn px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-apple-blue w-48"
        />
        <div className="flex items-center gap-1.5 flex-wrap">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`text-[12px] px-3 py-1 rounded-pill border transition-colors ${
                category === c
                  ? 'bg-apple-blue text-white border-apple-blue'
                  : 'border-apple-border text-apple-text-secondary hover:border-apple-blue hover:text-apple-blue'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <button
          onClick={() => setModalItem(null)}
          className="ml-auto px-4 py-1.5 bg-apple-blue text-white text-[13px] font-medium rounded-btn hover:bg-apple-blue-hover transition-colors"
        >
          + Add Item
        </button>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-y-auto bg-white">
        <PantryTable
          items={filtered}
          onEdit={(item) => setModalItem(item)}
          onDelete={handleDelete}
        />
      </div>

      {/* Modal — undefined = closed, null = adding new, PantryItem = editing */}
      {modalItem !== undefined && (
        <PantryModal
          item={modalItem}
          onSave={handleSave}
          onClose={() => setModalItem(undefined)}
        />
      )}
    </div>
  );
}
