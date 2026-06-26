import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api, Recipe } from '../api/client';
import { RecipeCard } from '../components/RecipeCard';
import { RecipeDetail } from '../components/RecipeDetail';

export function Recipes() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [detail, setDetail] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.recipes.list().then(setRecipes).catch(console.error);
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

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-[13px] text-apple-text-secondary">Loading recipe…</div>
      </div>
    );
  }

  if (detail) {
    return (
      <div className="flex-1 overflow-y-auto bg-apple-bg">
        <RecipeDetail recipe={detail} onBack={() => navigate('/recipes')} />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen">
      <div className="px-6 py-4 bg-white border-b border-apple-border">
        <h1 className="text-[17px] font-semibold text-apple-text-primary tracking-tight">
          Recipes
        </h1>
      </div>
      <div className="flex-1 overflow-y-auto p-6">
        {recipes.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40">
            <p className="text-[14px] text-apple-text-secondary">
              No recipes yet. Push a meal plan to get started.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
            {recipes.map((r) => (
              <RecipeCard
                key={r.id}
                recipe={r}
                onClick={() => navigate(`/recipes/${r.id}`)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
