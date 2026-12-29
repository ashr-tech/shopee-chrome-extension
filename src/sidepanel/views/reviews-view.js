import { StarSource } from '../../shared/analytics/review-report.js';
import { barList } from '../charts/bar-list.js';
import { chartCard, responsiveChart } from '../charts/chart-card.js';
import { drawColumnChart } from '../charts/column-chart.js';
import { dataTable } from '../charts/data-table.js';
import { h } from '../utils/dom.js';
import { formatCount, formatDate, formatMonth, formatPercent, formatRating, pluralize } from '../utils/format.js';
import { card, emptyState, joinWithBullets, moreButton, notice, searchField, selectControl, statGrid, statTile } from './components.js';

export const REVIEWS_PAGE_SIZE = 20;

export const ReviewFilter = Object.freeze({
  ALL: 'all',
  FIVE: '5',
  FOUR: '4',
  THREE: '3',
  TWO: '2',
  ONE: '1',
  MEDIA: 'media',
  REPLY: 'reply',
});

export const ReviewSort = Object.freeze({
  NEWEST: 'newest',
  OLDEST: 'oldest',
  LIKES: 'likes',
  LOWEST: 'lowest',
});

const FILTER_OPTIONS = Object.freeze([
  { value: ReviewFilter.ALL, label: 'All reviews' },
  { value: ReviewFilter.FIVE, label: '5 stars' },
  { value: ReviewFilter.FOUR, label: '4 stars' },
  { value: ReviewFilter.THREE, label: '3 stars' },
  { value: ReviewFilter.TWO, label: '2 stars' },
  { value: ReviewFilter.ONE, label: '1 star' },
  { value: ReviewFilter.MEDIA, label: 'With photos or video' },
  { value: ReviewFilter.REPLY, label: 'Seller replied' },
]);

const SORT_OPTIONS = Object.freeze([
  { value: ReviewSort.NEWEST, label: 'Newest first' },
  { value: ReviewSort.OLDEST, label: 'Oldest first' },
  { value: ReviewSort.LIKES, label: 'Most helpful' },
  { value: ReviewSort.LOWEST, label: 'Lowest rating' },
]);

const SORTERS = Object.freeze({
  [ReviewSort.NEWEST]: (left, right) => (right.createdAt ?? 0) - (left.createdAt ?? 0),
  [ReviewSort.OLDEST]: (left, right) => (left.createdAt ?? 0) - (right.createdAt ?? 0),
  [ReviewSort.LIKES]: (left, right) => right.likes - left.likes || (right.createdAt ?? 0) - (left.createdAt ?? 0),
  [ReviewSort.LOWEST]: (left, right) => left.stars - right.stars || (right.createdAt ?? 0) - (left.createdAt ?? 0),
});

const STARS = Object.freeze([5, 4, 3, 2, 1]);
const CHART_HEIGHT = 168;

