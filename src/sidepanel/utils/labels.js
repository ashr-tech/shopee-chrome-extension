import { DifficultyFactor, DifficultyLevel, OpportunityLevel } from '../../shared/analytics/keyword-report.js';
import { CheckKey } from '../../shared/analytics/listing-quality.js';
import { ScoreBand } from '../../shared/analytics/listing-details-report.js';
import { AgeBucket, RatingBucket, SegmentKey } from '../../shared/analytics/market-report.js';
import { DetailRunStopReason, ExploreStopReason, ListingSort, PageWalkStopReason, RouteKind, TrackedKind } from '../../shared/constants.js';
import { formatCount, formatPercent, formatRating, pluralize } from './format.js';

export const ROUTE_KIND_LABELS = Object.freeze({
  [RouteKind.SEARCH]: 'Search',
  [RouteKind.CATEGORY]: 'Category',
  [RouteKind.SHOP]: 'Shop',
  [RouteKind.PRODUCT]: 'Product',
  [RouteKind.OTHER]: 'Shopee',
});

export const TRACKED_KIND_LABELS = Object.freeze({
  [TrackedKind.PRODUCT]: 'Product',
  [TrackedKind.SHOP]: 'Shop',
  [TrackedKind.KEYWORD]: 'Keyword',
});

const SORT_LABELS = Object.freeze({
  [ListingSort.RELEVANCE]: 'Sorted by relevance',
  [ListingSort.LATEST]: 'Sorted by latest',
  [ListingSort.SALES]: 'Sorted by top sales',
  [ListingSort.PRICE]: 'Sorted by price',
});

export const AGE_BUCKET_LABELS = Object.freeze({
  [AgeBucket.MONTH]: 'Under 1 month',
  [AgeBucket.QUARTER]: '1–3 months',
  [AgeBucket.HALF_YEAR]: '3–6 months',
  [AgeBucket.YEAR]: '6–12 months',
  [AgeBucket.TWO_YEARS]: '1–2 years',
  [AgeBucket.OLDER]: 'Over 2 years',
});

export const RATING_BUCKET_LABELS = Object.freeze({
  [RatingBucket.TOP]: '4.8 and up',
  [RatingBucket.GREAT]: '4.5–4.7',
  [RatingBucket.GOOD]: '4.0–4.4',
  [RatingBucket.LOW]: 'Below 4.0',
  [RatingBucket.UNRATED]: 'No ratings',
});

export const SCORE_BAND_LABELS = Object.freeze({
  [ScoreBand.STRONG]: 'Score 80 and up',
  [ScoreBand.FAIR]: 'Score 60–79',
  [ScoreBand.WEAK]: 'Score below 60',
});

export const SEGMENT_LABELS = Object.freeze({
  [SegmentKey.MALL]: ['Mall shops', 'Other shops'],
  [SegmentKey.PREFERRED]: ['Preferred sellers', 'Not preferred'],
  [SegmentKey.DISCOUNT]: ['Discounted', 'Full price'],
  [SegmentKey.FREE_SHIPPING]: ['Free shipping', 'No free shipping'],
  [SegmentKey.VIDEO]: ['With video', 'Without video'],
});

export const DIFFICULTY_LABELS = Object.freeze({
  [DifficultyLevel.EASY]: 'Easy',
  [DifficultyLevel.MEDIUM]: 'Medium',
  [DifficultyLevel.HARD]: 'Hard',
  [DifficultyLevel.VERY_HARD]: 'Very hard',
});

export const OPPORTUNITY_LABELS = Object.freeze({
  [OpportunityLevel.LOW]: 'Low',
  [OpportunityLevel.MEDIUM]: 'Medium',
  [OpportunityLevel.HIGH]: 'High',
});

