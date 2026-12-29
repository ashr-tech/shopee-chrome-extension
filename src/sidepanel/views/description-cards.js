import { contactCount } from '../../shared/analytics/description-report.js';
import { barList } from '../charts/bar-list.js';
import { chartCard } from '../charts/chart-card.js';
import { dataTable } from '../charts/data-table.js';
import { h, replaceContent } from '../utils/dom.js';
import { formatCount, formatPercent, pluralize } from '../utils/format.js';
import { card } from './components.js';

const MIN_CHARTED_TERMS = 2;

const expandedDescriptions = new Set();

export function descriptionSummary(analysis) {
  return [
    pluralize(analysis.characters, 'character'),
    pluralize(analysis.words, 'word'),
    pluralize(analysis.lines, 'line'),
    pluralize(analysis.hashtags.length, 'hashtag'),
    analysis.emoji > 0 ? pluralize(analysis.emoji, 'emoji', 'emoji') : null,
  ].filter(Boolean).join(' • ');
}

export function descriptionCards({ id, analysis, keyword }) {
  if (!analysis) {
    return null;
  }

  return [
    card(
      { title: 'Description', subtitle: descriptionSummary(analysis) },
      coverageLine('Words from the title', analysis.titleTerms),
      keyword ? coverageLine(`Keyword “${keyword}”`, analysis.keyword) : null,
      coverageLine('Words top sellers use', analysis.popularTerms),
      analysis.hashtags.length > 0 ? h('ul', { class: 'chip-list' }, analysis.hashtags.map((hashtag) => h('li', null, hashtag))) : null,
      contactCount(analysis) > 0 ? h('p', { class: 'notice' }, 'This description contains a phone number, an outside link or a chat app. Shopee does not allow contact details in listings.') : null,
      textToggle(id, analysis.text),
    ),
    topWordsCard(id, analysis),
  ];
}

function coverageLine(label, coverage) {
  if (coverage.total === 0) {
    return null;
  }

  return h(
    'p',
    null,
    h('strong', null, `${label}: `),
    `${formatCount(coverage.used.length)} of ${formatCount(coverage.total)} used`,
    coverage.missing.length > 0 ? h('span', { class: 'muted' }, ` • missing ${coverage.missing.join(', ')}`) : null,
  );
}

function textToggle(id, text) {
  const bodyId = `${id}-text`;
  const body = h('div', { class: 'description-text', id: bodyId });

  const toggle = h('button', {
    type: 'button',
    class: 'link-button',
    'aria-controls': bodyId,
    dataset: { focusKey: `${id}-toggle` },
  });

  const showText = () => {
    const expanded = expandedDescriptions.has(id);

    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.textContent = expanded ? 'Hide description' : 'Show description';
    body.hidden = !expanded;
    replaceContent(body, expanded ? text : null);
  };

  toggle.addEventListener('click', () => {
    if (expandedDescriptions.has(id)) {
      expandedDescriptions.delete(id);
    } else {
      expandedDescriptions.add(id);
    }

    showText();
  });

  showText();

  return h('div', { class: 'detail-section' }, toggle, body);
}

function topWordsCard(id, analysis) {
  if (analysis.topTerms.length < MIN_CHARTED_TERMS) {
    return null;
  }

  const title = 'Most used words in the description';

  return chartCard({
    id: `${id}-words`,
    title,
    subtitle: 'How often each word appears, and its share of all words',
    renderChart: () => barList({
      ariaLabel: title,
      items: analysis.topTerms.map((term) => ({
        label: term.term,
        value: term.count,
        valueText: `${formatCount(term.count)} • ${formatPercent(term.density)}`,
        tooltip: { value: pluralize(term.count, 'time'), label: term.term, details: [`${formatPercent(term.density)} of all words`] },
      })),
    }),
    renderTable: () => dataTable({
      caption: title,
      columns: [{ label: 'Word' }, { label: 'Times', numeric: true }, { label: 'Share', numeric: true }],
      rows: analysis.topTerms.map((term) => [term.term, formatCount(term.count), formatPercent(term.density)]),
    }),
  });
}
