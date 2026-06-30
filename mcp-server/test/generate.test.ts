import { describe, it, expect } from 'vitest';
import {
  quantityMultiplier,
  lineTotal,
  sumGroceryTotal,
  callClaudeForJson,
  withRetry,
  isTransient,
  daysUntil,
  selectExpiring,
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

describe('isTransient', () => {
  it('flags network/overload/rate/5xx as transient', () => {
    expect(isTransient(new Error('fetch failed'))).toBe(true);
    expect(isTransient(new Error('ECONNRESET'))).toBe(true);
    expect(isTransient(Object.assign(new Error('overloaded'), { status: 529 }))).toBe(true);
    expect(isTransient(Object.assign(new Error('rate limited'), { status: 429 }))).toBe(true);
    expect(isTransient(Object.assign(new Error('server'), { status: 503 }))).toBe(true);
  });

  it('does NOT flag structural / client errors as transient', () => {
    expect(isTransient(new Error('something broke'))).toBe(false);
    expect(isTransient(Object.assign(new Error('bad request'), { status: 400 }))).toBe(false);
    expect(isTransient(Object.assign(new Error('unauthorized'), { status: 401 }))).toBe(false);
    expect(isTransient(new SyntaxError('The AI did not return structured output via the tool call.'))).toBe(false);
  });
});

describe('withRetry', () => {
  const noDelay = { tries: 3, delay: () => 0 };

  it('returns on the first success without retrying', async () => {
    const fn = vi.fn().mockResolvedValue('ok');
    await expect(withRetry(fn, noDelay)).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('retries transient failures then succeeds', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error('fetch failed'))
      .mockRejectedValueOnce(Object.assign(new Error('overloaded'), { status: 529 }))
      .mockResolvedValueOnce('ok');
    await expect(withRetry(fn, noDelay)).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('does NOT retry a non-transient error', async () => {
    const fn = vi.fn().mockRejectedValue(Object.assign(new Error('bad request'), { status: 400 }));
    await expect(withRetry(fn, noDelay)).rejects.toThrow('bad request');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('gives up after `tries` transient failures, throwing the last error', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('fetch failed'));
    await expect(withRetry(fn, { tries: 2, delay: () => 0 })).rejects.toThrow('fetch failed');
    expect(fn).toHaveBeenCalledTimes(2);
  });
});

describe('daysUntil / selectExpiring', () => {
  const now = new Date('2026-06-28T10:00:00Z');

  it('daysUntil counts whole days from now', () => {
    expect(daysUntil('2026-06-28', now)).toBe(0);
    expect(daysUntil('2026-07-01', now)).toBe(3);
    expect(daysUntil('2026-06-25', now)).toBe(-3);
  });

  it('selects expiring + leftover items, soonest first, excluding always-stocked', () => {
    const pantry = [
      { name: 'Flour', expiryDate: '2026-09-01' },            // far future → excluded
      { name: 'Spinach', expiryDate: '2026-06-30' },          // in 2 days → included
      { name: 'Tomato', expiryDate: '2026-06-29' },           // in 1 day → included, soonest
      { name: 'Stock', expiryDate: '2026-06-29', alwaysStocked: true }, // always stocked → excluded
      { name: 'Half onion', leftover: '0.5' },                // leftover → included
    ];
    const result = selectExpiring(pantry, now);
    expect(result.map((p) => p.name)).toEqual(['Tomato', 'Spinach', 'Half onion']);
  });
});
