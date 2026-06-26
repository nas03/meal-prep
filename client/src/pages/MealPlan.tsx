import { useEffect, useRef, useState } from 'react';
import { api, MealPlan as MealPlanType, MealPlanSummary } from '../api/client';
import { GroceryPanel } from '../components/GroceryPanel';
import { MealTablePanel } from '../components/MealTablePanel';

function SpinnerIcon() {
  return (
    <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0" strokeOpacity="0.25" />
      <path d="M21 12a9 9 0 00-9-9" />
    </svg>
  );
}

export function MealPlan() {
  const [summaries, setSummaries] = useState<MealPlanSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [plan, setPlan] = useState<MealPlanType | null>(null);
  const [loading, setLoading] = useState(false);
  const latestPlanIdRef = useRef<number | null>(null);

  // Load plan summaries and auto-select latest; poll for new plans every 5s
  useEffect(() => {
    async function loadSummaries() {
      try {
        const data = await api.mealPlans.list();
        setSummaries(data);
        if (data.length > 0) {
          const latestId = data[0].id;
          if (latestPlanIdRef.current !== null && latestId !== latestPlanIdRef.current) {
            // New plan arrived — auto-select it
            setSelectedId(latestId);
          } else if (latestPlanIdRef.current === null) {
            setSelectedId((prev) => prev ?? latestId);
          }
          latestPlanIdRef.current = latestId;
        }
      } catch {
        // server may not be running yet
      }
    }

    loadSummaries();
    const interval = setInterval(loadSummaries, 5000);
    return () => clearInterval(interval);
  }, []);

  // Load full plan when selection changes
  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    api.mealPlans
      .get(selectedId)
      .then(setPlan)
      .finally(() => setLoading(false));
  }, [selectedId]);

  return (
    <div className="flex flex-col h-screen">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-6 py-3 bg-white border-b border-apple-border">
        <select
          value={selectedId ?? ''}
          onChange={(e) => setSelectedId(Number(e.target.value))}
          className="text-[13px] text-apple-text-primary bg-apple-bg border border-apple-border rounded-btn px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-apple-blue"
        >
          {summaries.length === 0 && (
            <option value="" disabled>
              No plans yet
            </option>
          )}
          {summaries.map((s) => (
            <option key={s.id} value={s.id}>
              {new Date(s.createdAt).toLocaleDateString('en-AU', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}{' '}
              — {s.weeks}w · ${s.budget}
            </option>
          ))}
        </select>
        {loading && (
          <div className="flex items-center gap-2 text-[12px] text-apple-text-secondary">
            <SpinnerIcon />
            Receiving plan…
          </div>
        )}
      </div>

      {/* Split panels */}
      {plan ? (
        <div className="flex flex-1 min-h-0">
          <div className="w-[340px] flex-shrink-0 border-r border-apple-border overflow-hidden flex flex-col">
            <GroceryPanel plan={plan} />
          </div>
          <div className="flex-1 overflow-hidden flex flex-col">
            <MealTablePanel plan={plan} />
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-apple-bg flex items-center justify-center">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#86868b"
                strokeWidth="1.5"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </div>
            <p className="text-[15px] font-medium text-apple-text-primary mb-1">No plan yet</p>
            <p className="text-[13px] text-apple-text-secondary">
              Use Claude Desktop to generate and push a meal plan.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
