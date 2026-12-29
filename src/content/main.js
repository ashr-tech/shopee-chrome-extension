import { keywordSnapshot, productSnapshot, shopSnapshot } from '../shared/analytics/snapshots.js';
import { LISTING_PAGE_COUNTS, ListingKind, MessageType, PageWalkStopReason, REVIEW_PAGE_COUNTS, RouteKind, WalkTarget } from '../shared/constants.js';
import { isSuccessfulPayload, parseJsonPayload, readResponseFrame } from '../shared/shopee/api-frames.js';
import { regionForHost } from '../shared/shopee/regions.js';
import { parseShopeeRoute } from '../shared/shopee/route-parser.js';
import { ApiClient } from './api-client.js';
import { isExtensionContextValid } from './extension-context.js';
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

export function start({ bufferedFrames }) {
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

  #walker = new PageWalker({
    countCaptures: (scope) => this.#session.captureCount(scope),
    countCollected: (scope) => this.#session.collectedCount(scope),
    onChange: () => this.#markChanged(),
  });

  #explorer = new KeywordExplorer({
    lookup: (prefix) => this.#lookupHints(prefix),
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

      case MessageType.RESET_COLLECTION:
        this.#walker.stop(PageWalkStopReason.STOPPED);
        this.#explorer.stop();
        this.#session.reset();
        this.#markChanged();
        sendResponse({ ok: true });

        return false;

      default:
        return false;
    }
  };

  start(bufferedFrames) {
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

  async #lookupHints(prefix) {
    const path = `${HINT_LOOKUP_PATH}?keyword=${encodeURIComponent(prefix)}&search_type=0&version=1`;
    const reply = await this.#api.request(path);
    const payload = reply.status === 200 ? parseJsonPayload(reply.text) : null;

    if (!isSuccessfulPayload(payload)) {
      return false;
    }

    const frame = { request: { url: new URL(path, location.origin).href, method: 'GET', body: null }, text: reply.text };

    if (this.#session.ingestFrame(frame)) {
      this.#markChanged();
    }

    return true;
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

    this.#recorder.record(this.#currentSnapshot(this.#resolveContext()));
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
    };
  }
}

function routeKeyOf(route) {
  return `${route.kind}:${route.key}`;
}

function normalizeCount(value, allowed) {
  return allowed.includes(value) ? value : allowed[1];
}
