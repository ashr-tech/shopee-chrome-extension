import { monthlyRevenueOf } from './market-report.js';
import { clamp, mean, median, percentOf, sum } from './stats.js';
import { contentTokens, countTerms, phrasesOf } from './text-terms.js';

export const DifficultyLevel = Object.freeze({
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard',
  VERY_HARD: 'very-hard',
});

export const OpportunityLevel = Object.freeze({
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
});

export const DifficultyFactor = Object.freeze({
  REVIEWS: 'reviews',
  SALES: 'sales',
  MALL: 'mall',
  RATING: 'rating',
  ADS: 'ads',
});

const FIRST_PAGE_SIZE = 60;
const TOP_ORGANIC_COUNT = 20;
const MIN_RESULTS_FOR_SCORE = 5;
const REVIEWS_CEILING = 10_000;
const SALES_CEILING = 5_000;
const DEMAND_CEILING = 200_000;
const RATING_FLOOR = 4;
const RATING_SPAN = 0.9;
const ADS_CEILING_PERCENT = 30;
const MAX_RANK_MATCHES = 30;
const WORD_LIMIT = 30;
const PHRASE_LIMIT = 20;
const AD_KEYWORD_LIMIT = 20;

const DIFFICULTY_WEIGHTS = Object.freeze({
  [DifficultyFactor.REVIEWS]: 0.35,
  [DifficultyFactor.SALES]: 0.25,
  [DifficultyFactor.MALL]: 0.15,
  [DifficultyFactor.RATING]: 0.15,
  [DifficultyFactor.ADS]: 0.1,
});

export function listingRows(listing, items) {
  const itemsByKey = new Map(items.map((item) => [item.key, item]));

  return listing.entries
    .map((entry) => ({
      position: entry.position,
      ad: entry.ad,
      adKeyword: entry.adKeyword ?? null,
      trafficSource: entry.trafficSource ?? null,
      item: itemsByKey.get(entry.itemKey),
    }))
    .filter((row) => row.item);
}

function uniqueItems(rows) {
  const seen = new Set();

  return rows.flatMap((row) => {
    if (seen.has(row.item.key)) {
      return [];
    }

    seen.add(row.item.key);

    return [row.item];
  });
}

export function organicRanking(rows) {
  let rank = 0;

  return rows.flatMap((row) => {
    if (row.ad) {
      return [];
    }

    rank += 1;

    return [{ rank, position: row.position, itemKey: row.item.key, shopId: row.item.shopId }];
  });
}

export function buildKeywordMetrics({ listing, items }) {
  const rows = listingRows(listing, items);
  const firstPageRows = rows.filter((row) => row.position < FIRST_PAGE_SIZE);
  const firstPageItems = uniqueItems(firstPageRows);
  const topOrganic = uniqueItems(rows.filter((row) => !row.ad)).slice(0, TOP_ORGANIC_COUNT);
  const prices = firstPageItems.map((item) => item.price);
  const difficulty = scoreDifficulty(topOrganic, firstPageRows);
  const demand = sum(firstPageItems.map((item) => item.monthlySold));

  return {
    keyword: listing.keyword ?? listing.key,
    totalCount: listing.totalCount,
    firstPage: {
      products: firstPageItems.length,
      slots: firstPageRows.length,
      ads: firstPageRows.filter((row) => row.ad).length,
      monthlySold: demand,
      revenue: sum(firstPageItems.map(monthlyRevenueOf)),
      averagePrice: mean(prices),
      medianPrice: median(prices),
    },
    difficulty,
    opportunity: scoreOpportunity(demand, difficulty.score),
    topOrganic,
    rows,
  };
}

export function buildKeywordReport({ listing, items }) {
  const metrics = buildKeywordMetrics({ listing, items });
  const positions = firstPositions(metrics.rows);

  return {
    ...metrics,
    titleTerms: analyzeTitleTerms(uniqueItems(metrics.rows), { keyword: metrics.keyword, positionOf: (item) => positions.get(item.key) ?? null }),
    adKeywords: adKeywordReport(metrics.rows),
  };
}

export function adKeywordReport(rows) {
  const keywords = new Map();

  for (const row of rows) {
    if (!row.ad || !row.adKeyword) {
      continue;
    }

    const key = row.adKeyword.toLowerCase();
    const entry = keywords.get(key) ?? { keyword: row.adKeyword, ads: 0, shops: new Set(), bestPosition: row.position + 1 };

    entry.ads += 1;
    entry.shops.add(row.item.shopId);
    entry.bestPosition = Math.min(entry.bestPosition, row.position + 1);
    keywords.set(key, entry);
  }

  return [...keywords.values()]
    .map((entry) => ({ keyword: entry.keyword, ads: entry.ads, shops: entry.shops.size, bestPosition: entry.bestPosition }))
    .sort((left, right) => right.ads - left.ads || left.bestPosition - right.bestPosition)
    .slice(0, AD_KEYWORD_LIMIT);
}

