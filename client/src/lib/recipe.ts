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
