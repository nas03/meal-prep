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
import {
  callClaudeForJson,
  sumGroceryTotal,
  selectExpiring,
  EXPIRY_SOON_DAYS,
  PLAN_TOOL_SCHEMA,
  RECIPE_TOOL_SCHEMA,
  SUGGEST_TOOL_SCHEMA,
  PLAN_CHANGES_SCHEMA,
  type ChatClient,
  type PantryLike,
} from './generate.js';

// ── Constants ────────────────────────────────────────────────────────────────

const APP_BASE_URL = process.env.APP_BASE_URL ?? 'http://localhost:3001';
const GENERATION_MODEL = 'claude-sonnet-4-6';
const CHARACTER_LIMIT = 25_000; // cap on a tool's text payload to protect context
const DEFAULT_LOCATION = 'Darlington, Sydney NSW 2008, Australia';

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

// ── Plan generation (shared by generate_meal_plan and plan_week) ──────────────

interface DietaryProfile {
  dailyCalories?: number | null; dailyProtein?: number | null;
  dailyFiber?: number | null; dailyCarbs?: number | null;
  preferences?: string | null; allergies?: string | null;
}

interface GeneratedPlan {
  groceryList: Array<{ estimatedPrice?: number; quantity?: string }>;
  recipes: unknown[];
  days: unknown[];
}

interface PlanOutcome {
  planId: number;
  recipesCreated: number;
  daysCreated: number;
  groceryItemCount: number;
  estimatedTotal: number;
  withinBudget: boolean;
  stores: string[];
  excludedFromShopping: string[];
  usedUpLeftovers: string[];
  archivedPreviousPlan: boolean;
}

function buildPlanPrompt(p: {
  budget: number; weeks: number; stores: string[];
  pantryNames: string[]; leftovers: string[];
  allPrefs: string; allergies: string; targets: string[];
  location?: string; currentDeals?: string;
}): string {
  const days = p.weeks * 7;
  const location = p.location ?? DEFAULT_LOCATION;
  const dealsSection = p.currentDeals?.trim()
    ? `\n- Current weekly specials / real prices for ${location} (USE THESE actual prices in the grocery list):\n${p.currentDeals}`
    : `\n- Location: ${location} — use prices typical for this suburb (no current specials provided; estimate from standard shelf prices at these stores)`;
  return `You are a meal prep assistant. Generate a ${p.weeks}-week meal plan (${days} days) with the following constraints:
- Total grocery budget: $${p.budget} AUD (the grocery list total (sum of price * quantity) must stay at or under this)
- Shop at these supermarkets only: ${p.stores.join(', ')}
- Already in the kitchen (exclude from grocery list): ${p.pantryNames.length ? p.pantryNames.join(', ') : 'nothing'}
- Partially-used kitchen items to USE UP FIRST (reduce waste): ${p.leftovers.length ? p.leftovers.join(', ') : 'none'}
- Dietary preferences: ${p.allPrefs}
- Allergies / must avoid: ${p.allergies}
- Daily nutrition targets (lunch + dinner should help reach these): ${p.targets.length ? p.targets.join(', ') : 'none specified'}${dealsSection}

Rules:
- Each day has lunch and dinner
- Repeat meals across days to be efficient (meal prep style)
- Use 4–8 distinct recipes total
- Prioritise recipes that use up the partially-used kitchen items listed above before they spoil
- Prioritise on-special items (from the deals list above) where they fit the plan
- Each recipe must include realistic macros (protein, fiber, carbs, calories per serving)
- Grocery list should cover ingredients NOT already in the kitchen, using the real prices provided (or realistic shelf prices if no deals given), summing to at or under the budget
- estimatedPrice in the grocery list is the UNIT price; a line's total is price × quantity (a count) and the sum must stay at or under the budget

Return the complete plan by filling the create_meal_plan tool.`;
}

/**
 * Full "kitchen → shop → plan → push" pipeline shared by the generation tools.
 * Reads the kitchen + dietary profile, generates the plan via Claude, pushes it,
 * then archives whatever was active before. Generation happens BEFORE archiving,
 * so a failure never loses the current active plan.
 */
