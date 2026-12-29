import { RouteKind } from '../constants.js';
import { analyzeTitleTerms, buildKeywordReport, listingRows } from './keyword-report.js';
import { assessListing } from './listing-quality.js';
import { buildMarketReport } from './market-report.js';
import { buildReviewReport } from './review-report.js';
import { buildShopRanking, buildShopReport } from './shop-report.js';
import { percentOf } from './stats.js';
import { contentTokens } from './text-terms.js';

const REFERENCE_TERM_COUNT = 10;

export function buildReport(tabState, now = Date.now()) {
  const { route, listing, items, shops, product, shop } = tabState;
  const rows = listing ? listingRows(listing, items) : items.map((item) => ({ position: null, ad: false, item }));
  const entries = listing?.entries ?? [];
  const keyword = route.kind === RouteKind.SEARCH && listing ? buildKeywordReport({ listing, items }) : null;
  const reference = referenceReport(tabState.reference);

  return {
    rows: listing ? appendUnlisted(rows, items) : rows,
    market: buildMarketReport({ items, entries, now }),
    shopRanking: buildShopRanking({ items, shops, entries }),
    keyword,
    titleTerms: keyword?.titleTerms ?? analyzeTitleTerms(items),
    shopReport: route.kind === RouteKind.SHOP && shop ? buildShopReport({ shop, items, now }) : null,
    product: product ? productReport(product, reference) : null,
    reviews: route.kind === RouteKind.PRODUCT ? buildReviewReport({ ratings: tabState.ratings, summary: tabState.ratingSummary, item: product }) : null,
    reference,
  };
}

function productReport(product, reference) {
  return {
    quality: assessListing(product, {
      keywordTokens: reference?.keywordTokens ?? [],
      popularTerms: reference?.popularTerms ?? [],
    }),
    priceContext: reference && product.price != null ? priceContext(product, reference) : null,
  };
}

function referenceReport(reference) {
  if (!reference || reference.items.length === 0) {
    return null;
  }

  const keyword = reference.listing.keyword ?? reference.listing.key;
  const terms = analyzeTitleTerms(reference.items, { keyword });

  return {
    keyword,
    items: reference.items,
    keywordTokens: contentTokens(keyword),
    popularTerms: terms.words.filter((word) => !word.inKeyword).slice(0, REFERENCE_TERM_COUNT).map((word) => word.term),
  };
}

function priceContext(product, reference) {
  const prices = reference.items.map((item) => item.price).filter((price) => price != null);

  if (prices.length === 0) {
    return null;
  }

  const sorted = [...prices].sort((left, right) => left - right);

  return {
    keyword: reference.keyword,
    compared: prices.length,
    median: sorted[Math.floor(sorted.length / 2)],
    cheaperThan: percentOf(prices.filter((price) => price > product.price).length, prices.length),
  };
}

function appendUnlisted(rows, items) {
  const listed = new Set(rows.map((row) => row.item.key));
  const unlisted = items.filter((item) => !listed.has(item.key)).map((item) => ({ position: null, ad: false, item }));

  return [...rows, ...unlisted];
}
