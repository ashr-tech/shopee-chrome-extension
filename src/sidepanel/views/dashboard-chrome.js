import { DETAIL_RUN_COUNTS, DetailRunMode, LISTING_PAGE_COUNTS, REVIEW_PAGE_COUNTS, WalkTarget } from '../../shared/constants.js';
import { h } from '../utils/dom.js';
import { formatCount, initials, pluralize } from '../utils/format.js';
import { DETAIL_STOP_MESSAGES, WALK_STOP_MESSAGES } from '../utils/labels.js';
import { joinWithBullets } from './components.js';

export const CollectionMode = Object.freeze({
  LISTING: 'listing',
  REVIEWS: 'reviews',
  BROWSE: 'browse',
});

const IDLE_MESSAGES = Object.freeze({
  [CollectionMode.LISTING]: 'Products are collected as Shopee loads them. Load more pages turns the result pages for you.',
  [CollectionMode.REVIEWS]: 'Reviews are collected as Shopee loads them. Load more reviews turns the review pages for you.',
  [CollectionMode.BROWSE]: 'Products are collected as you browse Shopee in this tab. Open a search, category, shop or product for its own analytics.',
});

const MODE_TARGETS = Object.freeze({
  [CollectionMode.LISTING]: WalkTarget.LISTING,
  [CollectionMode.REVIEWS]: WalkTarget.REVIEWS,
});

