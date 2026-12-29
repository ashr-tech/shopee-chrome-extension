import { contactCount } from './description-report.js';
import { STOPWORDS } from './stopwords.js';
import { tokenize } from './text-terms.js';

export const CheckStatus = Object.freeze({
  PASS: 'pass',
  WARN: 'warn',
  FAIL: 'fail',
  UNKNOWN: 'unknown',
});

export const CheckKey = Object.freeze({
  TITLE_LENGTH: 'title-length',
  TITLE_REPEATS: 'title-repeats',
  TITLE_CAPS: 'title-caps',
  TITLE_SYMBOLS: 'title-symbols',
  BRAND: 'brand',
  KEYWORD: 'keyword',
  POPULAR_TERMS: 'popular-terms',
  IMAGES: 'images',
  VIDEO: 'video',
  DESCRIPTION: 'description',
  DESCRIPTION_KEYWORD: 'description-keyword',
  DESCRIPTION_HASHTAGS: 'description-hashtags',
  DESCRIPTION_MEASUREMENTS: 'description-measurements',
  DESCRIPTION_OVERUSED: 'description-overused',
  DESCRIPTION_CONTACTS: 'description-contacts',
  ATTRIBUTES: 'attributes',
  VARIATIONS: 'variations',
  RATING: 'rating',
  REVIEWS: 'reviews',
  STOCK: 'stock',
  DISCOUNT: 'discount',
  FREE_SHIPPING: 'free-shipping',
});

const STATUS_SCORES = Object.freeze({
  [CheckStatus.PASS]: 1,
  [CheckStatus.WARN]: 0.5,
  [CheckStatus.FAIL]: 0,
});

const CHECK_WEIGHTS = Object.freeze({
  [CheckKey.TITLE_LENGTH]: 2,
  [CheckKey.TITLE_REPEATS]: 1,
  [CheckKey.TITLE_CAPS]: 1,
  [CheckKey.TITLE_SYMBOLS]: 0.5,
  [CheckKey.BRAND]: 0.5,
  [CheckKey.KEYWORD]: 2,
  [CheckKey.POPULAR_TERMS]: 1,
  [CheckKey.IMAGES]: 2,
  [CheckKey.VIDEO]: 1,
  [CheckKey.DESCRIPTION]: 1.5,
  [CheckKey.DESCRIPTION_KEYWORD]: 1,
  [CheckKey.DESCRIPTION_HASHTAGS]: 0.5,
  [CheckKey.DESCRIPTION_MEASUREMENTS]: 0.5,
  [CheckKey.DESCRIPTION_OVERUSED]: 0.5,
  [CheckKey.DESCRIPTION_CONTACTS]: 1.5,
  [CheckKey.ATTRIBUTES]: 1,
  [CheckKey.VARIATIONS]: 0.5,
  [CheckKey.RATING]: 2,
  [CheckKey.REVIEWS]: 1.5,
  [CheckKey.STOCK]: 1,
  [CheckKey.DISCOUNT]: 0.5,
  [CheckKey.FREE_SHIPPING]: 0.5,
});

const SYMBOL = /[\p{Extended_Pictographic}\p{So}]/gu;
const LETTER = /\p{L}/gu;
const UPPERCASE = /\p{Lu}/gu;
const MIN_LETTERS_FOR_CAPS = 10;
const POPULAR_TERM_COUNT = 5;

export function analyzeTitle(title, { brand = null, keywordTokens = [], popularTerms = [] } = {}) {
  const text = String(title ?? '').trim();
  const tokens = tokenize(text);
  const tokenSet = new Set(tokens);
  const checks = [lengthCheck(text), repeatCheck(tokens), capsCheck(text), symbolCheck(text), brandCheck(text, tokenSet, brand)];

  if (keywordTokens.length > 0) {
    const missing = keywordTokens.filter((token) => !tokenSet.has(token));
    const coverage = 1 - missing.length / keywordTokens.length;

    checks.push(check(CheckKey.KEYWORD, coverage === 1 ? CheckStatus.PASS : coverage >= 0.5 ? CheckStatus.WARN : CheckStatus.FAIL, { missing, total: keywordTokens.length }));
  }

  const candidates = popularTerms.filter((term) => !keywordTokens.includes(term)).slice(0, POPULAR_TERM_COUNT);

  if (candidates.length > 0) {
    const used = candidates.filter((term) => term.split(' ').every((token) => tokenSet.has(token)));
    const missing = candidates.filter((term) => !used.includes(term));

    checks.push(check(CheckKey.POPULAR_TERMS, used.length >= 2 ? CheckStatus.PASS : used.length === 1 ? CheckStatus.WARN : CheckStatus.FAIL, { used, missing }));
  }

  return checks;
}

export function analyzeDescriptionChecks(description, { keywordTokens = [] } = {}) {
  if (!description) {
    return [check(CheckKey.DESCRIPTION, CheckStatus.UNKNOWN)];
  }

  const checks = [rangeCheck(CheckKey.DESCRIPTION, description.characters, { pass: 300, warn: 100 })];

  if (keywordTokens.length > 0) {
    const coverage = description.keyword.used.length / description.keyword.total;

    checks.push(check(CheckKey.DESCRIPTION_KEYWORD, coverage === 1 ? CheckStatus.PASS : coverage >= 0.5 ? CheckStatus.WARN : CheckStatus.FAIL, { missing: description.keyword.missing }));
  }

  const contacts = contactCount(description);

  checks.push(
    check(CheckKey.DESCRIPTION_HASHTAGS, description.hashtags.length > 0 ? CheckStatus.PASS : CheckStatus.WARN, { count: description.hashtags.length }),
    check(CheckKey.DESCRIPTION_MEASUREMENTS, description.measurements > 0 ? CheckStatus.PASS : CheckStatus.WARN, { count: description.measurements }),
    check(CheckKey.DESCRIPTION_OVERUSED, description.overused.length > 0 ? CheckStatus.WARN : CheckStatus.PASS, { terms: description.overused }),
    check(CheckKey.DESCRIPTION_CONTACTS, contacts > 0 ? CheckStatus.FAIL : CheckStatus.PASS, { ...description.contacts }),
  );

  return checks;
}

