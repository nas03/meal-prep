/**
 * Testable helpers for AI plan/recipe generation.
 *
 * Extracted from index.ts so the pricing math and the forced-tool-use call can
 * be unit-tested with a fake client (no live Anthropic API needed). Mirrors the
 * client's `lib/pricing.ts` so the MCP's `estimatedTotal`/`withinBudget` agree
 * with what the app displays.
 */

// ── Pricing (mirrors client/src/lib/pricing.ts) ──────────────────────────────

/** Return the count multiplier from a quantity string. */
export function quantityMultiplier(quantity: string | null | undefined): number {
  if (!quantity) return 1;
  const m = quantity.trim().match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]*)/);
  if (!m) return 1;
  const n = parseFloat(m[1]);
  if (isNaN(n)) return 1;
  const unit = m[2].toLowerCase();
  if (/^(g|kg|mg|ml|l|oz|lb|lbs)$/.test(unit)) return 1; // size descriptor, not a count
  return n;
}

/** Unit price × count multiplier. */
export function lineTotal(item: { estimatedPrice: number; quantity?: string | null }): number {
  return item.estimatedPrice * quantityMultiplier(item.quantity);
}

/** Sum of line totals across a set of grocery items. */
export function sumGroceryTotal(items: Array<{ estimatedPrice?: number; quantity?: string | null }>): number {
  return items.reduce((sum, g) => sum + (Number(g.estimatedPrice) || 0) * quantityMultiplier(g.quantity), 0);
}

// ── Pantry expiry helpers (mirror client/src/lib date logic) ──────────────────

export const EXPIRY_SOON_DAYS = 5;

export interface PantryLike {
  name: string;
  leftover?: string | null;
  expiryDate?: string | null;
  alwaysStocked?: boolean;
}

/** Whole days from `now` to `dateStr` (negative = already past). `now` injected for tests. */
export function daysUntil(dateStr: string, now: Date): number {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - start.getTime()) / 86_400_000);
}

/** Items worth using up: partially-used (leftover) or expiring within `days`. Soonest first. */
export function selectExpiring(pantry: PantryLike[], now: Date, days = EXPIRY_SOON_DAYS): PantryLike[] {
  return pantry
    .filter((p) => !p.alwaysStocked && (Boolean(p.leftover) || (p.expiryDate ? daysUntil(p.expiryDate, now) <= days : false)))
    .sort((a, b) => {
      const da = a.expiryDate ? daysUntil(a.expiryDate, now) : Number.POSITIVE_INFINITY;
      const db = b.expiryDate ? daysUntil(b.expiryDate, now) : Number.POSITIVE_INFINITY;
      return da - db;
    });
}

// ── Forced tool-use generation ───────────────────────────────────────────────

/** Minimal chat-client surface — the real `Anthropic` satisfies this structurally. */
export interface ChatClient {
  messages: {
    create: (args: {
      model: string;
      max_tokens: number;
      messages: Array<{ role: 'user'; content: string }>;
      tools: Array<{ name: string; description: string; input_schema: object }>;
      tool_choice: { type: 'tool'; name: string };
    }) => Promise<{ content: Array<{ type: string; input?: unknown }> }>;
  };
}

/** True for transient errors worth retrying (network blips, rate limits, overload). */
export function isTransient(err: unknown): boolean {
  const status = typeof err === 'object' && err !== null ? (err as { status?: unknown }).status : undefined;
  if (typeof status === 'number' && [408, 409, 425, 429, 500, 502, 503, 504, 529].includes(status)) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /fetch failed|econnreset|econnrefused|enotfound|etimedout|timeout|timed out|overloaded|rate.?limit|service unavailable/i.test(msg);
}

/**
 * Run `fn` up to `tries` times, retrying only transient errors (see
 * `isTransient`) with backoff. Non-transient errors throw immediately. Backoff
 * defaults to exponential (300ms × 2^attempt); pass `delay` for tests.
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  opts: { tries: number; delay?: (attempt: number) => number }
): Promise<T> {
  const delay = opts.delay ?? ((attempt: number) => 300 * 2 ** attempt);
  let lastErr: unknown;
  for (let attempt = 0; attempt < opts.tries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt === opts.tries - 1 || !isTransient(err)) throw err;
      await new Promise((r) => setTimeout(r, delay(attempt)));
    }
  }
  throw lastErr;
}

/**
 * Generate structured JSON from Claude by FORCING a single tool call. Far more
 * robust than prompt-and-parse: the model must emit a tool_use block whose
 * `input` conforms to `schema`, so there's no markdown-fence or prose-prefixed
 * JSON to mis-parse, and no truncated-JSON parse failure. Retries transient
 * API/transport errors (default 3 tries).
 */
