import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, Day, Meal, Profile } from '../api/client';
import { usePlan } from '../contexts/PlanContext';
import { useTimezone } from '../contexts/TimezoneContext';
import { getTodayDayNumber, formatTodayYMD } from '../lib/date';
import { CalorieRing } from '../components/CalorieRing';
import { CookIcon, ChevronRightIcon, CheckIcon } from '../components/icons';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DEFAULT_HABITS = ['💧 Water 2.5L', '🥣 Oats + banana', '🥩 Protein each meal'];

function macro(meal: Meal | null, key: 'calories' | 'protein' | 'fiber' | 'carbs'): number {
  return meal?.recipe?.[key] ?? 0;
}

export function Today() {
  const { plan } = usePlan();
  const { timezone } = useTimezone();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    api.profile.get().then(setProfile).catch(() => {
      /* optional */
    });
  }, []);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  async function handleCook(recipeId: number | null, mealName: string) {
    if (!recipeId) {
      flash('No recipe linked to this meal');
      return;
    }
    try {
      const recipe = await api.recipes.get(recipeId);
      const items = recipe.ingredients.map((i) => ({ name: i.name, quantity: i.quantity, unit: i.unit }));
      const { updated, skipped } = await api.pantry.consume(items);
      flash(
        `Cooked ${mealName} — ${updated.length} pantry item(s) updated${
          skipped.length ? `, ${skipped.length} not in pantry` : ''
        }`
      );
    } catch {
      flash('Could not update pantry');
    }
  }

  // ── Empty states ──────────────────────────────────────────────────────────
  if (!plan) {
    return (
      <Wrapper>
        <div className="bg-surface rounded-card shadow-card p-12 text-center max-w-md mx-auto mt-10">
          <h1 className="font-display text-[28px] font-medium text-ink mb-2">Welcome to Mise</h1>
          <p className="text-[14px] text-muted mb-5">
            No meal plan yet. Use Claude Desktop to generate and push a plan, then today's meals will appear here.
          </p>
          <button
            onClick={() => navigate('/week')}
            className="text-[13px] font-medium bg-herb text-white rounded-control shadow-btn px-4 py-2 hover:bg-herb-ink"
          >
            Go to Week
          </button>
        </div>
      </Wrapper>
    );
  }

  const todayDayNumber = getTodayDayNumber(plan.startDate, timezone);
  if (!todayDayNumber) {
    return (
      <Wrapper>
        <div className="bg-surface rounded-card shadow-card p-12 text-center max-w-md mx-auto mt-10">
          <h1 className="font-display text-[28px] font-medium text-ink mb-2">Set a start date</h1>
          <p className="text-[14px] text-muted mb-5">
            This plan has no start date yet, so I can't tell which day is “today.” Set one in the Week view.
          </p>
          <button
            onClick={() => navigate('/week')}
            className="text-[13px] font-medium bg-herb text-white rounded-control shadow-btn px-4 py-2 hover:bg-herb-ink"
          >
            Open Week
          </button>
        </div>
      </Wrapper>
    );
  }

  // ── Derived values ─────────────────────────────────────────────────────────
  const today = plan.days.find((d) => d.dayNumber === todayDayNumber);
  const lunch = today?.lunch ?? null;
  const dinner = today?.dinner ?? null;
  const totalKcal = Math.round(macro(lunch, 'calories') + macro(dinner, 'calories'));
  const totalProtein = Math.round(macro(lunch, 'protein') + macro(dinner, 'protein'));
  const totalFiber = Math.round(macro(lunch, 'fiber') + macro(dinner, 'fiber'));
  const totalCarbs = Math.round(macro(lunch, 'carbs') + macro(dinner, 'carbs'));
  const weekN = Math.ceil(todayDayNumber / 7);

  const startDate = plan.startDate ? new Date(plan.startDate) : null;
  const todayDate = startDate ? new Date(startDate) : null;
  if (todayDate) todayDate.setDate(startDate!.getDate() + (todayDayNumber - 1));
  const dayName = DAY_NAMES[(todayDayNumber - 1) % 7];

  const mealNames = [lunch?.name, dinner?.name].filter(Boolean).join(' · ') || 'nothing planned';

  const upcoming: Day[] = [];
  for (let dn = todayDayNumber + 1; dn <= todayDayNumber + 3 && dn <= plan.days.length; dn++) {
    const d = plan.days.find((x) => x.dayNumber === dn);
    if (d) upcoming.push(d);
  }

  return (
    <Wrapper>
      {/* Header */}
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[.14em] text-terra mb-1">
            Week {weekN}
            {startDate && (
              <> · plan starts {startDate.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })}</>
            )}
          </div>
          <h1 className="font-display text-[44px] font-medium tracking-tight text-ink leading-none">{dayName}</h1>
          <p className="text-[13px] text-muted mt-2">
            {todayDate?.toLocaleDateString('en-AU', { day: 'numeric', month: 'long' })} · {mealNames}
          </p>
        </div>
        <button
          onClick={() => navigate('/week')}
          className="flex items-center gap-1 text-[13px] font-medium text-herb hover:text-herb-ink mb-1"
        >
          View full week <ChevronRightIcon size={15} />
        </button>
      </div>

      {/* Hero grid */}
      <div className="grid grid-cols-1 nav:grid-cols-[1.15fr_0.85fr] gap-5 mb-8">
        {/* Meals card */}
        <div className="bg-surface rounded-card shadow-card p-5">
          <MealRow slot="Lunch" meal={lunch} onCook={handleCook} onRecipe={(id) => navigate(`/recipes/${id}`)} />
          {(lunch || dinner) && dinner && <div className="border-t border-hairlineRow my-1" />}
          <MealRow slot="Dinner" meal={dinner} onCook={handleCook} onRecipe={(id) => navigate(`/recipes/${id}`)} />
        </div>

        {/* Today's plate */}
        <div className="bg-herb-deep rounded-card shadow-card p-5 text-white">
          <div className="flex items-center gap-5">
            <CalorieRing value={totalKcal} target={profile?.dailyCalories ?? null} />
            <div className="flex-1 space-y-2.5">
              <MacroBar label="Protein" value={totalProtein} target={profile?.dailyProtein ?? null} unit="g" />
              <MacroBar label="Fiber" value={totalFiber} target={profile?.dailyFiber ?? null} unit="g" />
              <MacroBar label="Carbs" value={totalCarbs} target={profile?.dailyCarbs ?? null} unit="g" />
            </div>
          </div>
          <div className="border-t border-white/10 mt-4 pt-4">
            <div className="text-[10.5px] font-bold uppercase tracking-[.06em] text-white/60 mb-2.5">
              Today's habits
            </div>
            <HabitChips />
          </div>
        </div>
      </div>

      {/* Coming up */}
      {upcoming.length > 0 && (
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-2">Coming up this week</div>
          <div className="border-l-2 border-[#E2DAC9] pl-5">
            {upcoming.map((d) => {
              const date = startDate ? new Date(startDate) : null;
              if (date) date.setDate(startDate!.getDate() + (d.dayNumber - 1));
              const kcal = Math.round(macro(d.lunch, 'calories') + macro(d.dinner, 'calories'));
              return (
                <div key={d.id} className="flex items-center gap-3 py-2.5 border-b border-hairlineRow last:border-b-0">
                  <div className="font-display text-[22px] font-medium text-herb w-8 text-center leading-none">
                    {date?.getDate() ?? d.dayNumber}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[12px] font-semibold text-muted">
                      {DAY_NAMES[(d.dayNumber - 1) % 7]}
                    </div>
                    <div className="text-[13px] text-ink2 truncate">
                      {[d.lunch?.name, d.dinner?.name].filter(Boolean).join(' · ') || '—'}
                    </div>
                  </div>
                  <div className="text-[12px] text-muted tabular-nums">{kcal.toLocaleString()} kcal</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-ink/90 text-white text-[12px] px-4 py-2 rounded-pill shadow-modal">
          {toast}
        </div>
      )}
    </Wrapper>
  );
}

function Wrapper({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-[980px] px-6 nav:px-10 pt-8 pb-16">{children}</div>;
}

function MealRow({
  slot,
  meal,
  onCook,
  onRecipe,
}: {
  slot: string;
  meal: Meal | null;
  onCook: (recipeId: number | null, name: string) => void;
  onRecipe: (recipeId: number) => void;
}) {
  const recipe = meal?.recipe ?? null;
  const kcal = recipe?.calories;
  return (
    <div className="flex gap-4 py-4 first:pt-0 last:pb-0">
      <div className="h-[104px] w-[104px] flex-shrink-0 rounded-control overflow-hidden bg-surfaceWarm grid place-items-center">
        {recipe?.imageUrl ? (
          <img
            src={recipe.imageUrl}
            alt=""
            className="h-full w-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <CookIcon size={26} className="text-faint" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-[.06em] text-herb">{slot}</span>
          {recipe?.prepTime && <span className="text-[12px] text-muted">· {recipe.prepTime} min</span>}
        </div>
        {meal ? (
          <>
            <button
              onClick={() => meal.recipeId && onRecipe(meal.recipeId)}
              className={`block font-display text-[23px] font-medium leading-tight mt-0.5 text-left ${
                meal.recipeId ? 'text-herb hover:text-herb-ink' : 'text-ink'
              }`}
            >
              {meal.name}
            </button>
            {recipe && (
              <p className="text-[12.5px] text-muted mt-1">
                {kcal ?? 0} kcal · {recipe.protein}g protein · {recipe.fiber}g fiber
              </p>
            )}
            <div className="flex items-center gap-2 mt-2.5">
              <button
                onClick={() => onCook(meal.recipeId, meal.name)}
                disabled={!meal.recipeId}
                className="flex items-center gap-1.5 text-[12.5px] font-medium bg-terra text-white rounded-control shadow-btn-terra px-3 py-1.5 hover:opacity-90 disabled:opacity-40 transition-opacity"
              >
                <CookIcon size={15} /> Cook
              </button>
              {meal.recipeId && (
                <button
                  onClick={() => meal.recipeId && onRecipe(meal.recipeId)}
                  className="text-[12.5px] font-medium bg-paper text-ink rounded-control border border-hairlineControl px-3 py-1.5 hover:bg-surfaceWarm transition-colors"
                >
                  Recipe
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="font-display text-[23px] font-medium text-faint mt-0.5">Nothing planned</p>
        )}
      </div>
    </div>
  );
}

function MacroBar({
  label,
  value,
  target,
  unit,
}: {
  label: string;
  value: number;
  target: number | null;
  unit: string;
}) {
  const pct = target ? Math.min(100, Math.round((value / target) * 100)) : 0;
  const met = target != null && value >= target;
  return (
    <div>
      <div className="flex items-baseline justify-between text-[12px]">
        <span className="text-white/80">{label}</span>
        <span className="tabular-nums text-white/90">
          {value} / {target ?? '—'}
          {target ? unit : ''}
        </span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
        <div
          className={`h-full rounded-full ${met ? 'bg-herb-light' : 'bg-[#C9E0CE]'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// Per-day habit checklist, persisted in localStorage keyed by date (timezone-aware).
function HabitChips() {
  const { timezone } = useTimezone();
  const todayKey = formatTodayYMD(timezone);
  const storageKey = `meal-prep-habits-${todayKey}`;
  const [done, setDone] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    } catch {
      return {};
    }
  });

  function toggle(habit: string) {
    setDone((prev) => {
      const next = { ...prev, [habit]: !prev[habit] };
      localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {DEFAULT_HABITS.map((habit) => {
        const isDone = !!done[habit];
        return (
          <button
            key={habit}
            onClick={() => toggle(habit)}
            className={`flex items-center gap-1.5 text-[12px] px-2.5 py-1 rounded-pill border transition-colors ${
              isDone
                ? 'bg-herb-light text-herb-deep border-herb-light'
                : 'border-white/30 text-white/70 hover:border-white/60'
            }`}
          >
            {isDone && <CheckIcon size={11} />}
            {habit}
          </button>
        );
      })}
    </div>
  );
}
