import { useState } from 'react';
import { GroceryItem, MealPlan, api } from '../api/client';
import { lineTotal, sumTotals } from '../lib/pricing';

interface Props {
  plan: MealPlan;
  onRefresh: () => void;
}

function formatPrice(n: number) {
  return `$${n.toFixed(2)}`;
}

function SpinnerMini() {
  return (
    <svg className="animate-spin" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0" strokeOpacity="0.25" />
      <path d="M21 12a9 9 0 00-9-9" />
    </svg>
  );
}

// ── Add / Edit modal ─────────────────────────────────────────────────────────

function GroceryItemModal({
  planId,
  item,
  onClose,
  onSave,
}: {
  planId: number;
  item: GroceryItem | null;
  onClose: () => void;
  onSave: () => void;
}) {
  const [name, setName] = useState(item?.name ?? '');
  const [store, setStore] = useState(item?.store ?? 'coles');
  // Strip any accidental "× " prefix so the input shows the raw value
  const [quantity, setQuantity] = useState((item?.quantity ?? '').replace(/^[×x]\s*/, ''));
  const [price, setPrice] = useState(item ? String(item.estimatedPrice) : '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSave() {
    const estimatedPrice = parseFloat(price);
    if (!name.trim() || !store || isNaN(estimatedPrice) || estimatedPrice < 0) {
      setError('Name, store, and a valid price are required.');
      return;
    }
    setSaving(true);
    try {
      if (item) {
        await api.mealPlans.updateGrocery(planId, item.id, {
          name: name.trim(), store, quantity: quantity.trim() || null, estimatedPrice,
        });
      } else {
        await api.mealPlans.addGrocery(planId, {
          name: name.trim(), store, quantity: quantity.trim() || undefined, estimatedPrice,
        });
      }
      onSave();
    } catch {
      setError('Failed to save. Please try again.');
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/25 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative bg-white/75 backdrop-blur-2xl backdrop-saturate-[1.8] rounded-card shadow-glass-lg border border-white/50 w-[360px] p-6"
        onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') onClose(); }}
      >
        <h3 className="text-[16px] font-semibold text-apple-text-primary mb-4">
          {item ? 'Edit Item' : 'Add Item'}
        </h3>
        {error && <p className="text-[12px] text-red-500 mb-3">{error}</p>}
        <div className="space-y-3">
          <div>
            <label className="text-[12px] font-medium text-apple-text-secondary mb-1 block">Name</label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full text-[13px] bg-white/60 border border-white/60 rounded-btn px-3 py-2 focus:outline-none focus:ring-2 focus:ring-apple-blue"
              placeholder="e.g. Chicken breast"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[12px] font-medium text-apple-text-secondary mb-1 block">Qty / Size</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-apple-text-secondary pointer-events-none select-none">×</span>
                <input
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full text-[13px] bg-white/60 border border-white/60 rounded-btn pl-6 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-apple-blue"
                  placeholder="2, 500g, 3 cans…"
                />
              </div>
            </div>
            <div>
              <label className="text-[12px] font-medium text-apple-text-secondary mb-1 block">Store</label>
              <select
                value={store}
                onChange={(e) => setStore(e.target.value)}
                className="w-full text-[13px] bg-white/60 border border-white/60 rounded-btn px-3 py-2 focus:outline-none focus:ring-2 focus:ring-apple-blue"
              >
                <option value="coles">Coles</option>
                <option value="woolworths">Woolworths</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-[12px] font-medium text-apple-text-secondary mb-1 block">Unit price (AUD)</label>
            <input
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              type="number" min="0" step="0.01"
              className="w-full text-[13px] bg-white/60 border border-white/60 rounded-btn px-3 py-2 focus:outline-none focus:ring-2 focus:ring-apple-blue"
              placeholder="0.00"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <button onClick={onClose} className="px-4 py-2 text-[13px] text-apple-text-secondary hover:text-apple-text-primary">Cancel</button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 text-[13px] bg-apple-blue text-white rounded-btn hover:bg-apple-blue-hover shadow-glass-btn disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Panel ─────────────────────────────────────────────────────────────────────

export function GroceryPanel({ plan, onRefresh }: Props) {
  const [modalItem, setModalItem] = useState<GroceryItem | null | undefined>(undefined);
  // Track which items are currently being toggled (for loading state only)
  const [togglingIds, setTogglingIds] = useState<Set<number>>(new Set());
  const [deletingIds, setDeletingIds] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');

  const total = sumTotals(plan.groceries);
  const checkedCount = plan.groceries.filter((g) => g.pantryItemId !== null).length;
  const allChecked = plan.groceries.length > 0 && checkedCount === plan.groceries.length;

  const byStore = plan.groceries.reduce<Record<string, GroceryItem[]>>((acc, g) => {
    const key = g.store.charAt(0).toUpperCase() + g.store.slice(1);
    if (!acc[key]) acc[key] = [];
    acc[key].push(g);
    return acc;
  }, {});

  const storeOrder = ['Coles', 'Woolworths'];
  const stores = [
    ...storeOrder.filter((s) => byStore[s]),
    ...Object.keys(byStore).filter((s) => !storeOrder.includes(s)),
  ];

  // ── Single-item check/uncheck primitives (DB-backed via pantryItemId) ──────
  async function checkItem(item: GroceryItem) {
    if (item.pantryItemId !== null) return;
    const created = await api.pantry.create({
      name: item.name,
      category: 'Other',
      quantity: null,
      unit: null,
      leftover: null,
      alwaysStocked: false,
      expiryDate: null,
    });
    await api.mealPlans.updateGrocery(plan.id, item.id, { pantryItemId: created.id });
  }

  async function uncheckItem(item: GroceryItem) {
    if (item.pantryItemId === null) return;
    // best-effort delete; idempotent server-side, so a missing record is fine
    try { await api.pantry.delete(item.pantryItemId); } catch { /* already gone */ }
    await api.mealPlans.updateGrocery(plan.id, item.id, { pantryItemId: null });
  }

  // Checked state comes from DB: item.pantryItemId !== null
  async function handleToggle(item: GroceryItem) {
    if (togglingIds.has(item.id)) return;
    setTogglingIds((prev) => new Set(prev).add(item.id));
    try {
      if (item.pantryItemId !== null) await uncheckItem(item);
      else await checkItem(item);
      onRefresh(); // re-fetch plan so pantryItemId updates in the list
    } catch {
      // ignore — toggling errors leave UI unchanged
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  }

  // Open a clean, printable grocery list (grouped by store) in a new window.
  function handlePrint() {
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
    const sections = stores.map((store) => {
      const rows = byStore[store].map((it) => `
        <tr>
          <td class="chk"></td>
          <td>${esc(it.name)}${it.quantity ? ` <span class="qty">× ${esc(it.quantity)}</span>` : ''}</td>
          <td class="price">${formatPrice(lineTotal(it))}</td>
        </tr>`).join('');
      return `<h2>${esc(store)}</h2><table>${rows}</table>`;
    }).join('');

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Grocery List</title>
      <style>
        * { font-family: -apple-system, system-ui, sans-serif; }
        body { margin: 32px; color: #1d1d1f; }
        h1 { font-size: 20px; margin: 0 0 4px; }
        .sub { color: #86868b; font-size: 13px; margin: 0 0 20px; }
        h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: #0071e3; margin: 18px 0 6px; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 6px 4px; border-bottom: 1px solid #eee; font-size: 14px; vertical-align: top; }
        .chk { width: 18px; }
        .chk::before { content: ''; display: inline-block; width: 13px; height: 13px; border: 1.5px solid #999; border-radius: 3px; }
        .qty { color: #86868b; font-size: 12px; }
        .price { text-align: right; white-space: nowrap; color: #515154; }
        .total { margin-top: 20px; font-size: 15px; font-weight: 600; text-align: right; }
        @media print { body { margin: 12px; } }
      </style></head><body>
      <h1>Grocery List</h1>
      <p class="sub">Budget ${formatPrice(plan.budget)} · Estimated total ${formatPrice(total)}</p>
      ${sections}
      <p class="total">Total: ${formatPrice(total)} / ${formatPrice(plan.budget)}</p>
      <script>window.onload = () => window.print();</script>
      </body></html>`;

    const w = window.open('', '_blank', 'width=640,height=800');
    if (!w) return;
    w.document.write(html);
    w.document.close();
  }

  // Check-all / uncheck-all: acts on every item that still needs changing.
  async function handleToggleAll() {
    if (bulkBusy || plan.groceries.length === 0) return;
    setBulkBusy(true);
    try {
      const action = allChecked ? uncheckItem : checkItem;
      await Promise.all(plan.groceries.map((item) => action(item)));
      onRefresh();
    } catch {
      onRefresh(); // refresh to reflect whatever did succeed
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleDelete(itemId: number) {
    setDeletingIds((prev) => new Set(prev).add(itemId));
    try {
      await api.mealPlans.deleteGrocery(plan.id, itemId);
      onRefresh();
    } catch {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  }

  function startEditBudget() {
    setBudgetInput(plan.budget.toFixed(2));
    setEditingBudget(true);
  }

  async function commitBudget() {
    setEditingBudget(false);
    const budget = parseFloat(budgetInput);
    if (isNaN(budget) || budget < 0 || budget === plan.budget) return;
    try {
      await api.mealPlans.update(plan.id, { budget });
      onRefresh();
    } catch { /* revert silently */ }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-white/40 bg-white/60 backdrop-blur-xl backdrop-saturate-[1.75]">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-semibold text-apple-text-primary tracking-tight">Grocery List</h2>
          <button
            onClick={() => setModalItem(null)}
            title="Add item"
            className="w-5 h-5 flex items-center justify-center rounded-full bg-apple-blue text-white text-[14px] leading-none hover:bg-apple-blue-hover shadow-glass-btn transition-all"
          >
            +
          </button>
          {plan.groceries.length > 0 && (
            <button
              onClick={handleToggleAll}
              disabled={bulkBusy}
              title={allChecked ? 'Remove all from pantry' : 'Add all to pantry'}
              className="flex items-center gap-1 text-[11px] font-medium text-apple-blue hover:text-apple-blue-hover px-2 py-0.5 rounded-pill hover:bg-apple-blue/10 transition-all disabled:opacity-50"
            >
              {bulkBusy ? (
                <SpinnerMini />
              ) : (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
              {allChecked ? 'Uncheck all' : 'Check all'}
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          {plan.groceries.length > 0 && (
            <button
              onClick={handlePrint}
              title="Print grocery list"
              className="w-7 h-7 flex items-center justify-center rounded-lg text-apple-text-secondary hover:bg-white/60 hover:shadow-glass-btn transition-all"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
            </button>
          )}
          {editingBudget ? (
            <div className="flex items-center gap-1">
              <span className="text-[12px] text-apple-text-secondary">{formatPrice(total)} / $</span>
              <input
                autoFocus
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                onBlur={commitBudget}
                onKeyDown={(e) => { if (e.key === 'Enter') commitBudget(); if (e.key === 'Escape') setEditingBudget(false); }}
                type="number" min="0" step="1"
                className="w-20 text-[12px] border border-apple-blue rounded px-1.5 py-0.5 focus:outline-none bg-white/70"
              />
            </div>
          ) : (
            <button
              onClick={startEditBudget}
              title="Click to edit budget"
              className="text-xs font-medium px-3 py-1 rounded-pill bg-[#e8f4e8]/80 text-[#2d7a2d] hover:bg-[#d4edda]/80 backdrop-blur-sm border border-green-200/40 transition-all"
            >
              {formatPrice(total)} / {formatPrice(plan.budget)}
            </button>
          )}
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {plan.groceries.length === 0 && (
          <div className="flex flex-col items-center justify-center h-32 text-[13px] text-apple-text-secondary">
            No items.{' '}
            <button onClick={() => setModalItem(null)} className="text-apple-blue hover:underline mt-1">Add one</button>
          </div>
        )}
        {stores.map((store) => {
          const storeItems = byStore[store];
          const storeTotal = storeItems.reduce((s, g) => s + lineTotal(g), 0);
          const storeChecked = storeItems.filter((g) => g.pantryItemId !== null).length;
          const isColes = store.toLowerCase() === 'coles';
          const isWoolies = store.toLowerCase() === 'woolworths';
          const headerBg = isColes ? 'bg-red-50/80' : isWoolies ? 'bg-green-50/80' : 'bg-white/40';
          const accentColor = isColes ? 'text-red-600' : isWoolies ? 'text-green-700' : 'text-apple-blue';
          const badgeBg = isColes ? 'bg-red-100 text-red-700' : isWoolies ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-700';
          const borderColor = isColes ? 'border-red-200/60' : isWoolies ? 'border-green-200/60' : 'border-white/30';

          return (
            <div key={store} className="mb-1 last:mb-0">
              {/* Store header */}
              <div className={`sticky top-0 z-10 flex items-center justify-between px-4 py-2.5 ${headerBg} backdrop-blur-sm border-b ${borderColor}`}>
                <div className="flex items-center gap-2">
                  {isColes && (
                    <span className="text-[15px]">🔴</span>
                  )}
                  {isWoolies && (
                    <span className="text-[15px]">🟢</span>
                  )}
                  <span className={`text-[13px] font-semibold ${accentColor}`}>{store}</span>
                  <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded-full ${badgeBg}`}>
                    {storeChecked}/{storeItems.length}
                  </span>
                </div>
                <span className={`text-[12px] font-semibold tabular-nums ${accentColor}`}>
                  {formatPrice(storeTotal)}
                </span>
              </div>

              {storeItems.map((item) => {
                const isChecked = item.pantryItemId !== null;
                const isToggling = togglingIds.has(item.id);
                const isDeleting = deletingIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-2.5 px-4 py-2.5 border-b border-white/20 last:border-b-0 hover:bg-white/40 transition-colors group ${isDeleting ? 'opacity-40 pointer-events-none' : ''}`}
                  >
                    {/* Checkbox */}
                    <button
                      onClick={() => handleToggle(item)}
                      disabled={isToggling}
                      title={isChecked ? 'Remove from pantry' : 'Add to pantry'}
                      className={`w-[16px] h-[16px] flex-shrink-0 rounded border-[1.5px] flex items-center justify-center transition-all ${
                        isChecked
                          ? 'bg-green-500 border-green-500 shadow-[0_2px_6px_rgba(34,197,94,0.4)]'
                          : isToggling
                          ? 'border-apple-border opacity-50'
                          : 'border-apple-border hover:border-apple-blue cursor-pointer'
                      }`}
                    >
                      {isChecked && (
                        <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                          <path d="M1 4l3 3 5-6" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>

                    {/* Name */}
                    <span className={`flex-1 min-w-0 text-[13px] truncate ${isChecked ? 'line-through text-apple-text-secondary' : 'text-apple-text-primary'}`}>
                      {item.name}
                    </span>

                    {/* Quantity badge */}
                    {item.quantity && (
                      <span className="flex-shrink-0 text-[11px] font-medium text-apple-text-secondary bg-black/6 px-2 py-0.5 rounded-pill">
                        × {item.quantity}
                      </span>
                    )}

                    {/* Price */}
                    <span className="text-[13px] text-apple-text-secondary flex-shrink-0 tabular-nums">
                      {formatPrice(lineTotal(item))}
                    </span>

                    {/* Edit */}
                    <button
                      onClick={() => setModalItem(item)}
                      title="Edit"
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 text-apple-text-secondary hover:text-apple-blue flex-shrink-0"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>

                    {/* Delete */}
                    <button
                      onClick={() => handleDelete(item.id)}
                      title="Delete"
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 text-apple-text-secondary hover:text-red-500 flex-shrink-0"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
                        <path d="M10 11v6M14 11v6" />
                      </svg>
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Modal */}
      {modalItem !== undefined && (
        <GroceryItemModal
          planId={plan.id}
          item={modalItem}
          onClose={() => setModalItem(undefined)}
          onSave={() => { setModalItem(undefined); onRefresh(); }}
        />
      )}
    </div>
  );
}
