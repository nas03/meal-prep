import { GroceryItem, MealPlan } from '../api/client';

interface Props {
  plan: MealPlan;
}

function formatPrice(n: number) {
  return `$${n.toFixed(2)}`;
}

export function GroceryPanel({ plan }: Props) {
  const total = plan.groceries.reduce((sum, g) => sum + g.estimatedPrice, 0);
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

  return (
    <div className="flex flex-col h-full">
      {/* Panel header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-apple-border bg-white sticky top-0">
        <h2 className="text-[15px] font-semibold text-apple-text-primary tracking-tight">
          Grocery List
        </h2>
        <span className="text-xs font-medium px-3 py-1 rounded-pill bg-[#e8f4e8] text-[#2d7a2d]">
          {formatPrice(total)} / {formatPrice(plan.budget)}
        </span>
      </div>

      {/* Scrollable list */}
      <div className="flex-1 overflow-y-auto">
        {stores.map((store) => (
          <div key={store}>
            <div className="sticky top-0 px-5 py-2 bg-apple-bg border-b border-apple-border">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-apple-blue">
                {store}
              </span>
            </div>
            {byStore[store].map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between px-5 py-2.5 border-b border-apple-border last:border-b-0 hover:bg-apple-bg transition-colors"
              >
                <span className="text-[13px] text-apple-text-primary">{item.name}</span>
                <span className="text-[13px] text-apple-text-secondary">
                  {formatPrice(item.estimatedPrice)}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