export function analyzeTitleTerms(items, { keyword = null, positionOf = null } = {}) {
  const keywordTokens = new Set(contentTokens(keyword ?? ''));
  const totalSold = sum(items.map((item) => item.monthlySold));

  const describe = (entry) => ({
    term: entry.term,
    products: entry.documents,
    share: percentOf(entry.documents, items.length),
    monthlySold: entry.weight,
    salesShare: percentOf(entry.weight, totalSold),
    averagePosition: positionOf ? mean(entry.members.map(positionOf)) : null,
    inKeyword: entry.term.split(' ').every((token) => keywordTokens.has(token)),
  });

  const options = (extract, limit) => ({ extract, weightOf: (item) => item.monthlySold ?? 0, limit });

  return {
    productCount: items.length,
    keywordTokens: [...keywordTokens],
    words: countTerms(items, options((item) => contentTokens(item.name), WORD_LIMIT)).map(describe),
    phrases: countTerms(items, options((item) => phrasesOf(item.name), PHRASE_LIMIT)).map(describe),
  };
}

export function findRanks({ rows, shops, query }) {
  const needle = String(query ?? '').trim().toLowerCase();

  if (!needle) {
    return [];
  }

  const shopsById = new Map(shops.map((shop) => [shop.shopId, shop]));
  const ranks = new Map(organicRanking(rows).map((entry) => [entry.position, entry.rank]));

  return rows
    .filter((row) => {
      const shop = shopsById.get(row.item.shopId);
      const haystack = [row.item.name, row.item.shopName, shop?.name, shop?.username].filter(Boolean).join(' ').toLowerCase();

      return haystack.includes(needle);
    })
    .slice(0, MAX_RANK_MATCHES)
    .map((row) => ({
      position: row.position,
      page: Math.floor(row.position / FIRST_PAGE_SIZE) + 1,
      slot: (row.position % FIRST_PAGE_SIZE) + 1,
      ad: row.ad,
      organicRank: ranks.get(row.position) ?? null,
      item: row.item,
    }));
}

function scoreDifficulty(topOrganic, firstPageRows) {
  if (topOrganic.length < MIN_RESULTS_FOR_SCORE) {
    return { score: null, level: null, factors: [] };
  }

  const reviews = median(topOrganic.map((item) => item.ratingCount));
  const sales = median(topOrganic.map((item) => item.monthlySold));
  const mallShare = percentOf(topOrganic.filter((item) => item.isMall).length, topOrganic.length);
  const rating = mean(topOrganic.filter((item) => item.ratingCount > 0).map((item) => item.rating));
  const adShare = percentOf(firstPageRows.filter((row) => row.ad).length, firstPageRows.length);

  const factors = [
    { key: DifficultyFactor.REVIEWS, value: reviews, strength: logScale(reviews, REVIEWS_CEILING) },
    { key: DifficultyFactor.SALES, value: sales, strength: logScale(sales, SALES_CEILING) },
    { key: DifficultyFactor.MALL, value: mallShare, strength: (mallShare ?? 0) / 100 },
    { key: DifficultyFactor.RATING, value: rating, strength: rating == null ? 0 : clamp((rating - RATING_FLOOR) / RATING_SPAN, 0, 1) },
    { key: DifficultyFactor.ADS, value: adShare, strength: clamp((adShare ?? 0) / ADS_CEILING_PERCENT, 0, 1) },
  ].map((factor) => ({ ...factor, weight: DIFFICULTY_WEIGHTS[factor.key] }));

  const score = Math.round(100 * factors.reduce((total, factor) => total + factor.weight * factor.strength, 0));

  return { score, level: difficultyLevel(score), factors };
}

function scoreOpportunity(demand, difficultyScore) {
  if (difficultyScore == null) {
    return { score: null, level: null };
  }

  const score = Math.round(100 * (0.6 * logScale(demand, DEMAND_CEILING) + 0.4 * (1 - difficultyScore / 100)));
  const level = score < 35 ? OpportunityLevel.LOW : score < 60 ? OpportunityLevel.MEDIUM : OpportunityLevel.HIGH;

  return { score, level };
}

function difficultyLevel(score) {
  if (score < 30) {
    return DifficultyLevel.EASY;
  }

  if (score < 50) {
    return DifficultyLevel.MEDIUM;
  }

  return score < 70 ? DifficultyLevel.HARD : DifficultyLevel.VERY_HARD;
}

function logScale(value, ceiling) {
  return value == null ? 0 : clamp(Math.log10(value + 1) / Math.log10(ceiling + 1), 0, 1);
}

function firstPositions(rows) {
  const positions = new Map();

  for (const row of rows) {
    if (!row.ad && !positions.has(row.item.key)) {
      positions.set(row.item.key, row.position + 1);
    }
  }

  return positions;
}
