const DEFAULT_BAND_COUNT = 8;
const BAND_TRIM_QUANTILE = 0.05;

function finiteValues(values) {
  return values.filter((value) => typeof value === 'number' && Number.isFinite(value));
}

export function sum(values) {
  return finiteValues(values).reduce((total, value) => total + value, 0);
}

export function mean(values) {
  const finite = finiteValues(values);

  return finite.length > 0 ? sum(finite) / finite.length : null;
}

export function median(values) {
  return quantile(values, 0.5);
}

export function quantile(values, q) {
  const sorted = finiteValues(values).sort((left, right) => left - right);

  if (sorted.length === 0) {
    return null;
  }

  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);

  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

export function percentOf(part, total) {
  return total > 0 ? (part / total) * 100 : null;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function groupBy(items, keyOf) {
  const groups = new Map();

  for (const item of items) {
    const key = keyOf(item);

    if (key == null) {
      continue;
    }

    if (!groups.has(key)) {
      groups.set(key, []);
    }

    groups.get(key).push(item);
  }

  return groups;
}

export function niceStep(rawStep) {
  if (!(rawStep > 0)) {
    return 1;
  }

  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const residual = rawStep / magnitude;
  const multiplier = residual > 5 ? 10 : residual > 2.5 ? 5 : residual > 2 ? 2.5 : residual > 1 ? 2 : 1;

  return multiplier * magnitude;
}

export function buildBands(values, bandCount = DEFAULT_BAND_COUNT) {
  const sorted = finiteValues(values).sort((left, right) => left - right);

  if (sorted.length === 0) {
    return [];
  }

  const low = quantile(sorted, BAND_TRIM_QUANTILE);
  const high = quantile(sorted, 1 - BAND_TRIM_QUANTILE);

  if (!(high > low)) {
    return [{ min: sorted[0], max: sorted.at(-1), openStart: false, openEnd: false }];
  }

  const step = niceStep((high - low) / bandCount);
  const start = Math.floor(low / step) * step;
  const bands = [];

  for (let min = start; min < high; min += step) {
    bands.push({ min: Number(min.toPrecision(12)), max: Number((min + step).toPrecision(12)) });
  }

  return bands.map((band, index) => ({
    ...band,
    openStart: index === 0 && sorted[0] < band.min,
    openEnd: index === bands.length - 1 && sorted.at(-1) >= band.max,
  }));
}

export function bandIndex(bands, value) {
  const index = bands.findIndex((band) => value >= band.min && value < band.max);

  if (index >= 0) {
    return index;
  }

  return value < bands[0].min ? 0 : bands.length - 1;
}
