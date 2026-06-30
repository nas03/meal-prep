/** Recipe-tag color pairs and parsing, shared by RecipeCard + RecipeDetail. */
export const TAG_COLORS: Record<string, { bg: string; text: string }> = {
  'high-protein': { bg: '#E7EEF6', text: '#3A6BA8' },
  'high-fiber': { bg: '#E6F0E6', text: '#2E7D43' },
  quick: { bg: '#F8EFD8', text: '#A9821F' },
  budget: { bg: '#F6E7DC', text: '#B4582A' },
};
export const DEFAULT_TAG = { bg: '#F1EBDD', text: '#8C8579' };

export function tagStyle(tag: string): { bg: string; text: string } {
  return TAG_COLORS[tag] ?? DEFAULT_TAG;
}

/** Parse a comma-separated tag string into a trimmed, de-duplicated list. */
export function tagList(tags: string | null | undefined): string[] {
  if (!tags) return [];
  return tags
    .split(',')
    .map((t) => t.trim())
    .filter((t, i, arr) => t && arr.indexOf(t) === i);
}
