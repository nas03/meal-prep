import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, MealPlan, Profile, Day } from '../api/client';
import { useTimezone } from '../contexts/TimezoneContext';
import { getTodayDayNumber } from '../lib/date';
import { GripIcon, CookIcon } from './icons';

interface Props {
  plan: MealPlan;
  week: number;
  onRefresh?: () => void;
}

type Slot = 'lunch' | 'dinner';
type DragSrc = { dayId: number; slot: Slot } | null;

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Sum a macro across a set of days (lunch + dinner recipes).
function sumMacro(days: Day[], macro: 'calories' | 'protein' | 'fiber' | 'carbs'): number {
  return days.reduce(
    (sum, d) => sum + (d.lunch?.recipe?.[macro] ?? 0) + (d.dinner?.recipe?.[macro] ?? 0),
    0
  );
}

export function MealTablePanel({ plan, week, onRefresh }: Props) {
  const { timezone } = useTimezone();
  const navigate = useNavigate();
  const [dragSrc, setDragSrc] = useState<DragSrc>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  // Drag-and-drop reschedule: swap two meal slots, then refresh.
  async function handleDrop(toDayId: number, toSlot: Slot) {
    const src = dragSrc;
    setDragSrc(null);
    setDropTarget(null);
    if (!src || (src.dayId === toDayId && src.slot === toSlot)) return;
    try {
      await api.mealPlans.swapMeals(plan.id, {
        fromDayId: src.dayId,
        fromSlot: src.slot,
        toDayId,
        toSlot,
      });
      onRefresh?.();
    } catch {
      flash('Could not move meal');
    }
  }

  // Cook: decrement matching pantry stock by the recipe's ingredients.
  async function handleCook(recipeId: number | null | undefined, mealName: string) {
    if (!recipeId) {
      flash('No recipe linked to this meal');
      return;
    }
    try {
      const recipe = await api.recipes.get(recipeId);
      const items = recipe.ingredients.map((i) => ({ name: i.name, quantity: i.quantity, unit: i.unit }));
      const { updated, skipped } = await api.pantry.consume(items);
      onRefresh?.();
      flash(
        `Cooked ${mealName} — ${updated.length} pantry item(s) updated${
          skipped.length ? `, ${skipped.length} not in pantry` : ''
        }`
      );
    } catch {
      flash('Could not update pantry');
    }
  }

  const todayDayNumber = getTodayDayNumber(plan.startDate, timezone);
  const daysInWeek = plan.days.filter((d) => d.dayNumber > (week - 1) * 7 && d.dayNumber <= week * 7);

  function handleMealClick(recipeId: number | null | undefined) {
    if (recipeId) navigate(`/recipes/${recipeId}`);
  }

  return (
    <div className="flex flex-col relative">
      {/* Table header */}
      <div className="grid grid-cols-[120px_1fr_1fr_78px] bg-surfaceWarm">
        <div className="px-5 py-3 text-[10.5px] font-bold uppercase tracking-[.06em] text-muted">Day</div>
        <div className="px-4 py-3 text-[10.5px] font-bold uppercase tracking-[.06em] text-muted">Lunch</div>
        <div className="px-4 py-3 text-[10.5px] font-bold uppercase tracking-[.06em] text-muted">Dinner</div>
        <div className="px-4 py-3 text-[10.5px] font-bold uppercase tracking-[.06em] text-muted text-right">kcal</div>
      </div>

      {daysInWeek.map((day) => {
        const dayName = DAY_NAMES[(day.dayNumber - 1) % 7];
        const isToday = day.dayNumber === todayDayNumber;
        const totalCal = Math.round((day.lunch?.recipe?.calories ?? 0) + (day.dinner?.recipe?.calories ?? 0));
        return (
          <div
            key={day.id}
            className={`grid grid-cols-[120px_1fr_1fr_78px] border-t border-hairlineRow transition-colors ${
              isToday ? 'bg-[#F3F7F1] border-l-[3px] border-l-herb' : ''
            }`}
          >
            <div className="px-5 py-3.5 self-center min-w-0">
              <span className={`block text-[14px] font-medium ${isToday ? 'text-herb' : 'text-ink'}`}>{dayName}</span>
              {isToday && (
                <span className="mt-1 inline-block text-[9px] font-bold tracking-wide text-white bg-terra rounded-pill px-1.5 py-0.5">
                  TODAY
                </span>
              )}
            </div>
            {(['lunch', 'dinner'] as Slot[]).map((slot) => {
              const meal = day[slot];
              const cellKey = `${day.id}-${slot}`;
              const isDropTarget = dropTarget === cellKey;
              return (
                <div
                  key={slot}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropTarget(cellKey);
                  }}
                  onDragLeave={() => setDropTarget((t) => (t === cellKey ? null : t))}
                  onDrop={() => handleDrop(day.id, slot)}
                  className={`px-4 py-3.5 group/cell relative transition-colors ${
                    isDropTarget ? 'bg-herb-soft ring-1 ring-inset ring-herb/40' : ''
                  }`}
                >
                  {meal ? (
                    <div
                      draggable
                      onDragStart={() => setDragSrc({ dayId: day.id, slot })}
                      onDragEnd={() => {
                        setDragSrc(null);
                        setDropTarget(null);
                      }}
                      className="flex items-center gap-2 cursor-grab active:cursor-grabbing"
                    >
                      <GripIcon className="text-faint/50 group-hover/cell:text-muted flex-shrink-0" />
                      <button
                        onClick={() => handleMealClick(meal.recipeId)}
                        className={`text-[13.5px] text-left ${
                          meal.recipeId
                            ? 'text-herb underline underline-offset-2 hover:text-herb-ink'
                            : 'text-ink'
                        }`}
                      >
                        {meal.name}
                      </button>
                      {meal.recipeId && (
                        <button
                          onClick={() => handleCook(meal.recipeId, meal.name)}
                          title="Cook — decrement pantry"
                          className="ml-auto text-muted hover:text-herb flex-shrink-0"
                        >
                          <CookIcon />
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="text-[13.5px] text-faint">—</span>
                  )}
                </div>
              );
            })}
            <div className="px-4 py-3.5 self-center text-right">
              {totalCal > 0 ? (
                <span className={`text-[12.5px] font-medium tabular-nums ${isToday ? 'text-herb' : 'text-muted'}`}>
                  {totalCal.toLocaleString()}
                </span>
              ) : (
                <span className="text-[12.5px] text-faint/50">—</span>
              )}
            </div>
          </div>
        );
      })}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-ink/90 text-white text-[12px] px-4 py-2 rounded-pill shadow-modal">
          {toast}
        </div>
      )}
    </div>
  );
}

