import { h } from '../utils/dom.js';

export function dataTable({ columns, rows, caption }) {
  const cellClass = (column) => (column.numeric ? 'is-numeric' : null);

  return h(
    'div',
    { class: 'table-scroll' },
    h(
      'table',
      { class: 'data-table' },
      caption ? h('caption', { class: 'visually-hidden' }, caption) : null,
      h('thead', null, h('tr', null, columns.map((column) => h('th', { scope: 'col', class: cellClass(column) }, column.label)))),
      h(
        'tbody',
        null,
        rows.map((row) => h('tr', null, row.map((cell, index) => h('td', { class: cellClass(columns[index]) }, cell)))),
      ),
    ),
  );
}
