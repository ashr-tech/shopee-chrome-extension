import { normalizeKeyword } from '../shopee/route-parser.js';
import { contentTokens, tokenize } from './text-terms.js';

export function collectSuggestions(hints, { prefixes = null, seed = '' } = {}) {
  const hintsByPrefix = new Map(hints.map((hint) => [hint.prefix, hint]));
  const ordered = prefixes ? prefixes.map((prefix) => hintsByPrefix.get(normalizeKeyword(prefix))).filter(Boolean) : hints;
  const seedTokens = contentTokens(seed);
  const suggestions = new Map();

  for (const hint of ordered) {
    for (const text of hint.suggestions) {
      const key = normalizeKeyword(text);

      if (!key || suggestions.has(key)) {
        continue;
      }

      const tokens = tokenize(text);

      suggestions.set(key, {
        text,
        words: tokens.length,
        prefix: hint.prefix,
        containsSeed: seedTokens.length > 0 && seedTokens.every((token) => tokens.includes(token)),
      });
    }
  }

  return [...suggestions.values()];
}
