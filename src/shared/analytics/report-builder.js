import { RouteKind } from '../constants.js';
import { analyzeDescription } from './description-report.js';
import { analyzeTitleTerms, buildKeywordReport, listingRows, organicRanking } from './keyword-report.js';
import { buildListingDetailsReport } from './listing-details-report.js';
import { assessListing } from './listing-quality.js';
import { buildMarketReport } from './market-report.js';
import { buildReviewReport } from './review-report.js';
import { buildShopRanking, buildShopReport } from './shop-report.js';
import { percentOf } from './stats.js';
import { contentTokens } from './text-terms.js';

const REFERENCE_TERM_COUNT = 10;

export function buildReport(tabState, now = Date.now()) {
  const { route, listing, items, shops, product, shop } = tabState;
  const rows = listing ? rankRows(listingRows(listing, items)) : items.map(unlistedRow);
  const entries = listing?.entries ?? [];
  const keyword = route.kind === RouteKind.SEARCH && listing ? buildKeywordReport({ listing, items }) : null;
  const reference = referenceReport(tabState.reference);

  return {
    rows: listing ? appendUnlisted(rows, items) : rows,
    market: buildMarketReport({ items, entries, now }),
    listingDetails: route.kind === RouteKind.PRODUCT ? null : buildListingDetailsReport(items),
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
  const keywordTokens = reference?.keywordTokens ?? [];
  const popularTerms = reference?.popularTerms ?? [];
  const description = analyzeDescription(product.description, { title: product.name, keywordTokens, popularTerms });

  return {
    description,
    quality: assessListing(product, { keywordTokens, popularTerms, description }),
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

function unlistedRow(item) {
  return { position: null, ad: false, adKeyword: null, trafficSource: null, organicRank: null, item };
}

function rankRows(rows) {
  const ranks = new Map(organicRanking(rows).map((entry) => [entry.position, entry.rank]));

  return rows.map((row) => ({ ...row, organicRank: row.ad ? null : ranks.get(row.position) ?? null }));
}

function appendUnlisted(rows, items) {
  const listed = new Set(rows.map((row) => row.item.key));
  const unlisted = items.filter((item) => !listed.has(item.key)).map(unlistedRow);

  return [...rows, ...unlisted];
}
