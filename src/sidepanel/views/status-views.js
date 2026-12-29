import { RouteKind } from '../../shared/constants.js';
import { h } from '../utils/dom.js';
import { emptyState } from './components.js';

const DETECTING_MESSAGES = Object.freeze({
  [RouteKind.SEARCH]: {
    title: 'Waiting for search results',
    body: 'The panel fills in when Shopee loads the results for this search. Scroll a little, or reload the tab if nothing appears.',
  },
  [RouteKind.CATEGORY]: {
    title: 'Waiting for this category',
    body: 'The panel fills in when Shopee loads the products in this category. Scroll a little, or reload the tab if nothing appears.',
  },
  [RouteKind.SHOP]: {
    title: 'Waiting for the shop',
    body: 'The panel fills in when Shopee loads this shop’s details. Reload the tab if nothing appears. If this page is not a shop, open a search, category, shop or product instead.',
  },
  [RouteKind.PRODUCT]: {
    title: 'Waiting for the product',
    body: 'The panel fills in when Shopee loads this product’s details. Reload the tab if nothing appears.',
  },
});

export function loadingView() {
  return [h('p', { class: 'muted', role: 'status' }, 'Loading…')];
}

export function notShopeeView() {
  return [
    emptyState({
      title: 'Open Shopee in this tab',
      body: 'Go to a Shopee search, category, shop or product page, for example shopee.co.id. Its analytics appear here.',
    }),
  ];
}

export function detectingView({ routeKind, onReload }) {
  const message = DETECTING_MESSAGES[routeKind] ?? DETECTING_MESSAGES[RouteKind.SEARCH];

  return [emptyState({ ...message, action: reloadButton(onReload) })];
}

export function unreachableView({ onReload }) {
  return [
    emptyState({
      title: 'Reload this tab to start',
      body: 'The extension cannot read this tab yet. This happens when it was installed or updated after the tab opened.',
      action: reloadButton(onReload),
    }),
  ];
}

function reloadButton(onReload) {
  return h('button', { type: 'button', class: 'button button-primary', onClick: onReload }, 'Reload tab');
}
