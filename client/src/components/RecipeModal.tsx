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
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose(); }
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
    setIngredients((prev) => prev.map((ing, idx) => idx === i ? { ...ing, [field]: value } : ing));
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

  const numInput = 'w-full text-[13px] bg-white/60 border border-white/60 rounded-btn px-3 py-2 focus:outline-none focus:ring-2 focus:ring-apple-blue';

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 pb-8 overflow-y-auto">
      <div className="absolute inset-0 bg-black/25 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white/80 backdrop-blur-2xl backdrop-saturate-[1.8] rounded-card shadow-glass-lg border border-white/50 w-[580px] p-7">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-[17px] font-semibold text-apple-text-primary">{recipe ? 'Edit Recipe' : 'New Recipe'}</h3>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-full bg-black/8 hover:bg-black/12 text-apple-text-secondary transition-colors">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        {error && <p className="text-[12px] text-red-500 mb-3">{error}</p>}

        <div className="space-y-4">
          {/* Name + prep time + servings */}
          <div className="grid grid-cols-[1fr_100px_100px] gap-3">
            <div>
              <label className="text-[11px] font-semibold text-apple-text-secondary uppercase tracking-wider mb-1 block">Name *</label>
              <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} className={numInput} placeholder="e.g. Chicken Rice Bowl" />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-apple-text-secondary uppercase tracking-wider mb-1 block">Prep (min)</label>
              <input value={prepTime} onChange={(e) => setPrepTime(e.target.value)} type="number" min="0" className={numInput} placeholder="30" />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-apple-text-secondary uppercase tracking-wider mb-1 block">Servings</label>
              <input value={servings} onChange={(e) => setServings(e.target.value)} type="number" min="1" className={numInput} placeholder="1" />
            </div>
          </div>

          {/* Image URL */}
          <div>
            <label className="text-[11px] font-semibold text-apple-text-secondary uppercase tracking-wider mb-1 block">Image URL (optional)</label>
            <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className={numInput} placeholder="https://…" />
          </div>

          {/* Macros */}
          <div>
            <label className="text-[11px] font-semibold text-apple-text-secondary uppercase tracking-wider mb-1 block">Nutrition (per serving)</label>
            <div className="grid grid-cols-4 gap-2">
              {[['Calories', calories, setCalories], ['Protein (g)', protein, setProtein], ['Carbs (g)', carbs, setCarbs], ['Fiber (g)', fiber, setFiber]].map(([label, val, setter]) => (
                <div key={label as string}>
                  <label className="text-[11px] text-apple-text-secondary mb-1 block">{label as string}</label>
                  <input value={val as string} onChange={(e) => (setter as (v: string) => void)(e.target.value)} type="number" min="0" step="0.1" className={numInput} placeholder="0" />
                </div>
              ))}
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="text-[11px] font-semibold text-apple-text-secondary uppercase tracking-wider mb-1 block">Tags (comma-separated)</label>
            <input value={tagsStr} onChange={(e) => setTagsStr(e.target.value)} className={numInput} placeholder="e.g. chicken, rice, meal-prep" />
          </div>

          {/* Instructions */}
          <div>
            <label className="text-[11px] font-semibold text-apple-text-secondary uppercase tracking-wider mb-1 block">Instructions *</label>
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              rows={4}
              className="w-full text-[13px] bg-white/60 border border-white/60 rounded-btn px-3 py-2 focus:outline-none focus:ring-2 focus:ring-apple-blue resize-none"
              placeholder="Step-by-step instructions…"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="text-[11px] font-semibold text-apple-text-secondary uppercase tracking-wider mb-1 block">Personal notes (optional)</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} className={numInput} placeholder="e.g. add chilli, doubles well" />
          </div>

          {/* Ingredients */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] font-semibold text-apple-text-secondary uppercase tracking-wider">Ingredients</label>
              <button onClick={addIngredient} className="text-[12px] text-apple-blue hover:text-apple-blue-hover">+ Add</button>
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
                    type="number" min="0" step="0.1"
                    className={numInput}
                    placeholder="Qty"
                  />
                  <input
                    value={ing.unit}
                    onChange={(e) => updateIngredient(i, 'unit', e.target.value)}
                    className={numInput}
                    placeholder="Unit"
                  />
                  <button onClick={() => removeIngredient(i)} className="w-7 h-7 flex items-center justify-center text-apple-text-secondary hover:text-red-500 transition-colors mt-0.5">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              ))}
              {ingredients.length === 0 && (
                <p className="text-[12px] text-apple-text-secondary italic">No ingredients added.</p>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button onClick={onClose} className="px-4 py-2 text-[13px] text-apple-text-secondary hover:text-apple-text-primary">Cancel</button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 text-[13px] bg-apple-blue text-white rounded-btn hover:bg-apple-blue-hover shadow-glass-btn disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving…' : recipe ? 'Save changes' : 'Create recipe'}
          </button>
        </div>
      </div>
    </div>
  );
}