async function generateAndPushPlan(opts: {
  budget: number; weeks: number; stores: string[];
  extraPreferences?: string; pantryNamesOverride?: string[];
  currentDeals?: string;
}): Promise<PlanOutcome> {
  const { budget, weeks, stores, extraPreferences, pantryNamesOverride, currentDeals } = opts;

  // Kitchen: names to exclude from shopping + partially-used leftovers to use up.
  const pantry = await appFetch<Array<{ name: string; leftover?: string | null }>>('/pantry').catch(() => []);
  const pantryNames = pantryNamesOverride ?? pantry.map((p) => p.name);
  const leftovers = pantry.filter((p) => p.leftover).map((p) => `${p.name} (${p.leftover} left)`);

  // Snapshot the currently-active plans (archived only after a successful push).
  const previouslyActive = await appFetch<Array<{ id: number }>>('/meal-plans').catch(() => []);

  // Dietary profile → targets + combined preferences/allergies.
  const profile = await appFetch<DietaryProfile | null>('/profile').catch(() => null);
  const targets: string[] = [];
  if (profile?.dailyCalories) targets.push(`~${profile.dailyCalories} kcal/day`);
  if (profile?.dailyProtein) targets.push(`~${profile.dailyProtein}g protein/day`);
  if (profile?.dailyFiber) targets.push(`~${profile.dailyFiber}g fiber/day`);
  if (profile?.dailyCarbs) targets.push(`~${profile.dailyCarbs}g carbs/day`);
  const allPrefs = [extraPreferences, profile?.preferences].filter(Boolean).join('; ') || 'none';
  const allergies = profile?.allergies || 'none';

  // Generate via Claude using forced tool-use for robust structured output.
  const plan = await callClaudeForJson<GeneratedPlan>(new Anthropic() as unknown as ChatClient, {
    model: GENERATION_MODEL,
    maxTokens: 8192,
    prompt: buildPlanPrompt({ budget, weeks, stores, pantryNames, leftovers, allPrefs, allergies, targets, currentDeals }),
    toolName: 'create_meal_plan',
    toolDescription: 'Create the full meal plan: a store-grouped grocery list, the recipes, and the daily lunch/dinner schedule.',
    schema: PLAN_TOOL_SCHEMA,
  });

  // Push the new plan (creates the new active plan).
  const result = await appFetch<{ planId: number; recipesCreated: number; daysCreated: number }>(
    '/meal-plan', postJson({ budget, weeks, stores, pantryItems: pantryNames, plan })
  );

  // Archive the plans that were active before, so only the new one stays active.
  for (const p of previouslyActive) {
    await appFetch(`/meal-plans/${p.id}/archive`, postJson({})).catch(() => { /* best-effort */ });
  }

  const groceryList = plan.groceryList ?? [];
  // Unit price × count quantity, summed — agrees with the app's grocery panel + Insights.
  const estimatedTotal = Math.round(sumGroceryTotal(groceryList) * 100) / 100;

  return {
    planId: result.planId,
    recipesCreated: result.recipesCreated,
    daysCreated: result.daysCreated,
    groceryItemCount: groceryList.length,
    estimatedTotal,
    withinBudget: estimatedTotal <= budget,
    stores,
    excludedFromShopping: pantryNames,
    usedUpLeftovers: leftovers,
    archivedPreviousPlan: previouslyActive.length > 0,
  };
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
      'IMPORTANT — before calling this tool, use web search to fetch the current weekly specials ' +
      'and prices at Coles and Woolworths for Darlington, Sydney NSW 2008. Paste the relevant ' +
      'deals (item name, price, store, any size/weight) into the `currentDeals` parameter so the ' +
      'generated grocery list uses real, up-to-date prices and prioritises on-special items.\n\n' +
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
      currentDeals: z.string().optional()
        .describe('Current weekly specials and shelf prices fetched from Coles/Woolworths for Darlington, Sydney NSW 2008. Paste as plain text: item, price, store, size. Used to produce accurate grocery costs and prioritise on-sale items.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
  },
  async ({ budget, weeks, pantryItems, stores, preferences, currentDeals }) => {
    const keyError = requireAnthropicKey();
    if (keyError) return toolError(keyError);
    try {
      const o = await generateAndPushPlan({ budget, weeks, stores, extraPreferences: preferences, pantryNamesOverride: pantryItems, currentDeals });
      return {
        content: [{
          type: 'text',
          text: `Generated and pushed a new meal plan! planId=${o.planId}, ${o.recipesCreated} recipes, ${o.daysCreated} days, ` +
            `${o.groceryItemCount} grocery items (est. $${o.estimatedTotal} / $${budget} budget). ` +
            (o.archivedPreviousPlan ? 'The previous active plan was archived to history.' : ''),
        }],
      };
    } catch (err) {
      return toolError(describeError(err));
    }
  }
);

