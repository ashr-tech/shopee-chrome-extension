import { s } from '../utils/dom.js';
import { formatCount } from '../utils/format.js';
import { attachIndexNavigation } from './keyboard-navigation.js';
import { axisLabelWidth, zeroBasedScale } from './scales.js';
import { anchorOf, anchorOfPointer, tooltip } from './tooltip.js';

const MARGIN = Object.freeze({ top: 10, right: 6, bottom: 24 });
const MAX_BAR_WIDTH = 24;
const BAR_GAP = 2;
const CORNER_RADIUS = 4;
const MIN_X_LABEL_SPACING = 72;
const CHARACTER_WIDTH = 6.5;

export function drawColumnChart(width, { points, height = 168, integer = false, ariaLabel }) {
  const scale = zeroBasedScale(Math.max(0, ...points.map((point) => point.value)), { integer });
  const left = axisLabelWidth(scale.ticks);
  const plotWidth = Math.max(1, width - left - MARGIN.right);
  const plotHeight = height - MARGIN.top - MARGIN.bottom;
  const baselineY = MARGIN.top + plotHeight;
  const band = plotWidth / Math.max(1, points.length);
  const barWidth = Math.max(1, Math.min(MAX_BAR_WIDTH, band - BAR_GAP));

  const yOf = (value) => baselineY - (value / scale.max) * plotHeight;
  const centerOf = (index) => left + band * index + band / 2;

  const bars = points.map((point, index) => {
    if (point.value <= 0) {
      return null;
    }

    const top = yOf(point.value);

    return s('path', { class: 'bar', d: columnPath(centerOf(index) - barWidth / 2, top, barWidth, baselineY - top) });
  });

  const hits = points.map((_, index) => s('rect', {
    class: 'hit',
    x: left + band * index,
    y: MARGIN.top,
    width: band,
    height: plotHeight,
  }));

  const activate = (index, anchor) => {
    bars.forEach((bar, barIndex) => bar?.classList.toggle('is-active', barIndex === index));
    tooltip.show(anchor ?? anchorOf(hits[index]), points[index].tooltip);
  };

  const deactivate = () => {
    bars.forEach((bar) => bar?.classList.remove('is-active'));
    tooltip.hide();
  };

  hits.forEach((hit, index) => {
    hit.addEventListener('pointermove', (event) => activate(index, anchorOfPointer(event)));
    hit.addEventListener('pointerleave', deactivate);
  });

  const svg = s(
    'svg',
    { class: 'chart', width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': ariaLabel, tabindex: 0 },
    scale.ticks.map((tick) => [
      s('line', { class: tick === 0 ? 'baseline' : 'grid-line', x1: left, x2: width - MARGIN.right, y1: yOf(tick), y2: yOf(tick) }),
      s('text', { class: 'axis-label', x: left - 6, y: yOf(tick) + 4, 'text-anchor': 'end' }, formatCount(tick)),
    ]),
    xAxisLabels({ points, centerOf, left, right: width - MARGIN.right, y: height - 6, plotWidth }),
    bars,
    hits,
  );

  attachIndexNavigation(svg, { count: points.length, onActivate: (index) => activate(index), onDeactivate: deactivate });

  return svg;
}

function xAxisLabels({ points, centerOf, left, right, y, plotWidth }) {
  const maxLabels = Math.max(2, Math.floor(plotWidth / MIN_X_LABEL_SPACING));
  const stride = Math.ceil(points.length / maxLabels);

  return points.flatMap((point, index) => {
    if (index % stride !== 0) {
      return [];
    }

    const text = point.axisLabel;
    const halfWidth = (text.length * CHARACTER_WIDTH) / 2;
    const center = centerOf(index);
    const anchor = center - halfWidth < left ? 'start' : center + halfWidth > right ? 'end' : 'middle';
    const x = anchor === 'start' ? Math.max(left, center - halfWidth) : anchor === 'end' ? right : center;

    return [s('text', { class: 'axis-label', x, y, 'text-anchor': anchor }, text)];
  });
}

function columnPath(x, y, width, height) {
  const radius = Math.min(CORNER_RADIUS, width / 2, height);

  return [
    `M${x},${y + height}`,
    `V${y + radius}`,
    `Q${x},${y} ${x + radius},${y}`,
    `H${x + width - radius}`,
    `Q${x + width},${y} ${x + width},${y + radius}`,
    `V${y + height}`,
    'Z',
  ].join('');
}
