import { usePlan } from '../contexts/PlanContext';
import { GroceryPanel } from '../components/GroceryPanel';

export function Shop() {
  const { plan, refreshPlan } = usePlan();

  return (
    <div className="mx-auto max-w-[760px] px-6 nav:px-10 pt-8 pb-16">
      <div className="mb-6">
        <div className="text-[12px] font-semibold uppercase tracking-[.14em] text-terra mb-1">Week shop</div>
        <h1 className="font-display text-[34px] font-medium tracking-tight text-ink leading-none">Grocery list</h1>
      </div>

      {plan ? (
        <GroceryPanel plan={plan} onRefresh={refreshPlan} />
      ) : (
        <div className="bg-surface rounded-card shadow-card p-12 text-center text-muted">
          No active plan to shop. Generate one from Claude Desktop.
        </div>
      )}
    </div>
  );
}
