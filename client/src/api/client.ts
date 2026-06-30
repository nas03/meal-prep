const BASE = 'http://localhost:3001/api';

// Mobile/LAN access token: captured once from ?token= into localStorage, then
// sent on every request via the x-mealprep-token header. Empty on the desktop
// (loopback), where the server doesn't require it.
const TOKEN_KEY = 'meal-prep-lan-token';
function readLanToken(): string | null {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('token');
    if (fromUrl) {
      localStorage.setItem(TOKEN_KEY, fromUrl);
      return fromUrl;
    }
  } catch { /* not in a browser */ }
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
const LAN_TOKEN = typeof window !== 'undefined' ? readLanToken() : null;
function authHeaders(): Record<string, string> {
  return LAN_TOKEN ? { 'x-mealprep-token': LAN_TOKEN } : {};
}

export interface LanInfo {
  lan: boolean;
  ips: string[];
  port: number;
  token: string | null;
}

export interface PantryItem {
  id: number;
  name: string;
  category: string;
  quantity: number | null;
  unit: string | null;
  leftover: string | null;
  alwaysStocked: boolean;
  expiryDate: string | null;
  updatedAt: string;
}

export interface GroceryItem {
  id: number;
  name: string;
  store: string;
  quantity: string | null;
  estimatedPrice: number;
  pantryItemId: number | null;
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
  startDate: string | null;
  isHistory: boolean;
  actualSpend: number | null;
  createdAt: string;
  days: Day[];
  groceries: GroceryItem[];
}

export interface MealPlanSummary {
  id: number;
  budget: number;
  weeks: number;
  stores: string;
  startDate: string | null;
  isHistory: boolean;
  actualSpend: number | null;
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
  servings: number;
  rating: number | null;
  notes: string | null;
  imageUrl: string | null;
  ingredients: RecipeIngredient[];
}

export interface RecipeIngredient {
  id: number;
  name: string;
  quantity: number;
  unit: string;
}

export interface Profile {
  id: number;
  dailyCalories: number | null;
  dailyProtein: number | null;
  dailyFiber: number | null;
  dailyCarbs: number | null;
  preferences: string | null;
  allergies: string | null;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
  return res.json();
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST ${path} failed: ${res.status}`);
  return res.json();
}

async function put<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'PUT',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`PUT ${path} failed: ${res.status}`);
  return res.json();
}

async function patch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'PATCH',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`PATCH ${path} failed: ${res.status}`);
  return res.json();
}

async function del(path: string): Promise<void> {
  const res = await fetch(`${BASE}${path}`, { method: 'DELETE', headers: authHeaders() });
  if (!res.ok) throw new Error(`DELETE ${path} failed: ${res.status}`);
}

export const api = {
  mealPlans: {
    list: () => get<MealPlanSummary[]>('/meal-plans'),
    listHistory: () => get<MealPlanSummary[]>('/meal-plans?history=true'),
    get: (id: number) => get<MealPlan>(`/meal-plans/${id}`),
    update: (id: number, data: Partial<{ budget: number; weeks: number; stores: string; startDate: string | null; actualSpend: number | null }>) =>
      patch<MealPlanSummary>(`/meal-plans/${id}`, data),
    archive: (id: number) => post<MealPlanSummary>(`/meal-plans/${id}/archive`, {}),
    restore: (id: number) => post<MealPlanSummary>(`/meal-plans/${id}/restore`, {}),
    delete: (id: number) => del(`/meal-plans/${id}`),
    swapMeals: (planId: number, data: { fromDayId: number; fromSlot: 'lunch' | 'dinner'; toDayId: number; toSlot: 'lunch' | 'dinner' }) =>
      post<void>(`/meal-plans/${planId}/swap-meals`, data),
    addGrocery: (planId: number, data: { name: string; store: string; quantity?: string; estimatedPrice: number }) =>
      post<GroceryItem>(`/meal-plans/${planId}/groceries`, data),
    updateGrocery: (planId: number, itemId: number, data: Partial<{ name: string; store: string; quantity: string | null; estimatedPrice: number; pantryItemId: number | null }>) =>
      put<GroceryItem>(`/meal-plans/${planId}/groceries/${itemId}`, data),
    deleteGrocery: (planId: number, itemId: number) =>
      del(`/meal-plans/${planId}/groceries/${itemId}`),
  },
  pantry: {
    list: () => get<PantryItem[]>('/pantry'),
    create: (data: Omit<PantryItem, 'id' | 'updatedAt'>) => post<PantryItem>('/pantry', data),
    update: (id: number, data: Partial<PantryItem>) => put<PantryItem>(`/pantry/${id}`, data),
    delete: (id: number) => del(`/pantry/${id}`),
    consume: (items: Array<{ name: string; quantity: number; unit: string }>) =>
      post<{ updated: string[]; skipped: string[] }>('/pantry/consume', { items }),
  },
  profile: {
    get: () => get<Profile>('/profile'),
    update: (data: Omit<Profile, 'id'>) => put<Profile>('/profile', data),
  },
  data: {
    exportSnapshot: () => get<unknown>('/export'),
    importSnapshot: (snapshot: unknown, replace = false) =>
      post<{ replaced: boolean; recipes: number; pantry: number; plansCreated: number }>(
        `/import${replace ? '?replace=true' : ''}`, snapshot
      ),
  },
  system: {
    lan: () => get<LanInfo>('/_lan'),
  },
  recipes: {
    list: () => get<Recipe[]>('/recipes'),
    get: (id: number) => get<Recipe>(`/recipes/${id}`),
    create: (data: Omit<Recipe, 'id' | 'ingredients' | 'tags'> & { tags: string[]; ingredients: Omit<RecipeIngredient, 'id'>[] }) =>
      post<Recipe>('/recipes', data),
    update: (id: number, data: Partial<Omit<Recipe, 'id' | 'ingredients' | 'tags'>> & { tags?: string[]; ingredients?: Omit<RecipeIngredient, 'id'>[] }) =>
      put<Recipe>(`/recipes/${id}`, data),
    delete: (id: number) => del(`/recipes/${id}`),
  },
};
