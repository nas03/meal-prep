import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api, Recipe } from '../api/client';
import { RecipeCard } from '../components/RecipeCard';
import { RecipeDetail } from '../components/RecipeDetail';
import { RecipeModal, RecipeFormData } from '../components/RecipeModal';
import { filterRecipesByTag } from '../lib/recipe';
import { PlusIcon } from '../components/icons';

const FILTERS = ['all', 'quick', 'high-protein', 'high-fiber'];

export function Recipes() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [detail, setDetail] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(false);
  const [tag, setTag] = useState('all');
  // undefined = closed, null = creating new, Recipe = editing
  const [modalRecipe, setModalRecipe] = useState<Recipe | null | undefined>(undefined);

  async function loadRecipes() {
    const list = await api.recipes.list().catch(() => []);
    setRecipes(list);
  }

  useEffect(() => {
    loadRecipes();
  }, []);

  useEffect(() => {
    if (!id) {
      setDetail(null);
      return;
    }
    setLoading(true);
    api.recipes
      .get(parseInt(id, 10))
      .then(setDetail)
      .finally(() => setLoading(false));
  }, [id]);

  async function handleSave(data: RecipeFormData) {
    if (modalRecipe) {
      const updated = await api.recipes.update(modalRecipe.id, data);
      setRecipes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      if (detail?.id === updated.id) setDetail(updated);
    } else {
      const created = await api.recipes.create(data);
      setRecipes((prev) => [...prev, created]);
    }
    setModalRecipe(undefined);
  }

  async function handleDelete(recipe: Recipe) {
    if (!confirm(`Delete "${recipe.name}"? This cannot be undone.`)) return;
    await api.recipes.delete(recipe.id);
    setRecipes((prev) => prev.filter((r) => r.id !== recipe.id));
    if (detail?.id === recipe.id) navigate('/recipes');
  }

  async function handleRate(rating: number | null) {
    if (!detail) return;
    const updated = await api.recipes.update(detail.id, { rating });
    setDetail(updated);
    setRecipes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center pt-20">
        <div className="text-[13px] text-muted">Loading recipe…</div>
      </div>
    );
  }

  if (detail) {
    return (
      <>
        <div className="overflow-y-auto">
          <RecipeDetail
            recipe={detail}
            onBack={() => navigate('/recipes')}
            onEdit={() => setModalRecipe(detail)}
            onDelete={() => handleDelete(detail)}
            onRate={handleRate}
          />
        </div>
        {modalRecipe !== undefined && (
          <RecipeModal recipe={modalRecipe} onClose={() => setModalRecipe(undefined)} onSave={handleSave} />
        )}
      </>
    );
  }

  const visible = filterRecipesByTag(recipes, tag);

  return (
    <div className="mx-auto max-w-[1080px] px-6 nav:px-10 pt-8 pb-16">
      {/* Header */}
      <div className="flex items-end justify-between gap-4 mb-5">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[.14em] text-terra mb-1">Your kitchen</div>
          <h1 className="font-display text-[34px] font-medium tracking-tight text-ink leading-none">Recipes</h1>
        </div>
        <button
          onClick={() => setModalRecipe(null)}
          className="flex items-center gap-1.5 text-[13px] font-medium bg-herb text-white rounded-control shadow-btn px-3.5 py-2 hover:bg-herb-ink transition-colors"
        >
          <PlusIcon size={15} /> New recipe
        </button>
      </div>

      {/* Filter chips */}
      <div className="flex items-center gap-2 mb-6">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setTag(f)}
            className={`text-[12px] font-medium px-3 py-1.5 rounded-pill capitalize transition-colors ${
              tag === f
                ? 'bg-ink text-paper'
                : 'bg-surface text-muted border border-hairlineControl hover:text-ink'
            }`}
          >
            {f === 'all' ? 'All' : f.replace('-', ' ')}
          </button>
        ))}
      </div>

      {/* Grid */}
      {recipes.length === 0 ? (
        <div className="bg-surface rounded-card shadow-card p-12 text-center">
          <p className="text-[14px] text-muted mb-2">No recipes yet.</p>
          <button onClick={() => setModalRecipe(null)} className="text-[13px] text-herb hover:underline">
            Create your first recipe
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 nav:grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-4">
          {visible.map((r) => (
            <RecipeCard
              key={r.id}
              recipe={r}
              onClick={() => navigate(`/recipes/${r.id}`)}
              onEdit={(e) => {
                e.stopPropagation();
                setModalRecipe(r);
              }}
              onDelete={(e) => {
                e.stopPropagation();
                handleDelete(r);
              }}
            />
          ))}
        </div>
      )}

      {modalRecipe !== undefined && (
        <RecipeModal recipe={modalRecipe} onClose={() => setModalRecipe(undefined)} onSave={handleSave} />
      )}
    </div>
  );
}
