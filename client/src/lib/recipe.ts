import type { Recipe } from '../api/client';

/**
 * Split recipe instructions into numbered steps without mangling decimal numbers
 * that appear mid-sentence (e.g. "Add 2.5 cups" must NOT split on the "2.").
 *
 * Steps may be newline-separated ("1. …\n2. …") or inline ("1. … 2. …"). A
 * number marker is only treated as a step boundary when its dot is followed by
 * whitespace (so "2.5" — dot then a digit — is left alone).
 */
export function parseSteps(instructions: string): string[] {
  if (!instructions) return [];

  const stripNumber = (line: string) => line.replace(/^\s*\d+[.)]\s*/, '').trim();

  const lines = instructions.split(/\r?\n/);

  // Inline form: a single line using "1. … 2. …" spacing.
  if (lines.length <= 1) {
    return instructions
      .split(/\s+(?=\d+[.)]\s)/)
      .map(stripNumber)
      .filter(Boolean);
  }

  return lines.map(stripNumber).filter(Boolean);
}

/**
 * Rescale an ingredient quantity for a new serving count. Rounds to 2 decimal
 * places and drops trailing zeros (1.50 → "1.5", 2.00 → "2"). baseServings of 0
 * is treated as 1 to avoid divide-by-zero.
 */
export function scaleQuantity(quantity: number, servings: number, baseServings: number): string {
  const base = baseServings || 1;
  const scaled = quantity * (servings / base);
  return Number(scaled.toFixed(2)).toString();
}

/** "all" returns every recipe; otherwise recipes whose comma-tags include `tag`. */
export function filterRecipesByTag(recipes: Recipe[], tag: string): Recipe[] {
  if (tag === 'all') return recipes;
  return recipes.filter((r) => r.tags.split(',').map((t) => t.trim()).includes(tag));
}
