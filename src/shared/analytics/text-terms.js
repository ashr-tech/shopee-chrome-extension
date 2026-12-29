import { STOPWORDS } from './stopwords.js';

const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu;
const APOSTROPHES = /['’]/g;
const DIGITS_ONLY = /^\d+$/;
const MIN_TERM_LENGTH = 2;

export function tokenize(text) {
  return (String(text ?? '').toLowerCase().match(WORD) ?? []).map((token) => token.replace(APOSTROPHES, ''));
}

function isMeaningfulToken(token) {
  return token.length >= MIN_TERM_LENGTH && !STOPWORDS.has(token) && !DIGITS_ONLY.test(token);
}

export function contentTokens(text) {
  return tokenize(text).filter(isMeaningfulToken);
}

export function phrasesOf(text, sizes = [2, 3]) {
  const phrases = [];
  let run = [];

  const flush = () => {
    for (const size of sizes) {
      for (let start = 0; start + size <= run.length; start += 1) {
        phrases.push(run.slice(start, start + size).join(' '));
      }
    }

    run = [];
  };

  for (const token of tokenize(text)) {
    if (isMeaningfulToken(token)) {
      run.push(token);
    } else {
      flush();
    }
  }

  flush();

  return phrases;
}

export function countTerms(documents, { extract, weightOf = () => 0, minDocuments = 2, limit = 20 }) {
  const terms = new Map();

  for (const document of documents) {
    const weight = weightOf(document) ?? 0;

    for (const term of new Set(extract(document))) {
      const entry = terms.get(term) ?? { term, documents: 0, weight: 0, members: [] };

      entry.documents += 1;
      entry.weight += weight;
      entry.members.push(document);
      terms.set(term, entry);
    }
  }

  return [...terms.values()]
    .filter((entry) => entry.documents >= minDocuments)
    .sort((left, right) => right.weight - left.weight || right.documents - left.documents || left.term.localeCompare(right.term))
    .slice(0, limit);
}
