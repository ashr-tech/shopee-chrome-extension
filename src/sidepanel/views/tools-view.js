import { collectSuggestions } from '../../shared/analytics/keyword-suggestions.js';
import { analyzeDescription } from '../../shared/analytics/description-report.js';
import { analyzeDescriptionChecks, analyzeTitle, scoreChecks } from '../../shared/analytics/listing-quality.js';
import { calculateProfit } from '../../shared/analytics/profit.js';
import { contentTokens } from '../../shared/analytics/text-terms.js';
import { RouteKind } from '../../shared/constants.js';
import { normalizeKeyword } from '../../shared/shopee/route-parser.js';
import { searchUrl } from '../../shared/shopee/urls.js';
import { dataTable } from '../charts/data-table.js';
import { h } from '../utils/dom.js';
import { formatCount, formatMoney, formatPercent, pluralize } from '../utils/format.js';
import { EXPLORE_STOP_MESSAGES } from '../utils/labels.js';
import { card, externalLink, notice, numberField, statGrid, statTile } from './components.js';
import { descriptionSummary } from './description-cards.js';
import { qualityChecklist, scoreSummary } from './quality-checklist.js';

const TYPED_LIMIT = 30;
const PROFIT_NOTE = 'Shopee’s fees depend on your seller program, category and campaigns. Enter the rates from your Seller Centre; they are saved in this browser.';

export function toolsView({ tabState, report, tools, profit, onToolsChange, onProfitChange, actions, context }) {
  const currentKeyword = tabState.route.kind === RouteKind.SEARCH ? tabState.route.keyword : null;

  return [
    keywordFinderCard({ tabState, tools, currentKeyword, onToolsChange, actions, host: context.region.host }),
    typedSuggestionsCard({ tabState, host: context.region.host }),
    listingCheckerCard({ tabState, report, tools, currentKeyword, onToolsChange }),
    profitCard({ tabState, tools, profit, onToolsChange, onProfitChange, currency: tabState.product?.currency ?? context.region.currency }),
  ];
}

function keywordFinderCard({ tabState, tools, currentKeyword, onToolsChange, actions, host }) {
  const explorer = tabState.explorer;
  const seed = tools.seed ?? currentKeyword ?? '';
  const suggestions = explorer.seed ? collectSuggestions(tabState.hints, { prefixes: explorer.prefixes, seed: explorer.seed }) : [];
  const stopMessage = !explorer.running && explorer.stopReason ? EXPLORE_STOP_MESSAGES[explorer.stopReason](suggestions.length) : null;

  return card(
    { title: 'Keyword finder', subtitle: 'Looks up what Shopee suggests for your keyword followed by each letter and digit, like a keyword tool for search engines' },
    h(
      'div',
      { class: 'toolbar', role: 'search' },
      h('input', {
        class: 'search',
        type: 'search',
        placeholder: 'Seed keyword, for example “kemeja”',
        'aria-label': 'Seed keyword',
        value: seed,
        dataset: { focusKey: 'explore-seed' },
        onInput: (event) => onToolsChange({ seed: event.target.value }),
        onKeyDown: (event) => {
          if (event.key === 'Enter' && seed.trim() && !explorer.running) {
            actions.startExplore(seed);
          }
        },
      }),
      explorer.running
        ? h('button', { type: 'button', class: 'button button-primary', onClick: actions.stopExplore }, 'Stop')
        : h('button', { type: 'button', class: 'button button-primary', disabled: !seed.trim(), onClick: () => actions.startExplore(seed) }, 'Find keywords'),
    ),
    explorer.running
      ? [
        h(
          'div',
          { class: 'meter', role: 'progressbar', 'aria-label': 'Looking up keywords', 'aria-valuemin': 0, 'aria-valuemax': explorer.prefixes.length, 'aria-valuenow': explorer.done },
          h('div', { class: 'meter-fill', style: { '--ratio': String(explorer.done / Math.max(1, explorer.prefixes.length)) } }),
        ),
        h('p', { class: 'muted', role: 'status' }, `Looking up ${formatCount(explorer.done)} of ${formatCount(explorer.prefixes.length)} • ${pluralize(suggestions.length, 'keyword')} so far`),
      ]
      : stopMessage ? h('p', { class: 'muted', role: 'status' }, stopMessage) : null,
    suggestions.length > 0
      ? [
        dataTable({
          caption: `Keywords for ${explorer.seed}`,
          columns: [{ label: 'Keyword' }, { label: 'Words', numeric: true }, { label: 'Found with' }],
          rows: suggestions.map((suggestion) => [
            externalLink(searchUrl(host, suggestion.text), suggestion.text),
            formatCount(suggestion.words),
            suggestion.prefix,
          ]),
        }),
        h('div', { class: 'toolbar' }, h('button', { type: 'button', class: 'button', onClick: () => actions.exportKeywordsCsv(suggestions, explorer.seed) }, 'Export keywords CSV')),
      ]
      : null,
  );
}