export function reviewsView({ report, ratings, query, onQueryChange }) {
  const reviews = report.reviews;

  if (reviews.collected === 0) {
    return [
      emptyState({
        title: 'No reviews collected yet',
        body: 'Scroll down to the product’s ratings on Shopee, or use Load more reviews. Each page of reviews Shopee loads is collected here.',
      }),
      starsCard(reviews),
    ];
  }

  const matching = filterReviews(ratings, query).sort(SORTERS[query.sort] ?? SORTERS[ReviewSort.NEWEST]);
  const visible = matching.slice(0, query.limit);

  return [
    statGrid(
      statTile({ value: formatCount(reviews.collected), label: 'Reviews collected', note: reviews.total ? `Of ${formatCount(reviews.total)} on Shopee` : null }),
      statTile({ value: `★ ${formatRating(reviews.averageStars)}`, label: 'Average of collected' }),
      statTile({ value: formatPercent(reviews.shares.negative), label: '1–2 star reviews' }),
      statTile({ value: formatPercent(reviews.shares.withText), label: 'With written text' }),
      statTile({ value: formatPercent(reviews.shares.withMedia), label: 'With photos or video' }),
      statTile({ value: formatPercent(reviews.shares.withReply), label: 'Seller replied' }),
    ),
    starsCard(reviews),
    monthlyCard(reviews.monthly),
    variationsCard(reviews.variations),
    wordsCard({ id: 'review-words', title: 'What buyers mention', subtitle: 'Words found in the most written reviews', words: reviews.words }),
    wordsCard({ id: 'negative-words', title: 'What unhappy buyers mention', subtitle: 'Words found in 1–2 star reviews', words: reviews.negativeWords }),
    tagsCard(reviews.tags),
    reviews.oldestAt != null ? notice(`Collected reviews were written between ${formatDate(reviews.oldestAt)} and ${formatDate(reviews.newestAt)}. Shopee lists the newest first, so loading more pages reaches further back.`) : null,
    h(
      'div',
      { class: 'toolbar', role: 'search' },
      searchField({
        label: 'Search reviews',
        placeholder: 'Search review text or variation',
        value: query.search,
        focusKey: 'reviews-search',
        onInput: (search) => onQueryChange({ search, limit: REVIEWS_PAGE_SIZE }),
      }),
      selectControl({ label: 'Filter reviews', focusKey: 'reviews-filter', value: query.filter, options: FILTER_OPTIONS, onChange: (filter) => onQueryChange({ filter, limit: REVIEWS_PAGE_SIZE }) }),
      selectControl({ label: 'Sort reviews', focusKey: 'reviews-sort', value: query.sort, options: SORT_OPTIONS, onChange: (sort) => onQueryChange({ sort, limit: REVIEWS_PAGE_SIZE }) }),
    ),
    h('p', { class: 'muted', role: 'status' }, `Showing ${formatCount(visible.length)} of ${formatCount(matching.length)} matching reviews`),
    visible.length > 0
      ? h('ul', { class: 'comment-list card' }, visible.map(reviewRow))
      : emptyState({ title: 'No matching reviews', body: 'Try a different search or filter.' }),
    moreButton({
      shown: visible.length,
      total: matching.length,
      pageSize: REVIEWS_PAGE_SIZE,
      focusKey: 'reviews-more',
      onMore: () => onQueryChange({ limit: query.limit + REVIEWS_PAGE_SIZE }),
    }),
  ];
}

function starsCard(reviews) {
  const total = reviews.starCounts.reduce((sum, count) => sum + count, 0);

  if (total === 0) {
    return null;
  }

  const items = STARS.map((stars) => {
    const count = reviews.starCounts[stars - 1];

    return {
      label: `${stars} ★`,
      value: count,
      valueText: `${formatCount(count)} • ${formatPercent((count / total) * 100)}`,
      tooltip: { value: `${formatCount(count)} reviews`, label: `${stars} stars`, details: [`${formatPercent((count / total) * 100)} of reviews`] },
    };
  });

  return chartCard({
    id: 'review-stars',
    title: 'Reviews by stars',
    subtitle: reviews.starSource === StarSource.SHOPEE ? `All ${formatCount(total)} ratings on Shopee` : `The ${formatCount(total)} reviews collected here`,
    renderChart: () => barList({ ariaLabel: 'Reviews by stars', items }),
    renderTable: () => dataTable({
      caption: 'Reviews by stars',
      columns: [{ label: 'Stars' }, { label: 'Reviews', numeric: true }],
      rows: items.map((item) => [item.label, item.valueText]),
    }),
  });
}

function monthlyCard(monthly) {
  if (monthly.length < 2) {
    return null;
  }

  const title = 'Reviews per month';

  return chartCard({
    id: 'reviews-monthly',
    title,
    subtitle: 'Buyers review after receiving an order, so this follows sales',
    renderChart: () => responsiveChart(CHART_HEIGHT, (width) => drawColumnChart(width, {
      height: CHART_HEIGHT,
      integer: true,
      ariaLabel: title,
      points: monthly.map((month) => ({
        value: month.reviews,
        axisLabel: formatMonth(month.start),
        tooltip: { value: pluralize(month.reviews, 'review'), label: formatMonth(month.start), details: [`Average ★ ${formatRating(month.averageStars)}`] },
      })),
    })),
    renderTable: () => dataTable({
      caption: title,
      columns: [{ label: 'Month' }, { label: 'Reviews', numeric: true }, { label: 'Average stars', numeric: true }],
      rows: monthly.map((month) => [formatMonth(month.start), formatCount(month.reviews), formatRating(month.averageStars)]),
    }),
  });
}