export const DIFFICULTY_FACTOR_LABELS = Object.freeze({
  [DifficultyFactor.REVIEWS]: { label: 'Ratings per top product', describe: (value) => `${formatCount(value)} median` },
  [DifficultyFactor.SALES]: { label: 'Monthly sales per top product', describe: (value) => `${formatCount(value)} median` },
  [DifficultyFactor.MALL]: { label: 'Mall shops in the top 20', describe: (value) => formatPercent(value) },
  [DifficultyFactor.RATING]: { label: 'Average rating of the top 20', describe: (value) => (value == null ? 'None' : `★ ${formatRating(value)}`) },
  [DifficultyFactor.ADS]: { label: 'Ads on the first page', describe: (value) => `${formatPercent(value)} of slots` },
});

export const WALK_STOP_MESSAGES = Object.freeze({
  [PageWalkStopReason.TARGET_REACHED]: 'Finished loading the requested pages.',
  [PageWalkStopReason.END_OF_PAGES]: 'Stopped because no new page loaded. You may have reached the last page.',
  [PageWalkStopReason.NO_PAGER]: 'Could not find the page buttons. Scroll down to the page numbers and try again.',
  [PageWalkStopReason.TIMEOUT]: 'Stopped after 5 minutes. Start again to keep loading.',
  [PageWalkStopReason.STOPPED]: 'Loading stopped.',
  [PageWalkStopReason.NAVIGATED]: 'Loading stopped because the tab moved to another page.',
});

export const DETAIL_STOP_MESSAGES = Object.freeze({
  [DetailRunStopReason.COMPLETED]: (status) => `Loaded details for ${pluralize(status.loaded, 'product')}${status.failed > 0 ? ` • ${formatCount(status.failed)} could not be loaded` : ''}.`,
  [DetailRunStopReason.STOPPED]: (status) => `Stopped • details loaded for ${pluralize(status.loaded, 'product')}.`,
  [DetailRunStopReason.BLOCKED]: () => 'Shopee did not send product details. Open one product to check that you are signed in, then try again.',
  [DetailRunStopReason.VERIFICATION]: (status) => `Stopped because Shopee asked to check that you are not a robot • details loaded for ${pluralize(status.loaded, 'product')}. Complete the check on Shopee, wait a while, then try again with fewer products.`,
  [DetailRunStopReason.WINDOW_CLOSED]: (status) => `Stopped because the background window was closed • details loaded for ${pluralize(status.loaded, 'product')}.`,
});

export const EXPLORE_STOP_MESSAGES = Object.freeze({
  [ExploreStopReason.COMPLETED]: (count) => `Found ${pluralize(count, 'keyword')}.`,
  [ExploreStopReason.STOPPED]: (count) => `Stopped • ${pluralize(count, 'keyword')} found so far.`,
  [ExploreStopReason.BLOCKED]: () => 'Shopee did not answer these lookups. Type your keyword into Shopee’s search box instead: the suggestions it shows are collected below.',
  [ExploreStopReason.VERIFICATION]: (count) => `Stopped because Shopee asked to check that you are not a robot • ${pluralize(count, 'keyword')} found. Complete the check on Shopee and wait a while before looking up more.`,
});

