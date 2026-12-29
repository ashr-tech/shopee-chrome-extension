import { DifficultyLevel, OpportunityLevel, findRanks } from '../../shared/analytics/keyword-report.js';
import { collectSuggestions } from '../../shared/analytics/keyword-suggestions.js';
import { normalizeKeyword } from '../../shared/shopee/route-parser.js';
import { productUrl, searchUrl } from '../../shared/shopee/urls.js';
import { barList } from '../charts/bar-list.js';
import { chartCard } from '../charts/chart-card.js';
import { dataTable } from '../charts/data-table.js';
import { h } from '../utils/dom.js';
import { formatAverage, formatCount, formatFullCount, formatMoney, formatPercent, formatSignedCount, pluralize } from '../utils/format.js';
import { DIFFICULTY_FACTOR_LABELS, DIFFICULTY_LABELS, OPPORTUNITY_LABELS } from '../utils/labels.js';
import { badge, card, emptyState, externalLink, joinWithBullets, notice, searchField, statGrid, statTile } from './components.js';
import { historyLineCard } from './history-charts.js';

const TERMS_CHARTED = 15;
const RELATED_LIMIT = 20;

const DIFFICULTY_TONES = Object.freeze({
  [DifficultyLevel.EASY]: 'good',
  [DifficultyLevel.MEDIUM]: 'neutral',
  [DifficultyLevel.HARD]: 'warn',
  [DifficultyLevel.VERY_HARD]: 'bad',
});

const OPPORTUNITY_TONES = Object.freeze({
  [OpportunityLevel.LOW]: 'bad',
  [OpportunityLevel.MEDIUM]: 'neutral',
  [OpportunityLevel.HIGH]: 'good',
});

const SCORE_NOTE = 'Difficulty and opportunity are estimates from the first page of results: how many ratings and sales the top products have, how many are Mall shops, their ratings and how many ads appear. Use them to compare keywords, not as exact numbers.';

export function keywordsView({ report, tabState, history, rankQuery, onRankQueryChange, onExplore, context }) {
  const keyword = report.keyword;
  const terms = report.titleTerms;

  if (terms.productCount === 0) {
    return [emptyState({ title: 'No products yet', body: 'Keyword insights appear when Shopee loads products on this page.' })];
  }

  return [
    keyword ? keywordScorecard(keyword, context) : null,
    keyword ? difficultyCard(keyword.difficulty) : null,
    termsCard({
      id: 'title-words',
      title: keyword ? 'Words in top titles' : 'Words in product titles',
      subtitle: keyword
        ? 'Other words these results use in their titles, ranked by the sales of the products that use them'
        : 'Words the products here use in their titles, ranked by the sales of the products that use them',
      terms: terms.words.filter((term) => !term.inKeyword),
      showPosition: Boolean(keyword),
    }),
    termsCard({
      id: 'title-phrases',
      title: 'Phrases in titles',
      subtitle: 'Two- and three-word phrases used by at least two products',
      terms: terms.phrases.filter((term) => !term.inKeyword),
      showPosition: Boolean(keyword),
    }),
    keyword ? adKeywordsCard(keyword.adKeywords, context.region.host) : null,
    keyword ? relatedCard({ hints: tabState.hints, keyword: keyword.keyword, host: context.region.host, onExplore }) : null,
    keyword ? historyCards(history, context.region.currency) : null,
    keyword ? rankFinderCard({ rows: keyword.rows, shops: tabState.shops, query: rankQuery, onQueryChange: onRankQueryChange, host: context.region.host }) : null,
    keyword ? notice(SCORE_NOTE) : notice('Open a Shopee search to see keyword difficulty, opportunity and positions.'),
  ];
}

