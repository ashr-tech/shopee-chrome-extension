import { CheckStatus } from '../../shared/analytics/listing-quality.js';
import { h } from '../utils/dom.js';
import { pluralize } from '../utils/format.js';
import { CHECK_LABELS } from '../utils/labels.js';

const STATUS_ICONS = Object.freeze({
  [CheckStatus.PASS]: '✓',
  [CheckStatus.WARN]: '!',
  [CheckStatus.FAIL]: '✕',
});

const STATUS_TEXT = Object.freeze({
  [CheckStatus.PASS]: 'Good',
  [CheckStatus.WARN]: 'Could be better',
  [CheckStatus.FAIL]: 'Needs work',
});

const SCORE_TONES = Object.freeze([
  { min: 80, tone: 'good', label: 'Strong listing' },
  { min: 60, tone: 'warn', label: 'Room to improve' },
  { min: 0, tone: 'bad', label: 'Needs work' },
]);

export function qualityChecklist(checks) {
  const known = checks.filter((entry) => entry.status !== CheckStatus.UNKNOWN);
  const skipped = checks.length - known.length;
  const ordered = [...known].sort((left, right) => statusRank(left.status) - statusRank(right.status));

  return [
    h('ul', { class: 'checklist' }, ordered.map(checkRow)),
    skipped > 0 ? h('p', { class: 'muted' }, `${pluralize(skipped, 'check')} skipped because Shopee has not sent that information yet.`) : null,
  ];
}

export function scoreSummary(score) {
  if (score == null) {
    return null;
  }

  const { tone, label } = SCORE_TONES.find((entry) => score >= entry.min);

  return h(
    'p',
    { class: 'score-summary' },
    h('span', { class: `score score-${tone}` }, String(score)),
    h('span', { class: 'score-label' }, h('strong', null, label), h('span', { class: 'muted' }, ' • out of 100')),
  );
}

function checkRow(entry) {
  const labels = CHECK_LABELS[entry.key];
  const detail = labels.describe(entry.detail);

  return h(
    'li',
    { class: `check check-${entry.status}` },
    h('span', { class: 'check-icon', 'aria-hidden': 'true' }, STATUS_ICONS[entry.status]),
    h(
      'span',
      { class: 'check-body' },
      h('span', { class: 'check-label' }, labels.label, h('span', { class: 'visually-hidden' }, ` • ${STATUS_TEXT[entry.status]}`)),
      detail ? h('span', { class: 'check-detail' }, detail) : null,
    ),
  );
}

function statusRank(status) {
  return [CheckStatus.FAIL, CheckStatus.WARN, CheckStatus.PASS].indexOf(status);
}
