import { PageWalkStopReason, WalkTarget } from '../shared/constants.js';

const STEP_INTERVAL_MS = 1000;
const PAGE_WAIT_STEPS = 12;
const MAX_DURATION_MS = 5 * 60 * 1000;

const NEXT_BUTTON_SELECTORS = Object.freeze([
  '.shopee-page-controller .shopee-icon-button--right',
  '.shopee-mini-page-controller__next-btn',
]);

const IDLE_STATUS = Object.freeze({
  running: false,
  target: null,
  scope: null,
  routeKey: null,
  pagesRequested: 0,
  pagesLoaded: 0,
  startCollected: 0,
  collected: 0,
  stopReason: null,
});

export class PageWalker {
  #countCaptures;
  #countCollected;
  #onChange;
  #timer = null;
  #status = IDLE_STATUS;
  #captures = 0;
  #waitSteps = 0;
  #turnDue = false;
  #startedAt = 0;

  constructor({ countCaptures, countCollected, onChange }) {
    this.#countCaptures = countCaptures;
    this.#countCollected = countCollected;
    this.#onChange = onChange;
  }

  status() {
    return { ...this.#status };
  }

  start({ target, pages, scope, routeKey }) {
    clearInterval(this.#timer);

    const collected = this.#countCollected(scope);

    this.#status = { running: true, target, scope, routeKey, pagesRequested: pages, pagesLoaded: 0, startCollected: collected, collected, stopReason: null };
    this.#captures = this.#countCaptures(scope);
    this.#waitSteps = 0;
    this.#turnDue = false;
    this.#startedAt = Date.now();

    if (!this.#turnPage()) {
      return;
    }

    this.#timer = setInterval(() => this.#step(), STEP_INTERVAL_MS);
    this.#onChange();
  }

  stop(reason = PageWalkStopReason.STOPPED) {
    if (!this.#status.running) {
      return;
    }

    clearInterval(this.#timer);
    this.#timer = null;
    this.#status = { ...this.#status, running: false, collected: this.#countCollected(this.#status.scope), stopReason: reason };
    this.#onChange();
  }

  #step() {
    if (Date.now() - this.#startedAt > MAX_DURATION_MS) {
      this.stop(PageWalkStopReason.TIMEOUT);

      return;
    }

    if (this.#turnDue) {
      this.#turnDue = false;
      this.#turnPage();

      return;
    }

    const captures = this.#countCaptures(this.#status.scope);

    if (captures > this.#captures) {
      this.#captures = captures;
      this.#waitSteps = 0;
      this.#status = { ...this.#status, pagesLoaded: this.#status.pagesLoaded + 1, collected: this.#countCollected(this.#status.scope) };

      if (this.#status.pagesLoaded >= this.#status.pagesRequested) {
        this.stop(PageWalkStopReason.TARGET_REACHED);

        return;
      }

      this.#turnDue = true;
      this.#onChange();

      return;
    }

    this.#waitSteps += 1;

    if (this.#waitSteps >= PAGE_WAIT_STEPS) {
      this.stop(PageWalkStopReason.END_OF_PAGES);
    }
  }

  #turnPage() {
    const button = findNextButton(this.#status.target);

    if (button) {
      if (isDisabled(button)) {
        this.stop(PageWalkStopReason.END_OF_PAGES);

        return false;
      }

      button.scrollIntoView({ block: 'center' });
      button.click();

      return true;
    }

    if (this.#status.target === WalkTarget.LISTING) {
      goToNextListingPage();

      return true;
    }

    this.stop(PageWalkStopReason.NO_PAGER);

    return false;
  }
}

function findNextButton(target) {
  const buttons = NEXT_BUTTON_SELECTORS
    .flatMap((selector) => [...document.querySelectorAll(selector)])
    .filter((button) => button.checkVisibility?.() ?? true);

  return target === WalkTarget.REVIEWS ? buttons.at(-1) ?? null : buttons[0] ?? null;
}

function isDisabled(button) {
  return button.disabled || button.getAttribute('aria-disabled') === 'true' || /disabled/i.test(button.className);
}

function goToNextListingPage() {
  const url = new URL(location.href);
  const page = Number(url.searchParams.get('page') ?? '0');

  url.searchParams.set('page', String((Number.isFinite(page) ? page : 0) + 1));
  history.pushState(history.state, '', url);
  window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
}