function keywordScorecard(keyword, context) {
  const currency = context.region.currency;
  const { firstPage, difficulty, opportunity } = keyword;

  return statGrid(
    statTile({ value: formatFullCount(keyword.totalCount), label: 'Results on Shopee' }),
    statTile({ value: formatCount(firstPage.monthlySold), label: 'Sold in 30 days', note: `First page • ${pluralize(firstPage.products, 'product')}` }),
    statTile({ value: formatMoney(firstPage.revenue, currency, { compact: true }), label: 'First-page revenue', note: 'Estimated, last 30 days' }),
    statTile({
      value: difficulty.score != null ? h('span', null, String(difficulty.score), ' ', badge(DIFFICULTY_LABELS[difficulty.level], DIFFICULTY_TONES[difficulty.level])) : '–',
      label: 'Keyword difficulty',
      note: 'Out of 100',
    }),
    statTile({
      value: opportunity.score != null ? h('span', null, String(opportunity.score), ' ', badge(OPPORTUNITY_LABELS[opportunity.level], OPPORTUNITY_TONES[opportunity.level])) : '–',
      label: 'Opportunity',
      note: 'Demand against difficulty',
    }),
    statTile({ value: formatMoney(firstPage.medianPrice, currency, { compact: true }), label: 'Median price', note: 'First page' }),
    statTile({ value: `${formatCount(firstPage.ads)} of ${formatCount(firstPage.slots)}`, label: 'Ad slots', note: 'First page' }),
  );
}

function difficultyCard(difficulty) {
  if (difficulty.score == null) {
    return null;
  }

  const items = difficulty.factors.map((factor) => {
    const labels = DIFFICULTY_FACTOR_LABELS[factor.key];

    return {
      label: labels.label,
      value: factor.strength * 100,
      valueText: labels.describe(factor.value),
      tooltip: {
        value: `${Math.round(factor.strength * 100)} of 100`,
        label: labels.label,
        details: [labels.describe(factor.value), `${formatPercent(factor.weight * 100)} of the score`],
      },
    };
  });

  return chartCard({
    id: 'difficulty',
    title: 'What makes this keyword hard',
    subtitle: 'Each bar shows how strong the competition is on that signal',
    renderChart: () => barList({ ariaLabel: 'Keyword difficulty signals', items }),
    renderTable: () => dataTable({
      caption: 'Keyword difficulty signals',
      columns: [{ label: 'Signal' }, { label: 'Value' }, { label: 'Strength', numeric: true }, { label: 'Weight', numeric: true }],
      rows: difficulty.factors.map((factor, index) => [items[index].label, items[index].valueText, formatCount(factor.strength * 100), formatPercent(factor.weight * 100)]),
    }),
  });
}

function termsCard({ id, title, subtitle, terms, showPosition }) {
  if (terms.length === 0) {
    return null;
  }

  const charted = terms.slice(0, TERMS_CHARTED);
  const hasSales = terms.some((term) => term.monthlySold > 0);

  return chartCard({
    id,
    title,
    subtitle,
    renderChart: () => barList({
      ariaLabel: title,
      items: charted.map((term) => ({
        label: term.term,
        value: hasSales ? term.monthlySold : term.products,
        valueText: hasSales ? `${formatPercent(term.salesShare)} of sales` : `${formatCount(term.products)} products`,
        tooltip: {
          value: term.term,
          label: `${formatCount(term.products)} products (${formatPercent(term.share)})`,
          details: [
            `${formatCount(term.monthlySold)} sold in 30 days`,
            showPosition && term.averagePosition != null ? `Average position ${formatAverage(term.averagePosition)}` : null,
          ].filter(Boolean),
        },
      })),
    }),
    renderTable: () => dataTable({
      caption: title,
      columns: [
        { label: 'Words' },
        { label: 'Products', numeric: true },
        { label: 'Sold', numeric: true },
        ...(showPosition ? [{ label: 'Avg position', numeric: true }] : []),
      ],
      rows: terms.map((term) => [
        term.term,
        `${formatCount(term.products)} (${formatPercent(term.share)})`,
        formatCount(term.monthlySold),
        ...(showPosition ? [formatAverage(term.averagePosition)] : []),
      ]),
    }),
  });
}

