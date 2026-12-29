import { TrackedKind } from '../../shared/constants.js';
import { fromDayKey } from '../../shared/time.js';
import { dataTable } from '../charts/data-table.js';
import { h } from '../utils/dom.js';
import { formatCount, formatDate, formatMoney, formatRating, formatSignedCount, formatSignedMoney, pluralize } from '../utils/format.js';
import { TRACKED_KIND_LABELS } from '../utils/labels.js';
import { badge, emptyState, externalLink, joinWithBullets, notice, sectionHeading, segmented } from './components.js';
import { dailySalesCard, historyLineCard } from './history-charts.js';

export const TrackingFilter = Object.freeze({
  ALL: 'all',
  PRODUCT: TrackedKind.PRODUCT,
  SHOP: TrackedKind.SHOP,
  KEYWORD: TrackedKind.KEYWORD,
});

const FILTER_OPTIONS = Object.freeze([
  { value: TrackingFilter.ALL, label: 'All' },
  { value: TrackingFilter.PRODUCT, label: 'Products' },
  { value: TrackingFilter.SHOP, label: 'Shops' },
  { value: TrackingFilter.KEYWORD, label: 'Keywords' },
]);

const RECENT_LIMIT = 15;
const HISTORY_NOTE = 'Every product, shop and search you open gets one snapshot a day, kept in this browser. Tracked items are kept for good; the rest make room for newer ones after 500.';

export function trackingView({ entities, histories, query, onQueryChange, onToggleExpanded, onToggleTracked, region }) {
  const matchesKind = (entity) => query.kind === TrackingFilter.ALL || entity.kind === query.kind;
  const tracked = entities.filter((entity) => entity.tracked && matchesKind(entity));
  const recent = entities.filter((entity) => !entity.tracked && matchesKind(entity)).slice(0, RECENT_LIMIT);
  const namesByKey = new Map(entities.map((entity) => [entity.entityKey, entity.name]));

  const row = (entity) => entityRow(entity, {
    expanded: query.expanded.includes(entity.entityKey),
    history: histories.get(entity.entityKey) ?? null,
    currency: entity.currency ?? region?.currency,
    namesByKey,
    onToggleExpanded,
    onToggleTracked,
  });

  return [
    segmented({ label: 'Show', options: FILTER_OPTIONS, value: query.kind, onSelect: (kind) => onQueryChange({ kind }) }),
    sectionHeading('Tracked'),
    tracked.length > 0
      ? h('ul', { class: 'post-list card' }, tracked.map(row))
      : emptyState({ title: 'Nothing tracked yet', body: 'Open a product, shop or search and press Track at the top of the panel to follow its price, sales or competition over time.' }),
    recent.length > 0 ? [sectionHeading('Recently opened'), h('ul', { class: 'post-list card' }, recent.map(row))] : null,
    notice(HISTORY_NOTE),
  ];
}

function entityRow(entity, { expanded, history, currency, namesByKey, onToggleExpanded, onToggleTracked }) {
  const latest = entity.latest;
  const first = entity.first;

  return h(
    'li',
    { class: 'post-row' },
    h('p', { class: 'shop-name' }, badge(TRACKED_KIND_LABELS[entity.kind]), ' ', externalLink(entity.url, entity.name)),
    latest ? h('p', { class: 'post-meta' }, joinWithBullets(summaryParts(entity.kind, latest, currency))) : h('p', { class: 'post-meta' }, 'No snapshot saved yet'),
    first && latest && first.day !== latest.day
      ? h('p', { class: 'post-meta' }, joinWithBullets([`Since ${formatDate(fromDayKey(first.day))}`, ...changeParts(entity.kind, first, latest, currency)]))
      : null,
    h(
      'div',
      { class: 'post-metrics' },
      h('span', { class: 'muted' }, entity.days > 0 ? `${pluralize(entity.days, 'day')} recorded` : 'Not recorded yet'),
      h(
        'span',
        { class: 'post-actions' },
        entity.days > 1
          ? h('button', { type: 'button', class: 'link-button', 'aria-expanded': String(expanded), dataset: { focusKey: `history-${entity.entityKey}` }, onClick: () => onToggleExpanded(entity.entityKey) }, expanded ? 'Hide history' : 'History')
          : null,
        h(
          'button',
          { type: 'button', class: 'link-button', dataset: { focusKey: `track-${entity.entityKey}` }, onClick: () => onToggleTracked(entity, !entity.tracked) },
          entity.tracked ? 'Stop tracking' : 'Track',
        ),
      ),
    ),
    expanded ? h('div', { class: 'post-details' }, history ? historyDetails(entity, history, currency, namesByKey) : h('p', { class: 'muted' }, 'Loading…')) : null,
  );
}

