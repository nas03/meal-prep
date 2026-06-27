import { describe, it, expect } from 'vitest';
import { quantityMultiplier, lineTotal, sumTotals } from './pricing';

describe('quantityMultiplier', () => {
  it('parses a bare count', () => {
    expect(quantityMultiplier('2')).toBe(2);
  });

  it('parses a count with a count-unit (cans, packs)', () => {
    expect(quantityMultiplier('3 cans')).toBe(3);
  });

  it('treats weight/volume sizes as a size descriptor, not a count', () => {
    expect(quantityMultiplier('500g')).toBe(1);
    expect(quantityMultiplier('1.5kg')).toBe(1);
    expect(quantityMultiplier('250ml')).toBe(1);
  });

  it('defaults to 1 when blank or missing', () => {
    expect(quantityMultiplier(null)).toBe(1);
    expect(quantityMultiplier(undefined)).toBe(1);
    expect(quantityMultiplier('')).toBe(1);
  });
});

describe('lineTotal', () => {
  it('multiplies unit price by the count multiplier', () => {
    expect(lineTotal({ estimatedPrice: 5, quantity: '2' })).toBe(10);
  });

  it('is just the unit price for a size descriptor', () => {
    expect(lineTotal({ estimatedPrice: 4.5, quantity: '500g' })).toBe(4.5);
  });
});

describe('sumTotals', () => {
  it('sums line totals across items', () => {
    expect(
      sumTotals([
        { estimatedPrice: 5, quantity: '2' }, // 10
        { estimatedPrice: 4.5, quantity: '500g' }, // 4.5
        { estimatedPrice: 3, quantity: null }, // 3
      ])
    ).toBe(17.5);
  });
});