function typedSuggestionsCard({ tabState, host }) {
  const explored = new Set(tabState.explorer.prefixes.map(normalizeKeyword));
  const typed = collectSuggestions(tabState.hints.filter((hint) => !explored.has(hint.prefix))).slice(0, TYPED_LIMIT);

  if (typed.length === 0) {
    return null;
  }

  return card(
    { title: 'Suggestions you saw', subtitle: 'What Shopee suggested while you typed in its search box in this tab' },
    h('ul', { class: 'chip-list' }, typed.map((suggestion) => h('li', null, externalLink(searchUrl(host, suggestion.text), suggestion.text)))),
  );
}

function listingCheckerCard({ tabState, report, tools, currentKeyword, onToolsChange }) {
  const product = tabState.product;
  const title = tools.title ?? product?.name ?? '';
  const description = tools.description ?? product?.description ?? '';
  const keyword = currentKeyword ?? report.reference?.keyword ?? null;
  const keywordTokens = contentTokens(keyword ?? '');
  const popularTerms = report.keyword
    ? report.keyword.titleTerms.words.filter((word) => !word.inKeyword).map((word) => word.term)
    : report.reference?.popularTerms ?? [];

  const analysis = analyzeDescription(description, { title, keywordTokens, popularTerms });

  const checks = [
    ...(title.trim() ? analyzeTitle(title, { brand: product?.brand ?? null, keywordTokens, popularTerms }) : []),
    ...(analysis ? analyzeDescriptionChecks(analysis, { keywordTokens }) : []),
  ];

  return card(
    {
      title: 'Listing checker',
      subtitle: keyword
        ? `Checks a product title and description, including against the keyword “${keyword}”`
        : 'Checks a product title and description • search a keyword first to also check them against that keyword',
    },
    h('textarea', {
      class: 'textarea',
      rows: 3,
      placeholder: 'Paste or write a product title',
      'aria-label': 'Product title',
      value: title,
      dataset: { focusKey: 'title-checker' },
      onInput: (event) => onToolsChange({ title: event.target.value }),
    }),
    h('textarea', {
      class: 'textarea',
      rows: 6,
      placeholder: 'Paste or write a product description',
      'aria-label': 'Product description',
      value: description,
      dataset: { focusKey: 'description-checker' },
      onInput: (event) => onToolsChange({ description: event.target.value }),
    }),
    analysis ? h('p', { class: 'muted' }, descriptionSummary(analysis)) : null,
    checks.length > 0 ? [scoreSummary(scoreChecks(checks)), qualityChecklist(checks)] : null,
  );
}

function profitCard({ tabState, tools, profit, onToolsChange, onProfitChange, currency }) {
  const product = tabState.product;
  const price = tools.price ?? product?.price ?? null;
  const result = calculateProfit({ ...profit, price: price ?? 0 });
  const field = (key, label, hint = null) => numberField({ label, value: profit[key], focusKey: `profit-${key}`, hint, onChange: (value) => onProfitChange({ [key]: value ?? 0 }) });

  return card(
    { title: 'Profit calculator', subtitle: product ? 'Prefilled with this product’s price' : 'What you keep from each sale after fees and costs' },
    h(
      'div',
      { class: 'field-grid' },
      numberField({ label: `Selling price (${currency})`, value: price, focusKey: 'profit-price', onChange: (value) => onToolsChange({ price: value }) }),
      field('cost', `Product cost (${currency})`),
      field('adminFeePercent', 'Admin fee (%)'),
      field('serviceFeePercent', 'Service fee (%)', 'Free shipping or cashback programs'),
      field('paymentFeePercent', 'Payment fee (%)'),
      field('adsPercent', 'Ads spend (% of price)'),
      field('fixedFee', `Fixed fee per order (${currency})`),
      field('otherCost', `Packing and other costs (${currency})`),
    ),
    result
      ? [
        statGrid(
          statTile({ value: h('span', { class: result.profit >= 0 ? 'delta delta-up' : 'delta delta-down' }, formatMoney(result.profit, currency)), label: 'Profit per sale' }),
          statTile({ value: formatPercent(result.margin), label: 'Margin' }),
          statTile({ value: formatPercent(result.roi), label: 'Return on cost' }),
          statTile({ value: formatMoney(result.breakEvenPrice, currency), label: 'Break-even price' }),
        ),
        h('p', { class: 'muted' }, `Fees ${formatMoney(result.totalFees, currency)} • cost ${formatMoney(result.cost + result.otherCost, currency)}`),
        product?.monthlySold > 0
          ? h('p', null, `At this product’s ${formatCount(product.monthlySold)} sales in 30 days, that is about ${formatMoney(result.profit * product.monthlySold, currency)} a month.`)
          : null,
      ]
      : h('p', { class: 'muted' }, 'Enter a selling price to see the result.'),
    notice(PROFIT_NOTE),
  );
}
