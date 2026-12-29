import { dailySalesSinceListing, listingAgeDays, monthlyRevenueOf } from '../../shared/analytics/market-report.js';
import { shopUrl } from '../../shared/shopee/urls.js';
import { barList } from '../charts/bar-list.js';
import { chartCard } from '../charts/chart-card.js';
import { dataTable } from '../charts/data-table.js';
import { h } from '../utils/dom.js';
import {
  formatAge,
  formatAverage,
  formatCount,
  formatDate,
  formatMoney,
  formatMoneyRange,
  formatPercent,
  formatRating,
  formatSignedCount,
  formatSignedMoney,
} from '../utils/format.js';
import { badge, card, externalLink, joinWithBullets, notice, statGrid, statTile } from './components.js';
import { descriptionCards } from './description-cards.js';
import { dailySalesCard, historyLineCard } from './history-charts.js';
import { qualityChecklist, scoreSummary } from './quality-checklist.js';

const MODELS_SHOWN = 30;
const STARS = Object.freeze([5, 4, 3, 2, 1]);

export function productView({ report, tabState, history, context }) {
  const item = tabState.product;
  const currency = item.currency ?? context.region.currency;
  const ageDays = listingAgeDays(item, context.now);
  const revenue = monthlyRevenueOf(item);

  return [
    statGrid(
      statTile({
        value: formatMoneyRange(item.priceMin ?? item.price, item.priceMax, currency, { compact: true }),
        label: 'Price',
        note: item.discountPercent > 0 ? `${formatPercent(item.discountPercent)} off ${formatMoney(item.priceBeforeDiscount, currency, { compact: true })}` : null,
      }),
      statTile({ value: formatCount(item.monthlySold), label: 'Sold in 30 days' }),
      statTile({ value: formatCount(item.historicalSold), label: 'Sold all time' }),
      statTile({ value: formatMoney(revenue, currency, { compact: true }), label: 'Revenue in 30 days', note: 'Estimated' }),
      statTile({ value: item.rating != null ? `★ ${formatRating(item.rating)}` : '–', label: 'Rating', note: item.ratingCount != null ? `${formatCount(item.ratingCount)} ratings` : null }),
      statTile({ value: formatCount(item.stock), label: 'In stock' }),
      statTile({ value: formatCount(item.likes), label: 'Likes' }),
      statTile({ value: formatAge(ageDays), label: 'Listed', note: item.createdAt != null ? formatDate(item.createdAt) : null }),
      statTile({ value: formatAverage(dailySalesSinceListing(item, context.now)), label: 'Sold per day', note: 'Average since listing' }),
    ),
    priceContextCard(report.product.priceContext, item, currency),
    qualityCard(report.product.quality, report.reference),
    descriptionCards({ id: 'product-description', analysis: report.product.description, keyword: report.reference?.keyword ?? null }),
    ratingBreakdownCard(item),
    variationsCard(item, currency),
    shopCard(tabState.shop, context),
    specificationsCard(item),
    historyCards(history, currency),
  ];
}

function priceContextCard(priceContext, item, currency) {
  if (!priceContext) {
    return null;
  }

  return card(
    { title: 'Price against your last search', subtitle: `Compared with ${formatCount(priceContext.compared)} first-page products for “${priceContext.keyword}”` },
    h('p', null, joinWithBullets([
      `Cheaper than ${formatPercent(priceContext.cheaperThan)} of them`,
      `Their median price is ${formatMoney(priceContext.median, currency)}`,
      item.price != null ? `${formatSignedMoney(item.price - priceContext.median, currency)} against the median` : null,
    ])),
  );
}

function qualityCard(quality, reference) {
  return card(
    {
      title: 'Listing quality',
      subtitle: reference
        ? `Checks for the title, photos, description, details and reviews • keyword checks use your last search, “${reference.keyword}”`
        : 'Checks for the title, photos, description, details and reviews • search a keyword first to also check against it',
    },
    scoreSummary(quality.score),
    qualityChecklist(quality.checks),
  );
}

