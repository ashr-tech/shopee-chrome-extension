const FULL_NUMBER_LIMIT = 10_000;
const DAYS_PER_MONTH = 30.44;
const DAYS_PER_YEAR = 365.25;
const ZERO_DECIMAL_CURRENCIES = new Set(['IDR', 'VND', 'CLP', 'COP', 'TWD']);
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

const integerFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const compactFormat = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
const oneDecimalFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const fixedOneDecimalFormat = new Intl.NumberFormat(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const twoDecimalFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const significantFormat = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 2 });
const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const shortDateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
const monthFormat = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' });
const moneyFormats = new Map();

export function formatCount(value) {
  if (value == null || Number.isNaN(value)) {
    return '–';
  }

  return Math.abs(value) < FULL_NUMBER_LIMIT ? integerFormat.format(value) : compactFormat.format(value);
}

export function formatFullCount(value) {
  return value == null || Number.isNaN(value) ? '–' : integerFormat.format(value);
}

export function formatAverage(value) {
  if (value == null || Number.isNaN(value)) {
    return '–';
  }

  if (Math.abs(value) < 10) {
    return oneDecimalFormat.format(value);
  }

  return formatCount(value);
}

export function formatPercent(value) {
  if (value == null || Number.isNaN(value)) {
    return '–';
  }

  if (value === 0) {
    return '0%';
  }

  if (Math.abs(value) >= 10) {
    return `${oneDecimalFormat.format(value)}%`;
  }

  if (Math.abs(value) >= 1) {
    return `${twoDecimalFormat.format(value)}%`;
  }

  return `${significantFormat.format(value)}%`;
}

export function formatSignedCount(value) {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';

  return `${sign}${formatCount(Math.abs(value))}`;
}

export function formatRating(value) {
  return value == null || Number.isNaN(value) ? '–' : fixedOneDecimalFormat.format(value);
}

export function formatMoney(value, currency, { compact = false } = {}) {
  if (value == null || Number.isNaN(value)) {
    return '–';
  }

  return moneyFormat(currency, compact && Math.abs(value) >= FULL_NUMBER_LIMIT).format(value);
}

export function formatSignedMoney(value, currency) {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';

  return `${sign}${formatMoney(Math.abs(value), currency, { compact: true })}`;
}

export function formatMoneyRange(min, max, currency, options = {}) {
  if (min == null) {
    return formatMoney(max, currency, options);
  }

  if (max == null || max <= min) {
    return formatMoney(min, currency, options);
  }

  return `${formatMoney(min, currency, options)} – ${formatMoney(max, currency, options)}`;
}

export function formatAge(days) {
  if (days == null || Number.isNaN(days)) {
    return '–';
  }

  if (days < 1) {
    return 'today';
  }

  if (days < 60) {
    return pluralize(Math.round(days), 'day');
  }

  if (days < DAYS_PER_YEAR * 2) {
    return `${oneDecimalFormat.format(days / DAYS_PER_MONTH)} months`;
  }

  return `${oneDecimalFormat.format(days / DAYS_PER_YEAR)} years`;
}

export function formatDate(timestamp) {
  return timestamp == null ? '–' : dateFormat.format(timestamp);
}

export function formatShortDate(timestamp) {
  return timestamp == null ? '–' : shortDateFormat.format(timestamp);
}

export function formatMonth(timestamp) {
  return timestamp == null ? '–' : monthFormat.format(timestamp);
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${formatCount(count)} ${count === 1 ? singular : plural}`;
}

export function initials(name) {
  const words = String(name ?? '')
    .split(/\s+/)
    .map((word) => [...word].filter((character) => LETTER_OR_DIGIT.test(character)).join(''))
    .filter(Boolean);
  const letters = words.length > 1 ? [words[0], words.at(-1)] : words;

  return letters.map((word) => [...word][0]).join('').toUpperCase() || '?';
}

function moneyFormat(currency, compact) {
  const key = `${currency ?? ''}:${compact}`;

  if (!moneyFormats.has(key)) {
    const digits = ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2;
    const options = compact ? { notation: 'compact', maximumFractionDigits: 1 } : { minimumFractionDigits: 0, maximumFractionDigits: digits };

    moneyFormats.set(key, currencyFormat(currency, options));
  }

  return moneyFormats.get(key);
}

function currencyFormat(currency, options) {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', ...options });
  } catch {
    return new Intl.NumberFormat(undefined, options);
  }
}
