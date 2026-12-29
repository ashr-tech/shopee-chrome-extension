import { barList } from '../charts/bar-list.js';
import { chartCard, responsiveChart } from '../charts/chart-card.js';
import { drawColumnChart } from '../charts/column-chart.js';
import { dataTable } from '../charts/data-table.js';
import { h } from '../utils/dom.js';
import { formatAverage, formatCount, formatMoney, formatPercent } from '../utils/format.js';
import { AGE_BUCKET_LABELS, RATING_BUCKET_LABELS, SCORE_BAND_LABELS, SEGMENT_LABELS } from '../utils/labels.js';
import { card, statGrid, statTile } from './components.js';
import { productRow } from './product-row.js';

const CHART_HEIGHT = 168;

export function highlightsCard({ highlights, context }) {
  const currency = context.region.currency;

  const entries = [
    highlights.bestSeller && { title: 'Best seller', note: `${formatCount(highlights.bestSeller.monthlySold)} sold in the last 30 days`, item: highlights.bestSeller },
    highlights.topRevenue && highlights.topRevenue !== highlights.bestSeller && {
      title: 'Most revenue',
      note: `≈ ${formatMoney(highlights.topRevenue.monthlySold * highlights.topRevenue.price, currency, { compact: true })} in the last 30 days`,
      item: highlights.topRevenue,
    },
    highlights.rising && { title: 'Rising new product', note: 'The best seller among products listed in the last 90 days', item: highlights.rising },
    highlights.mostReviewed && { title: 'Most reviewed', note: `${formatCount(highlights.mostReviewed.ratingCount)} ratings`, item: highlights.mostReviewed },
  ].filter(Boolean);

  if (entries.length === 0) {
    return null;
  }

  return card(
    { title: 'Standout products', subtitle: 'Picked from the products collected here' },
    entries.map((entry) => h(
      'div',
      { class: 'highlight' },
      h('p', { class: 'highlight-title' }, entry.title),
      h('p', { class: 'highlight-note' }, entry.note),
      h('ul', { class: 'post-list' }, productRow({ position: null, ad: false, item: entry.item }, { ...context, scope: `highlight-${entry.title}` })),
    )),
  );
}

export function priceBandsCard({ priceBands, currency, id = 'price-bands' }) {
  const { bands, sweetSpotIndex } = priceBands;

  if (bands.length < 2) {
    return null;
  }

  const label = (band) => bandLabel(band, currency);
  const sweetSpot = sweetSpotIndex != null ? bands[sweetSpotIndex] : null;

  return chartCard({
    id,
    title: 'Sales by price',
    subtitle: sweetSpot
      ? `Units sold in 30 days in each price band • ${label(sweetSpot)} sells the most per product`
      : 'Units sold in 30 days in each price band',
    renderChart: () => responsiveChart(CHART_HEIGHT, (width) => drawColumnChart(width, {
      height: CHART_HEIGHT,
      integer: true,
      ariaLabel: 'Units sold by price band',
      points: bands.map((band) => ({
        value: band.monthlySold,
        axisLabel: formatMoney(band.min, currency, { compact: true }),
        tooltip: {
          value: `${formatCount(band.monthlySold)} sold`,
          label: label(band),
          details: [
            `${formatCount(band.products)} products`,
            `${formatAverage(band.salesPerProduct)} sold per product`,
            `≈ ${formatMoney(band.revenue, currency, { compact: true })} in 30 days`,
          ],
        },
      })),
    })),
    renderTable: () => dataTable({
      caption: 'Sales by price band',
      columns: [{ label: 'Price' }, { label: 'Products', numeric: true }, { label: 'Sold', numeric: true }, { label: 'Per product', numeric: true }],
      rows: bands.map((band) => [label(band), formatCount(band.products), formatCount(band.monthlySold), formatAverage(band.salesPerProduct)]),
    }),
  });
}