function ratingBreakdownCard(item) {
  if (!item.ratingBreakdown || item.ratingBreakdown.every((count) => count === 0)) {
    return null;
  }

  const total = item.ratingBreakdown.reduce((sum, count) => sum + count, 0);
  const items = STARS.map((stars) => {
    const count = item.ratingBreakdown[stars - 1];

    return {
      label: `${stars} ★`,
      value: count,
      valueText: `${formatCount(count)} • ${formatPercent((count / total) * 100)}`,
      tooltip: { value: `${formatCount(count)} ratings`, label: `${stars} stars`, details: [`${formatPercent((count / total) * 100)} of ratings`] },
    };
  });

  return chartCard({
    id: 'rating-breakdown',
    title: 'Ratings by stars',
    subtitle: `${formatCount(total)} ratings on Shopee`,
    renderChart: () => barList({ ariaLabel: 'Ratings by stars', items }),
    renderTable: () => dataTable({
      caption: 'Ratings by stars',
      columns: [{ label: 'Stars' }, { label: 'Ratings', numeric: true }],
      rows: items.map((entry) => [entry.label, entry.valueText]),
    }),
  });
}

function variationsCard(item, currency) {
  const models = (item.models ?? []).filter((model) => model.name);

  if (models.length === 0) {
    return item.variations?.length > 0
      ? card({ title: 'Variations' }, h('p', null, joinWithBullets(item.variations.map((tier) => `${tier.name || 'Option'}: ${tier.options.length}`))))
      : null;
  }

  const sorted = [...models].sort((left, right) => (right.sold ?? 0) - (left.sold ?? 0)).slice(0, MODELS_SHOWN);
  const hasSales = sorted.some((model) => model.sold > 0);

  return card(
    {
      title: 'Variations',
      subtitle: joinWithBullets([
        ...(item.variations ?? []).map((tier) => `${tier.name || 'Option'}: ${tier.options.length}`),
        `${formatCount(models.length)} combinations`,
      ]),
    },
    dataTable({
      caption: 'Variations',
      columns: [{ label: 'Variation' }, { label: 'Price', numeric: true }, { label: 'Stock', numeric: true }, ...(hasSales ? [{ label: 'Sold', numeric: true }] : [])],
      rows: sorted.map((model) => [
        model.name,
        formatMoney(model.price, currency, { compact: true }),
        formatCount(model.stock),
        ...(hasSales ? [formatCount(model.sold)] : []),
      ]),
    }),
  );
}

function shopCard(shop, context) {
  if (!shop) {
    return null;
  }

  return card(
    { title: 'Shop' },
    h(
      'p',
      { class: 'shop-name' },
      externalLink(shopUrl(context.region.host, shop), shop.name ?? `Shop ${shop.shopId}`),
      shop.isMall ? [' ', badge('Mall', 'mall')] : null,
      shop.isPreferred ? [' ', badge('Preferred')] : null,
    ),
    h('p', { class: 'post-meta' }, joinWithBullets([
      shop.location,
      shop.followers != null ? `${formatCount(shop.followers)} followers` : null,
      shop.rating != null ? `★ ${formatRating(shop.rating)} shop rating` : null,
      shop.responseRate != null ? `${formatPercent(shop.responseRate)} chat replies` : null,
      shop.productCount != null ? `${formatCount(shop.productCount)} products` : null,
    ])),
  );
}

function specificationsCard(item) {
  const rows = [
    item.brand ? ['Brand', item.brand] : null,
    item.categoryPath ? ['Category', item.categoryPath.map((category) => category.name).join(' › ')] : null,
    ...(item.attributes ?? []).map((attribute) => [attribute.name, attribute.value]),
  ].filter(Boolean);

  if (rows.length === 0) {
    return null;
  }

  return card({ title: 'Specifications' }, dataTable({ caption: 'Specifications', columns: [{ label: 'Name' }, { label: 'Value' }], rows }));
}

function historyCards(history, currency) {
  if (history.length < 2) {
    return notice('This product’s price, sales and stock are saved once a day when you open it. Come back on another day to see the trend and daily sales.');
  }

  return [
    dailySalesCard({ id: 'product-daily-sales', points: history }),
    historyLineCard({
      id: 'product-price-history',
      title: 'Price over time',
      points: history,
      read: (point) => point.price,
      format: (value) => formatMoney(value, currency),
      formatChange: (value) => formatSignedMoney(value, currency),
    }),
    historyLineCard({
      id: 'product-sold-history',
      title: 'Total sold over time',
      points: history,
      read: (point) => point.historicalSold,
      format: formatCount,
      formatChange: formatSignedCount,
    }),
    historyLineCard({
      id: 'product-stock-history',
      title: 'Stock over time',
      points: history,
      read: (point) => point.stock,
      format: formatCount,
      formatChange: formatSignedCount,
    }),
  ];
}
