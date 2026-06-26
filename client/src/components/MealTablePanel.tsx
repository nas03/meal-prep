import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MealPlan } from '../api/client';

interface Props {
  plan: MealPlan;
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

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

export function MealTablePanel({ plan }: Props) {
  const [week, setWeek] = useState(1);
  const navigate = useNavigate();

  const daysInWeek = plan.days.filter(
    (d) => d.dayNumber > (week - 1) * 7 && d.dayNumber <= week * 7
  );

  function handleMealClick(recipeId: number | null | undefined) {
    if (recipeId) navigate(`/recipes/${recipeId}`);
  }

  return (
    <div className="flex flex-col h-full">
      {/* Panel header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-apple-border bg-white sticky top-0">
        <h2 className="text-[15px] font-semibold text-apple-text-primary tracking-tight">
          Week {week} of {plan.weeks}
        </h2>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setWeek((w) => Math.max(1, w - 1))}
            disabled={week === 1}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-apple-text-secondary hover:bg-apple-bg disabled:opacity-30 transition-colors"
          >
            <ChevronLeft />
          </button>
          <button
            onClick={() => setWeek((w) => Math.min(plan.weeks, w + 1))}
            disabled={week === plan.weeks}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-apple-text-secondary hover:bg-apple-bg disabled:opacity-30 transition-colors"
          >
            <ChevronRight />
          </button>
        </div>
      </div>

      {/* Scrollable table */}
      <div className="flex-1 overflow-y-auto">
        {/* Table header */}
        <div className="grid grid-cols-[100px_1fr_1fr] border-b border-apple-border bg-apple-bg sticky top-0">
          <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Day</div>
          <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Lunch</div>
          <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Dinner</div>
        </div>

        {daysInWeek.map((day) => {
          const dayName = DAY_NAMES[(day.dayNumber - 1) % 7];
          return (
            <div
              key={day.id}
              className="grid grid-cols-[100px_1fr_1fr] border-b border-apple-border last:border-b-0 hover:bg-apple-bg transition-colors"
            >
              <div className="px-4 py-3 text-[13px] font-medium text-apple-text-secondary self-center">
                {dayName}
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
            </div>
          );
        })}
      </div>
    </div>
  );
}
