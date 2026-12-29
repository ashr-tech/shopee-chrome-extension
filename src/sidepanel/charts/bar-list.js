import { h } from '../utils/dom.js';
import { anchorOf, anchorOfPointer, tooltip } from './tooltip.js';

const CHARACTER_WIDTH = 6.5;
const VALUE_GAP = 8;
const MIN_VALUE_SPACE = 56;

export function barList({ items, ariaLabel }) {
  const maxValue = Math.max(0, ...items.map((item) => item.value));
  const longestValue = Math.max(0, ...items.map((item) => String(item.valueText ?? '').length));
  const valueSpace = Math.max(MIN_VALUE_SPACE, Math.ceil(longestValue * CHARACTER_WIDTH) + VALUE_GAP);

  return h(
    'ul',
    { class: 'bar-list', 'aria-label': ariaLabel, style: { '--value-space': `${valueSpace}px` } },
    items.map((item) => barRow(item, maxValue)),
  );
}

function barRow(item, maxValue) {
  const ratio = maxValue > 0 ? item.value / maxValue : 0;

  const row = h(
    'li',
    { class: 'bar-row', tabindex: item.tooltip ? 0 : null },
    h('span', { class: 'bar-label', title: item.label }, item.prefix ? `${item.prefix} ` : null, item.label),
    h(
      'span',
      { class: 'bar-track' },
      item.value > 0 ? h('span', { class: 'bar-fill', style: { '--ratio': String(ratio) } }) : null,
      h('span', { class: 'bar-value' }, item.valueText),
    ),
  );

  if (item.tooltip) {
    row.addEventListener('pointermove', (event) => tooltip.show(anchorOfPointer(event), item.tooltip));
    row.addEventListener('pointerleave', () => tooltip.hide());
    row.addEventListener('focus', () => tooltip.show(anchorOf(row), item.tooltip));
    row.addEventListener('blur', () => tooltip.hide());
  }

  return row;
}