function summaryParts(kind, point, currency) {
  switch (kind) {
    case TrackedKind.PRODUCT:
      return [
        point.price != null ? formatMoney(point.price, currency) : null,
        point.historicalSold != null ? `${formatCount(point.historicalSold)} sold` : null,
        point.rating != null ? `★ ${formatRating(point.rating)}` : null,
        point.stock != null ? `${formatCount(point.stock)} in stock` : null,
      ];

    case TrackedKind.SHOP:
      return [
        point.followers != null ? `${formatCount(point.followers)} followers` : null,
        point.productCount != null ? `${formatCount(point.productCount)} products` : null,
        point.rating != null ? `★ ${formatRating(point.rating)}` : null,
      ];

    default:
      return [
        point.totalCount != null ? `${formatCount(point.totalCount)} results` : null,
        point.firstPageSold != null ? `${formatCount(point.firstPageSold)} sold on page 1` : null,
        point.difficulty != null ? `difficulty ${point.difficulty}` : null,
      ];
  }
}

function changeParts(kind, first, latest, currency) {
  const delta = (key) => (first[key] != null && latest[key] != null ? latest[key] - first[key] : null);

  switch (kind) {
    case TrackedKind.PRODUCT:
      return [
        delta('historicalSold') != null ? `${formatSignedCount(delta('historicalSold'))} sold` : null,
        delta('price') ? `price ${formatSignedMoney(delta('price'), currency)}` : null,
      ];

    case TrackedKind.SHOP:
      return [
        delta('followers') != null ? `${formatSignedCount(delta('followers'))} followers` : null,
        delta('ratingCount') != null ? `${formatSignedCount(delta('ratingCount'))} ratings` : null,
      ];

    default:
      return [
        delta('firstPageSold') != null ? `${formatSignedCount(delta('firstPageSold'))} sold on page 1` : null,
        delta('totalCount') != null ? `${formatSignedCount(delta('totalCount'))} results` : null,
      ];
  }
}

function historyDetails(entity, history, currency, namesByKey) {
  const id = (name) => `${name}-${entity.entityKey}`;

  switch (entity.kind) {
    case TrackedKind.PRODUCT:
      return [
        dailySalesCard({ id: id('sales'), points: history }),
        historyLineCard({ id: id('price'), title: 'Price', points: history, read: (point) => point.price, format: (value) => formatMoney(value, currency), formatChange: (value) => formatSignedMoney(value, currency) }),
      ];

    case TrackedKind.SHOP:
      return [
        historyLineCard({ id: id('followers'), title: 'Followers', points: history, read: (point) => point.followers, format: formatCount, formatChange: formatSignedCount }),
        historyLineCard({ id: id('ratings'), title: 'Ratings', points: history, read: (point) => point.ratingCount, format: formatCount, formatChange: formatSignedCount }),
      ];

    default:
      return [
        historyLineCard({ id: id('demand'), title: 'First-page sales', points: history, read: (point) => point.firstPageSold, format: formatCount, formatChange: formatSignedCount }),
        historyLineCard({ id: id('difficulty'), title: 'Difficulty', points: history, read: (point) => point.difficulty, format: formatCount, formatChange: formatSignedCount }),
        ranksTable(history, namesByKey),
      ];
  }
}

function ranksTable(history, namesByKey) {
  const ranked = new Map();

  for (const point of history) {
    for (const [entityKey, rank] of Object.entries(point.ranks ?? {})) {
      const entry = ranked.get(entityKey) ?? { first: rank, latest: rank, latestDay: point.day };

      entry.latest = rank;
      entry.latestDay = point.day;
      ranked.set(entityKey, entry);
    }
  }

  if (ranked.size === 0) {
    return h('p', { class: 'muted' }, 'None of your tracked products or shops has appeared in this search yet.');
  }

  return dataTable({
    caption: 'Positions of tracked items',
    columns: [{ label: 'Tracked item' }, { label: 'Now', numeric: true }, { label: 'First', numeric: true }, { label: 'Last seen' }],
    rows: [...ranked].map(([entityKey, entry]) => [
      namesByKey.get(entityKey) ?? entityKey,
      `#${entry.latest}`,
      `#${entry.first}`,
      formatDate(fromDayKey(entry.latestDay)),
    ]),
  });
}
