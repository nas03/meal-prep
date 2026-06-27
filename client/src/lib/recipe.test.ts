import { describe, it, expect } from 'vitest';
import { parseSteps } from './recipe';

describe('parseSteps', () => {
  it('splits newline-separated numbered steps, stripping the numbers', () => {
    expect(parseSteps('1. Cook rice.\n2. Pan-fry chicken.')).toEqual([
      'Cook rice.',
      'Pan-fry chicken.',
    ]);
  });

  it('splits inline "1. … 2. …" steps on a single line', () => {
    expect(parseSteps('1. Cook rice. 2. Pan-fry chicken.')).toEqual([
      'Cook rice.',
      'Pan-fry chicken.',
    ]);
  });

  it('does NOT split on decimal numbers inside a sentence', () => {
    expect(parseSteps('Add 2.5 cups of flour. Bake at 180C.')).toEqual([
      'Add 2.5 cups of flour. Bake at 180C.',
    ]);
  });

  it('returns [] for blank input', () => {
    expect(parseSteps('')).toEqual([]);
  });
});
