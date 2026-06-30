import { useEffect, useRef, useState } from 'react';
import { Recipe, RecipeIngredient } from '../api/client';

interface Props {
  recipe: Recipe | null; // null = new
  onClose: () => void;
  onSave: (data: RecipeFormData) => Promise<void>;
}

export interface RecipeFormData {
  name: string;
  prepTime: number;
  instructions: string;
  protein: number;
  fiber: number;
  carbs: number;
  calories: number;
  tags: string[];
  servings: number;
  rating: number | null;
  notes: string | null;
  imageUrl: string | null;
  ingredients: Omit<RecipeIngredient, 'id'>[];
}

function parseTagsStr(tags: string) {
  return tags ? tags.split(',').map((t) => t.trim()).filter(Boolean) : [];
}

export function RecipeModal({ recipe, onClose, onSave }: Props) {
  const [name, setName] = useState(recipe?.name ?? '');
  const [prepTime, setPrepTime] = useState(String(recipe?.prepTime ?? ''));
  const [instructions, setInstructions] = useState(recipe?.instructions ?? '');
  const [protein, setProtein] = useState(String(recipe?.protein ?? ''));
  const [fiber, setFiber] = useState(String(recipe?.fiber ?? ''));
  const [carbs, setCarbs] = useState(String(recipe?.carbs ?? ''));
  const [calories, setCalories] = useState(String(recipe?.calories ?? ''));
  const [tagsStr, setTagsStr] = useState(recipe ? parseTagsStr(recipe.tags).join(', ') : '');
  const [servings, setServings] = useState(String(recipe?.servings ?? '1'));
  const [imageUrl, setImageUrl] = useState(recipe?.imageUrl ?? '');
  const [notes, setNotes] = useState(recipe?.notes ?? '');
  const [ingredients, setIngredients] = useState<Omit<RecipeIngredient, 'id'>[]>(
    recipe?.ingredients.map((i) => ({ name: i.name, quantity: i.quantity, unit: i.unit })) ?? []
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  function addIngredient() {
    setIngredients((prev) => [...prev, { name: '', quantity: 1, unit: 'g' }]);
  }

  function removeIngredient(i: number) {
    setIngredients((prev) => prev.filter((_, idx) => idx !== i));
  }

  function updateIngredient(i: number, field: keyof Omit<RecipeIngredient, 'id'>, value: string | number) {
    setIngredients((prev) => prev.map((ing, idx) => (idx === i ? { ...ing, [field]: value } : ing)));
  }

  async function handleSave() {
    if (!name.trim() || !instructions.trim()) {
      setError('Name and instructions are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        name: name.trim(),
        prepTime: parseInt(prepTime) || 0,
        instructions: instructions.trim(),
        protein: parseFloat(protein) || 0,
        fiber: parseFloat(fiber) || 0,
        carbs: parseFloat(carbs) || 0,
        calories: parseFloat(calories) || 0,
        tags: parseTagsStr(tagsStr),
        servings: parseInt(servings) || 1,
        rating: recipe?.rating ?? null,
        notes: notes.trim() || null,
        imageUrl: imageUrl.trim() || null,
        ingredients: ingredients.filter((i) => i.name.trim()),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save.');
      setSaving(false);
    }
  }

  const numInput =
    'w-full text-[13px] bg-surface border border-hairlineControl rounded-control px-3 py-2 focus:outline-none focus:ring-2 focus:ring-herb';
  const labelCls = 'text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-1 block';

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 pb-8 overflow-y-auto">
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-surfaceWarmLight rounded-card shadow-modal border border-hairlineControl w-[580px] p-7">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-display text-[20px] font-medium text-ink">{recipe ? 'Edit recipe' : 'New recipe'}</h3>
          <button
            onClick={onClose}
            className="w-7 h-7 grid place-items-center rounded-full bg-hairlineRow hover:bg-hairlineControl text-muted transition-colors"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {error && <p className="text-[12px] text-danger mb-3">{error}</p>}

        <div className="space-y-4">
          {/* Name + prep time + servings */}
          <div className="grid grid-cols-[1fr_100px_100px] gap-3">
            <div>
              <label className={labelCls}>Name *</label>
              <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} className={numInput} placeholder="e.g. Chicken Rice Bowl" />
            </div>
            <div>
              <label className={labelCls}>Prep (min)</label>
              <input value={prepTime} onChange={(e) => setPrepTime(e.target.value)} type="number" min="0" className={numInput} placeholder="30" />
            </div>
            <div>
              <label className={labelCls}>Servings</label>
              <input value={servings} onChange={(e) => setServings(e.target.value)} type="number" min="1" className={numInput} placeholder="1" />
            </div>
          </div>

          {/* Image URL */}
          <div>
            <label className={labelCls}>Image URL (optional)</label>
            <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className={numInput} placeholder="https://…" />
          </div>

          {/* Macros */}
          <div>
            <label className={labelCls}>Nutrition (per serving)</label>
            <div className="grid grid-cols-4 gap-2">
              {[
                ['Calories', calories, setCalories],
                ['Protein (g)', protein, setProtein],
                ['Carbs (g)', carbs, setCarbs],
                ['Fiber (g)', fiber, setFiber],
              ].map(([label, val, setter]) => (
                <div key={label as string}>
                  <label className="text-[11px] text-muted mb-1 block">{label as string}</label>
                  <input
                    value={val as string}
                    onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                    type="number"
                    min="0"
                    step="0.1"
                    className={numInput}
                    placeholder="0"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className={labelCls}>Tags (comma-separated)</label>
            <input value={tagsStr} onChange={(e) => setTagsStr(e.target.value)} className={numInput} placeholder="e.g. chicken, rice, meal-prep" />
          </div>

          {/* Instructions */}
          <div>
            <label className={labelCls}>Instructions *</label>
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              rows={4}
              className="w-full text-[13px] bg-surface border border-hairlineControl rounded-control px-3 py-2 focus:outline-none focus:ring-2 focus:ring-herb resize-none"
              placeholder="Step-by-step instructions…"
            />
          </div>

          {/* Notes */}
          <div>
            <label className={labelCls}>Personal notes (optional)</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} className={numInput} placeholder="e.g. add chilli, doubles well" />
          </div>

          {/* Ingredients */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className={labelCls}>Ingredients</label>
              <button onClick={addIngredient} className="text-[12px] font-medium text-herb hover:text-herb-ink">
                + Add
              </button>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {ingredients.map((ing, i) => (
                <div key={i} className="grid grid-cols-[1fr_80px_80px_28px] gap-2">
                  <input
                    value={ing.name}
                    onChange={(e) => updateIngredient(i, 'name', e.target.value)}
                    className={numInput}
                    placeholder="Ingredient name"
                  />
                  <input
                    value={ing.quantity}
                    onChange={(e) => updateIngredient(i, 'quantity', parseFloat(e.target.value) || 0)}
                    type="number"
                    min="0"
                    step="0.1"
                    className={numInput}
                    placeholder="Qty"
                  />
                  <input
                    value={ing.unit}
                    onChange={(e) => updateIngredient(i, 'unit', e.target.value)}
                    className={numInput}
                    placeholder="Unit"
                  />
                  <button
                    onClick={() => removeIngredient(i)}
                    className="w-7 h-7 flex items-center justify-center text-muted hover:text-danger transition-colors mt-0.5"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>
              ))}
              {ingredients.length === 0 && <p className="text-[12px] text-muted italic">No ingredients added.</p>}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button onClick={onClose} className="px-4 py-2 text-[13px] text-muted hover:text-ink">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 text-[13px] bg-herb text-white rounded-control shadow-btn hover:bg-herb-ink disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving…' : recipe ? 'Save changes' : 'Create recipe'}
          </button>
        </div>
      </div>
    </div>
  );
}