function adKeywordsCard(adKeywords, host) {
  if (adKeywords.length === 0) {
    return null;
  }

  const title = 'Keywords sellers bid on';

  return chartCard({
    id: 'ad-keywords',
    title,
    subtitle: 'The keywords behind the ads in these results, from Shopee’s data',
    renderChart: () => barList({
      ariaLabel: title,
      items: adKeywords.map((entry) => ({
        label: entry.keyword,
        value: entry.ads,
        valueText: `${pluralize(entry.ads, 'ad')} • best #${entry.bestPosition}`,
        tooltip: {
          value: pluralize(entry.ads, 'ad'),
          label: entry.keyword,
          details: [pluralize(entry.shops, 'shop'), `Best position #${entry.bestPosition}`],
        },
      })),
    }),
    renderTable: () => dataTable({
      caption: title,
      columns: [{ label: 'Keyword' }, { label: 'Ads', numeric: true }, { label: 'Shops', numeric: true }, { label: 'Best', numeric: true }],
      rows: adKeywords.map((entry) => [externalLink(searchUrl(host, entry.keyword), entry.keyword), formatCount(entry.ads), formatCount(entry.shops), `#${entry.bestPosition}`]),
    }),
  });
}

function relatedCard({ hints, keyword, host, onExplore }) {
  const own = normalizeKeyword(keyword);
  const related = collectSuggestions(hints, { seed: keyword })
    .filter((suggestion) => suggestion.containsSeed && normalizeKeyword(suggestion.text) !== own)
    .slice(0, RELATED_LIMIT);

  return card(
    { title: 'Related searches', subtitle: 'Longer searches Shopee suggested that contain this keyword' },
    related.length > 0
      ? h('ul', { class: 'chip-list' }, related.map((suggestion) => h('li', null, externalLink(searchUrl(host, suggestion.text), suggestion.text))))
      : h('p', { class: 'muted' }, 'None collected yet. Type the keyword into Shopee’s search box, or let the keyword finder look them up.'),
    h('div', { class: 'toolbar' }, h('button', { type: 'button', class: 'button', onClick: () => onExplore(keyword) }, 'Find more keywords')),
  );
}

function historyCards(history, currency) {
  if (history.length < 2) {
    return notice('A snapshot of this keyword is saved once a day when you open it. Come back on another day to see how demand and competition change.');
  }

  return [
    historyLineCard({
      id: 'keyword-demand-history',
      title: 'First-page sales over time',
      subtitle: 'Units the first page sold in the 30 days before each record',
      points: history,
      read: (point) => point.firstPageSold,
      format: formatCount,
      formatChange: formatSignedCount,
    }),
    historyLineCard({
      id: 'keyword-results-history',
      title: 'Results over time',
      subtitle: 'How many products Shopee finds for this search',
      points: history,
      read: (point) => point.totalCount,
      format: formatCount,
      formatChange: formatSignedCount,
    }),
    historyLineCard({
      id: 'keyword-price-history',
      title: 'Median first-page price over time',
      points: history,
      read: (point) => point.medianPrice,
      format: (value) => formatMoney(value, currency),
      formatChange: (value) => formatMoney(value, currency),
    }),
  ];
}

function rankFinderCard({ rows, shops, query, onQueryChange, host }) {
  const matches = findRanks({ rows, shops, query });

  return card(
    { title: 'Find a position', subtitle: 'Type a shop or product name to see where it appears in these results' },
    searchField({
      label: 'Shop or product name',
      placeholder: 'Shop or product name',
      value: query,
      focusKey: 'rank-query',
      onInput: onQueryChange,
    }),
    query.trim()
      ? matches.length > 0
        ? h('ul', { class: 'rank-list' }, matches.map((match) => h(
          'li',
          { class: 'rank-row' },
          h('span', { class: 'rank-position' }, `#${match.position + 1}`),
          h(
            'span',
            { class: 'rank-body' },
            externalLink(productUrl(host, match.item), match.item.name),
            h('span', { class: 'muted' }, joinWithBullets([
              `Page ${match.page} • slot ${match.slot}`,
              match.ad ? 'Ad' : `Organic #${match.organicRank}`,
              match.item.shopName,
            ])),
          ),
        )))
        : h('p', { class: 'muted' }, 'Not found in the results collected so far. Load more pages to look further.')
      : null,
  );
}
