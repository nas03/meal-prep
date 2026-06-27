import { useEffect, useMemo, useState } from 'react';
import { api, MealPlanSummary, PantryItem } from '../api/client';
import { PantryTable, daysUntil, EXPIRY_SOON_DAYS } from '../components/PantryTable';
import { PantryModal } from '../components/PantryModal';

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

  // Count of items expiring within the threshold (or already expired)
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
    // When filtering to expiring items, surface the soonest first. Otherwise keep
    // the server's default order (always-stocked first, then alphabetical).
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
        // deselect the currently-filtered items
        const next = new Set(prev);
        filtered.forEach((i) => next.delete(i.id));
        return next;
      }
      // select all currently-filtered items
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
      // refresh from server to reflect whatever succeeded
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
    <div className="flex flex-col h-screen">
      {/* Top bar — glass, two rows */}
      <div className="bg-white/60 backdrop-blur-xl backdrop-saturate-[1.75] border-b border-white/40 shadow-glass-md">
        {/* Row 1: search + add button */}
        <div className="flex items-center gap-3 px-6 pt-4 pb-2">
          <input
            type="search"
            placeholder="Search pantry…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="text-[13px] border border-white/50 bg-white/60 rounded-btn px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-apple-blue w-52"
          />
          <div className="ml-auto flex items-center gap-2">
            {selectedIds.size > 0 && (
              <button
                onClick={handleBatchDelete}
                disabled={deleting}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-red-500 text-white text-[13px] font-medium rounded-btn hover:bg-red-600 shadow-glass-btn transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
                </svg>
                {deleting ? 'Deleting…' : `Delete ${selectedIds.size} selected`}
              </button>
            )}
            {movedCount > 0 && (
              <span className="text-[12px] text-green-600 bg-green-50 px-2.5 py-1 rounded-pill border border-green-200 whitespace-nowrap">
                {movedCount} added to grocery list ✓
              </span>
            )}
            {!activePlan && (
              <span className="text-[12px] text-apple-text-secondary italic">No active plan</span>
            )}
            <button
              onClick={() => setModalItem(null)}
              className="px-4 py-1.5 bg-apple-blue text-white text-[13px] font-medium rounded-btn hover:bg-apple-blue-hover shadow-glass-btn transition-colors whitespace-nowrap"
            >
              + Add Item
            </button>
          </div>
        </div>
        {/* Row 2: category filters + expiring toggle */}
        <div className="flex items-center gap-1.5 px-6 pb-3 flex-wrap">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`text-[12px] px-3 py-1 rounded-pill border transition-colors ${
                category === c
                  ? 'bg-apple-blue text-white border-apple-blue shadow-glass-btn'
                  : 'border-white/50 bg-white/40 text-apple-text-secondary hover:border-apple-blue hover:text-apple-blue'
              }`}
            >
              {c}
            </button>
          ))}
          {expiringCount > 0 && (
            <button
              onClick={() => setExpiringOnly((v) => !v)}
              className={`ml-1 flex items-center gap-1 text-[12px] px-3 py-1 rounded-pill border transition-colors ${
                expiringOnly
                  ? 'bg-orange-500 text-white border-orange-500 shadow-glass-btn'
                  : 'border-orange-200 bg-orange-50 text-orange-700 hover:border-orange-400'
              }`}
              title={`Items expiring within ${EXPIRY_SOON_DAYS} days`}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              Expiring soon ({expiringCount})
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-y-auto bg-white/30 backdrop-blur-sm">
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
        <PantryModal
          item={modalItem}
          onSave={handleSave}
          onClose={() => setModalItem(undefined)}
        />
      )}
    </div>
  );
}
