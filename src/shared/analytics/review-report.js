import { mean, percentOf, sum } from './stats.js';
import { contentTokens, countTerms } from './text-terms.js';

const MONTHS_SHOWN = 12;
const VARIATION_LIMIT = 10;
const WORD_LIMIT = 20;
const TAG_LIMIT = 12;
const NEGATIVE_MAX_STARS = 2;

export const StarSource = Object.freeze({
  SHOPEE: 'shopee',
  COLLECTED: 'collected',
});

export function buildReviewReport({ ratings, summary = null, item = null }) {
  const collectedCounts = [1, 2, 3, 4, 5].map((stars) => ratings.filter((rating) => rating.stars === stars).length);
  const shopeeCounts = summary?.counts ?? item?.ratingBreakdown ?? null;
  const negative = ratings.filter((rating) => rating.stars <= NEGATIVE_MAX_STARS);
  const withText = ratings.filter((rating) => rating.text);

  return {
    collected: ratings.length,
    total: summary?.total ?? item?.ratingCount ?? null,
    averageStars: mean(ratings.map((rating) => rating.stars)),
    starCounts: shopeeCounts ?? collectedCounts,
    starSource: shopeeCounts ? StarSource.SHOPEE : StarSource.COLLECTED,
    collectedStarCounts: collectedCounts,
    shares: {
      withText: percentOf(withText.length, ratings.length),
      withMedia: percentOf(ratings.filter((rating) => rating.mediaCount > 0).length, ratings.length),
      withReply: percentOf(ratings.filter((rating) => rating.reply).length, ratings.length),
      negative: percentOf(negative.length, ratings.length),
    },
    monthly: monthlyReport(ratings),
    variations: variationReport(ratings),
    words: wordReport(withText),
    negativeWords: wordReport(negative.filter((rating) => rating.text)),
    tags: tagReport(ratings),
    oldestAt: ratings.reduce((oldest, rating) => (rating.createdAt != null && (oldest === null || rating.createdAt < oldest) ? rating.createdAt : oldest), null),
    newestAt: ratings.reduce((newest, rating) => (rating.createdAt != null && (newest === null || rating.createdAt > newest) ? rating.createdAt : newest), null),
  };
}

function monthlyReport(ratings) {
  const months = new Map();

  for (const rating of ratings) {
    if (rating.createdAt == null) {
      continue;
    }

    const date = new Date(rating.createdAt);
    const start = new Date(date.getFullYear(), date.getMonth(), 1).getTime();
    const month = months.get(start) ?? { start, reviews: 0, stars: [] };

    month.reviews += 1;
    month.stars.push(rating.stars);
    months.set(start, month);
  }

  return [...months.values()]
    .sort((left, right) => left.start - right.start)
    .slice(-MONTHS_SHOWN)
    .map((month) => ({ start: month.start, reviews: month.reviews, averageStars: mean(month.stars) }));
}

function variationReport(ratings) {
  const groups = new Map();

  for (const rating of ratings) {
    if (!rating.variation) {
      continue;
    }

    const group = groups.get(rating.variation) ?? { name: rating.variation, reviews: 0, stars: [] };

    group.reviews += 1;
    group.stars.push(rating.stars);
    groups.set(rating.variation, group);
  }

  const total = sum([...groups.values()].map((group) => group.reviews));

  return [...groups.values()]
    .sort((left, right) => right.reviews - left.reviews)
    .slice(0, VARIATION_LIMIT)
    .map((group) => ({ name: group.name, reviews: group.reviews, share: percentOf(group.reviews, total), averageStars: mean(group.stars) }));
}

function wordReport(ratings) {
  return countTerms(ratings, { extract: (rating) => contentTokens(rating.text), weightOf: () => 1, limit: WORD_LIMIT })
    .map((entry) => ({ term: entry.term, reviews: entry.documents, averageStars: mean(entry.members.map((rating) => rating.stars)) }));
}

function tagReport(ratings) {
  const counts = new Map();

  for (const rating of ratings) {
    for (const tag of rating.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return [...counts]
    .map(([tag, reviews]) => ({ tag, reviews }))
    .sort((left, right) => right.reviews - left.reviews)
    .slice(0, TAG_LIMIT);
}
