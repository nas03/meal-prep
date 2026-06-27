import Anthropic from '@anthropic-ai/sdk';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

const APP_BASE_URL = process.env.APP_BASE_URL ?? 'http://localhost:3001';

const server = new Server(
  { name: 'meal-prep', version: '2.0.0' },
  { capabilities: { tools: {} } }
);

// ── Helper ─────────────────────────────────────────────────────────────────

async function appFetch(path: string, options?: RequestInit) {
  const res = await fetch(`${APP_BASE_URL}/api${path}`, {
    ...options,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => res.statusText);
    throw new Error(`${options?.method ?? 'GET'} ${path} failed (${res.status}): ${body}`);
  }
  return res.status === 204 ? null : res.json();
}

const json = (body: unknown) => ({
  method: 'POST' as const,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

// ── Tool list ───────────────────────────────────────────────────────────────

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'get_pantry_items',
      description: 'Fetch all pantry items with full details: id, name, category, quantity, unit, leftover (remaining amount, e.g. "0.5kg"), alwaysStocked, expiryDate, updatedAt. Use pantry item names to exclude already-stocked ingredients from grocery lists.',
      inputSchema: { type: 'object', properties: {}, required: [] },
    },
    {
      name: 'push_meal_plan',
      description: 'Push a fully-formed meal plan JSON into the Meal Prep app. The current active plan is NOT archived automatically — use generate_meal_plan if you want that behaviour.',
      inputSchema: {
        type: 'object',
        properties: {
          budget: { type: 'number', description: 'Total grocery budget in AUD' },
          weeks: { type: 'integer', description: 'Number of weeks (1–4)' },
          stores: { type: 'array', items: { type: 'string', enum: ['coles', 'woolworths'] } },
          pantryItems: { type: 'array', items: { type: 'string' } },
          plan: {
            type: 'object',
            properties: {
              groceryList: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    item: { type: 'string' },
                    store: { type: 'string' },
                    quantity: { type: 'string', description: 'Optional quantity/size, e.g. "500g", "2 cans"' },
                    estimatedPrice: { type: 'number' },
                  },
                  required: ['item', 'store', 'estimatedPrice'],
                },
              },
              days: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    day: { type: 'integer' },
                    lunch: { type: 'object', properties: { recipeName: { type: 'string' }, recipeId: { type: ['integer', 'null'] } }, required: ['recipeName', 'recipeId'] },
                    dinner: { type: 'object', properties: { recipeName: { type: 'string' }, recipeId: { type: ['integer', 'null'] } }, required: ['recipeName', 'recipeId'] },
                  },
                  required: ['day', 'lunch', 'dinner'],
                },
              },
              recipes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    prepTime: { type: 'integer' },
                    instructions: { type: 'string' },
                    ingredients: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, quantity: { type: 'number' }, unit: { type: 'string' } }, required: ['name', 'quantity', 'unit'] } },
                    protein: { type: 'number' },
                    fiber: { type: 'number' },
                    carbs: { type: 'number' },
                    calories: { type: 'number' },
                    tags: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['name', 'prepTime', 'instructions', 'ingredients', 'protein', 'fiber', 'carbs', 'calories', 'tags'],
                },
              },
            },
            required: ['groceryList', 'days', 'recipes'],
          },
        },
        required: ['budget', 'weeks', 'stores', 'pantryItems', 'plan'],
      },
    },
    {
      name: 'generate_meal_plan',
      description:
        'Auto-generate a complete meal plan using AI. IMPORTANT: call get_pantry_items first, then pass the result as pantryItems here so the AI knows what is already stocked. The current active plan (if any) is automatically archived to history first.',
      inputSchema: {
        type: 'object',
        properties: {
          budget: { type: 'number', description: 'Total grocery budget in AUD, e.g. 150' },
          weeks: { type: 'integer', description: 'Number of weeks to plan (1–4)' },
          pantryItems: {
            type: 'array',
            items: { type: 'string' },
            description: 'List of pantry item names from get_pantry_items — these will be excluded from the grocery list',
          },
          stores: {
            type: 'array',
            items: { type: 'string', enum: ['coles', 'woolworths'] },
            description: 'Preferred supermarkets',
            default: ['coles', 'woolworths'],
          },
          preferences: {
            type: 'string',
            description: 'Optional dietary preferences or notes, e.g. "high protein, no pork"',
          },
        },
        required: ['budget', 'weeks', 'pantryItems'],
      },
    },
    {
      name: 'generate_recipe',
      description:
        'Ask AI to create a new recipe and save it to the app. Describe what you want (e.g. "a quick high-protein chicken dish under 30 min"). Returns the saved recipe with its id.',
      inputSchema: {
        type: 'object',
        properties: {
          description: { type: 'string', description: 'Natural language description of the desired recipe' },
        },
        required: ['description'],
      },
    },
    {
      name: 'edit_recipe',
      description: 'Edit an existing recipe by id. Only the provided fields are updated. Use get_recipes first to find the id.',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'integer', description: 'Recipe id to edit' },
          name: { type: 'string' },
          prepTime: { type: 'integer' },
          instructions: { type: 'string' },
          protein: { type: 'number' },
          fiber: { type: 'number' },
          carbs: { type: 'number' },
          calories: { type: 'number' },
          tags: { type: 'array', items: { type: 'string' } },
          ingredients: {
            type: 'array',
            description: 'Full replacement list — omit to leave ingredients unchanged',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                quantity: { type: 'number' },
                unit: { type: 'string' },
              },
              required: ['name', 'quantity', 'unit'],
            },
          },
        },
        required: ['id'],
      },
    },
    {
      name: 'get_recipes',
      description: 'List all recipes saved in the app.',
      inputSchema: { type: 'object', properties: {}, required: [] },
    },
    {
      name: 'get_profile',
      description: 'Fetch the user\'s dietary profile: daily targets (calories, protein, fiber, carbs) and free-text preferences + allergies. Use this to tailor generated plans/recipes.',
      inputSchema: { type: 'object', properties: {}, required: [] },
    },
  ],
}));

