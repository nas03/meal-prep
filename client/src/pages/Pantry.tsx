import { useEffect, useMemo, useState } from 'react';
import { api, MealPlanSummary, PantryItem } from '../api/client';
import { PantryTable, daysUntil, EXPIRY_SOON_DAYS } from '../components/PantryTable';
import { PantryModal } from '../components/PantryModal';
import { PlusIcon, TrashIcon } from '../components/icons';

const CATEGORIES = ['All', 'Staples', 'Spices', 'Proteins', 'Vegetables', 'Dairy', 'Canned goods', 'Other'];

export function Pantry() {
  const [items, setItems] = useState<PantryItem[]>([]);
  const [activePlan, setActivePlan] = useState<MealPlanSummary | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [modalItem, setModalItem] = useState<PantryItem | null | undefined>(undefined);
  const [movingIds, setMovingIds] = useState<Set<number>>(new Set());
  const [movedCount, setMovedCount] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [expiringOnly, setExpiringOnly] = useState(false);

  useEffect(() => {
    api.pantry.list().then(setItems).catch(console.error);
    api.mealPlans.list().then((plans) => setActivePlan(plans[0] ?? null)).catch(console.error);
  }, []);

  const expiringCount = useMemo(
    () => items.filter((i) => i.expiryDate && daysUntil(i.expiryDate) <= EXPIRY_SOON_DAYS).length,
    [items]
  );

  const filtered = useMemo(() => {
    const list = items.filter((item) => {
      const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = category === 'All' || item.category === category;
      const matchesExpiring = !expiringOnly || (item.expiryDate != null && daysUntil(item.expiryDate) <= EXPIRY_SOON_DAYS);
      return matchesSearch && matchesCategory && matchesExpiring;
    });
    if (!expiringOnly) return list;
    return [...list].sort((a, b) => {
      if (a.expiryDate && b.expiryDate) return daysUntil(a.expiryDate) - daysUntil(b.expiryDate);
      if (a.expiryDate) return -1;
      if (b.expiryDate) return 1;
      return 0;
    });
  }, [items, search, category, expiringOnly]);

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
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function toggleSelect(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    setSelectedIds((prev) => {
      const allSelected = filtered.length > 0 && filtered.every((i) => prev.has(i.id));
      if (allSelected) {
        const next = new Set(prev);
        filtered.forEach((i) => next.delete(i.id));
        return next;
      }
      const next = new Set(prev);
      filtered.forEach((i) => next.add(i.id));
      return next;
    });
  }

  async function handleBatchDelete() {
    if (selectedIds.size === 0) return;
    if (!confirm(`Delete ${selectedIds.size} selected item${selectedIds.size > 1 ? 's' : ''}?`)) return;
    setDeleting(true);
    const ids = Array.from(selectedIds);
    try {
      await Promise.all(ids.map((id) => api.pantry.delete(id)));
      setItems((prev) => prev.filter((i) => !selectedIds.has(i.id)));
      setSelectedIds(new Set());
    } catch {
      api.pantry.list().then(setItems).catch(console.error);
    } finally {
      setDeleting(false);
    }
  }

  async function handleMoveToGrocery(item: PantryItem) {
    if (!activePlan) return;
    setMovingIds((prev) => new Set(prev).add(item.id));
    try {
      await api.mealPlans.addGrocery(activePlan.id, {
        name: item.name,
        store: 'other',
        estimatedPrice: 0,
      });
      setMovedCount((n) => n + 1);
    } catch {
      // ignore duplicate / network errors
    } finally {
      setMovingIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  }

  return (
    <div className="mx-auto max-w-[1080px] px-6 nav:px-10 pt-8 pb-16">
      {/* Header */}
      <div className="flex items-end justify-between gap-4 mb-5">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[.14em] text-terra mb-1">Your shelves</div>
          <h1 className="font-display text-[34px] font-medium tracking-tight text-ink leading-none">Pantry</h1>
        </div>
        <button
          onClick={() => setModalItem(null)}
          className="flex items-center gap-1.5 text-[13px] font-medium bg-herb text-white rounded-control shadow-btn px-3.5 py-2 hover:bg-herb-ink transition-colors"
        >
          <PlusIcon size={15} /> Add item
        </button>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-3 flex-wrap mb-3">
        <input
          type="search"
          placeholder="Search pantry…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="text-[13px] border border-hairlineControl bg-surface rounded-control px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-herb w-52"
        />
        <div className="ml-auto flex items-center gap-2">
          {selectedIds.size > 0 && (
            <button
              onClick={handleBatchDelete}
              disabled={deleting}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-danger text-white text-[13px] font-medium rounded-control hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              <TrashIcon size={14} />
              {deleting ? 'Deleting…' : `Delete ${selectedIds.size} selected`}
            </button>
          )}
          {movedCount > 0 && (
            <span className="text-[12px] text-herb bg-herb-soft px-2.5 py-1 rounded-pill border border-herb-soft">
              {movedCount} added to grocery list ✓
            </span>
          )}
          {!activePlan && <span className="text-[12px] text-muted italic">No active plan</span>}
        </div>
      </div>

      {/* Category chips + expiring toggle */}
      <div className="flex items-center gap-1.5 flex-wrap mb-5">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`text-[12px] px-3 py-1.5 rounded-pill border transition-colors ${
              category === c
                ? 'bg-herb text-white border-herb'
                : 'border-hairlineControl bg-surface text-muted hover:text-herb hover:border-herb'
            }`}
          >
            {c}
          </button>
        ))}
        {expiringCount > 0 && (
          <button
            onClick={() => setExpiringOnly((v) => !v)}
            className={`ml-1 flex items-center gap-1 text-[12px] px-3 py-1.5 rounded-pill border transition-colors ${
              expiringOnly
                ? 'bg-orange-500 text-white border-orange-500'
                : 'border-orange-200 bg-orange-50 text-orange-700 hover:border-orange-400'
            }`}
            title={`Items expiring within ${EXPIRY_SOON_DAYS} days`}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            Expiring soon ({expiringCount})
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-surface rounded-card shadow-card overflow-hidden">
        <PantryTable
          items={filtered}
          onEdit={(item) => setModalItem(item)}
          onDelete={handleDelete}
          onMoveToGrocery={activePlan ? handleMoveToGrocery : undefined}
          movingIds={movingIds}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onToggleSelectAll={toggleSelectAll}
        />
      </div>

      {modalItem !== undefined && (
        <PantryModal item={modalItem} onSave={handleSave} onClose={() => setModalItem(undefined)} />
      )}
    </div>
  );
}