export async function callClaudeForJson<T>(
  client: ChatClient,
  opts: {
    model: string;
    maxTokens: number;
    prompt: string;
    toolName: string;
    toolDescription: string;
    schema: object;
    tries?: number;
  }
): Promise<T> {
  const message = await withRetry(
    () => client.messages.create({
      model: opts.model,
      max_tokens: opts.maxTokens,
      messages: [{ role: 'user', content: opts.prompt }],
      tools: [{ name: opts.toolName, description: opts.toolDescription, input_schema: opts.schema }],
      tool_choice: { type: 'tool', name: opts.toolName },
    }),
    { tries: opts.tries ?? 3 }
  );

  const toolUse = message.content.find((b) => b.type === 'tool_use');
  if (!toolUse || toolUse.input === undefined || toolUse.input === null) {
    throw new SyntaxError('The AI did not return structured output via the tool call.');
  }
  return toolUse.input as T;
}

// ── Tool input schemas (JSON Schema, used as Anthropic input_schema) ──────────

/** Nullable integer helper for JSON schema. */
const nullableInt = { type: ['integer', 'null'] as const };

const ingredientSchemaObject = {
  type: 'object',
  required: ['name', 'quantity', 'unit'],
  properties: {
    name: { type: 'string' },
    quantity: { type: 'number' },
    unit: { type: 'string' },
  },
};

export const PLAN_TOOL_SCHEMA = {
  type: 'object',
  required: ['groceryList', 'recipes', 'days'],
  properties: {
    groceryList: {
      type: 'array',
      items: {
        type: 'object',
        required: ['item', 'store', 'quantity', 'estimatedPrice'],
        properties: {
          item: { type: 'string' },
          store: { type: 'string', enum: ['coles', 'woolworths'] },
          quantity: { type: 'string', description: 'Count ("2", "3 cans") or size ("500g")' },
          estimatedPrice: { type: 'number', description: 'UNIT price in AUD (multiplied by quantity for the line total)' },
        },
      },
    },
    recipes: {
      type: 'array',
      items: {
        type: 'object',
        required: ['name', 'prepTime', 'instructions', 'ingredients', 'protein', 'fiber', 'carbs', 'calories', 'tags'],
        properties: {
          name: { type: 'string' },
          prepTime: { type: 'number' },
          instructions: { type: 'string' },
          ingredients: { type: 'array', items: ingredientSchemaObject },
          protein: { type: 'number' },
          fiber: { type: 'number' },
          carbs: { type: 'number' },
          calories: { type: 'number' },
          tags: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    days: {
      type: 'array',
      items: {
        type: 'object',
        required: ['day', 'lunch', 'dinner'],
        properties: {
          day: { type: 'number' },
          lunch: {
            type: 'object',
            required: ['recipeName', 'recipeId'],
            properties: { recipeName: { type: 'string' }, recipeId: nullableInt },
          },
          dinner: {
            type: 'object',
            required: ['recipeName', 'recipeId'],
            properties: { recipeName: { type: 'string' }, recipeId: nullableInt },
          },
        },
      },
    },
  },
};

export const RECIPE_TOOL_SCHEMA = {
  type: 'object',
  required: ['name', 'prepTime', 'instructions', 'servings', 'ingredients', 'protein', 'fiber', 'carbs', 'calories', 'tags'],
  properties: {
    name: { type: 'string' },
    prepTime: { type: 'number' },
    instructions: { type: 'string' },
    servings: { type: 'number' },
    ingredients: { type: 'array', items: ingredientSchemaObject },
    protein: { type: 'number' },
    fiber: { type: 'number' },
    carbs: { type: 'number' },
    calories: { type: 'number' },
    tags: { type: 'array', items: { type: 'string' } },
  },
};

export const SUGGEST_TOOL_SCHEMA = {
  type: 'object',
  required: ['suggestions'],
  properties: {
    suggestions: {
      type: 'array',
      items: {
        type: 'object',
        required: ['useUp', 'recipeName', 'why'],
        properties: {
          useUp: { type: 'string', description: 'The pantry item (or leftover) being used up' },
          recipeName: { type: 'string', description: 'A recipe name that uses it' },
          why: { type: 'string', description: 'One line on why it fits and how it uses the item up' },
        },
      },
    },
  },
};

// A single "set this meal slot to this recipe" change, returned by adjust_plan.
export const PLAN_CHANGES_SCHEMA = {
  type: 'object',
  required: ['changes'],
  properties: {
    changes: {
      type: 'array',
      items: {
        type: 'object',
        required: ['day', 'slot', 'recipeName'],
        properties: {
          day: { type: 'number', description: '1-based day number in the plan' },
          slot: { type: 'string', enum: ['lunch', 'dinner'] },
          recipeName: { type: 'string', description: 'The recipe to put in this slot' },
          recipe: {
            description: 'Full recipe payload if this is a NEW recipe (omit if it already exists)',
            type: 'object',
            required: ['name', 'prepTime', 'instructions', 'ingredients', 'protein', 'fiber', 'carbs', 'calories', 'tags'],
            properties: {
              name: { type: 'string' },
              prepTime: { type: 'number' },
              instructions: { type: 'string' },
              ingredients: { type: 'array', items: ingredientSchemaObject },
              protein: { type: 'number' },
              fiber: { type: 'number' },
              carbs: { type: 'number' },
              calories: { type: 'number' },
              tags: { type: 'array', items: { type: 'string' } },
            },
          },
        },
      },
    },
  },
};
