/**
 * Grocery pricing helpers — the single source of truth for how a grocery line's
 * estimated total is derived from its (free-text) quantity. Shared by the
 * grocery panel, the Insights screen, and (mirrored) the MCP server so every
 * "estimated total" agrees.
 *
 * `estimatedPrice` is a UNIT price. A quantity is either:
 *  • a count ("2", "3 cans", "2 packs") → the line total is price × count, or
 *  • a size descriptor ("500g", "1.5kg", "250ml") → treated as one unit.
 */

/** Return the count multiplier from a quantity string. */
export function quantityMultiplier(quantity: string | null | undefined): number {
  if (!quantity) return 1;
  const m = quantity.trim().match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]*)/);
  if (!m) return 1;
  const n = parseFloat(m[1]);
  if (isNaN(n)) return 1;
  const unit = m[2].toLowerCase();
  // Weight/volume units describe the size of one unit, not how many.
  if (/^(g|kg|mg|ml|l|oz|lb|lbs)$/.test(unit)) return 1;
  return n;
}

/** Unit price × count multiplier. */
export function lineTotal(item: { estimatedPrice: number; quantity?: string | null }): number {
  return item.estimatedPrice * quantityMultiplier(item.quantity);
}

/** Sum of line totals across a set of items. */
export function sumTotals(items: Array<{ estimatedPrice: number; quantity?: string | null }>): number {
  return items.reduce((sum, g) => sum + lineTotal(g), 0);
}
