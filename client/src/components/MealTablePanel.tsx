import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, MealPlan, Profile, Day } from '../api/client';
import { useTimezone } from '../contexts/TimezoneContext';

interface Props {
  plan: MealPlan;
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Sum a macro across a set of days (lunch + dinner recipes).
function sumMacro(days: Day[], macro: 'calories' | 'protein' | 'fiber' | 'carbs'): number {
  return days.reduce(
    (sum, d) => sum + (d.lunch?.recipe?.[macro] ?? 0) + (d.dinner?.recipe?.[macro] ?? 0),
    0
  );
}

function ChevronLeft() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function getTodayDayNumber(startDate: string | null, timezone: string): number | null {
  if (!startDate) return null;

  const locale = 'en-CA'; // gives YYYY-MM-DD
  const fmt = (d: Date) =>
    new Intl.DateTimeFormat(locale, { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

  const todayStr = fmt(new Date());
  const startStr = fmt(new Date(startDate));

  const todayMs = new Date(todayStr).getTime();
  const startMs = new Date(startStr).getTime();

  if (todayMs < startMs) return null;

  return Math.floor((todayMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
}

export function MealTablePanel({ plan }: Props) {
  const { timezone } = useTimezone();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    api.profile.get().then(setProfile).catch(() => { /* optional */ });
  }, []);

  const todayDayNumber = getTodayDayNumber(plan.startDate, timezone);
  const todayWeek =
    todayDayNumber && todayDayNumber >= 1 && todayDayNumber <= plan.weeks * 7
      ? Math.ceil(todayDayNumber / 7)
      : null;

  const [week, setWeek] = useState(() => todayWeek ?? 1);

  // Re-sync when plan or timezone changes
  useEffect(() => {
    const tw = getTodayDayNumber(plan.startDate, timezone);
    const wk = tw && tw >= 1 && tw <= plan.weeks * 7 ? Math.ceil(tw / 7) : null;
    setWeek(wk ?? 1);
  }, [plan.id, plan.startDate, timezone]);

  const daysInWeek = plan.days.filter(
    (d) => d.dayNumber > (week - 1) * 7 && d.dayNumber <= week * 7
  );

  function handleMealClick(recipeId: number | null | undefined) {
    if (recipeId) navigate(`/recipes/${recipeId}`);
  }

  return (
    <div className="flex flex-col h-full">
      {/* Panel header — glass */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-white/40 bg-white/60 backdrop-blur-xl backdrop-saturate-[1.75] sticky top-0">
        <h2 className="text-[15px] font-semibold text-apple-text-primary tracking-tight">
          Week {week} of {plan.weeks}
          {plan.startDate && (
            <span className="ml-2 text-[12px] font-normal text-apple-text-secondary">
              · starts {new Date(plan.startDate).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}
            </span>
          )}
        </h2>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setWeek((w) => Math.max(1, w - 1))}
            disabled={week === 1}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-apple-text-secondary hover:bg-white/60 hover:shadow-glass-btn disabled:opacity-30 transition-all"
          >
            <ChevronLeft />
          </button>
          <button
            onClick={() => setWeek((w) => Math.min(plan.weeks, w + 1))}
            disabled={week === plan.weeks}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-apple-text-secondary hover:bg-white/60 hover:shadow-glass-btn disabled:opacity-30 transition-all"
          >
            <ChevronRight />
          </button>
        </div>
      </div>

      {/* Scrollable table */}
      <div className="flex-1 overflow-y-auto">
        {/* Table header */}
        <div className="grid grid-cols-[104px_1fr_1fr_72px] border-b border-white/30 bg-white/40 backdrop-blur-sm sticky top-0">
          <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Day</div>
          <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Lunch</div>
          <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Dinner</div>
          <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary text-right pr-5">kcal</div>
        </div>

        {daysInWeek.map((day) => {
          const dayName = DAY_NAMES[(day.dayNumber - 1) % 7];
          const isToday = day.dayNumber === todayDayNumber;
          const totalCal = Math.round(
            (day.lunch?.recipe?.calories ?? 0) + (day.dinner?.recipe?.calories ?? 0)
          );
          return (
            <div
              key={day.id}
              className={`grid grid-cols-[104px_1fr_1fr_72px] border-b border-white/30 last:border-b-0 transition-colors ${
                isToday
                  ? 'bg-apple-blue/8 border-l-2 border-l-apple-blue'
                  : 'hover:bg-white/40'
              }`}
            >
              <div className="px-4 py-3 self-center min-w-0">
                <span className={`block text-[13px] font-medium truncate ${isToday ? 'text-apple-blue' : 'text-apple-text-secondary'}`}>
                  {dayName}
                </span>
                {isToday && (
                  <span className="mt-1 inline-block text-[10px] font-semibold text-apple-blue bg-apple-blue/10 px-1.5 py-0.5 rounded-pill">
                    Today
                  </span>
                )}
              </div>
              <div className="px-4 py-3">
                {day.lunch ? (
                  <button
                    onClick={() => handleMealClick(day.lunch?.recipeId)}
                    className={`text-[13px] text-left ${day.lunch.recipeId ? 'text-apple-blue underline underline-offset-2 hover:text-apple-blue-hover cursor-pointer' : 'text-apple-text-primary cursor-default'}`}
                  >
                    {day.lunch.name}
                  </button>
                ) : (
                  <span className="text-[13px] text-apple-text-secondary">—</span>
                )}
              </div>
              <div className="px-4 py-3">
                {day.dinner ? (
                  <button
                    onClick={() => handleMealClick(day.dinner?.recipeId)}
                    className={`text-[13px] text-left ${day.dinner.recipeId ? 'text-apple-blue underline underline-offset-2 hover:text-apple-blue-hover cursor-pointer' : 'text-apple-text-primary cursor-default'}`}
                  >
                    {day.dinner.name}
                  </button>
                ) : (
                  <span className="text-[13px] text-apple-text-secondary">—</span>
                )}
              </div>
              <div className="px-4 py-3 self-center text-right pr-5">
                {totalCal > 0 ? (
                  <span className={`text-[12px] font-medium tabular-nums ${isToday ? 'text-apple-blue' : 'text-apple-text-secondary'}`}>
                    {totalCal.toLocaleString()}
                  </span>
                ) : (
                  <span className="text-[12px] text-apple-text-secondary/40">—</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Weekly nutrition summary — daily averages vs targets */}
      <NutritionSummary days={daysInWeek} profile={profile} />
    </div>
  );
}

function NutritionSummary({ days, profile }: { days: Day[]; profile: Profile | null }) {
  if (days.length === 0) return null;

  const macros: Array<{ key: 'calories' | 'protein' | 'fiber' | 'carbs'; label: string; unit: string; target: number | null | undefined }> = [
    { key: 'calories', label: 'Calories', unit: 'kcal', target: profile?.dailyCalories },
    { key: 'protein', label: 'Protein', unit: 'g', target: profile?.dailyProtein },
    { key: 'fiber', label: 'Fiber', unit: 'g', target: profile?.dailyFiber },
    { key: 'carbs', label: 'Carbs', unit: 'g', target: profile?.dailyCarbs },
  ];

  return (
    <div className="border-t border-white/40 bg-white/55 backdrop-blur-xl backdrop-saturate-[1.75] px-5 py-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Daily average · this week</span>
        {!profile?.dailyCalories && !profile?.dailyProtein && !profile?.dailyFiber && !profile?.dailyCarbs && (
          <span className="text-[11px] text-apple-text-secondary/70">Set targets in Settings → Dietary Profile</span>
        )}
      </div>
      <div className="grid grid-cols-4 gap-3">
        {macros.map((m) => {
          const avg = Math.round(sumMacro(days, m.key) / days.length);
          const target = m.target ?? null;
          const pct = target ? Math.min(100, Math.round((avg / target) * 100)) : null;
          const met = target != null && avg >= target;
          return (
            <div key={m.key} className="rounded-btn bg-white/50 border border-white/50 px-3 py-2">
              <div className="text-[11px] text-apple-text-secondary">{m.label}</div>
              <div className="flex items-baseline gap-1">
                <span className={`text-[15px] font-semibold tabular-nums ${met ? 'text-green-600' : 'text-apple-text-primary'}`}>
                  {avg.toLocaleString()}
                </span>
                <span className="text-[11px] text-apple-text-secondary">
                  {target != null ? `/ ${target.toLocaleString()} ${m.unit}` : m.unit}
                </span>
              </div>
              {pct != null && (
                <div className="mt-1.5 h-1.5 rounded-full bg-black/8 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${met ? 'bg-green-500' : 'bg-apple-blue'}`}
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