// ── Tool handlers ───────────────────────────────────────────────────────────

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  // ── get_pantry_items ──────────────────────────────────────────────────────
  if (name === 'get_pantry_items') {
    const items = await appFetch('/pantry');
    return { content: [{ type: 'text', text: JSON.stringify(items, null, 2) }] };
  }

  // ── get_recipes ───────────────────────────────────────────────────────────
  if (name === 'get_recipes') {
    const recipes = await appFetch('/recipes');
    return { content: [{ type: 'text', text: JSON.stringify(recipes, null, 2) }] };
  }

  // ── get_profile ───────────────────────────────────────────────────────────
  if (name === 'get_profile') {
    const profile = await appFetch('/profile');
    return { content: [{ type: 'text', text: JSON.stringify(profile, null, 2) }] };
  }

  // ── push_meal_plan ────────────────────────────────────────────────────────
  if (name === 'push_meal_plan') {
    const result = await appFetch('/meal-plan', json(args)) as { planId: number; recipesCreated: number; daysCreated: number };
    return {
      content: [{ type: 'text', text: `Plan pushed. planId=${result.planId}, recipesCreated=${result.recipesCreated}, daysCreated=${result.daysCreated}` }],
    };
  }

  // ── generate_meal_plan ────────────────────────────────────────────────────
  if (name === 'generate_meal_plan') {
    const { budget, weeks, pantryItems: pantryNames = [], stores = ['coles', 'woolworths'], preferences } = args as {
      budget: number; weeks: number; pantryItems: string[]; stores?: string[]; preferences?: string;
    };

    // Archive the current active plan (most recent)
    const activePlans = await appFetch('/meal-plans') as Array<{ id: number }>;
    if (activePlans.length > 0) {
      await appFetch(`/meal-plans/${activePlans[0].id}/archive`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    }

    // Pull the saved dietary profile (targets + preferences) to tailor the plan
    const profile = await appFetch('/profile').catch(() => null) as {
      dailyCalories?: number | null; dailyProtein?: number | null;
      dailyFiber?: number | null; dailyCarbs?: number | null;
      preferences?: string | null; allergies?: string | null;
    } | null;

    const targets: string[] = [];
    if (profile?.dailyCalories) targets.push(`~${profile.dailyCalories} kcal/day`);
    if (profile?.dailyProtein) targets.push(`~${profile.dailyProtein}g protein/day`);
    if (profile?.dailyFiber) targets.push(`~${profile.dailyFiber}g fiber/day`);
    if (profile?.dailyCarbs) targets.push(`~${profile.dailyCarbs}g carbs/day`);
    // Combine explicit per-call preferences with the saved profile preferences.
    const allPrefs = [preferences, profile?.preferences].filter(Boolean).join('; ') || 'none';
    const allergies = profile?.allergies || 'none';

    // Leftover-aware: surface pantry items that are partially used so the plan
    // prioritises using them up first (reduces waste).
    const pantry = await appFetch('/pantry').catch(() => []) as Array<{ name: string; leftover?: string | null }>;
    const leftovers = pantry
      .filter((p) => p.leftover)
      .map((p) => `${p.name} (${p.leftover} left)`);

    // 3. Generate via Claude
    const client = new Anthropic();
    const days = weeks * 7;

    const prompt = `You are a meal prep assistant. Generate a ${weeks}-week meal plan (${days} days) with the following constraints:
- Total grocery budget: $${budget} AUD
- Preferred stores: ${stores.join(', ')}
- Already in pantry (exclude from grocery list): ${pantryNames.length ? pantryNames.join(', ') : 'nothing'}
- Partially-used pantry items to USE UP FIRST (reduce waste): ${leftovers.length ? leftovers.join(', ') : 'none'}
- Dietary preferences: ${allPrefs}
- Allergies / must avoid: ${allergies}
- Daily nutrition targets (lunch + dinner should help reach these): ${targets.length ? targets.join(', ') : 'none specified'}

Rules:
- Each day has lunch and dinner
- Repeat meals across days to be efficient (meal prep style)
- Use 4–8 distinct recipes total
- Prioritise recipes that use up the partially-used pantry items listed above before they spoil
- Each recipe must include realistic macros (protein, fiber, carbs, calories per serving)
- Grocery list should cover ingredients NOT already in pantry
- Prices should be realistic for Australian supermarkets

Respond ONLY with valid JSON matching this exact schema (no markdown, no explanation):
{
  "groceryList": [{"item": string, "store": "coles"|"woolworths", "quantity": string, "estimatedPrice": number}],
  "recipes": [{
    "name": string,
    "prepTime": number,
    "instructions": string,
    "ingredients": [{"name": string, "quantity": number, "unit": string}],
    "protein": number, "fiber": number, "carbs": number, "calories": number,
    "tags": string[]
  }],
  "days": [{"day": number, "lunch": {"recipeName": string, "recipeId": null}, "dinner": {"recipeName": string, "recipeId": null}}]
}`;

    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 8192,
      messages: [{ role: 'user', content: prompt }],
    });

    const rawText = message.content.find((b) => b.type === 'text')?.text ?? '';
    // Strip any accidental markdown fences
    const jsonText = rawText.replace(/^```json?\n?/, '').replace(/\n?```$/, '').trim();
    const plan = JSON.parse(jsonText) as {
      groceryList: unknown[];
      recipes: unknown[];
      days: unknown[];
    };

    // 4. Push the new plan
    const payload = { budget, weeks, stores, pantryItems: pantryNames, plan };
    const result = await appFetch('/meal-plan', json(payload)) as { planId: number; recipesCreated: number; daysCreated: number };

    return {
      content: [{
        type: 'text',
        text: `Generated and pushed new meal plan! planId=${result.planId}, ${result.recipesCreated} recipes, ${result.daysCreated} days. Previous plan was archived to history.`,
      }],
    };
  }

  // ── generate_recipe ───────────────────────────────────────────────────────
  if (name === 'generate_recipe') {
    const { description } = args as { description: string };

    const client = new Anthropic();
    const prompt = `You are a recipe creator. Generate one recipe based on this description: "${description}".

Respond ONLY with valid JSON (no markdown, no explanation):
{
  "name": string,
  "prepTime": number,
  "instructions": string,
  "ingredients": [{"name": string, "quantity": number, "unit": string}],
  "protein": number,
  "fiber": number,
  "carbs": number,
  "calories": number,
  "tags": string[]
}`;

    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2048,
      messages: [{ role: 'user', content: prompt }],
    });

    const rawText = message.content.find((b) => b.type === 'text')?.text ?? '';
    const jsonText = rawText.replace(/^```json?\n?/, '').replace(/\n?```$/, '').trim();
    const recipe = JSON.parse(jsonText) as {
      name: string; prepTime: number; instructions: string;
      ingredients: Array<{ name: string; quantity: number; unit: string }>;
      protein: number; fiber: number; carbs: number; calories: number; tags: string[];
    };

    const saved = await appFetch('/recipes', json(recipe)) as { id: number; name: string };
    return {
      content: [{ type: 'text', text: `Recipe "${saved.name}" created with id=${saved.id}.` }],
    };
  }

  // ── edit_recipe ───────────────────────────────────────────────────────────
  if (name === 'edit_recipe') {
    const { id, ...updates } = args as { id: number; [key: string]: unknown };
    const updated = await appFetch(`/recipes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    }) as { id: number; name: string };
    return {
      content: [{ type: 'text', text: `Recipe id=${updated.id} ("${updated.name}") updated successfully.` }],
    };
  }

  throw new Error(`Unknown tool: ${name}`);
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch(console.error);
