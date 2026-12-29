import { keywordSnapshot, productSnapshot, shopSnapshot } from '../shared/analytics/snapshots.js';
import { detailLookupPath, selectDetailTargets } from '../shared/collection/detail-targets.js';
import {
  DETAIL_RUN_COUNTS,
  LISTING_PAGE_COUNTS,
  ListingKind,
  LookupResult,
  MessageType,
  PageWalkStopReason,
  REVIEW_PAGE_COUNTS,
  RouteKind,
  WalkTarget,
} from '../shared/constants.js';
import { isSuccessfulPayload, isVerificationPath, isVerificationReply, parseJsonPayload, readResponseFrame } from '../shared/shopee/api-frames.js';
import { regionForHost } from '../shared/shopee/regions.js';
import { parseShopeeRoute } from '../shared/shopee/route-parser.js';
import { ApiClient } from './api-client.js';
import { DetailCollector } from './detail-collector.js';
import { isExtensionContextValid, sendRuntimeMessage } from './extension-context.js';
import { IngestQueue } from './ingest-queue.js';
import { KeywordExplorer } from './keyword-explorer.js';
import { NavigationWatcher } from './navigation-watcher.js';
import { NetworkBridge } from './network-bridge.js';
import { PageSession, listingScope, ratingScope } from './page-session.js';
import { PageWalker } from './page-walker.js';
import { PanelPorts } from './panel-ports.js';
import { SnapshotRecorder } from './snapshot-recorder.js';

const CHANGE_FLUSH_DELAY_MS = 400;
const MAX_ITEMS_IN_STATE = 3000;
const REFERENCE_LISTING_SIZE = 60;
const HINT_LOOKUP_PATH = '/api/v4/search/search_hint';
const CLAIM_TIMEOUT_MS = 5000;
const WORKER_POLL_MS = 500;
const WORKER_TASK_TIMEOUT_MS = 20_000;
const MIN_WORKER_DWELL_MS = 2000;
const MAX_WORKER_DWELL_MS = 3500;
const NO_TASK = Object.freeze({ task: null });

export function start({ bufferedFrames }) {
  if (!isExtensionContextValid()) {
    return;
  }

  new ContentController().start(bufferedFrames);
}

class ContentController {
  #session = new PageSession();
  #queue = new IngestQueue((detail) => this.#ingest(detail));
  #bridge = new NetworkBridge((detail) => this.#queue.push(detail));
  #api = new ApiClient();
  #navigation = new NavigationWatcher(() => this.#handleNavigation());
  #panelPorts = new PanelPorts();
  #recorder = new SnapshotRecorder();
  #revision = 0;
  #flushTimer = null;
  #isDetailWorker = false;

