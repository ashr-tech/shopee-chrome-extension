import { findAll } from './json-walker.js';
import { isObject, readText } from './values.js';

const HINT_LIST_KEY = /keyword|hint|suggest|quer/i;
const HINT_TEXT_KEYS = Object.freeze(['keyword', 'text', 'query', 'word', 'hint']);
const MAX_SUGGESTIONS = 50;
const MAX_SUGGESTION_LENGTH = 120;

export function parseHints(payload) {
  const suggestions = new Set();

  for (const container of findAll(payload, isObject)) {
    for (const [key, value] of Object.entries(container)) {
      if (!Array.isArray(value) || !HINT_LIST_KEY.test(key)) {
        continue;
      }

      for (const entry of value) {
        const text = normalizeSuggestion(typeof entry === 'string' ? entry : HINT_TEXT_KEYS.map((textKey) => readText(entry?.[textKey])).find(Boolean));

        if (text) {
          suggestions.add(text);
        }
      }
    }
  }

  return [...suggestions].slice(0, MAX_SUGGESTIONS);
}

function normalizeSuggestion(value) {
  const text = readText(value)?.replace(/\s+/g, ' ');

  return text && text.length <= MAX_SUGGESTION_LENGTH ? text : null;
}
