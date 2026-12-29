import { listingAgeDays, monthlyRevenueOf, NEW_LISTING_DAYS } from '../../shared/analytics/market-report.js';
import { h } from '../utils/dom.js';
import { formatCount } from '../utils/format.js';
import { emptyState, moreButton, searchField, selectControl } from './components.js';
import { productRow } from './product-row.js';

export const PRODUCTS_PAGE_SIZE = 30;

export const ProductFilter = Object.freeze({
  ALL: 'all',
  ORGANIC: 'organic',
  ADS: 'ads',
  MALL: 'mall',
  DISCOUNTED: 'discounted',
  FREE_SHIPPING: 'free-shipping',
  NEW: 'new',
  DETAILED: 'detailed',
});

export const ProductSort = Object.freeze({
  POSITION: 'position',
  SALES: 'sales',
  REVENUE: 'revenue',
  TOTAL_SOLD: 'total-sold',
  PRICE_LOW: 'price-low',
  PRICE_HIGH: 'price-high',
  RATING: 'rating',
  REVIEWS: 'reviews',
  NEWEST: 'newest',
});

const FILTER_OPTIONS = Object.freeze([
  { value: ProductFilter.ALL, label: 'All products' },
  { value: ProductFilter.ORGANIC, label: 'Not ads' },
  { value: ProductFilter.ADS, label: 'Ads' },
  { value: ProductFilter.MALL, label: 'Mall' },
  { value: ProductFilter.DISCOUNTED, label: 'Discounted' },
  { value: ProductFilter.FREE_SHIPPING, label: 'Free shipping' },
  { value: ProductFilter.NEW, label: 'Listed in 90 days' },
  { value: ProductFilter.DETAILED, label: 'Details loaded' },
]);

const SORT_OPTIONS = Object.freeze([
  { value: ProductSort.POSITION, label: 'Position' },
  { value: ProductSort.SALES, label: 'Most sold in 30 days' },
  { value: ProductSort.REVENUE, label: 'Most revenue' },
  { value: ProductSort.TOTAL_SOLD, label: 'Most sold all time' },
  { value: ProductSort.PRICE_LOW, label: 'Price: low to high' },
  { value: ProductSort.PRICE_HIGH, label: 'Price: high to low' },
  { value: ProductSort.RATING, label: 'Best rated' },
  { value: ProductSort.REVIEWS, label: 'Most ratings' },
  { value: ProductSort.NEWEST, label: 'Newest listings' },
]);

const descending = (valueOf) => (left, right) => (valueOf(right.item) ?? -Infinity) - (valueOf(left.item) ?? -Infinity);

const SORTERS = Object.freeze({
  [ProductSort.POSITION]: (left, right) => (left.position ?? Infinity) - (right.position ?? Infinity) || (right.item.monthlySold ?? 0) - (left.item.monthlySold ?? 0),
  [ProductSort.SALES]: descending((item) => item.monthlySold),
  [ProductSort.REVENUE]: descending(monthlyRevenueOf),
  [ProductSort.TOTAL_SOLD]: descending((item) => item.historicalSold),
  [ProductSort.PRICE_LOW]: (left, right) => (left.item.price ?? Infinity) - (right.item.price ?? Infinity),
  [ProductSort.PRICE_HIGH]: descending((item) => item.price),
  [ProductSort.RATING]: (left, right) => (right.item.rating ?? 0) - (left.item.rating ?? 0) || (right.item.ratingCount ?? 0) - (left.item.ratingCount ?? 0),
  [ProductSort.REVIEWS]: descending((item) => item.ratingCount),
  [ProductSort.NEWEST]: descending((item) => item.createdAt),
});

export function productsView({ report, query, onQueryChange, context }) {
  if (report.rows.length === 0) {
    return [emptyState({ title: 'No products yet', body: 'Products appear here as Shopee loads them.' })];
  }

  const matching = filterRows(report.rows, query, context).sort(SORTERS[query.sort] ?? SORTERS[ProductSort.POSITION]);
  const visible = matching.slice(0, query.limit);

  return [
    h(
      'div',
      { class: 'toolbar', role: 'search' },
      searchField({
        label: 'Search products',
        placeholder: 'Search name, shop or brand',
        value: query.search,
        focusKey: 'products-search',
        onInput: (search) => onQueryChange({ search, limit: PRODUCTS_PAGE_SIZE }),
      }),
      selectControl({
        label: 'Filter products',
        focusKey: 'products-filter',
        value: query.filter,
        options: FILTER_OPTIONS,
        onChange: (filter) => onQueryChange({ filter, limit: PRODUCTS_PAGE_SIZE }),
      }),
      selectControl({
        label: 'Sort products',
        focusKey: 'products-sort',
        value: query.sort,
        options: SORT_OPTIONS,
        onChange: (sort) => onQueryChange({ sort, limit: PRODUCTS_PAGE_SIZE }),
      }),
    ),
    h('p', { class: 'muted', role: 'status' }, `Showing ${formatCount(visible.length)} of ${formatCount(matching.length)} matching products`),
    visible.length > 0
      ? h('ul', { class: 'post-list card' }, visible.map((row) => productRow(row, { ...context, scope: 'products' })))
      : emptyState({ title: 'No matching products', body: 'Try a different search or filter.' }),
    moreButton({
      shown: visible.length,
      total: matching.length,
      pageSize: PRODUCTS_PAGE_SIZE,
      focusKey: 'products-more',
      onMore: () => onQueryChange({ limit: query.limit + PRODUCTS_PAGE_SIZE }),
    }),
  ];
}

function filterRows(rows, query, context) {
  const needle = query.search.trim().toLowerCase();

  const keep = {
    [ProductFilter.ALL]: () => true,
    [ProductFilter.ORGANIC]: (row) => !row.ad,
    [ProductFilter.ADS]: (row) => row.ad,
    [ProductFilter.MALL]: (row) => row.item.isMall,
    [ProductFilter.DISCOUNTED]: (row) => row.item.discountPercent > 0,
    [ProductFilter.FREE_SHIPPING]: (row) => row.item.freeShipping,
    [ProductFilter.NEW]: (row) => row.item.createdAt != null && listingAgeDays(row.item, context.now) <= NEW_LISTING_DAYS,
    [ProductFilter.DETAILED]: (row) => row.item.detailedAt != null,
  }[query.filter] ?? (() => true);

  return rows.filter((row) => {
    if (!keep(row)) {
      return false;
    }

    if (!needle) {
      return true;
    }

    const shop = context.shopsById.get(row.item.shopId);
    const haystack = [row.item.name, row.item.brand, row.item.shopName, shop?.name, shop?.username].filter(Boolean).join(' ').toLowerCase();

    return haystack.includes(needle);
  });
}
