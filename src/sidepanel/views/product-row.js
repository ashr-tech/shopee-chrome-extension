import { analyzeDescription } from '../../shared/analytics/description-report.js';
import { assessListing } from '../../shared/analytics/listing-quality.js';
import { dailySalesSinceListing, listingAgeDays, monthlyRevenueOf } from '../../shared/analytics/market-report.js';
import { imageUrl, productUrl, shopUrl } from '../../shared/shopee/urls.js';
import { h, replaceContent } from '../utils/dom.js';
import { formatAge, formatAverage, formatCount, formatDate, formatMoney, formatMoneyRange, formatPercent, formatRating, pluralize } from '../utils/format.js';
import { badge, externalLink, joinWithBullets } from './components.js';

const expandedRows = new Set();

export function productRow(row, { region, shopsById, categories, scope, now = Date.now() }) {
  const { item } = row;
  const rowKey = `${scope}-${item.key}-${row.position ?? 'x'}`;
  const detailsId = `product-details-${rowKey}`;
  const details = h('div', { class: 'post-details', id: detailsId });
  const shop = shopsById.get(item.shopId) ?? null;
  const currency = item.currency ?? region.currency;
  const revenue = monthlyRevenueOf(item);

  const toggle = h('button', {
    type: 'button',
    class: 'link-button',
    'aria-controls': detailsId,
    dataset: { focusKey: `product-toggle-${rowKey}` },
  });

  const showDetails = () => {
    const expanded = expandedRows.has(rowKey);

    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.textContent = expanded ? 'Hide details' : 'Details';
    details.hidden = !expanded;
    replaceContent(details, expanded ? productDetails({ item, shop, region, categories, currency, now }) : null);
  };

  toggle.addEventListener('click', () => {
    if (expandedRows.has(rowKey)) {
      expandedRows.delete(rowKey);
    } else {
      expandedRows.add(rowKey);
    }

    showDetails();
  });

  showDetails();

  const meta = [
    row.position != null ? h('span', { class: 'rank', 'aria-label': `Position ${row.position + 1}` }, row.position + 1) : null,
    row.ad ? badge('Ad', 'ad') : null,
    row.adKeyword ? `bids on “${row.adKeyword}”` : null,
    item.isMall ? badge('Mall', 'mall') : null,
    item.isPreferred ? badge('Preferred') : null,
    shop?.name ?? item.shopName,
    item.location,
  ];

  return h(
    'li',
    { class: 'product-row' },
    productThumbnail(region, item),
    h(
      'div',
      { class: 'product-body' },
      h('p', { class: 'product-name', title: item.name }, item.name),
      h('p', { class: 'product-meta' }, joinWithBullets(meta)),
      h(
        'div',
        { class: 'post-metrics' },
        h('strong', null, formatMoneyRange(item.priceMin ?? item.price, item.priceMax, currency, { compact: true })),
        metric(item.monthlySold, 'sold / 30 days'),
        revenue != null ? h('span', null, `${formatMoney(revenue, currency, { compact: true })} / 30 days`) : null,
        item.rating != null ? h('span', { title: 'rating' }, `★ ${formatRating(item.rating)} (${formatCount(item.ratingCount)})`) : null,
        h('span', { class: 'post-actions' }, toggle, externalLink(productUrl(region.host, item), 'Open')),
      ),
      details,
    ),
  );
}

function productThumbnail(region, item) {
  const source = imageUrl(region, item.image);

  if (!source) {
    return h('span', { class: 'product-thumb is-empty', 'aria-hidden': 'true' });
  }

  return h('img', {
    class: 'product-thumb',
    src: source,
    alt: '',
    loading: 'lazy',
    referrerpolicy: 'no-referrer',
    onError: (event) => event.target.classList.add('is-empty'),
  });
}

function productDetails({ item, shop, region, categories, currency, now }) {
  const ageDays = listingAgeDays(item, now);
  const dailySales = dailySalesSinceListing(item, now);
  const category = item.categoryPath?.map((entry) => entry.name).join(' › ') ?? categories.get(item.categoryId) ?? null;
  const revenue = monthlyRevenueOf(item);

  const salesParts = [
    item.monthlySold != null ? `${formatCount(item.monthlySold)} sold in the last 30 days` : null,
    item.historicalSold != null ? `${formatCount(item.historicalSold)} sold in total` : null,
    revenue != null ? `≈ ${formatMoney(revenue, currency)} in 30 days` : null,
  ].filter(Boolean);

  return [
    detailSection('Price', h('p', null, joinWithBullets([
      formatMoneyRange(item.priceMin ?? item.price, item.priceMax, currency),
      item.priceBeforeDiscount != null ? `was ${formatMoney(item.priceBeforeDiscount, currency)}` : null,
      item.discountPercent > 0 ? `${formatPercent(item.discountPercent)} off` : null,
      item.freeShipping ? 'Free shipping' : null,
    ]))),
    detailSection('Sales', h('p', null, salesParts.length > 0 ? joinWithBullets(salesParts) : 'Not shown by Shopee')),
    ageDays != null
      ? detailSection('Listed', h('p', null, joinWithBullets([
        `${formatDate(item.createdAt)} (${formatAge(ageDays)} ago)`,
        dailySales != null ? `${formatAverage(dailySales)} sold a day on average since then` : null,
      ])))
      : null,
    detailSection('Engagement', h('p', null, joinWithBullets([
      item.ratingCount != null ? `${formatCount(item.ratingCount)} ratings` : null,
      item.likes != null ? `${formatCount(item.likes)} likes` : null,
      item.stock != null ? `${formatCount(item.stock)} in stock` : null,
    ]))),
    item.brand || category ? detailSection('Product', h('p', null, joinWithBullets([item.brand ? `Brand: ${item.brand}` : null, category]))) : null,
    item.detailedAt != null ? detailSection('Listing', h('p', null, joinWithBullets(listingParts(item)))) : null,
    detailSection('Shop', h('p', null, joinWithBullets([
      externalLink(shopUrl(region.host, shop ?? { shopId: item.shopId }), shop?.name ?? item.shopName ?? 'Open shop'),
      shop?.followers != null ? `${formatCount(shop.followers)} followers` : null,
      shop?.rating != null ? `★ ${formatRating(shop.rating)}` : null,
    ]))),
  ];
}

function listingParts(item) {
  const description = analyzeDescription(item.description, { title: item.name });
  const { score } = assessListing(item, { description });

  return [
    score != null ? `Quality ${score} of 100` : null,
    item.models?.length > 0 ? pluralize(item.models.length, 'variation') : null,
    item.attributes?.length > 0 ? pluralize(item.attributes.length, 'specification') : null,
    item.imageCount != null ? pluralize(item.imageCount, 'photo') : null,
    item.hasVideo ? 'Video' : 'No video',
    description ? `${formatCount(description.characters)}-character description • ${pluralize(description.hashtags.length, 'hashtag')}` : 'No description',
  ];
}

function detailSection(title, ...content) {
  return h('div', { class: 'detail-section' }, h('h4', { class: 'detail-title' }, title), content);
}

function metric(value, noun) {
  if (value == null) {
    return null;
  }

  return h('span', null, h('strong', null, formatCount(value)), ` ${noun}`);
}
