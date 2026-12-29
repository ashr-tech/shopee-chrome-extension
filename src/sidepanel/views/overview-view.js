import { formatAverage, formatCount, formatMoney, formatPercent, formatRating, pluralize } from '../utils/format.js';
import { emptyState, hero, notice, statGrid, statTile } from './components.js';
import { ageCard, groupCard, highlightsCard, listingDetailsCards, priceBandsCard, ratingCard, segmentsCard, topProductsCard } from './market-cards.js';

const ESTIMATE_NOTE = 'Sales and revenue are estimates: units Shopee reports as sold in the last 30 days × today’s price. Only the products collected here are counted.';
const CONCENTRATED_HHI = 2500;
const MODERATE_HHI = 1500;

export function overviewView({ report, totalCount, context }) {
  const market = report.market;
  const currency = context.region.currency;

  if (market.productCount === 0) {
    return [emptyState({ title: 'No products yet', body: 'Products appear here as Shopee loads them. Scroll the page, or use Load more pages.' })];
  }

  return [
    hero({
      value: formatMoney(market.totals.revenue, currency, { compact: true }),
      label: 'Estimated sales in the last 30 days',
      note: `From ${pluralize(market.measured.sales, 'product')} with sales figures • ${formatCount(market.totals.monthlySold)} units`,
    }),
    statGrid(
      statTile({ value: formatCount(market.productCount), label: 'Products', note: totalCount ? `Of ${formatCount(totalCount)} results on Shopee` : null }),
      statTile({ value: formatCount(market.totals.monthlySold), label: 'Sold in 30 days', note: `${formatAverage(market.averageMonthlySold)} per product` }),
      statTile({
        value: formatMoney(market.prices.median, currency, { compact: true }),
        label: 'Median price',
        note: market.prices.p25 != null ? `Middle half ${formatMoney(market.prices.p25, currency, { compact: true })} – ${formatMoney(market.prices.p75, currency, { compact: true })}` : null,
      }),
      statTile({ value: formatMoney(market.prices.average, currency, { compact: true }), label: 'Average price' }),
      statTile({ value: formatRating(market.averageRating), label: 'Average rating', note: `${formatCount(market.totals.ratings)} ratings` }),
      statTile({ value: formatCount(market.totals.historicalSold), label: 'Sold all time' }),
      statTile({ value: formatPercent(market.shares.mall), label: 'Mall products' }),
      market.shares.ads != null ? statTile({ value: formatPercent(market.shares.ads), label: 'Ad slots' }) : null,
      statTile({
        value: formatPercent(market.shares.discounted),
        label: 'Discounted',
        note: market.averageDiscount != null ? `${formatPercent(market.averageDiscount)} off on average` : null,
      }),
      statTile({ value: formatPercent(market.shares.freeShipping), label: 'Free shipping' }),
      statTile({ value: formatPercent(market.shares.newListings), label: 'Listed in the last 90 days' }),
      statTile({
        value: formatPercent(market.concentration.top10Share),
        label: 'Sold by the top 10 products',
        note: concentrationNote(market.concentration),
      }),
    ),
    highlightsCard({ highlights: market.highlights, context }),
    priceBandsCard({ priceBands: market.priceBands, currency }),
    segmentsCard(market.segments),
    listingDetailsCards(report.listingDetails),
    topProductsCard({ products: market.topProducts, currency }),
    ageCard(market.ageBuckets),
    ratingCard(market.ratingBuckets),
    groupCard({ id: 'locations', title: 'Ships from', subtitle: 'Where the shops are, by units sold', groups: market.locations }),
    groupCard({ id: 'brands', title: 'Brands', subtitle: 'Brands set on the products, by units sold', groups: market.brands }),
    notice(ESTIMATE_NOTE),
  ];
}

function concentrationNote(concentration) {
  if (concentration.hhi == null) {
    return null;
  }

  if (concentration.hhi >= CONCENTRATED_HHI) {
    return 'A few shops take most sales';
  }

  return concentration.hhi >= MODERATE_HHI ? 'Sales lean toward some shops' : 'Sales are spread across many shops';
}
