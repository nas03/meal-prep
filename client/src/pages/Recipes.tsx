import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api, Recipe } from '../api/client';
import { RecipeCard } from '../components/RecipeCard';
import { RecipeDetail } from '../components/RecipeDetail';
import { RecipeModal, RecipeFormData } from '../components/RecipeModal';

export function Recipes() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [detail, setDetail] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(false);
  // undefined = closed, null = creating new, Recipe = editing
  const [modalRecipe, setModalRecipe] = useState<Recipe | null | undefined>(undefined);

  async function loadRecipes() {
    const list = await api.recipes.list().catch(() => []);
    setRecipes(list);
  }

  useEffect(() => { loadRecipes(); }, []);

  useEffect(() => {
    if (!id) { setDetail(null); return; }
    setLoading(true);
    api.recipes.get(parseInt(id, 10)).then(setDetail).finally(() => setLoading(false));
  }, [id]);

  async function handleSave(data: RecipeFormData) {
    if (modalRecipe) {
      const updated = await api.recipes.update(modalRecipe.id, data);
      setRecipes((prev) => prev.map((r) => r.id === updated.id ? updated : r));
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

  async function handleRate(rating: number) {
    if (!detail) return;
    const updated = await api.recipes.update(detail.id, { rating: rating || null });
    setDetail(updated);
    setRecipes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-[13px] text-apple-text-secondary">Loading recipe…</div>
      </div>
    );
  }

  if (detail) {
    return (
      <>
        <div className="flex-1 overflow-y-auto bg-white/30 backdrop-blur-sm">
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

  return (
    <div className="flex flex-col h-screen">
      {/* Header — glass */}
      <div className="flex items-center justify-between px-6 py-4 bg-white/60 backdrop-blur-xl backdrop-saturate-[1.75] border-b border-white/40 shadow-glass-md">
        <h1 className="text-[17px] font-semibold text-apple-text-primary tracking-tight">Recipes</h1>
        <button
          onClick={() => setModalRecipe(null)}
          className="px-4 py-1.5 bg-apple-blue text-white text-[13px] font-medium rounded-btn hover:bg-apple-blue-hover shadow-glass-btn transition-colors"
        >
          + New Recipe
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {recipes.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40 gap-3">
            <p className="text-[14px] text-apple-text-secondary">No recipes yet.</p>
            <button
              onClick={() => setModalRecipe(null)}
              className="text-[13px] text-apple-blue hover:underline"
            >
              Create your first recipe
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
            {recipes.map((r) => (
              <RecipeCard
                key={r.id}
                recipe={r}
                onClick={() => navigate(`/recipes/${r.id}`)}
                onEdit={(e) => { e.stopPropagation(); setModalRecipe(r); }}
                onDelete={(e) => { e.stopPropagation(); handleDelete(r); }}
              />
            ))}
          </div>
        )}
      </div>

      {modalRecipe !== undefined && (
        <RecipeModal recipe={modalRecipe} onClose={() => setModalRecipe(undefined)} onSave={handleSave} />
      )}
    </div>
  );
}
