import { formatCount } from '../utils/format.js';

const DEFAULT_TICK_COUNT = 4;
const CHARACTER_WIDTH = 6.5;
const AXIS_LABEL_GAP = 10;

export function zeroBasedScale(maxValue, { integer = false, tickCount = DEFAULT_TICK_COUNT } = {}) {
  if (!(maxValue > 0)) {
    return { min: 0, max: 1, ticks: [0, 1] };
  }

  const step = niceStep(maxValue / tickCount, integer);
  const max = Math.ceil(maxValue / step) * step;

  return { min: 0, max, ticks: ticksBetween(0, max, step) };
}

export function paddedScale(minValue, maxValue, { tickCount = DEFAULT_TICK_COUNT } = {}) {
  const span = maxValue - minValue;
  const padding = span > 0 ? span * 0.1 : Math.max(1, Math.abs(maxValue) * 0.05);
  const step = niceStep((span + padding * 2) / tickCount, true);
  const min = Math.max(0, Math.floor((minValue - padding) / step) * step);
  const max = Math.ceil((maxValue + padding) / step) * step;

  return { min, max, ticks: ticksBetween(min, max, step) };
}

export function axisLabelWidth(ticks) {
  const longest = Math.max(...ticks.map((tick) => formatCount(tick).length));

  return Math.ceil(longest * CHARACTER_WIDTH) + AXIS_LABEL_GAP;
}

function niceStep(rawStep, integer) {
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const residual = rawStep / magnitude;
  const multiplier = residual > 5 ? 10 : residual > 2 ? 5 : residual > 1 ? 2 : 1;
  const step = multiplier * magnitude;

  return integer ? Math.max(1, Math.round(step)) : step;
}

function ticksBetween(min, max, step) {
  const ticks = [];

  for (let value = min; value <= max + step / 1000; value += step) {
    ticks.push(Number(value.toPrecision(12)));
  }

  return ticks;
}
