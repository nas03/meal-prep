#!/usr/bin/env node
/**
 * MCP server for the Meal Prep app.
 *
 * Bridges Claude Desktop to the local Meal Prep REST API (Express, port 3001):
 * reading the pantry / recipes / dietary profile, generating and pushing meal
 * plans, and creating / editing recipes. Some tools also call the Anthropic API
 * to generate content before pushing it to the app.
 *
 * Transport: stdio (single local user, run as a subprocess of Claude Desktop).
 */

import Anthropic from '@anthropic-ai/sdk';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

// ── Constants ────────────────────────────────────────────────────────────────

const APP_BASE_URL = process.env.APP_BASE_URL ?? 'http://localhost:3001';
const GENERATION_MODEL = 'claude-sonnet-4-6';
const CHARACTER_LIMIT = 25_000; // cap on a tool's text payload to protect context

// ── Shared helpers ───────────────────────────────────────────────────────────

/** Fetch the app API, throwing an Error with status + body on failure. */
async function appFetch<T = unknown>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${APP_BASE_URL}/api${path}`, {
    ...options,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => res.statusText);
    throw new Error(`${options?.method ?? 'GET'} ${path} failed (${res.status}): ${body}`);
  }
  return (res.status === 204 ? null : await res.json()) as T;
}

/** Build a JSON POST request init. */
const postJson = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

/** Turn any thrown value into an actionable, user-facing message. */
function describeError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/fetch failed|ECONNREFUSED|ENOTFOUND|network|timed out|timeout|aborted/i.test(msg)) {
    return `Could not reach the Meal Prep app at ${APP_BASE_URL}. Make sure the backend is running ` +
      `(in the project: \`cd server && npm run dev\`). Underlying error: ${msg}`;
  }
  if (err instanceof SyntaxError) {
    return `The AI returned content that wasn't valid JSON. Please try again. Details: ${msg}`;
  }
  return msg;
}

/** Standard MCP error result (reported in-band so the agent can recover). */
function toolError(message: string) {
  return { isError: true as const, content: [{ type: 'text' as const, text: `Error: ${message}` }] };
}

/** Truncate a JSON text payload if it would overwhelm the context window. */
function clampText(text: string, hint: string): string {
  if (text.length <= CHARACTER_LIMIT) return text;
  return text.slice(0, CHARACTER_LIMIT) +
    `\n\n…[truncated at ${CHARACTER_LIMIT} chars — ${hint}]`;
}

/** Require the Anthropic API key before attempting a generation tool. */
function requireAnthropicKey(): string | null {
  return process.env.ANTHROPIC_API_KEY ? null
    : 'ANTHROPIC_API_KEY is not set in the MCP server environment. Add it to the `env` block of ' +
      'the meal-prep entry in claude_desktop_config.json, then restart Claude Desktop.';
}

/** Extract the first text block from an Anthropic message, stripping markdown fences. */
function parseJsonFromMessage<T>(message: Anthropic.Message): T {
  const raw = message.content.find((b) => b.type === 'text')?.text ?? '';
  const jsonText = raw.replace(/^```json?\n?/, '').replace(/\n?```$/, '').trim();
  return JSON.parse(jsonText) as T;
}

// ── Reusable Zod fragments ───────────────────────────────────────────────────

const storeEnum = z.enum(['coles', 'woolworths']);

const ingredientSchema = z.object({
  name: z.string().describe('Ingredient name, e.g. "Chicken breast"'),
  quantity: z.number().describe('Numeric amount, e.g. 200'),
  unit: z.string().describe('Unit of the amount, e.g. "g", "ml", "cup"'),
});

// Permissive output shapes — kept loose with z.record so added app fields never
// fail validation of structuredContent.
const looseObject = z.record(z.string(), z.unknown());

// ── Server ───────────────────────────────────────────────────────────────────

const server = new McpServer({ name: 'meal-prep-mcp-server', version: '1.0.0' });

// ── mealprep_get_pantry_items ────────────────────────────────────────────────

