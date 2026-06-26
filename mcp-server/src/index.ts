import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

const APP_BASE_URL = 'http://localhost:3001';

const server = new Server(
  { name: 'meal-prep', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'get_pantry_items',
      description:
        'Fetch all current pantry items so they can be excluded from the grocery list.',
      inputSchema: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
    {
      name: 'push_meal_plan',
      description: 'Push a generated meal plan into the Meal Prep app.',
      inputSchema: {
        type: 'object',
        properties: {
          budget: { type: 'number', description: 'Total grocery budget in AUD' },
          weeks: { type: 'integer', description: 'Number of weeks (1–4)' },
          stores: {
            type: 'array',
            items: { type: 'string', enum: ['coles', 'woolworths'] },
            description: 'Stores included in the plan',
          },
          pantryItems: {
            type: 'array',
            items: { type: 'string' },
            description: 'Pantry items excluded from the grocery list',
          },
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
                    lunch: {
                      type: 'object',
                      properties: {
                        recipeName: { type: 'string' },
                        recipeId: { type: ['integer', 'null'] },
                      },
                      required: ['recipeName', 'recipeId'],
                    },
                    dinner: {
                      type: 'object',
                      properties: {
                        recipeName: { type: 'string' },
                        recipeId: { type: ['integer', 'null'] },
                      },
                      required: ['recipeName', 'recipeId'],
                    },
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
                    ingredients: {
                      type: 'array',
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
                    protein: { type: 'number' },
                    fiber: { type: 'number' },
                    carbs: { type: 'number' },
                    calories: { type: 'number' },
                    tags: { type: 'array', items: { type: 'string' } },
                  },
                  required: [
                    'name', 'prepTime', 'instructions', 'ingredients',
                    'protein', 'fiber', 'carbs', 'calories', 'tags',
                  ],
                },
              },
            },
            required: ['groceryList', 'days', 'recipes'],
          },
        },
        required: ['budget', 'weeks', 'stores', 'pantryItems', 'plan'],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === 'get_pantry_items') {
    const response = await fetch(`${APP_BASE_URL}/api/pantry`);
    if (!response.ok) {
      throw new Error(`Failed to fetch pantry: ${response.statusText}`);
    }
    const items = await response.json();
    return {
      content: [{ type: 'text', text: JSON.stringify(items, null, 2) }],
    };
  }

  if (name === 'push_meal_plan') {
    const response = await fetch(`${APP_BASE_URL}/api/meal-plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to push meal plan: ${error}`);
    }
    const result = await response.json() as { planId: number; recipesCreated: number; daysCreated: number };
    return {
      content: [
        {
          type: 'text',
          text: `Plan pushed successfully. planId=${result.planId}, recipesCreated=${result.recipesCreated}, daysCreated=${result.daysCreated}`,
        },
      ],
    };
  }

  throw new Error(`Unknown tool: ${name}`);
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch(console.error);
