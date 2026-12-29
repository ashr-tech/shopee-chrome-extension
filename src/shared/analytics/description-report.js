import { percentOf } from './stats.js';
import { contentTokens, tokenize } from './text-terms.js';

const HASHTAG = /#[\p{L}\p{N}_]+/gu;
const EMOJI = /\p{Extended_Pictographic}/gu;
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[\p{L}\p{N}-]+\.(?:com|net|org|id|co|me|ly|link|shop|store)(?:\.[a-z]{2})?\b(?:\/\S*)?/giu;
const PLATFORM_LINK = /shopee|shp\.ee/i;
const PHONE = /(?:\+\d{1,3}|\b0)\d(?:[\s.-]?\d){7,13}\b/g;
const MESSAGING = /\b(?:whats\s?app|wa\.me|telegram|line\s?id)\b/giu;
const UNITS = Object.freeze(['mm', 'cm', 'm', 'km', 'mg', 'g', 'gr', 'gram', 'kg', 'ml', 'l', 'liter', 'litre', 'oz', 'lb', 'inch', 'in', 'mah', 'w', 'watt', 'v', 'volt', 'mb', 'gb', 'tb', 'hz']);
const UNIT_WORDS = new Set(UNITS);
const MEASUREMENT = new RegExp(`\\d+(?:[.,]\\d+)?\\s?(?:${UNITS.join('|')})\\b`, 'giu');

const TOP_TERM_LIMIT = 15;
const POPULAR_TERM_LIMIT = 8;
const STUFFING_MIN_COUNT = 6;
const STUFFING_MIN_DENSITY = 4;

export function analyzeDescription(description, { title = '', keywordTokens = [], popularTerms = [] } = {}) {
  const text = String(description ?? '').trim();

  if (!text) {
    return null;
  }

  const words = tokenize(text);
  const content = contentTokens(text).filter((token) => !UNIT_WORDS.has(token));
  const contentSet = new Set(content);
  const counts = new Map();

  for (const token of content) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  const topTerms = [...counts]
    .map(([term, count]) => ({ term, count, density: percentOf(count, words.length) }))
    .sort((left, right) => right.count - left.count || left.term.localeCompare(right.term))
    .slice(0, TOP_TERM_LIMIT);

  return {
    characters: [...text].length,
    words: words.length,
    lines: text.split('\n').filter((line) => line.trim()).length,
    hashtags: uniqueIgnoringCase(text.match(HASHTAG) ?? []),
    emoji: (text.match(EMOJI) ?? []).length,
    measurements: (text.match(MEASUREMENT) ?? []).length,
    topTerms,
    overused: topTerms.filter((term) => term.count >= STUFFING_MIN_COUNT && term.density >= STUFFING_MIN_DENSITY).map((term) => term.term),
    keyword: coverage(keywordTokens, contentSet),
    titleTerms: coverage([...new Set(contentTokens(title))], contentSet),
    popularTerms: coverage(popularTerms.filter((term) => !keywordTokens.includes(term)).slice(0, POPULAR_TERM_LIMIT), contentSet),
    contacts: {
      phones: (text.match(PHONE) ?? []).length,
      links: (text.match(LINK) ?? []).filter((link) => !PLATFORM_LINK.test(link)).length,
      messaging: (text.match(MESSAGING) ?? []).length,
    },
    text,
  };
}

export function contactCount(analysis) {
  return analysis.contacts.phones + analysis.contacts.links + analysis.contacts.messaging;
}

function coverage(terms, tokenSet) {
  const used = terms.filter((term) => term.split(' ').every((token) => tokenSet.has(token)));

  return { total: terms.length, used, missing: terms.filter((term) => !used.includes(term)) };
}

function uniqueIgnoringCase(values) {
  const seen = new Map();

  for (const value of values) {
    const key = value.toLowerCase();

    if (!seen.has(key)) {
      seen.set(key, value);
    }
  }

  return [...seen.values()];
}