function variationsCard(variations) {
  if (variations.length < 2) {
    return null;
  }

  const title = 'Variations bought';

  return chartCard({
    id: 'review-variations',
    title,
    subtitle: 'From the variation named on each review',
    renderChart: () => barList({
      ariaLabel: title,
      items: variations.map((variation) => ({
        label: variation.name,
        value: variation.reviews,
        valueText: `${formatCount(variation.reviews)} • ${formatPercent(variation.share)}`,
        tooltip: { value: pluralize(variation.reviews, 'review'), label: variation.name, details: [`Average ★ ${formatRating(variation.averageStars)}`] },
      })),
    }),
    renderTable: () => dataTable({
      caption: title,
      columns: [{ label: 'Variation' }, { label: 'Reviews', numeric: true }, { label: 'Share', numeric: true }, { label: 'Stars', numeric: true }],
      rows: variations.map((variation) => [variation.name, formatCount(variation.reviews), formatPercent(variation.share), formatRating(variation.averageStars)]),
    }),
  });
}

function wordsCard({ id, title, subtitle, words }) {
  if (words.length === 0) {
    return null;
  }

  return chartCard({
    id,
    title,
    subtitle,
    renderChart: () => barList({
      ariaLabel: title,
      items: words.map((word) => ({
        label: word.term,
        value: word.reviews,
        valueText: formatCount(word.reviews),
        tooltip: { value: pluralize(word.reviews, 'review'), label: word.term, details: [`Average ★ ${formatRating(word.averageStars)}`] },
      })),
    }),
    renderTable: () => dataTable({
      caption: title,
      columns: [{ label: 'Word' }, { label: 'Reviews', numeric: true }, { label: 'Average stars', numeric: true }],
      rows: words.map((word) => [word.term, formatCount(word.reviews), formatRating(word.averageStars)]),
    }),
  });
}

function tagsCard(tags) {
  if (tags.length === 0) {
    return null;
  }

  return card(
    { title: 'Tags buyers picked', subtitle: 'The quick tags Shopee offers when writing a review' },
    h('ul', { class: 'chip-list' }, tags.map((tag) => h('li', { class: 'chip' }, `${tag.tag} • ${formatCount(tag.reviews)}`))),
  );
}

function reviewRow(rating) {
  return h(
    'li',
    { class: 'comment-row' },
    h('p', { class: 'comment-meta' }, joinWithBullets([
      h('span', { class: 'stars', 'aria-label': `${rating.stars} stars` }, '★'.repeat(rating.stars)),
      rating.author ?? 'Anonymous',
      formatDate(rating.createdAt),
      rating.variation,
    ])),
    h('p', { class: rating.text ? 'comment-text' : 'comment-text is-empty' }, rating.text || 'No written review'),
    h('p', { class: 'comment-stats' }, joinWithBullets([
      rating.likes > 0 ? pluralize(rating.likes, 'like') : null,
      rating.mediaCount > 0 ? pluralize(rating.mediaCount, 'photo or video', 'photos or videos') : null,
      rating.tags.length > 0 ? rating.tags.join(', ') : null,
    ])),
    rating.reply ? h('p', { class: 'review-reply' }, h('strong', null, 'Seller: '), rating.reply) : null,
  );
}

function filterReviews(ratings, query) {
  const needle = query.search.trim().toLowerCase();

  const keep = {
    [ReviewFilter.ALL]: () => true,
    [ReviewFilter.MEDIA]: (rating) => rating.mediaCount > 0,
    [ReviewFilter.REPLY]: (rating) => Boolean(rating.reply),
  }[query.filter] ?? ((rating) => String(rating.stars) === query.filter);

  return ratings.filter((rating) => {
    if (!keep(rating)) {
      return false;
    }

    return !needle || [rating.text, rating.variation, rating.author].filter(Boolean).join(' ').toLowerCase().includes(needle);
  });
}