export const CHECK_LABELS = Object.freeze({
  [CheckKey.TITLE_LENGTH]: { label: 'Title length', describe: (detail) => `${formatCount(detail.length)} characters • 40–120 works best` },
  [CheckKey.TITLE_REPEATS]: {
    label: 'No repeated words',
    describe: (detail) => (detail.times > 2 ? `“${detail.word}” appears ${detail.times} times` : 'Each word appears at most twice'),
  },
  [CheckKey.TITLE_CAPS]: { label: 'Not written in capitals', describe: (detail) => (detail.share == null ? null : `${formatPercent(detail.share)} capital letters`) },
  [CheckKey.TITLE_SYMBOLS]: { label: 'Few emoji and symbols', describe: (detail) => pluralize(detail.count ?? 0, 'symbol') },
  [CheckKey.BRAND]: { label: 'Brand in the title', describe: (detail) => (detail.brand ? `Brand: ${detail.brand}` : 'No brand set') },
  [CheckKey.KEYWORD]: {
    label: 'Search keyword in the title',
    describe: (detail) => (detail.missing.length > 0 ? `Missing: ${detail.missing.join(', ')}` : 'Every word of the keyword is used'),
  },
  [CheckKey.POPULAR_TERMS]: {
    label: 'Words top sellers use',
    describe: (detail) => [
      detail.used.length > 0 ? `Uses ${detail.used.join(', ')}` : null,
      detail.missing.length > 0 ? `Consider: ${detail.missing.join(', ')}` : null,
    ].filter(Boolean).join(' • '),
  },
  [CheckKey.IMAGES]: { label: 'At least 5 photos', describe: (detail) => (detail.value == null ? null : pluralize(detail.value, 'photo')) },
  [CheckKey.VIDEO]: { label: 'Product video', describe: () => null },
  [CheckKey.DESCRIPTION]: { label: 'Detailed description', describe: (detail) => (detail.value == null ? null : `${formatCount(detail.value)} characters • 300+ works best`) },
  [CheckKey.DESCRIPTION_KEYWORD]: {
    label: 'Search keyword in the description',
    describe: (detail) => (detail.missing.length > 0 ? `Missing: ${detail.missing.join(', ')}` : 'Every word of the keyword is used'),
  },
  [CheckKey.DESCRIPTION_HASHTAGS]: { label: 'Hashtags in the description', describe: (detail) => (detail.count > 0 ? pluralize(detail.count, 'hashtag') : 'None found') },
  [CheckKey.DESCRIPTION_MEASUREMENTS]: { label: 'Sizes or measurements given', describe: (detail) => (detail.count > 0 ? pluralize(detail.count, 'measurement') : 'None found, such as cm, kg or ml') },
  [CheckKey.DESCRIPTION_OVERUSED]: {
    label: 'No overused words',
    describe: (detail) => (detail.terms.length > 0 ? `Used very often: ${detail.terms.join(', ')}` : 'No word is repeated too often'),
  },
  [CheckKey.DESCRIPTION_CONTACTS]: {
    label: 'No phone numbers or outside links',
    describe: (detail) => {
      const found = [
        detail.phones > 0 ? pluralize(detail.phones, 'phone number') : null,
        detail.links > 0 ? pluralize(detail.links, 'outside link') : null,
        detail.messaging > 0 ? pluralize(detail.messaging, 'chat app mention') : null,
      ].filter(Boolean);

      return found.length > 0 ? `Found ${found.join(', ')} • Shopee does not allow contact details in listings` : 'None found';
    },
  },
  [CheckKey.ATTRIBUTES]: { label: 'Specifications filled in', describe: (detail) => (detail.value == null ? null : pluralize(detail.value, 'specification')) },
  [CheckKey.VARIATIONS]: { label: 'Variations', describe: (detail) => (detail.count > 0 ? pluralize(detail.count, 'variation group') : 'One listing for every option collects all its sales and reviews') },
  [CheckKey.RATING]: { label: 'Rating 4.7 or higher', describe: (detail) => (detail.rating == null ? 'No ratings yet' : `${formatRating(detail.rating)} stars`) },
  [CheckKey.REVIEWS]: { label: 'At least 50 ratings', describe: (detail) => (detail.value == null ? null : pluralize(detail.value, 'rating')) },
  [CheckKey.STOCK]: { label: 'In stock', describe: (detail) => (detail.value == null ? null : `${formatCount(detail.value)} available`) },
  [CheckKey.DISCOUNT]: { label: 'Discount shown', describe: (detail) => (detail.percent > 0 ? `${formatPercent(detail.percent)} off` : 'No discount') },
  [CheckKey.FREE_SHIPPING]: { label: 'Free shipping', describe: () => null },
});

export function sortLabel(sort) {
  return SORT_LABELS[sort] ?? null;
}