// Weekly nutrition summary — daily averages vs targets. Shown below the board.
export function NutritionSummary({ days, profile }: { days: Day[]; profile: Profile | null }) {
  const macros: Array<{
    key: 'calories' | 'protein' | 'fiber' | 'carbs';
    label: string;
    unit: string;
    target: number | null | undefined;
  }> = [
    { key: 'calories', label: 'Calories', unit: 'kcal', target: profile?.dailyCalories },
    { key: 'protein', label: 'Protein', unit: 'g', target: profile?.dailyProtein },
    { key: 'fiber', label: 'Fiber', unit: 'g', target: profile?.dailyFiber },
    { key: 'carbs', label: 'Carbs', unit: 'g', target: profile?.dailyCarbs },
  ];

  if (days.length === 0) return null;

  return (
    <div>
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[11px] font-bold uppercase tracking-[.06em] text-muted">Daily average · this week</span>
        {!profile?.dailyCalories &&
        !profile?.dailyProtein &&
        !profile?.dailyFiber &&
        !profile?.dailyCarbs ? (
          <span className="text-[11px] text-faint">Set targets in Settings → Dietary</span>
        ) : null}
      </div>
      <div className="grid grid-cols-2 nav:grid-cols-4 gap-3">
        {macros.map((m) => {
          const avg = Math.round(sumMacro(days, m.key) / days.length);
          const target = m.target ?? null;
          const pct = target ? Math.min(100, Math.round((avg / target) * 100)) : null;
          const met = target != null && avg >= target;
          return (
            <div key={m.key} className="rounded-control bg-surface border border-hairlineControl px-3.5 py-2.5">
              <div className="text-[11px] text-muted">{m.label}</div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className={`font-display text-[20px] font-medium tabular-nums ${met ? 'text-herb' : 'text-ink'}`}>
                  {avg.toLocaleString()}
                </span>
                <span className="text-[11px] text-muted">
                  {target != null ? `/ ${target.toLocaleString()} ${m.unit}` : m.unit}
                </span>
              </div>
              {pct != null && (
                <div className="mt-1.5 h-1.5 rounded-full bg-hairlineRow overflow-hidden">
                  <div
                    className={`h-full rounded-full ${met ? 'bg-herb-light' : 'bg-herb'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
