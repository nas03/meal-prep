import { Recipe } from '../api/client';

interface Props {
  recipe: Recipe;
  onClick: () => void;
}

const tagColors: Record<string, string> = {
  'high-protein': 'bg-blue-50 text-blue-600',
  'high-fiber': 'bg-green-50 text-green-600',
  'quick': 'bg-yellow-50 text-yellow-600',
  'budget': 'bg-orange-50 text-orange-600',
};

function defaultTagColor() {
  return 'bg-apple-bg text-apple-text-secondary';
}

export function RecipeCard({ recipe, onClick }: Props) {
  const tags = recipe.tags ? recipe.tags.split(',').map((t) => t.trim()).filter(Boolean) : [];

  return (
    <button
      onClick={onClick}
      className="bg-white rounded-card shadow-card p-5 text-left hover:shadow-[0_4px_30px_rgba(0,0,0,0.12)] transition-shadow group w-full"
    >
      <h3 className="text-[15px] font-semibold text-apple-text-primary mb-3 tracking-tight group-hover:text-apple-blue transition-colors">
        {recipe.name}
      </h3>
      <div className="flex gap-1.5 flex-wrap mb-4">
        {tags.map((tag) => (
          <span
            key={tag}
            className={`text-[11px] font-medium px-2.5 py-0.5 rounded-pill ${tagColors[tag] ?? defaultTagColor()}`}
          >
            {tag}
          </span>
        ))}
      </div>
      <div className="flex items-center gap-4 text-[12px] text-apple-text-secondary">
        <span><strong className="text-apple-text-primary">{recipe.protein}g</strong> protein</span>
        <span><strong className="text-apple-text-primary">{recipe.fiber}g</strong> fiber</span>
        <span><strong className="text-apple-text-primary">{recipe.prepTime}</strong> min</span>
      </div>
    </button>
  );
}
