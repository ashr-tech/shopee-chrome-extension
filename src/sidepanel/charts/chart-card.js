import { h } from '../utils/dom.js';
import { chartRegistry } from './chart-registry.js';
import { tooltip } from './tooltip.js';

const cardsShowingTable = new Set();

export function chartCard({ id, title, subtitle, renderChart, renderTable }) {
  const titleId = `${id}-title`;
  const body = h('div', { class: 'card-body' });

  const toggle = renderTable
    ? h('button', { class: 'button button-small', type: 'button', 'aria-controls': `${id}-body` }, 'Table')
    : null;

  const showBody = () => {
    const showsTable = cardsShowingTable.has(id);

    toggle?.setAttribute('aria-pressed', String(showsTable));
    body.replaceChildren(showsTable ? renderTable() : renderChart());
  };

  toggle?.addEventListener('click', () => {
    if (cardsShowingTable.has(id)) {
      cardsShowingTable.delete(id);
    } else {
      cardsShowingTable.add(id);
    }

    tooltip.hide();
    showBody();
  });

  body.id = `${id}-body`;
  showBody();

  return h(
    'section',
    { class: 'card', 'aria-labelledby': titleId },
    h(
      'div',
      { class: 'card-head' },
      h(
        'div',
        { class: 'card-heading' },
        h('h3', { class: 'card-title', id: titleId }, title),
        subtitle ? h('p', { class: 'card-subtitle' }, subtitle) : null,
      ),
      toggle,
    ),
    body,
  );
}

export function responsiveChart(height, draw) {
  return chartRegistry.mount(h('div', { class: 'chart-frame', style: { 'min-height': `${height}px` } }), draw);
}