export function segmentsCard(segments) {
  if (segments.length === 0) {
    return null;
  }

  const items = segments.flatMap((segment) => {
    const [insideLabel, outsideLabel] = SEGMENT_LABELS[segment.key];

    return [
      segmentItem(insideLabel, segment.inside),
      segmentItem(outsideLabel, segment.outside),
    ];
  });

  return chartCard({
    id: 'segments',
    title: 'What sells',
    subtitle: 'Average units sold in 30 days per product, compared in pairs',
    renderChart: () => barList({ ariaLabel: 'Average units sold per product by feature', items }),
    renderTable: () => dataTable({
      caption: 'Average units sold per product by feature',
      columns: [{ label: 'Group' }, { label: 'Products', numeric: true }, { label: 'Sold per product', numeric: true }],
      rows: items.map((item) => [item.label, formatCount(item.products), item.valueText]),
    }),
  });
}

export function listingDetailsCards(listingDetails) {
  if (!listingDetails) {
    return null;
  }

  const bands = listingDetails.scoreBands.filter((band) => band.products > 0);

  return [
    card(
      { title: 'Listing details', subtitle: `From the ${formatCount(listingDetails.count)} products whose details are loaded` },
      statGrid(
        statTile({ value: formatAverage(listingDetails.averageScore), label: 'Average quality score', note: 'Out of 100' }),
        statTile({ value: formatAverage(listingDetails.averagePhotos), label: 'Photos per product' }),
        statTile({ value: formatAverage(listingDetails.averageVariations), label: 'Variations per product' }),
        statTile({ value: formatCount(listingDetails.averageDescriptionLength), label: 'Description length', note: 'Average characters' }),
        statTile({ value: formatPercent(listingDetails.videoShare), label: 'With a video' }),
        statTile({ value: formatPercent(listingDetails.hashtagShare), label: 'With hashtags' }),
        listingDetails.contactShare > 0 ? statTile({ value: formatPercent(listingDetails.contactShare), label: 'With contact details' }) : null,
      ),
    ),
    bands.length >= 2
      ? chartCard({
        id: 'score-bands',
        title: 'Do better listings sell more?',
        subtitle: 'Average units sold in 30 days per product, by listing quality score',
        renderChart: () => barList({
          ariaLabel: 'Average units sold by listing quality score',
          items: bands.map((band) => ({
            label: SCORE_BAND_LABELS[band.key],
            value: band.averageMonthlySold ?? 0,
            valueText: formatAverage(band.averageMonthlySold),
            tooltip: { value: `${formatAverage(band.averageMonthlySold)} sold per product`, label: SCORE_BAND_LABELS[band.key], details: [`${formatCount(band.products)} products`] },
          })),
        }),
        renderTable: () => dataTable({
          caption: 'Average units sold by listing quality score',
          columns: [{ label: 'Score' }, { label: 'Products', numeric: true }, { label: 'Sold per product', numeric: true }],
          rows: bands.map((band) => [SCORE_BAND_LABELS[band.key], formatCount(band.products), formatAverage(band.averageMonthlySold)]),
        }),
      })
      : null,
  ];
}

export function ageCard(ageBuckets) {
  const rows = ageBuckets.filter((bucket) => bucket.products > 0);

  if (rows.length < 2) {
    return null;
  }

  return chartCard({
    id: 'listing-age',
    title: 'Listing age',
    subtitle: 'Average units sold in 30 days per product, by how long it has been listed',
    renderChart: () => barList({
      ariaLabel: 'Average units sold by listing age',
      items: rows.map((bucket) => ({
        label: AGE_BUCKET_LABELS[bucket.key],
        value: bucket.averageMonthlySold ?? 0,
        valueText: formatAverage(bucket.averageMonthlySold),
        tooltip: { value: `${formatAverage(bucket.averageMonthlySold)} sold per product`, label: AGE_BUCKET_LABELS[bucket.key], details: [`${formatCount(bucket.products)} products`] },
      })),
    }),
    renderTable: () => dataTable({
      caption: 'Products by listing age',
      columns: [{ label: 'Listed' }, { label: 'Products', numeric: true }, { label: 'Sold per product', numeric: true }],
      rows: rows.map((bucket) => [AGE_BUCKET_LABELS[bucket.key], formatCount(bucket.products), formatAverage(bucket.averageMonthlySold)]),
    }),
  });
}