server.registerTool(
  'mealprep_get_pantry_items',
  {
    title: 'Get pantry items',
    description:
      'List every pantry item with full details: id, name, category, quantity, unit, ' +
      'leftover (remaining amount of a partially-used item, e.g. "0.5kg"), alwaysStocked, ' +
      'expiryDate, updatedAt.\n\n' +
      'Call this before generating a meal plan so already-stocked ingredients are excluded ' +
      'from the grocery list, and so leftovers can be used up first.\n\n' +
      'Returns: { items: PantryItem[], count: number }.',
    outputSchema: { items: z.array(looseObject), count: z.number() },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  },
  async () => {
    try {
      const items = await appFetch<unknown[]>('/pantry');
      const structured = { items, count: items.length };
      return {
        content: [{ type: 'text', text: clampText(JSON.stringify(structured, null, 2), 'narrow your request') }],
        structuredContent: structured,
      };
    } catch (err) {
      return toolError(describeError(err));
    }
  }
);

// ── mealprep_get_recipes ──────────────────────────────────────────────────────

server.registerTool(
  'mealprep_get_recipes',
  {
    title: 'Get recipes',
    description:
      'List all saved recipes with full details: id, name, prepTime, instructions, macros ' +
      '(protein, fiber, carbs, calories), tags, servings, rating, notes, imageUrl, and ' +
      'ingredients.\n\n' +
      'Use this to find a recipe id before calling mealprep_edit_recipe.\n\n' +
      'Returns: { recipes: Recipe[], count: number }.',
    outputSchema: { recipes: z.array(looseObject), count: z.number() },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  },
  async () => {
    try {
      const recipes = await appFetch<unknown[]>('/recipes');
      const structured = { recipes, count: recipes.length };
      return {
        content: [{ type: 'text', text: clampText(JSON.stringify(structured, null, 2), 'ask for a specific recipe') }],
        structuredContent: structured,
      };
    } catch (err) {
      return toolError(describeError(err));
    }
  }
);

// ── mealprep_get_profile ──────────────────────────────────────────────────────

server.registerTool(
  'mealprep_get_profile',
  {
    title: 'Get dietary profile',
    description:
      "Fetch the user's dietary profile: daily targets (dailyCalories, dailyProtein, " +
      'dailyFiber, dailyCarbs) plus free-text preferences and allergies. Any field may be ' +
      'null if unset.\n\n' +
      'mealprep_generate_meal_plan already folds this in automatically — call this only when ' +
      'you need to read or reason about the targets directly.\n\n' +
      'Returns: { profile: Profile }.',
    outputSchema: { profile: looseObject },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  },
  async () => {
    try {
      const profile = await appFetch<Record<string, unknown>>('/profile');
      const structured = { profile };
      return {
        content: [{ type: 'text', text: JSON.stringify(structured, null, 2) }],
        structuredContent: structured,
      };
    } catch (err) {
      return toolError(describeError(err));
    }
  }
);

// ── mealprep_push_meal_plan ───────────────────────────────────────────────────