  #walker = new PageWalker({
    countCaptures: (scope) => this.#session.captureCount(scope),
    countCollected: (scope) => this.#session.collectedCount(scope),
    onChange: () => this.#markChanged(),
  });

  #explorer = new KeywordExplorer({
    lookup: (prefix) => this.#lookupHints(prefix),
    onChange: () => this.#markChanged(),
  });

  #details = new DetailCollector({
    lookup: (target) => this.#lookupDetails(target),
    startBackground: (targets) => this.#startDetailWorker(targets),
    cancelBackground: () => sendRuntimeMessage({ type: MessageType.CANCEL_DETAIL_WORKER }).catch(() => {}),
    onChange: () => this.#markChanged(),
  });

  #handleMessage = (message, _sender, sendResponse) => {
    switch (message?.type) {
      case MessageType.GET_TAB_STATE:
        sendResponse(this.#buildState());

        return false;

      case MessageType.START_PAGE_WALK:
        sendResponse({ ok: this.#startPageWalk(message.pages) });

        return false;

      case MessageType.STOP_PAGE_WALK:
        this.#walker.stop(PageWalkStopReason.STOPPED);
        sendResponse({ ok: true });

        return false;

      case MessageType.START_KEYWORD_EXPLORE:
        sendResponse({ ok: this.#explorer.start(message.seed) });

        return false;

      case MessageType.STOP_KEYWORD_EXPLORE:
        this.#explorer.stop();
        sendResponse({ ok: true });

        return false;

      case MessageType.START_DETAIL_RUN:
        sendResponse({ ok: this.#startDetailRun(message.count) });

        return false;

      case MessageType.STOP_DETAIL_RUN:
        this.#details.stop();
        sendResponse({ ok: true });

        return false;

      case MessageType.DETAIL_RESULT:
        this.#applyDetailResult(message);
        sendResponse({ ok: true });

        return false;

      case MessageType.DETAIL_WORKER_FINISHED:
        this.#details.finishBackground(message.stopReason);
        sendResponse({ ok: true });

        return false;

      case MessageType.RESET_COLLECTION:
        this.#walker.stop(PageWalkStopReason.STOPPED);
        this.#explorer.stop();
        this.#details.stop();
        this.#session.reset();
        this.#markChanged();
        sendResponse({ ok: true });

        return false;

      default:
        return false;
    }
  };

  async start(bufferedFrames) {
    try {
      this.#listen(bufferedFrames);
    } catch (error) {
      this.#dispose();

      // A reload of the extension while this tab is starting leaves this copy without an extension to talk to.
      if (isExtensionContextValid()) {
        throw error;
      }

      return;
    }

    const claim = await this.#claimDetailTask();

    if (claim.task) {
      this.#runDetailWorkerTask(claim.task);
    }
  }

  #listen(bufferedFrames) {
    this.#bridge.connect();
    this.#api.connect();
    bufferedFrames.forEach((detail) => this.#queue.push(detail));
    this.#navigation.start();
    this.#panelPorts.listen();

    chrome.runtime.onMessage.addListener(this.#handleMessage);
  }

  #dispose() {
    this.#bridge.disconnect();
    this.#api.disconnect();
    this.#queue.clear();
    this.#navigation.stop();
    this.#walker.stop(PageWalkStopReason.STOPPED);
    this.#explorer.stop();
    this.#details.stop();
    this.#panelPorts.close();
    clearTimeout(this.#flushTimer);
  }

  #ingest(detail) {
    if (!isExtensionContextValid()) {
      this.#dispose();

      return;
    }

    const frame = readResponseFrame(detail);

    if (frame && this.#session.ingestFrame(frame)) {
      this.#markChanged();
    }
  }

  #handleNavigation() {
    const status = this.#walker.status();

    if (status.running && status.routeKey !== routeKeyOf(parseShopeeRoute(location.href))) {
      this.#walker.stop(PageWalkStopReason.NAVIGATED);
    }

    this.#markChanged();
  }

  #startPageWalk(pages) {
    const context = this.#resolveContext();
    const routeKey = routeKeyOf(context.route);

    if (context.route.kind === RouteKind.PRODUCT) {
      this.#walker.start({ target: WalkTarget.REVIEWS, pages: normalizeCount(pages, REVIEW_PAGE_COUNTS), scope: ratingScope(context.route.key), routeKey });

      return true;
    }

    const scope = this.#listingWalkScope(context);

    if (!scope) {
      return false;
    }

    this.#walker.start({ target: WalkTarget.LISTING, pages: normalizeCount(pages, LISTING_PAGE_COUNTS), scope, routeKey });

    return true;
  }

  #listingWalkScope(context) {
    if (context.listing) {
      return listingScope(context.listing.kind, context.listing.key);
    }

    if (context.route.kind === RouteKind.SEARCH) {
      return listingScope(ListingKind.SEARCH, context.route.key);
    }

    if (context.route.kind === RouteKind.SHOP && context.shop) {
      return listingScope(ListingKind.SHOP, context.shop.shopId);
    }

    return null;
  }

  #startDetailRun(count) {
    const context = this.#resolveContext();
    const targets = selectDetailTargets(context.items, normalizeCount(count, DETAIL_RUN_COUNTS));

    return this.#details.start(targets);
  }

  async #lookupDetails(target) {
    const path = detailLookupPath(target, -new Date().getTimezoneOffset());
    const result = await this.#lookup(path);

    if (result !== LookupResult.LOADED) {
      return result;
    }

    return this.#session.item(target.itemKey)?.detailedAt != null ? LookupResult.LOADED : LookupResult.MISSING;
  }

  async #lookup(path) {
    const reply = await this.#api.request(path);
    const payload = parseJsonPayload(reply.text);

    if (isVerificationReply(reply.status, payload)) {
      return LookupResult.VERIFICATION;
    }

    if (reply.status !== 200 || !isSuccessfulPayload(payload)) {
      return LookupResult.MISSING;
    }

    if (this.#session.ingestFrame({ request: { url: new URL(path, location.origin).href, method: 'GET', body: null }, text: reply.text })) {
      this.#markChanged();
    }

    return LookupResult.LOADED;
  }

  async #startDetailWorker(targets) {
    const response = await sendRuntimeMessage({ type: MessageType.BEGIN_DETAIL_WORKER, targets, host: location.host }).catch(() => null);

    return Boolean(response?.ok);
  }

  #applyDetailResult({ item, shop, loaded }) {
    if (this.#session.mergeExternal({ items: item ? [item] : [], shops: shop ? [shop] : [] })) {
      this.#markChanged();
    }

    this.#details.applyBackgroundResult({ loaded });
  }

  async #claimDetailTask() {
    const timeout = new Promise((resolve) => setTimeout(() => resolve(NO_TASK), CLAIM_TIMEOUT_MS));
    const claim = sendRuntimeMessage({ type: MessageType.CLAIM_DETAIL_TASK }).catch(() => NO_TASK);

    return (await Promise.race([claim, timeout])) ?? NO_TASK;
  }

  async #runDetailWorkerTask(task) {
    this.#isDetailWorker = true;

    const item = await this.#waitForDetails(task.itemKey);
    const verification = isVerificationPath(location.pathname);

    if (item && !verification) {
      await wait(MIN_WORKER_DWELL_MS + Math.random() * (MAX_WORKER_DWELL_MS - MIN_WORKER_DWELL_MS));
    }

    await sendRuntimeMessage({
      type: MessageType.FINISH_DETAIL_TASK,
      item,
      shop: item ? this.#session.shop(item.shopId) : null,
      loaded: item !== null,
      verification,
    }).catch((error) => console.warn('[Shopee Analytics] Could not report product details.', error));
  }

  async #waitForDetails(itemKey) {
    const deadline = Date.now() + WORKER_TASK_TIMEOUT_MS;

    while (Date.now() < deadline && !isVerificationPath(location.pathname)) {
      const item = this.#session.item(itemKey);

      if (item?.detailedAt != null) {
        return item;
      }

      await wait(WORKER_POLL_MS);
    }

    return null;
  }

  #lookupHints(prefix) {
    return this.#lookup(`${HINT_LOOKUP_PATH}?keyword=${encodeURIComponent(prefix)}&search_type=0&version=1`);
  }

  #markChanged() {
    this.#revision += 1;

    if (this.#flushTimer === null) {
      this.#flushTimer = setTimeout(() => this.#flushChanges(), CHANGE_FLUSH_DELAY_MS);
    }
  }

  #flushChanges() {
    this.#flushTimer = null;

    if (!isExtensionContextValid()) {
      this.#dispose();

      return;
    }

    if (!this.#isDetailWorker) {
      this.#recorder.record(this.#currentSnapshot(this.#resolveContext()));
    }

    this.#panelPorts.broadcast({ type: MessageType.TAB_STATE_CHANGED, revision: this.#revision });
  }

  #resolveContext() {
    const route = parseShopeeRoute(location.href);

    switch (route.kind) {
      case RouteKind.SEARCH:
        return this.#listingContext(route, this.#session.listingFor(ListingKind.SEARCH, [route.key]));

      case RouteKind.CATEGORY:
        return this.#listingContext(route, this.#session.listingFor(ListingKind.CATEGORY, route.categoryIds));

      case RouteKind.SHOP:
        return this.#shopContext(route);

      case RouteKind.PRODUCT: {
        const product = this.#session.item(route.key);

        return { route, listing: null, items: product ? [product] : [], product, shop: this.#session.shop(route.shopId) };
      }

      default:
        return { route, listing: null, items: this.#session.recentItems(MAX_ITEMS_IN_STATE), product: null, shop: null };
    }
  }

  #listingContext(route, listing) {
    const items = listing ? this.#session.itemsByKeys(listing.entries.map((entry) => entry.itemKey)) : [];

    return { route, listing, items, product: null, shop: null };
  }

  #shopContext(route) {
    const shop = route.shopId ? this.#session.shop(route.shopId) : this.#session.shopByUsername(route.username);

    if (!shop) {
      return { route, listing: null, items: [], product: null, shop: null };
    }

    return {
      route,
      listing: this.#session.listingFor(ListingKind.SHOP, [shop.shopId]),
      items: this.#session.itemsOfShop(shop.shopId),
      product: null,
      shop,
    };
  }

  #referenceListing(context) {
    const listing = this.#session.latestListing(ListingKind.SEARCH);

    if (!listing || (context.route.kind === RouteKind.SEARCH && listing.key === context.route.key)) {
      return null;
    }

    const entries = listing.entries.filter((entry) => entry.position < REFERENCE_LISTING_SIZE);

    return { listing: { ...listing, entries }, items: this.#session.itemsByKeys(entries.map((entry) => entry.itemKey)) };
  }

  #currentSnapshot(context) {
    const region = regionForHost(location.hostname);

    if (!region) {
      return null;
    }

    if (context.product) {
      return productSnapshot(context.product, region);
    }

    if (context.route.kind === RouteKind.SHOP && context.shop) {
      return shopSnapshot(context.shop, region);
    }

    if (context.route.kind === RouteKind.SEARCH && context.listing) {
      return keywordSnapshot(context.listing, context.items, region);
    }

    return null;
  }

  #buildState() {
    const context = this.#resolveContext();
    const product = context.product;
    const ratingKey = context.route.kind === RouteKind.PRODUCT ? context.route.key : null;
    const shopIds = new Set(context.items.map((item) => item.shopId));

    if (context.shop) {
      shopIds.add(context.shop.shopId);
    }

    const categoryIds = [
      ...context.items.map((item) => item.categoryId).filter(Boolean),
      ...(context.route.categoryIds ?? []),
    ];

    return {
      revision: this.#revision,
      url: location.href,
      region: regionForHost(location.hostname),
      route: context.route,
      listing: context.listing,
      items: context.items,
      shops: this.#session.shopsFor(shopIds),
      shop: context.shop,
      product,
      ratings: ratingKey ? this.#session.ratingsFor(ratingKey) : [],
      ratingSummary: ratingKey ? this.#session.ratingSummaryFor(ratingKey) : null,
      reference: this.#referenceListing(context),
      hints: this.#session.hints(),
      categories: this.#session.categoryNames(categoryIds),
      collection: this.#session.stats(),
      walk: this.#walker.status(),
      explorer: this.#explorer.status(),
      details: this.#details.status(),
    };
  }
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function routeKeyOf(route) {
  return `${route.kind}:${route.key}`;
}

function normalizeCount(value, allowed) {
  return allowed.includes(value) ? value : allowed[1];
}