// ── mealprep_plan_week (one-shot: kitchen → shop → plan → push) ────────────────

server.registerTool(
  'mealprep_plan_week',
  {
    title: 'Plan the week — shop & build from your kitchen',
    description:
      "One-shot workflow that does a whole meal-prep cycle in a single call. Prefer this over " +
      "chaining mealprep_get_pantry_items + mealprep_generate_meal_plan.\n\n" +
      "It: (1) reads what's already in your kitchen so nothing is re-bought and partially-used " +
      "leftovers get used up first; (2) shops a grocery list at the chosen stores (Coles / " +
      "Woolworths), priced using REAL current prices and sized to your budget and number of weeks; " +
      "(3) creates the recipes and the daily lunch/dinner schedule; and (4) pushes everything into " +
      "the app, archiving the previous active plan to history.\n\n" +
      "IMPORTANT — BEFORE calling this tool you MUST use web search to fetch today's weekly " +
      "specials and shelf prices at Coles (coles.com.au) and Woolworths (woolworths.com.au) for " +
      "the suburb Darlington, Sydney NSW 2008. Then paste the relevant deals (item name, price, " +
      "store, size/weight) into the `currentDeals` parameter. This gives the planner real, " +
      "location-specific prices instead of generic estimates, and lets it prioritise on-special " +
      "items to stretch the budget further.\n\n" +
      "Your saved dietary profile (calorie/protein/fiber/carb targets, preferences, allergies) is " +
      "applied automatically — no need to fetch it first.\n\n" +
      "Args:\n" +
      "  - budget (number): total grocery budget in AUD, e.g. 180\n" +
      "  - weeks (integer 1–4): how many weeks to plan\n" +
      "  - stores (array of 'coles'|'woolworths', optional): defaults to both\n" +
      "  - preferences (string, optional): extra notes for this plan, e.g. \"high protein, no pork\"\n" +
      "  - currentDeals (string, STRONGLY RECOMMENDED): weekly specials + shelf prices fetched " +
      "from Coles/Woolworths for Darlington NSW 2008 — item, price, store, size.\n\n" +
      "Returns: { planId, weeks, days, recipesCreated, groceryItemCount, estimatedTotal, budget, " +
      "withinBudget, stores, excludedFromShopping, usedUpLeftovers, archivedPreviousPlan }.",
    inputSchema: {
      budget: z.number().positive().describe('Total grocery budget in AUD, e.g. 180'),
      weeks: z.number().int().min(1).max(4).describe('Number of weeks to plan (1–4)'),
      stores: z.array(storeEnum).default(['coles', 'woolworths']).describe('Supermarkets to shop at'),
      preferences: z.string().optional().describe('Optional extra preferences/notes for this plan'),
      currentDeals: z.string().optional()
        .describe('STRONGLY RECOMMENDED. Current weekly specials and real shelf prices fetched from Coles/Woolworths for Darlington, Sydney NSW 2008. Plain text: item name, price, store, size/weight. Fetch this via web search BEFORE calling the tool.'),
    },
    outputSchema: {
      planId: z.number(),
      weeks: z.number(),
      days: z.number(),
      recipesCreated: z.number(),
      groceryItemCount: z.number(),
      estimatedTotal: z.number(),
      budget: z.number(),
      withinBudget: z.boolean(),
      stores: z.array(z.string()),
      excludedFromShopping: z.array(z.string()),
      usedUpLeftovers: z.array(z.string()),
      archivedPreviousPlan: z.boolean(),
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
  },
  async ({ budget, weeks, stores, preferences, currentDeals }) => {
    const keyError = requireAnthropicKey();
    if (keyError) return toolError(keyError);
    try {
      const o = await generateAndPushPlan({ budget, weeks, stores, extraPreferences: preferences, currentDeals });
      const structured = {
        planId: o.planId,
        weeks,
        days: o.daysCreated,
        recipesCreated: o.recipesCreated,
        groceryItemCount: o.groceryItemCount,
        estimatedTotal: o.estimatedTotal,
        budget,
        withinBudget: o.withinBudget,
        stores: o.stores,
        excludedFromShopping: o.excludedFromShopping,
        usedUpLeftovers: o.usedUpLeftovers,
        archivedPreviousPlan: o.archivedPreviousPlan,
      };
      const text =
        `Done! Planned ${weeks} week(s): ${o.daysCreated} days, ${o.recipesCreated} recipes, ` +
        `${o.groceryItemCount} grocery items at ${o.stores.join(' & ')}, ` +
        `est. $${o.estimatedTotal} / $${budget} (${o.withinBudget ? 'within budget' : 'OVER budget'}). ` +
        (o.excludedFromShopping.length ? `Skipped ${o.excludedFromShopping.length} item(s) already in your kitchen. ` : '') +
        (o.usedUpLeftovers.length ? `Used up leftovers: ${o.usedUpLeftovers.join(', ')}. ` : '') +
        (o.archivedPreviousPlan ? 'Previous plan archived. ' : '') +
        `New active plan id=${o.planId}.`;
      return { content: [{ type: 'text', text }], structuredContent: structured };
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
      const prompt = `You are a recipe creator. Generate one recipe based on this description: "${description}".`;

      const recipe = await callClaudeForJson<Record<string, unknown>>(new Anthropic() as unknown as ChatClient, {
        model: GENERATION_MODEL,
        maxTokens: 2048,
        prompt,
        toolName: 'create_recipe',
        toolDescription: 'Create one recipe with macros and a realistic ingredient list.',
        schema: RECIPE_TOOL_SCHEMA,
      });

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

// ── mealprep_suggest_for_expiring ─────────────────────────────────────────────

server.registerTool(
  'mealprep_suggest_for_expiring',
  {
    title: 'Suggest recipes for expiring pantry items',
    description:
      'Read the pantry, pick items expiring within ' + EXPIRY_SOON_DAYS + ' days or partially-used leftovers, ' +
      'and ask Claude for concrete recipe ideas that use them up before they spoil. ' +
      'Call this when the user wants to reduce food waste.\n\n' +
      'Returns: { suggestions: [{ useUp, recipeName, why }] }.',
    outputSchema: { suggestions: z.array(looseObject) },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  },
  async () => {
    try {
      const pantry = await appFetch<PantryLike[]>('/pantry').catch(() => []);
      const expiring = selectExpiring(pantry, new Date());
      if (expiring.length === 0) {
        return { content: [{ type: 'text', text: 'Nothing is expiring soon or partially used — no leftovers to use up right now.' }] };
      }
      const keyError = requireAnthropicKey();
      if (keyError) return toolError(keyError);

      const recipes = await appFetch<Array<{ name: string }>>('/recipes').catch(() => []);
      const list = expiring
        .map((p) => `${p.name}${p.leftover ? ` (${p.leftover} left)` : p.expiryDate ? ` (expires soon)` : ''}`)
        .join(', ');
      const known = recipes.map((r) => r.name).join(', ');
      const prompt =
        `The user wants to use up these at-risk pantry items before they spoil: ${list}.\n` +
        `Recipes already saved in the app: ${known || 'none'}.\n` +
        `For each at-risk item suggest ONE concrete recipe that uses it up. Prefer reusing a saved recipe ` +
        `where one fits; otherwise propose a new one. Return the suggestions via the suggest_recipes tool.`;

      const result = await callClaudeForJson<{ suggestions: Array<{ useUp: string; recipeName: string; why: string }> }>(
        new Anthropic() as unknown as ChatClient,
        {
          model: GENERATION_MODEL, maxTokens: 2048, prompt,
          toolName: 'suggest_recipes', toolDescription: 'Recipes that use up the at-risk pantry items.',
          schema: SUGGEST_TOOL_SCHEMA,
        }
      );
      const structured = { suggestions: result.suggestions ?? [] };
      return {
        content: [{ type: 'text', text: clampText(JSON.stringify(structured, null, 2), 'narrow to fewer items') }],
        structuredContent: structured,
      };
    } catch (err) {
      return toolError(describeError(err));
    }
  }
);

// ── mealprep_adjust_plan ──────────────────────────────────────────────────────

server.registerTool(
  'mealprep_adjust_plan',
  {
    title: 'Adjust a meal plan in natural language',
    description:
      'Apply a natural-language change to an existing plan, e.g. "make Wednesday dinner vegetarian", ' +
      '"swap Friday lunch for something under 20 minutes", or "add more protein this week". ' +
      'Use mealprep_get_recipes / the plan selector to find the planId first.\n\n' +
      'Side effects: edits the plan in place (creating new recipes as needed). Returns a summary of changes applied.',
    inputSchema: {
      planId: z.number().int().describe('The plan to adjust'),
      instruction: z.string().min(3).describe('The change in natural language, e.g. "make Thursday dinner vegetarian"'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
  async ({ planId, instruction }) => {
    const keyError = requireAnthropicKey();
    if (keyError) return toolError(keyError);
    try {
      const plan = await appFetch<{
        weeks: number;
        days: Array<{ dayNumber: number; lunch: { name: string } | null; dinner: { name: string } | null }>;
      }>(`/meal-plans/${planId}`);
      const recipes = await appFetch<Array<{ name: string; tags?: string }>>('/recipes').catch(() => []);

      const summary = plan.days
        .map((d) => `Day ${d.dayNumber}: lunch=${d.lunch?.name ?? '—'}, dinner=${d.dinner?.name ?? '—'}`)
        .join('\n');
      const known = recipes.map((r) => `${r.name}${r.tags ? ` (${r.tags})` : ''}`).join(', ');
      const prompt =
        `Current plan (${plan.weeks} week(s)):\n${summary}\n\n` +
        `Known recipes: ${known || 'none'}.\n\n` +
        `The user wants this change: "${instruction}".\n` +
        `Decide which meal slots to change to satisfy it. For each changed slot set recipeName to an existing ` +
        `recipe if one fits, otherwise include a full new recipe payload. Return ONLY the slots that should change.`;

      const result = await callClaudeForJson<{
        changes: Array<{ day: number; slot: 'lunch' | 'dinner'; recipeName: string; recipe?: Record<string, unknown> }>;
      }>(new Anthropic() as unknown as ChatClient, {
        model: GENERATION_MODEL, maxTokens: 4096, prompt,
        toolName: 'adjust_plan', toolDescription: 'The meal-slot changes that satisfy the instruction.',
        schema: PLAN_CHANGES_SCHEMA,
      });

      let applied = 0;
      const errors: string[] = [];
      for (const c of result.changes ?? []) {
        try {
          await appFetch(`/meal-plans/${planId}/day/${c.day}/slot/${c.slot}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ recipeName: c.recipeName, recipe: c.recipe }),
          });
          applied++;
        } catch (e) {
          errors.push(`Day ${c.day} ${c.slot}: ${(e as Error).message}`);
        }
      }

      return {
        content: [{
          type: 'text',
          text: applied > 0
            ? `Applied ${applied} change(s) to plan ${planId}.${errors.length ? ` (${errors.length} failed: ${errors.join('; ')})` : ''}`
            : `No changes applied.${errors.length ? ` Errors: ${errors.join('; ')}` : ' The plan was left unchanged.'}`,
        }],
      };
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
