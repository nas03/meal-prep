import { Recipe } from '../api/client';

interface Props {
  recipe: Recipe;
  onBack: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

const tagColors: Record<string, string> = {
  'high-protein': 'bg-blue-50 text-blue-600',
  'high-fiber': 'bg-green-50 text-green-600',
  'quick': 'bg-yellow-50 text-yellow-600',
  'budget': 'bg-orange-50 text-orange-600',
};

export function RecipeDetail({ recipe, onBack, onEdit, onDelete }: Props) {
  const tags = recipe.tags ? recipe.tags.split(',').map((t) => t.trim()).filter(Boolean) : [];
  const steps = recipe.instructions
    .split(/\n|\d+\./)
    .map((s) => s.trim())
    .filter(Boolean);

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
            <button
              onClick={onEdit}
              className="px-3 py-1.5 text-[13px] bg-white/60 backdrop-blur-sm border border-white/50 rounded-btn shadow-glass-btn text-apple-text-secondary hover:text-apple-blue transition-all"
            >
              Edit
            </button>
          )}
          {onDelete && (
            <button
              onClick={onDelete}
              className="px-3 py-1.5 text-[13px] bg-white/60 backdrop-blur-sm border border-white/50 rounded-btn shadow-glass-btn text-apple-text-secondary hover:text-red-500 transition-all"
            >
              Delete
            </button>
          )}
        </div>
      </div>

      <h1 className="text-[26px] font-semibold text-apple-text-primary tracking-tight mb-3">
        {recipe.name}
      </h1>

      <div className="flex gap-2 flex-wrap mb-5">
        {tags.map((tag) => (
          <span
            key={tag}
            className={`text-[12px] font-medium px-3 py-1 rounded-pill ${tagColors[tag] ?? 'bg-apple-bg text-apple-text-secondary'}`}
          >
            {tag}
          </span>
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

      <div className="text-[12px] text-apple-text-secondary mb-6">
        ⏱ {recipe.prepTime} min prep
      </div>

      {/* Ingredients */}
      <section className="mb-6">
        <h2 className="text-[13px] font-semibold uppercase tracking-wider text-apple-text-secondary mb-3">
          Ingredients
        </h2>
        <div className="bg-white rounded-card shadow-card divide-y divide-apple-border">
          {recipe.ingredients.map((ing) => (
            <div key={ing.id} className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[14px] text-apple-text-primary">{ing.name}</span>
              <span className="text-[13px] text-apple-text-secondary">
                {ing.quantity} {ing.unit}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Instructions */}
      <section>
        <h2 className="text-[13px] font-semibold uppercase tracking-wider text-apple-text-secondary mb-3">
          Instructions
        </h2>
        <ol className="flex flex-col gap-3">
          {steps.map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="w-6 h-6 flex-shrink-0 flex items-center justify-center rounded-full bg-apple-blue text-white text-[11px] font-semibold mt-0.5">
                {i + 1}
              </span>
              <p className="text-[14px] text-apple-text-primary leading-relaxed">{step}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
