import { describe, it, expect } from 'vitest';
import {
  quantityMultiplier,
  lineTotal,
  sumGroceryTotal,
  callClaudeForJson,
  type ChatClient,
} from '../src/generate';

describe('quantityMultiplier (mcp)', () => {
  it('parses counts and treats weight/volume sizes as 1', () => {
    expect(quantityMultiplier('2')).toBe(2);
    expect(quantityMultiplier('3 cans')).toBe(3);
    expect(quantityMultiplier('500g')).toBe(1);
    expect(quantityMultiplier('1.5kg')).toBe(1);
    expect(quantityMultiplier(null)).toBe(1);
  });
});

describe('lineTotal / sumGroceryTotal (mcp)', () => {
  it('multiplies unit price by the count multiplier', () => {
    expect(lineTotal({ estimatedPrice: 5, quantity: '2' })).toBe(10);
    expect(lineTotal({ estimatedPrice: 4.5, quantity: '500g' })).toBe(4.5);
  });

  it('sums line totals across grocery items', () => {
    expect(
      sumGroceryTotal([
        { estimatedPrice: 5, quantity: '2' }, // 10
        { estimatedPrice: 4.5, quantity: '500g' }, // 4.5
      ])
    ).toBe(14.5);
  });
});

describe('callClaudeForJson', () => {
  it('returns the structured input from the forced tool_use block', async () => {
    const fake: ChatClient = {
      messages: {
        create: async () => ({
          content: [{ type: 'tool_use', input: { name: 'Tuna Pasta', calories: 500 } }],
        }),
      },
    };
    const result = await callClaudeForJson<{ name: string; calories: number }>(fake, {
      model: 'claude-sonnet-4-6',
      maxTokens: 1024,
      prompt: 'p',
      toolName: 'make_recipe',
      toolDescription: 'd',
      schema: { type: 'object' },
    });
    expect(result).toEqual({ name: 'Tuna Pasta', calories: 500 });
  });

  it('throws when the model does not return a tool_use block', async () => {
    const fake: ChatClient = {
      messages: { create: async () => ({ content: [{ type: 'text' }] }) },
    };
    await expect(
      callClaudeForJson(fake, {
        model: 'm',
        maxTokens: 1,
        prompt: 'p',
        toolName: 't',
        toolDescription: 'd',
        schema: {},
      })
    ).rejects.toThrow(/structured output/);
  });

  it('forces the named tool via tool_choice', async () => {
    let captured: { tool_choice?: unknown; tools?: unknown } = {};
    const fake: ChatClient = {
      messages: {
        create: async (args) => {
          captured = args;
          return { content: [{ type: 'tool_use', input: { ok: true } }] };
        },
      },
    };
    await callClaudeForJson(fake, {
      model: 'm', maxTokens: 1, prompt: 'p',
      toolName: 'make_recipe', toolDescription: 'd', schema: { type: 'object' },
    });
    expect(captured.tool_choice).toEqual({ type: 'tool', name: 'make_recipe' });
    expect(captured.tools).toEqual([
      { name: 'make_recipe', description: 'd', input_schema: { type: 'object' } },
    ]);
  });
});
