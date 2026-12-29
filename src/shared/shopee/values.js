const PRICE_SCALE = 100_000;
const NUMERIC_TEXT = /^-?\d+(?:\.\d+)?$/;
const DIGITS = /^\d+$/;

export function readId(source, keys) {
  for (const key of keys) {
    const value = source?.[key];

    if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
      return String(value);
    }

    if (typeof value === 'string' && DIGITS.test(value) && value !== '0') {
      return value;
    }
  }

  return null;
}

export function readNumber(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === 'string' && NUMERIC_TEXT.test(value.trim())) {
    return Number(value);
  }

  return null;
}

export function readCount(value) {
  const number = readNumber(value);

  return number !== null && number >= 0 ? Math.round(number) : null;
}

export function readPrice(value) {
  const number = readNumber(value);

  return number !== null && number > 0 ? number / PRICE_SCALE : null;
}

export function readTimestamp(seconds) {
  const number = readNumber(seconds);

  return number !== null && number > 0 ? number * 1000 : null;
}

export function readText(value) {
  if (typeof value !== 'string') {
    return null;
  }

  const text = value.trim();

  return text.length > 0 ? text : null;
}

export function firstNumber(...values) {
  for (const value of values) {
    const number = readNumber(value);

    if (number !== null) {
      return number;
    }
  }

  return null;
}

export function firstCount(...values) {
  for (const value of values) {
    const count = readCount(value);

    if (count !== null) {
      return count;
    }
  }

  return null;
}

export function firstPrice(...values) {
  for (const value of values) {
    const price = readPrice(value);

    if (price !== null) {
      return price;
    }
  }

  return null;
}

export function readFlag(source, keys) {
  let seen = false;

  for (const key of keys) {
    const value = source?.[key];

    if (typeof value === 'boolean' || typeof value === 'number') {
      if (value) {
        return true;
      }

      seen = true;
    }
  }

  return seen ? false : null;
}

export function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function mergeRecords(existing, incoming) {
  const merged = { ...existing };

  for (const [key, value] of Object.entries(incoming)) {
    if (value !== null && value !== undefined) {
      merged[key] = value;
    }
  }

  return merged;
}

export function itemKeyOf(shopId, itemId) {
  return `${shopId}.${itemId}`;
}
