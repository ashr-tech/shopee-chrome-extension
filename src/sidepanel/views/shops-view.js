import { shopUrl } from '../../shared/shopee/urls.js';
import { barList } from '../charts/bar-list.js';
import { chartCard } from '../charts/chart-card.js';
import { dataTable } from '../charts/data-table.js';
import { h } from '../utils/dom.js';
import { formatAverage, formatCount, formatMoney, formatPercent, formatRating } from '../utils/format.js';
import { badge, emptyState, externalLink, joinWithBullets, moreButton, statGrid, statTile } from './components.js';

export const SHOPS_PAGE_SIZE = 20;

const TOP_SHOPS_CHARTED = 10;

export function shopsView({ report, query, onQueryChange, context }) {
  const ranking = report.shopRanking;
  const currency = context.region.currency;

  if (ranking.shopCount === 0) {
    return [emptyState({ title: 'No shops yet', body: 'Shops appear here with the products Shopee loads.' })];
  }

  const visible = ranking.rows.slice(0, query.limit);

  return [
    statGrid(
      statTile({ value: formatCount(ranking.shopCount), label: 'Shops' }),
      statTile({ value: formatCount(ranking.mallShops), label: 'Mall shops', note: formatPercent((ranking.mallShops / ranking.shopCount) * 100) }),
      statTile({ value: formatPercent(ranking.topShare), label: 'Top shop’s share', note: 'Of estimated revenue' }),
      statTile({ value: formatAverage(ranking.averageProducts), label: 'Products per shop' }),
    ),
    topShopsCard(ranking.rows.slice(0, TOP_SHOPS_CHARTED), currency),
    h(
      'ol',
      { class: 'post-list card' },
      visible.map((row, index) => shopRow(row, { rank: index + 1, currency, host: context.region.host })),
    ),
    moreButton({
      shown: visible.length,
      total: ranking.rows.length,
      pageSize: SHOPS_PAGE_SIZE,
      focusKey: 'shops-more',
      onMore: () => onQueryChange({ limit: query.limit + SHOPS_PAGE_SIZE }),
    }),
  ];
}

function topShopsCard(rows, currency) {
  if (rows.length < 2) {
    return null;
  }

  const title = 'Top shops by estimated revenue';

  return chartCard({
    id: 'top-shops',
    title,
    subtitle: 'Units sold in 30 days × price, for the products collected here',
    renderChart: () => barList({
      ariaLabel: title,
      items: rows.map((row) => ({
        label: row.name ?? row.shopId,
        value: row.revenue,
        valueText: formatMoney(row.revenue, currency, { compact: true }),
        tooltip: {
          value: formatMoney(row.revenue, currency, { compact: true }),
          label: row.name ?? row.shopId,
          details: [`${formatCount(row.products)} products`, `${formatCount(row.monthlySold)} sold`, `${formatPercent(row.revenueShare)} of revenue`],
        },
      })),
    }),
    renderTable: () => dataTable({
      caption: title,
      columns: [{ label: 'Shop' }, { label: 'Products', numeric: true }, { label: 'Sold', numeric: true }, { label: 'Revenue', numeric: true }],
      rows: rows.map((row) => [row.name ?? row.shopId, formatCount(row.products), formatCount(row.monthlySold), formatMoney(row.revenue, currency, { compact: true })]),
    }),
  });
}

function shopRow(row, { rank, currency, host }) {
  return h(
    'li',
    { class: 'post-row' },
    h(
      'p',
      { class: 'shop-name' },
      h('span', { class: 'rank', 'aria-label': `Rank ${rank}` }, rank),
      ' ',
      externalLink(shopUrl(host, row), row.name ?? `Shop ${row.shopId}`),
      row.isMall ? [' ', badge('Mall', 'mall')] : null,
      row.isPreferred ? [' ', badge('Preferred')] : null,
    ),
    h('p', { class: 'post-meta' }, joinWithBullets([
      row.location,
      row.followers != null ? `${formatCount(row.followers)} followers` : null,
      row.rating != null ? `★ ${formatRating(row.rating)} shop rating` : null,
      row.bestPosition != null ? `Best position #${row.bestPosition}` : null,
    ])),
    h(
      'div',
      { class: 'post-metrics' },
      h('span', null, h('strong', null, formatCount(row.products)), row.products === 1 ? ' product' : ' products'),
      h('span', null, h('strong', null, formatCount(row.monthlySold)), ' sold / 30 days'),
      h('span', null, h('strong', null, formatMoney(row.revenue, currency, { compact: true })), ` • ${formatPercent(row.revenueShare)}`),
      row.averagePrice != null ? h('span', null, `avg ${formatMoney(row.averagePrice, currency, { compact: true })}`) : null,
    ),
  );
}
