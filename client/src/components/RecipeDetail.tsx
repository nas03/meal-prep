import { useState } from 'react';
import { Recipe } from '../api/client';
import { parseSteps } from '../lib/recipe';

interface Props {
  recipe: Recipe;
  onBack: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onRate?: (rating: number | null) => void;
}

const tagColors: Record<string, string> = {
  'high-protein': 'bg-blue-50 text-blue-600',
  'high-fiber': 'bg-green-50 text-green-600',
  'quick': 'bg-yellow-50 text-yellow-600',
  'budget': 'bg-orange-50 text-orange-600',
};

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
            <svg width="18" height="18" viewBox="0 0 24 24" fill={filled ? '#f5a623' : 'none'} stroke={filled ? '#f5a623' : '#c7c7cc'} strokeWidth="1.5">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          </button>
        );
      })}
    </div>
  );
}

export function RecipeDetail({ recipe, onBack, onEdit, onDelete, onRate }: Props) {
  const tags = recipe.tags ? recipe.tags.split(',').map((t) => t.trim()).filter(Boolean) : [];
  const steps = parseSteps(recipe.instructions);

  const baseServings = recipe.servings || 1;
  const [servings, setServings] = useState(baseServings);
  const factor = servings / baseServings;
  const fmt = (n: number) => Number((n * factor).toFixed(2)).toString();

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-[13px] text-apple-text-secondary hover:text-apple-text-primary transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Back to Recipes
        </button>
        <div className="flex items-center gap-2">
          {onEdit && (
            <button onClick={onEdit} className="px-3 py-1.5 text-[13px] bg-white/60 backdrop-blur-sm border border-white/50 rounded-btn shadow-glass-btn text-apple-text-secondary hover:text-apple-blue transition-all">Edit</button>
          )}
          {onDelete && (
            <button onClick={onDelete} className="px-3 py-1.5 text-[13px] bg-white/60 backdrop-blur-sm border border-white/50 rounded-btn shadow-glass-btn text-apple-text-secondary hover:text-red-500 transition-all">Delete</button>
          )}
        </div>
      </div>

      {recipe.imageUrl && (
        <img
          src={recipe.imageUrl}
          alt={recipe.name}
          className="w-full h-56 object-cover rounded-card shadow-card mb-5"
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
        />
      )}

      <h1 className="text-[26px] font-semibold text-apple-text-primary tracking-tight mb-2">{recipe.name}</h1>

      {/* Rating */}
      <div className="mb-3"><Stars value={recipe.rating} onRate={onRate} /></div>

      <div className="flex gap-2 flex-wrap mb-5">
        {tags.map((tag) => (
          <span key={tag} className={`text-[12px] font-medium px-3 py-1 rounded-pill ${tagColors[tag] ?? 'bg-apple-bg text-apple-text-secondary'}`}>{tag}</span>
        ))}
      </div>

      {/* Nutrition row */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Protein', value: `${recipe.protein}g` },
          { label: 'Fiber', value: `${recipe.fiber}g` },
          { label: 'Carbs', value: `${recipe.carbs}g` },
          { label: 'Calories', value: `${recipe.calories}` },
        ].map(({ label, value }) => (
          <div key={label} className="bg-white rounded-card p-3 shadow-card text-center">
            <div className="text-[18px] font-semibold text-apple-text-primary">{value}</div>
            <div className="text-[11px] text-apple-text-secondary uppercase tracking-wider mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      <div className="text-[12px] text-apple-text-secondary mb-6">⏱ {recipe.prepTime} min prep · per serving</div>

      {recipe.notes && (
        <div className="mb-6 bg-amber-50/70 border border-amber-200/60 rounded-card px-4 py-3 text-[13px] text-amber-900">
          <span className="font-medium">Note:</span> {recipe.notes}
        </div>
      )}

      {/* Ingredients with servings scaler */}
      <section className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[13px] font-semibold uppercase tracking-wider text-apple-text-secondary">Ingredients</h2>
          <div className="flex items-center gap-2 text-[13px]">
            <span className="text-apple-text-secondary">Servings</span>
            <div className="flex items-center gap-1 bg-white/70 border border-white/60 rounded-btn shadow-glass-btn">
              <button onClick={() => setServings((s) => Math.max(1, s - 1))} className="w-7 h-7 flex items-center justify-center text-apple-text-secondary hover:text-apple-blue">−</button>
              <span className="w-6 text-center font-medium tabular-nums">{servings}</span>
              <button onClick={() => setServings((s) => s + 1)} className="w-7 h-7 flex items-center justify-center text-apple-text-secondary hover:text-apple-blue">+</button>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-card shadow-card divide-y divide-apple-border">
          {recipe.ingredients.map((ing) => (
            <div key={ing.id} className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[14px] text-apple-text-primary">{ing.name}</span>
              <span className="text-[13px] text-apple-text-secondary tabular-nums">{fmt(ing.quantity)} {ing.unit}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Instructions */}
      <section>
        <h2 className="text-[13px] font-semibold uppercase tracking-wider text-apple-text-secondary mb-3">Instructions</h2>
        <ol className="flex flex-col gap-3">
          {steps.map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="w-6 h-6 flex-shrink-0 flex items-center justify-center rounded-full bg-apple-blue text-white text-[11px] font-semibold mt-0.5">{i + 1}</span>
              <p className="text-[14px] text-apple-text-primary leading-relaxed">{step}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
