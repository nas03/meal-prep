const BASE = 'http://localhost:3001/api';

export interface PantryItem {
  id: number;
  name: string;
  category: string;
  quantity: number | null;
  unit: string | null;
  alwaysStocked: boolean;
  expiryDate: string | null;
  updatedAt: string;
}

export interface GroceryItem {
  id: number;
  name: string;
  store: string;
  estimatedPrice: number;
}

export interface Meal {
  id: number;
  name: string;
  recipeId: number | null;
  recipe: Recipe | null;
}

export interface Day {
  id: number;
  dayNumber: number;
  lunch: Meal | null;
  dinner: Meal | null;
}

export interface MealPlan {
  id: number;
  budget: number;
  weeks: number;
  stores: string;
  createdAt: string;
  days: Day[];
  groceries: GroceryItem[];
}

export interface MealPlanSummary {
  id: number;
  budget: number;
  weeks: number;
  stores: string;
  createdAt: string;
}

export interface Recipe {
  id: number;
  name: string;
  prepTime: number;
  instructions: string;
  protein: number;
  fiber: number;
  carbs: number;
  calories: number;
  tags: string;
  ingredients: RecipeIngredient[];
}

export interface RecipeIngredient {
  id: number;
  name: string;
  quantity: number;
  unit: string;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
  return res.json();
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST ${path} failed: ${res.status}`);
  return res.json();
}

async function put<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`PUT ${path} failed: ${res.status}`);
  return res.json();
}

async function del(path: string): Promise<void> {
  const res = await fetch(`${BASE}${path}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(`DELETE ${path} failed: ${res.status}`);
}

export const api = {
  mealPlans: {
    list: () => get<MealPlanSummary[]>('/meal-plans'),
    get: (id: number) => get<MealPlan>(`/meal-plans/${id}`),
  },
  pantry: {
    list: () => get<PantryItem[]>('/pantry'),
    create: (data: Omit<PantryItem, 'id' | 'updatedAt'>) => post<PantryItem>('/pantry', data),
    update: (id: number, data: Partial<PantryItem>) => put<PantryItem>(`/pantry/${id}`, data),
    delete: (id: number) => del(`/pantry/${id}`),
  },
  recipes: {
    list: () => get<Recipe[]>('/recipes'),
    get: (id: number) => get<Recipe>(`/recipes/${id}`),
  },
};