export function entityHeader({ title, meta, imageUrl, tracking }) {
  return h(
    'header',
    { class: 'entity-header' },
    imageUrl
      ? h('img', { class: 'avatar avatar-image', src: imageUrl, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' })
      : h('div', { class: 'avatar', 'aria-hidden': 'true' }, initials(title)),
    h(
      'div',
      { class: 'entity-heading' },
      h('h1', { class: 'entity-name', title }, title),
      h('p', { class: 'entity-meta' }, joinWithBullets(meta)),
    ),
    tracking
      ? h(
        'button',
        {
          type: 'button',
          class: tracking.tracked ? 'button button-small track-button' : 'button button-small button-primary track-button',
          'aria-pressed': String(tracking.tracked),
          title: tracking.tracked ? 'Stop tracking' : 'Save a daily history and add it to Tracking',
          onClick: tracking.onToggle,
        },
        tracking.tracked ? '✓ Tracked' : 'Track',
      )
      : null,
  );
}

export function collectionPanel({ mode, productCount, shopCount, reviewCount, reviewTotal, walk, pages, details, detailTargetCount, detailCount, actions }) {
  const isWalking = walk.running && walk.target === MODE_TARGETS[mode];
  const isBusy = isWalking || details.running;

  return h(
    'section',
    { class: 'card', 'aria-label': 'Collection' },
    h(
      'div',
      { class: 'collect-summary' },
      summaryLine({ mode, productCount, shopCount, reviewCount, reviewTotal }),
      isWalking ? walkProgress(mode, walk) : h('p', { class: 'muted' }, idleMessage(mode, walk)),
    ),
    mode === CollectionMode.BROWSE ? null : walkRow({ mode, isWalking, isBusy, pages, actions }),
    mode === CollectionMode.REVIEWS ? null : detailRows({ details, detailTargetCount, detailCount, isBusy, actions }),
    exportRow({ mode, productCount, reviewCount, isBusy, actions }),
  );
}

export function viewTabs({ views, active, onSelect }) {
  const keys = views.map((view) => view.key);

  const handleKeyDown = (event) => {
    const offset = { ArrowRight: 1, ArrowLeft: -1 }[event.key];

    if (!offset) {
      return;
    }

    event.preventDefault();

    const next = keys[(keys.indexOf(active) + offset + keys.length) % keys.length];
    onSelect(next);
    requestAnimationFrame(() => document.getElementById(`tab-${next}`)?.focus());
  };

  return h(
    'div',
    { class: 'tabs', role: 'tablist', 'aria-label': 'Analytics views', onKeyDown: handleKeyDown },
    views.map((view) => h(
      'button',
      {
        type: 'button',
        role: 'tab',
        class: 'tab',
        id: `tab-${view.key}`,
        'aria-selected': String(view.key === active),
        'aria-controls': 'view-panel',
        tabindex: view.key === active ? 0 : -1,
        onClick: () => onSelect(view.key),
      },
      view.label,
    )),
  );
}

export function footer(collection) {
  return h(
    'p',
    { class: 'footer' },
    `Everything stays in this browser • ${pluralize(collection.responsesParsed, 'Shopee response')} read`,
  );
}

function summaryLine({ mode, productCount, shopCount, reviewCount, reviewTotal }) {
  if (mode === CollectionMode.REVIEWS) {
    return h(
      'p',
      { class: 'collect-count' },
      h('strong', null, formatCount(reviewCount)),
      ` ${reviewCount === 1 ? 'review' : 'reviews'} collected`,
      reviewTotal ? ` of ${formatCount(reviewTotal)}` : null,
    );
  }

  return h(
    'p',
    { class: 'collect-count' },
    h('strong', null, formatCount(productCount)),
    ` ${productCount === 1 ? 'product' : 'products'} • `,
    h('strong', null, formatCount(shopCount)),
    ` ${shopCount === 1 ? 'shop' : 'shops'} ${mode === CollectionMode.BROWSE ? 'seen in this tab' : 'collected'}`,
  );
}

function walkRow({ mode, isWalking, isBusy, pages, actions }) {
  const isReviews = mode === CollectionMode.REVIEWS;

  if (isWalking) {
    return h(
      'div',
      { class: 'toolbar' },
      h('button', { type: 'button', class: 'button button-primary', onClick: actions.stopPageWalk }, 'Stop loading'),
    );
  }

  return h(
    'div',
    { class: 'toolbar' },
    h(
      'select',
      {
        class: 'select',
        'aria-label': isReviews ? 'Number of review pages to load' : 'Number of result pages to load',
        dataset: { focusKey: 'walk-pages' },
        onChange: (event) => actions.setWalkPages(Number(event.target.value)),
      },
      (isReviews ? REVIEW_PAGE_COUNTS : LISTING_PAGE_COUNTS).map((count) => h('option', { value: count, selected: count === pages }, `+${count} ${count === 1 ? 'page' : 'pages'}`)),
    ),
    h('button', { type: 'button', class: 'button button-primary', disabled: isBusy, onClick: actions.startPageWalk }, isReviews ? 'Load more reviews' : 'Load more pages'),
  );
}

function detailRows({ details, detailTargetCount, detailCount, isBusy, actions }) {
  if (details.running) {
    const total = Math.max(1, details.total);
    const where = details.mode === DetailRunMode.BACKGROUND ? 'Loading product details in a background window' : 'Loading product details';

    return [
      h(
        'div',
        { class: 'meter', role: 'progressbar', 'aria-label': where, 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': details.done },
        h('div', { class: 'meter-fill', style: { '--ratio': String(Math.min(1, details.done / total)) } }),
      ),
      h('p', { class: 'muted' }, `${where} • ${formatCount(details.done)} of ${formatCount(details.total)}${details.failed > 0 ? ` • ${formatCount(details.failed)} failed` : ''}`),
      h('div', { class: 'toolbar' }, h('button', { type: 'button', class: 'button button-primary', onClick: actions.stopDetailRun }, 'Stop loading details')),
    ];
  }

  return [
    details.stopReason ? h('p', { class: 'muted' }, DETAIL_STOP_MESSAGES[details.stopReason](details)) : null,
    h(
      'div',
      { class: 'toolbar' },
      h(
        'select',
        {
          class: 'select',
          'aria-label': 'Number of products to load details for',
          disabled: isBusy,
          dataset: { focusKey: 'detail-count' },
          onChange: (event) => actions.setDetailCount(Number(event.target.value)),
        },
        DETAIL_RUN_COUNTS.map((count) => h('option', { value: count, selected: count === detailCount }, `${count} products`)),
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'button button-primary',
          disabled: isBusy || detailTargetCount === 0,
          title: detailTargetCount === 0 ? 'Every collected product already has its details' : 'Loads descriptions, variations and specifications without opening each product',
          onClick: actions.startDetailRun,
        },
        'Load product details',
      ),
    ),
  ];
}

function exportRow({ mode, productCount, reviewCount, isBusy, actions }) {
  const isReviews = mode === CollectionMode.REVIEWS;
  const isEmpty = isReviews ? reviewCount === 0 && productCount === 0 : productCount === 0;

  return h(
    'div',
    { class: 'toolbar' },
    isReviews
      ? h('button', { type: 'button', class: 'button', disabled: reviewCount === 0, onClick: actions.exportReviewsCsv }, 'Export reviews CSV')
      : [
        h('button', { type: 'button', class: 'button', disabled: productCount === 0, onClick: actions.exportProductsCsv }, 'Export products CSV'),
        h('button', { type: 'button', class: 'button', disabled: productCount === 0, onClick: actions.exportShopsCsv }, 'Export shops CSV'),
      ],
    h('button', { type: 'button', class: 'button', disabled: isEmpty, onClick: actions.exportJson }, 'Export JSON'),
    h('button', { type: 'button', class: 'button', disabled: isEmpty || isBusy, title: 'Clear everything collected in this tab', onClick: actions.resetCollection }, 'Clear'),
  );
}

function walkProgress(mode, walk) {
  const requested = Math.max(1, walk.pagesRequested);
  const added = Math.max(0, walk.collected - walk.startCollected);
  const noun = mode === CollectionMode.REVIEWS ? 'review' : 'product';
  const verb = mode === CollectionMode.REVIEWS ? 'Loading reviews' : 'Loading pages';

  return [
    h(
      'div',
      {
        class: 'meter',
        role: 'progressbar',
        'aria-label': verb,
        'aria-valuemin': 0,
        'aria-valuemax': requested,
        'aria-valuenow': walk.pagesLoaded,
      },
      h('div', { class: 'meter-fill', style: { '--ratio': String(Math.min(1, walk.pagesLoaded / requested)) } }),
    ),
    h('p', { class: 'muted' }, `${verb} • ${formatCount(walk.pagesLoaded)} of ${pluralize(requested, 'page')} • ${pluralize(added, `new ${noun}`)}`),
  ];
}

function idleMessage(mode, walk) {
  const sameTarget = walk.target === MODE_TARGETS[mode];

  return (sameTarget ? WALK_STOP_MESSAGES[walk.stopReason] : null) ?? IDLE_MESSAGES[mode];
}