export function assessListing(item, { keywordTokens = [], popularTerms = [], description = null } = {}) {
  const checks = [
    ...analyzeTitle(item.name, { brand: item.brand, keywordTokens, popularTerms }),
    rangeCheck(CheckKey.IMAGES, item.imageCount, { pass: 5, warn: 3 }),
    check(CheckKey.VIDEO, item.hasVideo == null ? CheckStatus.UNKNOWN : item.hasVideo ? CheckStatus.PASS : CheckStatus.WARN),
    ...analyzeDescriptionChecks(description, { keywordTokens }),
    rangeCheck(CheckKey.ATTRIBUTES, item.attributes?.length ?? null, { pass: 5, warn: 2 }),
    check(CheckKey.VARIATIONS, item.variations == null ? CheckStatus.UNKNOWN : item.variations.length > 0 ? CheckStatus.PASS : CheckStatus.WARN, { count: item.variations?.length ?? 0 }),
    ratingCheck(item),
    rangeCheck(CheckKey.REVIEWS, item.ratingCount, { pass: 50, warn: 5 }),
    rangeCheck(CheckKey.STOCK, item.stock, { pass: 10, warn: 1 }),
    check(CheckKey.DISCOUNT, item.discountPercent == null ? CheckStatus.WARN : item.discountPercent > 0 ? CheckStatus.PASS : CheckStatus.WARN, { percent: item.discountPercent }),
    check(CheckKey.FREE_SHIPPING, item.freeShipping == null ? CheckStatus.UNKNOWN : item.freeShipping ? CheckStatus.PASS : CheckStatus.WARN),
  ];

  return { score: scoreChecks(checks), checks };
}

export function scoreChecks(checks) {
  const scored = checks.filter((entry) => entry.status !== CheckStatus.UNKNOWN);
  const totalWeight = scored.reduce((total, entry) => total + CHECK_WEIGHTS[entry.key], 0);

  if (totalWeight === 0) {
    return null;
  }

  const earned = scored.reduce((total, entry) => total + CHECK_WEIGHTS[entry.key] * STATUS_SCORES[entry.status], 0);

  return Math.round((earned / totalWeight) * 100);
}

function lengthCheck(text) {
  const length = [...text].length;
  const status = length >= 40 && length <= 120 ? CheckStatus.PASS : length >= 25 && length <= 180 ? CheckStatus.WARN : CheckStatus.FAIL;

  return check(CheckKey.TITLE_LENGTH, status, { length });
}

function repeatCheck(tokens) {
  const counts = new Map();

  for (const token of tokens) {
    if (token.length > 1 && !STOPWORDS.has(token)) {
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }
  }

  const [word, times] = [...counts].sort((left, right) => right[1] - left[1])[0] ?? [null, 0];
  const status = times <= 2 ? CheckStatus.PASS : times === 3 ? CheckStatus.WARN : CheckStatus.FAIL;

  return check(CheckKey.TITLE_REPEATS, status, { word, times });
}

function capsCheck(text) {
  const letters = text.match(LETTER)?.length ?? 0;
  const uppercase = text.match(UPPERCASE)?.length ?? 0;

  if (letters < MIN_LETTERS_FOR_CAPS) {
    return check(CheckKey.TITLE_CAPS, CheckStatus.UNKNOWN);
  }

  const share = uppercase / letters;

  return check(CheckKey.TITLE_CAPS, share <= 0.5 ? CheckStatus.PASS : share <= 0.8 ? CheckStatus.WARN : CheckStatus.FAIL, { share: share * 100 });
}

function symbolCheck(text) {
  const symbols = text.match(SYMBOL)?.length ?? 0;

  return check(CheckKey.TITLE_SYMBOLS, symbols <= 2 ? CheckStatus.PASS : symbols <= 5 ? CheckStatus.WARN : CheckStatus.FAIL, { count: symbols });
}

function brandCheck(text, tokenSet, brand) {
  if (!brand) {
    return check(CheckKey.BRAND, CheckStatus.UNKNOWN);
  }

  const needle = brand.toLowerCase();
  const found = tokenSet.has(needle) || text.toLowerCase().includes(needle);

  return check(CheckKey.BRAND, found ? CheckStatus.PASS : CheckStatus.WARN, { brand });
}

function ratingCheck(item) {
  if (!(item.ratingCount > 0) || item.rating == null) {
    return check(CheckKey.RATING, CheckStatus.WARN, { rating: null });
  }

  const status = item.rating >= 4.7 ? CheckStatus.PASS : item.rating >= 4.3 ? CheckStatus.WARN : CheckStatus.FAIL;

  return check(CheckKey.RATING, status, { rating: item.rating });
}

function rangeCheck(key, value, { pass, warn }) {
  if (value == null) {
    return check(key, CheckStatus.UNKNOWN);
  }

  return check(key, value >= pass ? CheckStatus.PASS : value >= warn ? CheckStatus.WARN : CheckStatus.FAIL, { value });
}

function check(key, status, detail = {}) {
  return { key, status, detail };
}
