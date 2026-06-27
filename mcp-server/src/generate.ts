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

/**
 * Generate structured JSON from Claude by FORCING a single tool call. Far more
 * robust than prompt-and-parse: the model must emit a tool_use block whose
 * `input` conforms to `schema`, so there's no markdown-fence or prose-prefixed
 * JSON to mis-parse, and no truncated-JSON parse failure.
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
  }
): Promise<T> {
  const message = await client.messages.create({
    model: opts.model,
    max_tokens: opts.maxTokens,
    messages: [{ role: 'user', content: opts.prompt }],
    tools: [{ name: opts.toolName, description: opts.toolDescription, input_schema: opts.schema }],
    tool_choice: { type: 'tool', name: opts.toolName },
  });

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
