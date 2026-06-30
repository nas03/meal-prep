import { useState } from 'react';
import { GroceryItem, MealPlan, api } from '../api/client';
import { lineTotal, sumTotals } from '../lib/pricing';
import { CheckIcon, PencilIcon, TrashIcon, PrinterIcon, PlusIcon } from './icons';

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

const STORES = [
  { key: 'coles', label: 'Coles', dot: '#C53A2B' },
  { key: 'woolworths', label: 'Woolworths', dot: '#2E7D32' },
  { key: 'other', label: 'Other', dot: '#8C8579' },
];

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
          name: name.trim(),
          store,
          quantity: quantity.trim() || null,
          estimatedPrice,
        });
      } else {
        await api.mealPlans.addGrocery(planId, {
          name: name.trim(),
          store,
          quantity: quantity.trim() || undefined,
          estimatedPrice,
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
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative bg-surfaceWarmLight rounded-card shadow-modal border border-hairlineControl w-[380px] p-6"
        onKeyDown={(e) => {
          if (e.key === 'Enter') handleSave();
          if (e.key === 'Escape') onClose();
        }}
      >
        <h3 className="font-display text-[20px] font-medium text-ink mb-4">
          {item ? 'Edit item' : 'Add item'}
        </h3>
        {error && <p className="text-[12px] text-danger mb-3">{error}</p>}
        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-1 block">Name</label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full text-[13.5px] bg-surface border border-hairlineControl rounded-control px-3 py-2 focus:outline-none focus:ring-2 focus:ring-herb"
              placeholder="e.g. Chicken breast"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-1 block">Qty / size</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13.5px] text-muted pointer-events-none select-none">×</span>
                <input
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full text-[13.5px] bg-surface border border-hairlineControl rounded-control pl-6 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-herb"
                  placeholder="2, 500g, 3 cans…"
                />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-1 block">Unit price</label>
              <input
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                type="number"
                min="0"
                step="0.01"
                className="w-full text-[13.5px] bg-surface border border-hairlineControl rounded-control px-3 py-2 focus:outline-none focus:ring-2 focus:ring-herb"
                placeholder="0.00"
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-1 block">Store</label>
            <div className="grid grid-cols-3 gap-1.5 bg-surfaceWarm rounded-control p-1 border border-hairlineControl">
              {STORES.map((s) => (
                <button
                  key={s.key}
                  onClick={() => setStore(s.key)}
                  className={`flex items-center justify-center gap-1.5 text-[12px] font-medium rounded-control px-2 py-1.5 transition-colors ${
                    store === s.key ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: s.dot }} />
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <button onClick={onClose} className="px-4 py-2 text-[13px] text-muted hover:text-ink">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 text-[13px] bg-herb text-white rounded-control shadow-btn hover:bg-herb-ink disabled:opacity-50 transition-colors"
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
  const [togglingIds, setTogglingIds] = useState<Set<number>>(new Set());
  const [deletingIds, setDeletingIds] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');

  const total = sumTotals(plan.groceries);
  const checkedCount = plan.groceries.filter((g) => g.pantryItemId !== null).length;
  const allChecked = plan.groceries.length > 0 && checkedCount === plan.groceries.length;
  const budgetPct = plan.budget > 0 ? Math.min(100, Math.round((total / plan.budget) * 100)) : 0;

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
    try {
      await api.pantry.delete(item.pantryItemId);
    } catch {
      /* already gone */
    }
    await api.mealPlans.updateGrocery(plan.id, item.id, { pantryItemId: null });
  }

  async function handleToggle(item: GroceryItem) {
    if (togglingIds.has(item.id)) return;
    setTogglingIds((prev) => new Set(prev).add(item.id));
    try {
      if (item.pantryItemId !== null) await uncheckItem(item);
      else await checkItem(item);
      onRefresh();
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
    const esc = (s: string) =>
      s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
    const sections = stores
      .map((store) => {
        const rows = byStore[store]
          .map(
            (it) => `
        <tr>
          <td class="chk"></td>
          <td>${esc(it.name)}${it.quantity ? ` <span class="qty">× ${esc(it.quantity)}</span>` : ''}</td>
          <td class="price">${formatPrice(lineTotal(it))}</td>
        </tr>`
          )
          .join('');
        return `<h2>${esc(store)}</h2><table>${rows}</table>`;
      })
      .join('');

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Grocery List</title>
      <style>
        * { font-family: 'Hanken Grotesk', system-ui, sans-serif; }
        body { margin: 32px; color: #221F1A; }
        h1 { font-family: Newsreader, Georgia, serif; font-size: 22px; margin: 0 0 4px; }
        .sub { color: #8C8579; font-size: 13px; margin: 0 0 20px; }
        h2 { font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: #2E6B4A; margin: 18px 0 6px; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 6px 4px; border-bottom: 1px solid #EDE6D7; font-size: 14px; vertical-align: top; }
        .chk { width: 18px; }
        .chk::before { content: ''; display: inline-block; width: 13px; height: 13px; border: 1.5px solid #A39B89; border-radius: 3px; }
        .qty { color: #8C8579; font-size: 12px; }
        .price { text-align: right; white-space: nowrap; color: #33302A; }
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

  async function handleToggleAll() {
    if (bulkBusy || plan.groceries.length === 0) return;
    setBulkBusy(true);
    try {
      const action = allChecked ? uncheckItem : checkItem;
      await Promise.all(plan.groceries.map((item) => action(item)));
      onRefresh();
    } catch {
      onRefresh();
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
    } catch {
      /* revert silently */
    }
  }

  const storeTint = (store: string) => {
    const s = store.toLowerCase();
    if (s === 'coles') return { bg: '#FBEDEB', text: '#C53A2B', dot: '#C53A2B' };
    if (s === 'woolworths') return { bg: '#EBF5EC', text: '#2E7D32', dot: '#2E7D32' };
    return { bg: '#FBF8F1', text: '#8C8579', dot: '#8C8579' };
  };

  return (
    <div className="flex flex-col">
      {/* Action row */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <button
          onClick={() => setModalItem(null)}
          className="flex items-center gap-1.5 text-[13px] font-medium bg-herb text-white rounded-control shadow-btn px-3.5 py-2 hover:bg-herb-ink transition-colors"
        >
          <PlusIcon size={15} /> Add
        </button>
        <div className="flex items-center gap-2">
          {plan.groceries.length > 0 && (
            <>
              <button
                onClick={handleToggleAll}
                disabled={bulkBusy}
                className="flex items-center gap-1 text-[12px] font-medium text-herb hover:text-herb-ink px-2 py-1 disabled:opacity-50"
              >
                {bulkBusy ? <SpinnerMini /> : <CheckIcon size={13} />}
                {allChecked ? 'Uncheck all' : 'Check all'}
              </button>
              <button
                onClick={handlePrint}
                title="Print grocery list"
                className="w-8 h-8 grid place-items-center rounded-control text-muted hover:bg-surfaceWarm hover:text-ink transition-colors"
              >
                <PrinterIcon size={16} />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Budget panel */}
      <div className="bg-herb-deep rounded-card p-5 mb-5 text-white">
        <div className="flex items-end justify-between gap-3">
          <div className="flex items-baseline gap-1.5">
            {editingBudget ? (
              <div className="flex items-baseline gap-1">
                <span className="font-display text-[30px] font-medium leading-none">{formatPrice(total)}</span>
                <span className="text-white/60 text-[13px]">/ $</span>
                <input
                  autoFocus
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  onBlur={commitBudget}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitBudget();
                    if (e.key === 'Escape') setEditingBudget(false);
                  }}
                  type="number"
                  min="0"
                  step="1"
                  className="w-20 bg-white/10 border border-white/20 rounded px-2 py-0.5 text-[14px] text-white focus:outline-none"
                />
              </div>
            ) : (
              <button onClick={startEditBudget} title="Click to edit budget" className="flex items-baseline gap-1.5 text-left">
                <span className="font-display text-[30px] font-medium leading-none">{formatPrice(total)}</span>
                <span className="text-white/60 text-[13px]">/ {formatPrice(plan.budget)} budget</span>
              </button>
            )}
          </div>
          <span className="text-[13px] text-white/80">
            {checkedCount} of {plan.groceries.length} bought
          </span>
        </div>
        <div className="mt-3 h-2 rounded-full bg-white/15 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-herb-light to-herb-lighter"
            style={{ width: `${budgetPct}%` }}
          />
        </div>
      </div>

      {/* Store groups */}
      {plan.groceries.length === 0 ? (
        <div className="bg-surface rounded-card shadow-card p-8 text-center text-[13px] text-muted">
          No items yet.{' '}
          <button onClick={() => setModalItem(null)} className="text-herb hover:underline">
            Add one
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {stores.map((store) => {
            const storeItems = byStore[store];
            const storeTotal = storeItems.reduce((s, g) => s + lineTotal(g), 0);
            const storeChecked = storeItems.filter((g) => g.pantryItemId !== null).length;
            const tint = storeTint(store);
            return (
              <div key={store} className="bg-surface rounded-card shadow-card overflow-hidden">
                {/* Store header */}
                <div
                  className="flex items-center justify-between px-4 py-2.5 border-b border-hairlineRow"
                  style={{ background: tint.bg }}
                >
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: tint.dot }} />
                    <span className="text-[13px] font-semibold" style={{ color: tint.text }}>
                      {store}
                    </span>
                    <span
                      className="text-[11px] font-medium px-1.5 py-0.5 rounded-pill"
                      style={{ background: 'rgba(255,255,255,.6)', color: tint.text }}
                    >
                      {storeChecked}/{storeItems.length}
                    </span>
                  </div>
                  <span className="text-[12.5px] font-semibold tabular-nums" style={{ color: tint.text }}>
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
                      className={`flex items-center gap-2.5 px-4 py-2.5 border-b border-hairlineRow last:border-b-0 hover:bg-surfaceWarm/60 transition-colors group ${
                        isDeleting ? 'opacity-40 pointer-events-none' : ''
                      }`}
                    >
                      <button
                        onClick={() => handleToggle(item)}
                        disabled={isToggling}
                        title={isChecked ? 'Remove from pantry' : 'Add to pantry'}
                        className={`w-[18px] h-[18px] flex-shrink-0 rounded border-[1.5px] flex items-center justify-center transition-all ${
                          isChecked
                            ? 'bg-herb border-herb'
                            : isToggling
                            ? 'border-hairlineControl opacity-50'
                            : 'border-hairlineControl hover:border-herb cursor-pointer'
                        }`}
                      >
                        {isChecked && <CheckIcon size={11} className="text-white" />}
                      </button>

                      <span
                        className={`flex-1 min-w-0 text-[13.5px] truncate ${
                          isChecked ? 'line-through text-muted' : 'text-ink'
                        }`}
                      >
                        {item.name}
                      </span>

                      {item.quantity && (
                        <span className="flex-shrink-0 text-[11px] font-medium text-muted bg-hairlineRow px-2 py-0.5 rounded-pill">
                          × {item.quantity}
                        </span>
                      )}

                      <span className="text-[13px] text-ink2 flex-shrink-0 tabular-nums">
                        {formatPrice(lineTotal(item))}
                      </span>

                      <button
                        onClick={() => setModalItem(item)}
                        title="Edit"
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 text-muted hover:text-herb flex-shrink-0"
                      >
                        <PencilIcon />
                      </button>
                      <button
                        onClick={() => handleDelete(item.id)}
                        title="Delete"
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 text-muted hover:text-danger flex-shrink-0"
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {modalItem !== undefined && (
        <GroceryItemModal
          planId={plan.id}
          item={modalItem}
          onClose={() => setModalItem(undefined)}
          onSave={() => {
            setModalItem(undefined);
            onRefresh();
          }}
        />
      )}
    </div>
  );
}
