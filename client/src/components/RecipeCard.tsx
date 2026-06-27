import { Recipe } from '../api/client';

interface Props {
  recipe: Recipe;
  onClick: () => void;
  onEdit?: (e: React.MouseEvent) => void;
  onDelete?: (e: React.MouseEvent) => void;
}

const tagColors: Record<string, string> = {
  'high-protein': 'bg-blue-50 text-blue-600',
  'high-fiber': 'bg-green-50 text-green-600',
  'quick': 'bg-yellow-50 text-yellow-600',
  'budget': 'bg-orange-50 text-orange-600',
};

function defaultTagColor() {
  return 'bg-white/60 text-apple-text-secondary';
}

export function RecipeCard({ recipe, onClick, onEdit, onDelete }: Props) {
  const tags = recipe.tags ? recipe.tags.split(',').map((t) => t.trim()).filter(Boolean) : [];

  return (
    <div
      onClick={onClick}
      className="relative bg-white/65 backdrop-blur-xl backdrop-saturate-[1.75] border border-white/50 rounded-card shadow-glass p-5 text-left hover:shadow-glass-md cursor-pointer transition-all group"
    >
      {/* Edit / Delete actions */}
      {(onEdit || onDelete) && (
        <div className="absolute top-3 right-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {onEdit && (
            <button
              onClick={onEdit}
              title="Edit recipe"
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/80 text-apple-text-secondary hover:text-apple-blue hover:bg-white shadow-glass-btn transition-all"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
          )}
          {onDelete && (
            <button
              onClick={onDelete}
              title="Delete recipe"
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/80 text-apple-text-secondary hover:text-red-500 hover:bg-red-50 shadow-glass-btn transition-all"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>
            </button>
          )}
        </div>
      )}

      {recipe.imageUrl && (
        <img
          src={recipe.imageUrl}
          alt=""
          className="w-full h-28 object-cover rounded-btn mb-3 -mt-1"
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
        />
      )}

      <div className="flex items-start justify-between gap-2 mb-3 pr-12">
        <h3 className="text-[15px] font-semibold text-apple-text-primary tracking-tight group-hover:text-apple-blue transition-colors">
          {recipe.name}
        </h3>
        {recipe.rating ? (
          <span className="flex-shrink-0 flex items-center gap-0.5 text-[12px] font-medium text-apple-text-secondary">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="#f5a623" stroke="#f5a623" strokeWidth="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
            {recipe.rating}
          </span>
        ) : null}
      </div>
      <div className="flex gap-1.5 flex-wrap mb-4">
        {tags.map((tag) => (
          <span
            key={tag}
            className={`text-[11px] font-medium px-2.5 py-0.5 rounded-pill border border-white/40 ${tagColors[tag] ?? defaultTagColor()}`}
          >
            {tag}
          </span>
        ))}
      </div>
      <div className="flex items-center gap-4 text-[12px] text-apple-text-secondary">
        <span><strong className="text-apple-text-primary">{recipe.calories}</strong> kcal</span>
        <span><strong className="text-apple-text-primary">{recipe.protein}g</strong> protein</span>
        <span><strong className="text-apple-text-primary">{recipe.prepTime}</strong> min</span>
      </div>
    </div>
  );
}
