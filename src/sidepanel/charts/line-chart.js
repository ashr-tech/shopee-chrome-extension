import { s } from '../utils/dom.js';
import { formatCount } from '../utils/format.js';
import { attachIndexNavigation } from './keyboard-navigation.js';
import { axisLabelWidth, paddedScale } from './scales.js';
import { anchorOfPointer, tooltip } from './tooltip.js';

const MARGIN = Object.freeze({ top: 22, right: 8, bottom: 24 });
const DOT_RADIUS = 4;
const MIN_X_LABEL_DISTANCE = 96;

export function drawLineChart(width, { points, height = 180, ariaLabel }) {
  const values = points.map((point) => point.value);
  const scale = paddedScale(Math.min(...values), Math.max(...values));
  const left = axisLabelWidth(scale.ticks);
  const plotWidth = Math.max(1, width - left - MARGIN.right);
  const plotHeight = height - MARGIN.top - MARGIN.bottom;
  const baselineY = MARGIN.top + plotHeight;
  const first = points[0];
  const last = points.at(-1);
  const timeSpan = last.x - first.x;

  const xs = points.map((point) => (timeSpan > 0 ? left + ((point.x - first.x) / timeSpan) * plotWidth : left + plotWidth / 2));
  const yOf = (value) => baselineY - ((value - scale.min) / (scale.max - scale.min)) * plotHeight;
  const ys = values.map(yOf);

  const linePath = xs.map((x, index) => `${index === 0 ? 'M' : 'L'}${x},${ys[index]}`).join('');
  const areaPath = `${linePath}L${xs.at(-1)},${baselineY}L${xs[0]},${baselineY}Z`;

  const crosshair = s('line', { class: 'crosshair', y1: MARGIN.top, y2: baselineY, visibility: 'hidden' });
  const marker = s('circle', { class: 'dot', r: DOT_RADIUS, visibility: 'hidden' });
  const overlay = s('rect', { class: 'hit', x: left, y: MARGIN.top, width: plotWidth, height: plotHeight });

  const svg = s(
    'svg',
    { class: 'chart', width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': ariaLabel, tabindex: 0 },
    scale.ticks.map((tick) => [
      s('line', { class: 'grid-line', x1: left, x2: width - MARGIN.right, y1: yOf(tick), y2: yOf(tick) }),
      s('text', { class: 'axis-label', x: left - 6, y: yOf(tick) + 4, 'text-anchor': 'end' }, formatCount(tick)),
    ]),
    s('line', { class: 'baseline', x1: left, x2: width - MARGIN.right, y1: baselineY, y2: baselineY }),
    points.length > 1 ? [s('path', { class: 'area', d: areaPath }), s('path', { class: 'line', d: linePath })] : null,
    s('circle', { class: 'dot', cx: xs.at(-1), cy: ys.at(-1), r: DOT_RADIUS }),
    s('text', { class: 'value-label', x: xs.at(-1), y: ys.at(-1) - 10, 'text-anchor': points.length > 1 ? 'end' : 'middle' }, formatCount(last.value)),
    xAxisLabels({ points, xs, y: height - 6 }),
    crosshair,
    marker,
    overlay,
  );

  const activate = (index, anchor) => {
    crosshair.setAttribute('x1', xs[index]);
    crosshair.setAttribute('x2', xs[index]);
    crosshair.setAttribute('visibility', 'visible');
    marker.setAttribute('cx', xs[index]);
    marker.setAttribute('cy', ys[index]);
    marker.setAttribute('visibility', 'visible');

    const bounds = svg.getBoundingClientRect();

    tooltip.show(anchor ?? { x: bounds.left + xs[index], y: bounds.top + ys[index] }, points[index].tooltip);
  };

  const deactivate = () => {
    crosshair.setAttribute('visibility', 'hidden');
    marker.setAttribute('visibility', 'hidden');
    tooltip.hide();
  };

  overlay.addEventListener('pointermove', (event) => {
    const localX = event.clientX - svg.getBoundingClientRect().left;
    activate(nearestIndex(xs, localX), anchorOfPointer(event));
  });

  overlay.addEventListener('pointerleave', deactivate);

  attachIndexNavigation(svg, { count: points.length, onActivate: (index) => activate(index), onDeactivate: deactivate });

  return svg;
}

function xAxisLabels({ points, xs, y }) {
  const labels = [s('text', { class: 'axis-label', x: xs[0], y, 'text-anchor': points.length > 1 ? 'start' : 'middle' }, points[0].axisLabel)];

  if (points.length > 1 && xs.at(-1) - xs[0] >= MIN_X_LABEL_DISTANCE) {
    labels.push(s('text', { class: 'axis-label', x: xs.at(-1), y, 'text-anchor': 'end' }, points.at(-1).axisLabel));
  }

  return labels;
}

function nearestIndex(xs, target) {
  let best = 0;

  for (let index = 1; index < xs.length; index += 1) {
    if (Math.abs(xs[index] - target) < Math.abs(xs[best] - target)) {
      best = index;
    }
  }

  return best;
}
