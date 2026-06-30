import { describe, it, expect } from 'vitest';
import { parseSteps, scaleQuantity, filterRecipesByTag } from './recipe';
import type { Recipe } from '../api/client';

describe('parseSteps', () => {
  it('splits newline-separated numbered steps, stripping the numbers', () => {
    expect(parseSteps('1. Cook rice.\n2. Pan-fry chicken.')).toEqual([
      'Cook rice.',
      'Pan-fry chicken.',
    ]);
  });

  it('splits inline "1. … 2. …" steps on a single line', () => {
    expect(parseSteps('1. Cook rice. 2. Pan-fry chicken.')).toEqual([
      'Cook rice.',
      'Pan-fry chicken.',
    ]);
  });

  it('does NOT split on decimal numbers inside a sentence', () => {
    expect(parseSteps('Add 2.5 cups of flour. Bake at 180C.')).toEqual([
      'Add 2.5 cups of flour. Bake at 180C.',
    ]);
  });

  it('returns [] for blank input', () => {
    expect(parseSteps('')).toEqual([]);
  });
});

describe('scaleQuantity', () => {
  it('scales by servings/baseServings, rounding to 2dp and dropping trailing zeros', () => {
    expect(scaleQuantity(100, 4, 4)).toBe('100'); // factor 1
    expect(scaleQuantity(100, 8, 4)).toBe('200'); // factor 2
    expect(scaleQuantity(100, 2, 4)).toBe('50'); // factor 0.5
    expect(scaleQuantity(100, 3, 4)).toBe('75'); // 0.75
    expect(scaleQuantity(1, 3, 7)).toBe('0.43'); // 3/7 ≈ 0.4285 → 0.43
    expect(scaleQuantity(2, 4, 3)).toBe('2.67'); // 8/3 ≈ 2.666 → 2.67
  });

  it('treats baseServings 0 as 1 to avoid divide-by-zero', () => {
    expect(scaleQuantity(100, 2, 0)).toBe('200');
  });
});

describe('filterRecipesByTag', () => {
  const r = (id: number, tags: string): Recipe =>
    ({
      id,
      name: `r${id}`,
      prepTime: 10,
      instructions: '',
      protein: 0,
      fiber: 0,
      carbs: 0,
      calories: 0,
      tags,
      servings: 2,
      rating: null,
      notes: null,
      imageUrl: null,
      ingredients: [],
    }) as Recipe;

  it('"all" returns every recipe', () => {
    const recipes = [r(1, 'quick'), r(2, 'high-protein')];
    expect(filterRecipesByTag(recipes, 'all')).toHaveLength(2);
  });

  it('filters to recipes whose tags include the selected tag', () => {
    const recipes = [r(1, 'quick,high-protein'), r(2, 'high-fiber'), r(3, 'quick')];
    expect(filterRecipesByTag(recipes, 'quick').map((x) => x.id)).toEqual([1, 3]);
  });
});
