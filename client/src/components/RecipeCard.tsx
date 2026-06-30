import { Recipe } from '../api/client';
import { tagList, tagStyle } from '../lib/tags';
import { StarIcon, PencilIcon, TrashIcon } from './icons';

interface Props {
  recipe: Recipe;
  onClick: () => void;
  onEdit?: (e: React.MouseEvent) => void;
  onDelete?: (e: React.MouseEvent) => void;
}

export function RecipeCard({ recipe, onClick, onEdit, onDelete }: Props) {
  const tags = tagList(recipe.tags);

  return (
    <div
      onClick={onClick}
      className="relative bg-surface rounded-card shadow-card overflow-hidden text-left cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-modal group"
    >
      {(onEdit || onDelete) && (
        <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {onEdit && (
            <button
              onClick={onEdit}
              title="Edit recipe"
              className="w-7 h-7 grid place-items-center rounded-control bg-surface/90 shadow-card text-muted hover:text-herb transition-colors"
            >
              <PencilIcon />
            </button>
          )}
          {onDelete && (
            <button
              onClick={onDelete}
              title="Delete recipe"
              className="w-7 h-7 grid place-items-center rounded-control bg-surface/90 shadow-card text-muted hover:text-danger transition-colors"
            >
              <TrashIcon />
            </button>
          )}
        </div>
      )}

      {recipe.imageUrl ? (
        <img
          src={recipe.imageUrl}
          alt=""
          className="w-full h-[132px] object-cover bg-hairlineRow"
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = 'none';
          }}
        />
      ) : (
        <div className="w-full h-[132px] bg-surfaceWarm grid place-items-center">
          <span className="text-[11px] uppercase tracking-[.06em] text-faint">No photo</span>
        </div>
      )}

      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="font-display text-[18px] font-semibold leading-snug text-ink group-hover:text-herb transition-colors">
            {recipe.name}
          </h3>
          {recipe.rating ? (
            <span className="flex-shrink-0 flex items-center gap-1 text-[12px] font-medium text-muted">
              <StarIcon size={13} filled />
              {recipe.rating}
            </span>
          ) : null}
        </div>

        {tags.length > 0 && (
          <div className="flex gap-1.5 flex-wrap mb-3">
            {tags.map((tag) => {
              const c = tagStyle(tag);
              return (
                <span
                  key={tag}
                  className="text-[11px] font-medium px-2 py-0.5 rounded-pill"
                  style={{ background: c.bg, color: c.text }}
                >
                  {tag}
                </span>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-3 text-[12px] text-muted">
          <span>
            <strong className="text-ink">{recipe.calories}</strong> kcal
          </span>
          <span>
            <strong className="text-ink">{recipe.protein}g</strong> protein
          </span>
          <span>
            <strong className="text-ink">{recipe.prepTime}</strong> min
          </span>
        </div>
      </div>
    </div>
  );
}