server.registerTool(
  'mealprep_push_meal_plan',
  {
    title: 'Push a meal plan',
    description:
      'Push a fully-formed meal plan you have already constructed into the app. The current ' +
      'active plan is NOT archived — use mealprep_generate_meal_plan if you want the app to ' +
      'build the plan and archive the previous one for you.\n\n' +
      'Returns a confirmation with planId, recipesCreated, and daysCreated.',
    inputSchema: {
      budget: z.number().positive().describe('Total grocery budget in AUD'),
      weeks: z.number().int().min(1).max(4).describe('Number of weeks (1–4)'),
      stores: z.array(storeEnum).min(1).describe('Preferred supermarkets'),
      pantryItems: z.array(z.string()).describe('Names of items already in the pantry (excluded from the grocery list)'),
      plan: z.object({
        groceryList: z.array(z.object({
          item: z.string(),
          store: z.string(),
          quantity: z.string().optional().describe('Optional quantity/size, e.g. "500g", "2 cans"'),
          estimatedPrice: z.number(),
        })),
        days: z.array(z.object({
          day: z.number().int(),
          lunch: z.object({ recipeName: z.string(), recipeId: z.number().int().nullable() }),
          dinner: z.object({ recipeName: z.string(), recipeId: z.number().int().nullable() }),
        })),
        recipes: z.array(z.object({
          name: z.string(),
          prepTime: z.number().int(),
          instructions: z.string(),
          ingredients: z.array(ingredientSchema),
          protein: z.number(), fiber: z.number(), carbs: z.number(), calories: z.number(),
          tags: z.array(z.string()),
        })),
      }).describe('The full plan: grocery list, daily lunch/dinner schedule, and recipes'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
  async (args) => {
    try {
      const result = await appFetch<{ planId: number; recipesCreated: number; daysCreated: number }>(
        '/meal-plan', postJson(args)
      );
      return {
        content: [{
          type: 'text',
          text: `Plan pushed. planId=${result.planId}, recipesCreated=${result.recipesCreated}, daysCreated=${result.daysCreated}.`,
        }],
      };
    } catch (err) {
      return toolError(describeError(err));
    }
  }
);

// ── mealprep_generate_meal_plan ───────────────────────────────────────────────

server.registerTool(
  'mealprep_generate_meal_plan',
  {
    title: 'Generate a meal plan',
    description:
      'AI-generate a complete meal plan from a budget and number of weeks, then push it to the app.\n\n' +
      'Recommended: call mealprep_get_pantry_items first and pass the item names as `pantryItems` ' +
      'so already-stocked ingredients are excluded. The saved dietary profile (targets, ' +
      'preferences, allergies) and any partially-used pantry leftovers are folded in automatically.\n\n' +
      'Side effects: the current active plan (if any) is archived to history first, then the new ' +
      'plan becomes active. Returns a confirmation with the new planId and counts.',
    inputSchema: {
      budget: z.number().positive().describe('Total grocery budget in AUD, e.g. 150'),
      weeks: z.number().int().min(1).max(4).describe('Number of weeks to plan (1–4)'),
      pantryItems: z.array(z.string())
        .describe('Pantry item names from mealprep_get_pantry_items — excluded from the grocery list'),
      stores: z.array(storeEnum).default(['coles', 'woolworths']).describe('Preferred supermarkets'),
      preferences: z.string().optional()
        .describe('Optional extra dietary preferences/notes for this plan, e.g. "high protein, no pork"'),
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
  },
  async ({ budget, weeks, pantryItems, stores, preferences }) => {
    const keyError = requireAnthropicKey();
    if (keyError) return toolError(keyError);

    try {
      // 1. Archive the current active plan (most recent).
      const activePlans = await appFetch<Array<{ id: number }>>('/meal-plans');
      if (activePlans.length > 0) {
        await appFetch(`/meal-plans/${activePlans[0].id}/archive`, postJson({}));
      }

      // 2. Fold in the saved dietary profile.
      const profile = await appFetch<{
        dailyCalories?: number | null; dailyProtein?: number | null;
        dailyFiber?: number | null; dailyCarbs?: number | null;
        preferences?: string | null; allergies?: string | null;
      } | null>('/profile').catch(() => null);

      const targets: string[] = [];
      if (profile?.dailyCalories) targets.push(`~${profile.dailyCalories} kcal/day`);
      if (profile?.dailyProtein) targets.push(`~${profile.dailyProtein}g protein/day`);
      if (profile?.dailyFiber) targets.push(`~${profile.dailyFiber}g fiber/day`);
      if (profile?.dailyCarbs) targets.push(`~${profile.dailyCarbs}g carbs/day`);
      const allPrefs = [preferences, profile?.preferences].filter(Boolean).join('; ') || 'none';
      const allergies = profile?.allergies || 'none';

      // 3. Leftover-aware: surface partially-used pantry items to use up first.
      const pantry = await appFetch<Array<{ name: string; leftover?: string | null }>>('/pantry').catch(() => []);
      const leftovers = pantry.filter((p) => p.leftover).map((p) => `${p.name} (${p.leftover} left)`);

      // 4. Generate via Claude.
      const client = new Anthropic();
      const days = weeks * 7;
      const prompt = `You are a meal prep assistant. Generate a ${weeks}-week meal plan (${days} days) with the following constraints:
- Total grocery budget: $${budget} AUD
- Preferred stores: ${stores.join(', ')}
- Already in pantry (exclude from grocery list): ${pantryItems.length ? pantryItems.join(', ') : 'nothing'}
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
        model: GENERATION_MODEL,
        max_tokens: 8192,
        messages: [{ role: 'user', content: prompt }],
      });
      const plan = parseJsonFromMessage<{ groceryList: unknown[]; recipes: unknown[]; days: unknown[] }>(message);

      // 5. Push the new plan.
      const result = await appFetch<{ planId: number; recipesCreated: number; daysCreated: number }>(
        '/meal-plan', postJson({ budget, weeks, stores, pantryItems, plan })
      );

      return {
        content: [{
          type: 'text',
          text: `Generated and pushed a new meal plan! planId=${result.planId}, ${result.recipesCreated} recipes, ` +
            `${result.daysCreated} days. The previous active plan was archived to history.`,
        }],
      };
    } catch (err) {
      return toolError(describeError(err));
    }
  }
);

// ── mealprep_generate_recipe ──────────────────────────────────────────────────

server.registerTool(
  'mealprep_generate_recipe',
  {
    title: 'Generate a recipe',
    description:
      'Ask AI to create one new recipe from a natural-language description and save it to the app.\n\n' +
      'Example: "a quick high-protein chicken and chickpea bowl under 25 minutes".\n\n' +
      'Returns the saved recipe name and id.',
    inputSchema: {
      description: z.string().min(3).describe('Natural-language description of the desired recipe'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
  async ({ description }) => {
    const keyError = requireAnthropicKey();
    if (keyError) return toolError(keyError);

    try {
      const client = new Anthropic();
      const prompt = `You are a recipe creator. Generate one recipe based on this description: "${description}".

Respond ONLY with valid JSON (no markdown, no explanation):
{
  "name": string,
  "prepTime": number,
  "instructions": string,
  "servings": number,
  "ingredients": [{"name": string, "quantity": number, "unit": string}],
  "protein": number,
  "fiber": number,
  "carbs": number,
  "calories": number,
  "tags": string[]
}`;

      const message = await client.messages.create({
        model: GENERATION_MODEL,
        max_tokens: 2048,
        messages: [{ role: 'user', content: prompt }],
      });
      const recipe = parseJsonFromMessage<Record<string, unknown>>(message);

      const saved = await appFetch<{ id: number; name: string }>('/recipes', postJson(recipe));
      return { content: [{ type: 'text', text: `Recipe "${saved.name}" created with id=${saved.id}.` }] };
    } catch (err) {
      return toolError(describeError(err));
    }
  }
);

// ── mealprep_edit_recipe ──────────────────────────────────────────────────────

server.registerTool(
  'mealprep_edit_recipe',
  {
    title: 'Edit a recipe',
    description:
      'Edit an existing recipe by id. Only the fields you provide are changed; omit a field to ' +
      'leave it unchanged. Use mealprep_get_recipes first to find the id.\n\n' +
      'Supports the full recipe surface, including servings (drives the in-app ingredient scaler), ' +
      'rating, notes, and imageUrl. Pass null for rating/notes/imageUrl to clear them.\n\n' +
      'Returns a confirmation with the updated recipe id and name.',
    inputSchema: {
      id: z.number().int().describe('Recipe id to edit (from mealprep_get_recipes)'),
      name: z.string().optional(),
      prepTime: z.number().int().optional(),
      instructions: z.string().optional(),
      protein: z.number().optional(),
      fiber: z.number().optional(),
      carbs: z.number().optional(),
      calories: z.number().optional(),
      tags: z.array(z.string()).optional(),
      servings: z.number().int().min(1).optional()
        .describe('Base number of servings the recipe yields (used by the in-app ingredient scaler)'),
      rating: z.number().int().min(1).max(5).nullable().optional().describe('1–5 star rating, or null to clear'),
      notes: z.string().nullable().optional().describe('Free-text personal notes, or null to clear'),
      imageUrl: z.string().nullable().optional().describe('Image URL for the recipe, or null to clear'),
      ingredients: z.array(ingredientSchema).optional()
        .describe('Full replacement list — omit to leave ingredients unchanged'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  },
  async ({ id, ...updates }) => {
    try {
      const updated = await appFetch<{ id: number; name: string }>(`/recipes/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      return { content: [{ type: 'text', text: `Recipe id=${updated.id} ("${updated.name}") updated successfully.` }] };
    } catch (err) {
      return toolError(describeError(err));
    }
  }
);

// ── Start ─────────────────────────────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // stdio servers must log to stderr only (stdout carries the protocol).
  console.error(`meal-prep-mcp-server running (app: ${APP_BASE_URL})`);
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
