import { useState } from 'react';
import { Recipe } from '../api/client';
import { parseSteps, scaleQuantity } from '../lib/recipe';
import { tagList, tagStyle } from '../lib/tags';
import { StarIcon, ChevronLeftIcon, MinusIcon, PlusIcon } from './icons';

interface Props {
  recipe: Recipe;
  onBack: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onRate?: (rating: number | null) => void;
}

function Stars({ value, onRate }: { value: number | null; onRate?: (r: number | null) => void }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = (hover || value || 0) >= n;
        return (
          <button
            key={n}
            disabled={!onRate}
            onClick={() => onRate?.(n === value ? null : n)}
            onMouseEnter={() => onRate && setHover(n)}
            onMouseLeave={() => setHover(0)}
            className={`${onRate ? 'cursor-pointer hover:scale-110' : 'cursor-default'} transition-transform`}
            title={onRate ? `Rate ${n}` : undefined}
          >
            <StarIcon size={20} filled={filled} />
          </button>
        );
      })}
    </div>
  );
}

export function RecipeDetail({ recipe, onBack, onEdit, onDelete, onRate }: Props) {
  const tags = tagList(recipe.tags);
  const steps = parseSteps(recipe.instructions);

  const baseServings = recipe.servings || 1;
  const [servings, setServings] = useState(baseServings);

  return (
    <div className="mx-auto max-w-[680px] px-6 nav:px-10 pt-8 pb-16">
      {/* Top bar */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-[13px] text-muted hover:text-ink transition-colors"
        >
          <ChevronLeftIcon /> All recipes
        </button>
        <div className="flex items-center gap-2">
          {onEdit && (
            <button
              onClick={onEdit}
              className="px-3 py-1.5 text-[13px] bg-surface border border-hairlineControl rounded-control text-muted hover:text-herb transition-colors"
            >
              Edit
            </button>
          )}
          {onDelete && (
            <button
              onClick={onDelete}
              className="px-3 py-1.5 text-[13px] bg-surface border border-hairlineControl rounded-control text-muted hover:text-danger transition-colors"
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {/* Hero image */}
      {recipe.imageUrl && (
        <img
          src={recipe.imageUrl}
          alt={recipe.name}
          className="w-full h-[260px] object-cover rounded-card shadow-card mb-5 bg-hairlineRow"
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = 'none';
          }}
        />
      )}

      <h1 className="font-display text-[34px] font-medium tracking-tight text-ink mb-2">{recipe.name}</h1>

      <div className="mb-3">
        <Stars value={recipe.rating} onRate={onRate} />
      </div>

      {tags.length > 0 && (
        <div className="flex gap-2 flex-wrap mb-5">
          {tags.map((tag) => {
            const c = tagStyle(tag);
            return (
              <span
                key={tag}
                className="text-[12px] font-medium px-3 py-1 rounded-pill"
                style={{ background: c.bg, color: c.text }}
              >
                {tag}
              </span>
            );
          })}
        </div>
      )}

      {/* Nutrition grid */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Protein', value: `${recipe.protein}g` },
          { label: 'Fiber', value: `${recipe.fiber}g` },
          { label: 'Carbs', value: `${recipe.carbs}g` },
          { label: 'Calories', value: `${recipe.calories}` },
        ].map(({ label, value }) => (
          <div key={label} className="bg-surface rounded-card shadow-card p-3 text-center">
            <div className="font-display text-[22px] font-medium text-ink leading-none">{value}</div>
            <div className="text-[11px] uppercase tracking-[.06em] text-muted mt-1.5">{label}</div>
          </div>
        ))}
      </div>

      <div className="text-[12.5px] text-muted mb-6">⏱ {recipe.prepTime} min prep · per serving</div>

      {recipe.notes && (
        <div className="mb-6 bg-noteBg border border-noteBorder rounded-card px-4 py-3 text-[13.5px] text-noteText">
          <span className="font-semibold">Note:</span> {recipe.notes}
        </div>
      )}

      {/* Ingredients */}
      <section className="mb-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[11px] font-bold uppercase tracking-[.06em] text-muted">Ingredients</h2>
          <div className="flex items-center gap-2 text-[13px]">
            <span className="text-muted">Servings</span>
            <div className="flex items-center gap-1 bg-surface border border-hairlineControl rounded-control shadow-card">
              <button
                onClick={() => setServings((s) => Math.max(1, s - 1))}
                className="w-7 h-7 grid place-items-center text-muted hover:text-herb"
              >
                <MinusIcon size={14} />
              </button>
              <span className="w-6 text-center font-semibold tabular-nums text-ink">{servings}</span>
              <button
                onClick={() => setServings((s) => s + 1)}
                className="w-7 h-7 grid place-items-center text-muted hover:text-herb"
              >
                <PlusIcon size={14} />
              </button>
            </div>
          </div>
        </div>
        <div className="bg-surface rounded-card shadow-card divide-y divide-hairlineRow overflow-hidden">
          {recipe.ingredients.map((ing) => (
            <div key={ing.id} className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[14px] text-ink">{ing.name}</span>
              <span className="text-[13px] text-muted tabular-nums">
                {scaleQuantity(ing.quantity, servings, baseServings)} {ing.unit}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Method */}
      <section>
        <h2 className="text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-3">Method</h2>
        <ol className="flex flex-col gap-3.5">
          {steps.map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="w-6 h-6 flex-shrink-0 flex items-center justify-center rounded-full bg-herb text-white text-[11px] font-semibold mt-0.5">
                {i + 1}
              </span>
              <p className="text-[14px] text-ink leading-relaxed">{step}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