export function ratingCard(ratingBuckets) {
  const rows = ratingBuckets.filter((bucket) => bucket.products > 0);

  if (rows.length < 2) {
    return null;
  }

  return chartCard({
    id: 'rating-mix',
    title: 'Ratings',
    subtitle: 'Products by average rating',
    renderChart: () => barList({
      ariaLabel: 'Products by rating',
      items: rows.map((bucket) => ({
        label: RATING_BUCKET_LABELS[bucket.key],
        value: bucket.products,
        valueText: formatCount(bucket.products),
        tooltip: { value: `${formatCount(bucket.products)} products`, label: RATING_BUCKET_LABELS[bucket.key], details: [`${formatCount(bucket.monthlySold)} sold in 30 days`] },
      })),
    }),
    renderTable: () => dataTable({
      caption: 'Products by rating',
      columns: [{ label: 'Rating' }, { label: 'Products', numeric: true }, { label: 'Sold', numeric: true }],
      rows: rows.map((bucket) => [RATING_BUCKET_LABELS[bucket.key], formatCount(bucket.products), formatCount(bucket.monthlySold)]),
    }),
  });
}

export function groupCard({ id, title, subtitle, groups, nameOf = (group) => group.name }) {
  if (groups.length < 2) {
    return null;
  }

  return chartCard({
    id,
    title,
    subtitle,
    renderChart: () => barList({
      ariaLabel: title,
      items: groups.map((group) => ({
        label: nameOf(group),
        value: group.monthlySold > 0 ? group.monthlySold : group.products,
        valueText: group.monthlySold > 0 ? `${formatCount(group.monthlySold)} sold` : `${formatCount(group.products)} products`,
        tooltip: {
          value: `${formatCount(group.monthlySold)} sold`,
          label: nameOf(group),
          details: [`${formatCount(group.products)} products (${formatPercent(group.share)})`, `${formatPercent(group.salesShare)} of units sold`],
        },
      })),
    }),
    renderTable: () => dataTable({
      caption: title,
      columns: [{ label: 'Name' }, { label: 'Products', numeric: true }, { label: 'Sold', numeric: true }, { label: 'Share', numeric: true }],
      rows: groups.map((group) => [nameOf(group), formatCount(group.products), formatCount(group.monthlySold), formatPercent(group.salesShare)]),
    }),
  });
}

export function topProductsCard({ products, currency, id = 'top-products', title = 'Top products by units sold' }) {
  if (products.length === 0) {
    return null;
  }

  return chartCard({
    id,
    title,
    subtitle: 'Units sold in the last 30 days',
    renderChart: () => barList({
      ariaLabel: title,
      items: products.map((item) => ({
        label: item.name,
        value: item.monthlySold,
        valueText: formatCount(item.monthlySold),
        tooltip: {
          value: `${formatCount(item.monthlySold)} sold`,
          label: item.name,
          details: [formatMoney(item.price, item.currency ?? currency), item.shopName].filter(Boolean),
        },
      })),
    }),
    renderTable: () => dataTable({
      caption: title,
      columns: [{ label: 'Product' }, { label: 'Price', numeric: true }, { label: 'Sold', numeric: true }],
      rows: products.map((item) => [item.name, formatMoney(item.price, item.currency ?? currency, { compact: true }), formatCount(item.monthlySold)]),
    }),
  });
}

function bandLabel(band, currency) {
  const min = formatMoney(band.min, currency, { compact: true });
  const max = formatMoney(band.max, currency, { compact: true });

  if (band.openStart) {
    return `Under ${max}`;
  }

  if (band.openEnd) {
    return `${min} and up`;
  }

  return `${min} – ${max}`;
}

function segmentItem(label, group) {
  return {
    label,
    products: group.products,
    value: group.averageMonthlySold ?? 0,
    valueText: formatAverage(group.averageMonthlySold),
    tooltip: { value: `${formatAverage(group.averageMonthlySold)} sold per product`, label, details: [`${formatCount(group.products)} products`] },
  };
}
