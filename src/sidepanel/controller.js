import { buildReport } from '../shared/analytics/report-builder.js';
import { needsDetails } from '../shared/collection/detail-targets.js';
import { MessageType, RouteKind, TrackedKind } from '../shared/constants.js';
import { isShopeeUrl } from '../shared/shopee/regions.js';
import { imageUrl, productUrl, searchUrl, shopUrl } from '../shared/shopee/urls.js';
import { ENTITY_INDEX_KEY, HistoryStore, entityKeyOf, historyKeyFor } from '../shared/storage/history-store.js';
import { chartRegistry } from './charts/chart-registry.js';
import { tooltip } from './charts/tooltip.js';
import { PreferencesStore, ViewKey } from './services/preferences-store.js';
import { exportKeywordsCsv, exportProductsCsv, exportReportJson, exportReviewsCsv, exportShopsCsv } from './services/report-export.js';
import { TabBridge } from './services/tab-bridge.js';
import { captureFocus, h, replaceContent, restoreFocus } from './utils/dom.js';
import { formatCount, formatFullCount, formatMoneyRange } from './utils/format.js';
import { ROUTE_KIND_LABELS, sortLabel } from './utils/labels.js';
import { CollectionMode, collectionPanel, entityHeader, footer, viewTabs } from './views/dashboard-chrome.js';
import { keywordsView } from './views/keywords-view.js';
import { overviewView } from './views/overview-view.js';
import { productView } from './views/product-view.js';
import { PRODUCTS_PAGE_SIZE, ProductFilter, ProductSort, productsView } from './views/products-view.js';
import { REVIEWS_PAGE_SIZE, ReviewFilter, ReviewSort, reviewsView } from './views/reviews-view.js';
import { shopView } from './views/shop-view.js';
import { SHOPS_PAGE_SIZE, shopsView } from './views/shops-view.js';
import { detectingView, loadingView, notShopeeView, unreachableView } from './views/status-views.js';
import { toolsView } from './views/tools-view.js';
import { TrackingFilter, trackingView } from './views/tracking-view.js';

const REFRESH_THROTTLE_MS = 800;
const SELECT_INTERACTION_GRACE_MS = 4000;

const PanelStatus = Object.freeze({
  LOADING: 'loading',
  NOT_SHOPEE: 'not-shopee',
  DETECTING: 'detecting',
  UNREACHABLE: 'unreachable',
  READY: 'ready',
});

const VIEW_LABELS = Object.freeze({
  [ViewKey.OVERVIEW]: 'Overview',
  [ViewKey.PRODUCTS]: 'Products',
  [ViewKey.KEYWORDS]: 'Keywords',
  [ViewKey.SHOPS]: 'Shops',
  [ViewKey.PRODUCT]: 'Product',
  [ViewKey.REVIEWS]: 'Reviews',
  [ViewKey.SHOP]: 'Shop',
  [ViewKey.TRACKING]: 'Tracking',
  [ViewKey.TOOLS]: 'Tools',
});

const ROUTE_VIEWS = Object.freeze({
  [RouteKind.SEARCH]: [ViewKey.OVERVIEW, ViewKey.PRODUCTS, ViewKey.KEYWORDS, ViewKey.SHOPS, ViewKey.TRACKING, ViewKey.TOOLS],
  [RouteKind.CATEGORY]: [ViewKey.OVERVIEW, ViewKey.PRODUCTS, ViewKey.KEYWORDS, ViewKey.SHOPS, ViewKey.TRACKING, ViewKey.TOOLS],
  [RouteKind.SHOP]: [ViewKey.SHOP, ViewKey.PRODUCTS, ViewKey.KEYWORDS, ViewKey.TRACKING, ViewKey.TOOLS],
  [RouteKind.PRODUCT]: [ViewKey.PRODUCT, ViewKey.REVIEWS, ViewKey.TRACKING, ViewKey.TOOLS],
  [RouteKind.OTHER]: [ViewKey.OVERVIEW, ViewKey.PRODUCTS, ViewKey.SHOPS, ViewKey.TRACKING, ViewKey.TOOLS],
});

const COLLECTION_MODES = Object.freeze({
  [RouteKind.PRODUCT]: CollectionMode.REVIEWS,
  [RouteKind.OTHER]: CollectionMode.BROWSE,
});

const DEFAULT_PRODUCTS_QUERY = Object.freeze({ search: '', filter: ProductFilter.ALL, sort: ProductSort.POSITION, limit: PRODUCTS_PAGE_SIZE });
const DEFAULT_REVIEWS_QUERY = Object.freeze({ search: '', filter: ReviewFilter.ALL, sort: ReviewSort.NEWEST, limit: REVIEWS_PAGE_SIZE });
const DEFAULT_SHOPS_QUERY = Object.freeze({ limit: SHOPS_PAGE_SIZE });
const DEFAULT_TRACKING_QUERY = Object.freeze({ kind: TrackingFilter.ALL, expanded: [] });
const DEFAULT_TOOLS = Object.freeze({ seed: null, title: null, description: null, price: null });

export class SidePanelController {
  #root;
  #bridge = new TabBridge((revision) => this.#handleRemoteChange(revision));
  #preferencesStore = new PreferencesStore();
  #historyStore = new HistoryStore();
  #preferences = null;
  #windowId = null;
  #tabId = null;
  #status = PanelStatus.LOADING;
  #tabState = null;
  #report = null;
  #entities = [];
  #histories = new Map();
  #productsQuery = { ...DEFAULT_PRODUCTS_QUERY };
  #reviewsQuery = { ...DEFAULT_REVIEWS_QUERY };
  #shopsQuery = { ...DEFAULT_SHOPS_QUERY };
  #trackingQuery = { ...DEFAULT_TRACKING_QUERY };
  #rankQuery = '';
  #tools = { ...DEFAULT_TOOLS };
  #refreshToken = 0;
  #refreshTimer = null;
  #deferredRenderTimer = null;
  #selectInteractionAt = 0;

  #actions = {
    startPageWalk: () => this.#sendToTab({ type: MessageType.START_PAGE_WALK, pages: this.#walkPages() }),
    stopPageWalk: () => this.#sendToTab({ type: MessageType.STOP_PAGE_WALK }),
    setWalkPages: (pages) => this.#updatePreferences(this.#isProductRoute() ? { reviewPages: pages } : { listingPages: pages }),
    resetCollection: () => this.#sendToTab({ type: MessageType.RESET_COLLECTION }),
    startExplore: (seed) => this.#sendToTab({ type: MessageType.START_KEYWORD_EXPLORE, seed }),
    stopExplore: () => this.#sendToTab({ type: MessageType.STOP_KEYWORD_EXPLORE }),
    startDetailRun: () => this.#sendToTab({ type: MessageType.START_DETAIL_RUN, count: this.#preferences.detailCount }),
    stopDetailRun: () => this.#sendToTab({ type: MessageType.STOP_DETAIL_RUN }),
    setDetailCount: (detailCount) => this.#updatePreferences({ detailCount }),
    exportProductsCsv: () => exportProductsCsv({ name: this.#exportName(), host: this.#tabState.region.host, rows: this.#report.rows, shops: this.#tabState.shops }),
    exportShopsCsv: () => exportShopsCsv({ name: this.#exportName(), host: this.#tabState.region.host, ranking: this.#report.shopRanking }),
    exportReviewsCsv: () => exportReviewsCsv({ name: this.#exportName(), ratings: this.#tabState.ratings }),
    exportKeywordsCsv: (suggestions, seed) => exportKeywordsCsv({ name: seed, host: this.#tabState.region.host, suggestions }),
    exportJson: () => exportReportJson({ name: this.#exportName(), tabState: this.#tabState, report: this.#report }),
  };

  constructor(root) {
    this.#root = root;
  }

  async start() {
    this.#render();
    this.#trackSelectInteractions();

    this.#preferences = await this.#preferencesStore.load();
    this.#entities = await this.#historyStore.listEntities();
    this.#windowId = (await chrome.windows.getCurrent()).id;

    chrome.tabs.onActivated.addListener(({ tabId, windowId }) => {
      if (windowId === this.#windowId) {
        this.#selectTab(tabId);
      }
    });

    chrome.tabs.onUpdated.addListener((tabId, changeInfo) => this.#handleTabUpdated(tabId, changeInfo));
    chrome.storage.onChanged.addListener((changes, areaName) => this.#handleStorageChange(changes, areaName));

    const [activeTab] = await chrome.tabs.query({ active: true, windowId: this.#windowId });

    this.#selectTab(activeTab?.id ?? null);
  }

  #selectTab(tabId) {
    this.#tabId = tabId;
    this.#tabState = null;
    this.#resetQueries();

    if (tabId === null) {
      this.#bridge.disconnect();
    } else {
      this.#bridge.connect(tabId);
    }

    this.#refresh();
  }

  #resetQueries() {
    this.#productsQuery = { ...DEFAULT_PRODUCTS_QUERY };
    this.#reviewsQuery = { ...DEFAULT_REVIEWS_QUERY };
    this.#shopsQuery = { ...DEFAULT_SHOPS_QUERY };
    this.#rankQuery = '';
    this.#tools = { ...DEFAULT_TOOLS };
  }

  #handleTabUpdated(tabId, changeInfo) {
    if (tabId !== this.#tabId) {
      return;
    }

    if (changeInfo.status === 'complete') {
      this.#bridge.connect(tabId);
      this.#refresh();

      return;
    }

    if (changeInfo.url || changeInfo.status === 'loading') {
      this.#scheduleRefresh();
    }
  }

  #handleRemoteChange(revision) {
    if (revision !== this.#tabState?.revision) {
      this.#scheduleRefresh();
    }
  }

  #handleStorageChange(changes, areaName) {
    if (areaName !== 'local') {
      return;
    }

    let changed = false;

    if (changes[ENTITY_INDEX_KEY]) {
      this.#entities = Object.values(changes[ENTITY_INDEX_KEY].newValue ?? {}).sort((left, right) => right.lastSeenAt - left.lastSeenAt);
      changed = true;
    }

    for (const entityKey of this.#histories.keys()) {
      const change = changes[historyKeyFor(entityKey)];

      if (change) {
        this.#histories.set(entityKey, change.newValue ?? []);
        changed = true;
      }
    }

    if (changed) {
      this.#render();
    }
  }

  #scheduleRefresh() {
    if (this.#refreshTimer !== null) {
      return;
    }

    this.#refreshTimer = setTimeout(() => {
      this.#refreshTimer = null;
      this.#refresh();
    }, REFRESH_THROTTLE_MS);
  }

  async #refresh() {
    const token = ++this.#refreshToken;
    const { status, tabState } = await this.#loadTabState(this.#tabId);

    if (token !== this.#refreshToken) {
      return;
    }

    this.#status = status;
    this.#tabState = tabState;
    this.#report = status === PanelStatus.READY ? buildReport(tabState) : null;

    const entity = this.#currentEntity();

    if (entity) {
      await this.#loadHistory(entityKeyOf(entity.kind, entity.key));

      if (token !== this.#refreshToken) {
        return;
      }
    }

    this.#render();
  }

  async #loadTabState(tabId) {
    if (tabId === null) {
      return { status: PanelStatus.NOT_SHOPEE, tabState: null };
    }

    const tab = await chrome.tabs.get(tabId).catch(() => null);

    if (!tab || !isShopeeUrl(tab.url)) {
      return { status: PanelStatus.NOT_SHOPEE, tabState: null };
    }

    try {
      const tabState = await this.#bridge.request(tabId, { type: MessageType.GET_TAB_STATE });

      if (!this.#bridge.isConnected) {
        this.#bridge.connect(tabId);
      }

      return { status: isContextReady(tabState) ? PanelStatus.READY : PanelStatus.DETECTING, tabState };
    } catch {
      return { status: tab.status === 'loading' ? PanelStatus.LOADING : PanelStatus.UNREACHABLE, tabState: null };
    }
  }

  async #loadHistory(entityKey) {
    if (this.#histories.has(entityKey)) {
      return;
    }

    this.#histories.set(entityKey, await this.#historyStore.load(entityKey));
  }

  async #sendToTab(message) {
    try {
      await this.#bridge.request(this.#tabId, message);
    } catch {
      this.#status = PanelStatus.UNREACHABLE;
      this.#render();

      return;
    }

    this.#refresh();
  }

  #setTracked(entity, tracked) {
    chrome.runtime
      .sendMessage({ type: MessageType.SET_TRACKED, entity: { kind: entity.kind, key: entity.key, name: entity.name, url: entity.url }, tracked })
      .catch((error) => console.error('[Shopee Analytics] Could not update tracking.', error));
  }

  #toggleHistory(entityKey) {
    const expanded = this.#trackingQuery.expanded.includes(entityKey)
      ? this.#trackingQuery.expanded.filter((key) => key !== entityKey)
      : [...this.#trackingQuery.expanded, entityKey];

    this.#trackingQuery = { ...this.#trackingQuery, expanded };
    this.#render();

    if (expanded.includes(entityKey)) {
      this.#loadHistory(entityKey).then(() => this.#render());
    }
  }

  #openKeywordFinder(seed) {
    this.#tools = { ...this.#tools, seed };
    this.#updatePreferences({ views: { ...this.#preferences.views, [this.#tabState.route.kind]: ViewKey.TOOLS } });
    this.#actions.startExplore(seed);
  }

  #updatePreferences(patch) {
    this.#preferences = { ...this.#preferences, ...patch };
    this.#preferencesStore.save(this.#preferences);
    this.#render();
  }

  #updateQuery(name, patch) {
    switch (name) {
      case ViewKey.PRODUCTS:
        this.#productsQuery = { ...this.#productsQuery, ...patch };
        break;

      case ViewKey.REVIEWS:
        this.#reviewsQuery = { ...this.#reviewsQuery, ...patch };
        break;

      case ViewKey.SHOPS:
        this.#shopsQuery = { ...this.#shopsQuery, ...patch };
        break;

      case ViewKey.TRACKING:
        this.#trackingQuery = { ...this.#trackingQuery, ...patch };
        break;

      default:
        return;
    }

    this.#render();
  }

  #isProductRoute() {
    return this.#tabState?.route.kind === RouteKind.PRODUCT;
  }

  #walkPages() {
    return this.#isProductRoute() ? this.#preferences.reviewPages : this.#preferences.listingPages;
  }

  #currentEntity() {
    const state = this.#tabState;

    if (!state || this.#status !== PanelStatus.READY) {
      return null;
    }

    const host = state.region.host;

    switch (state.route.kind) {
      case RouteKind.PRODUCT:
        return { kind: TrackedKind.PRODUCT, key: state.product.key, name: state.product.name, url: productUrl(host, state.product) };

      case RouteKind.SHOP:
        return { kind: TrackedKind.SHOP, key: state.shop.shopId, name: state.shop.name ?? state.shop.username, url: shopUrl(host, state.shop) };

      case RouteKind.SEARCH:
        return { kind: TrackedKind.KEYWORD, key: state.listing.key, name: state.listing.keyword ?? state.route.keyword, url: searchUrl(host, state.route.keyword) };

      default:
        return null;
    }
  }

  #currentHistory() {
    const entity = this.#currentEntity();

    return entity ? this.#histories.get(entityKeyOf(entity.kind, entity.key)) ?? [] : [];
  }

  #exportName() {
    const state = this.#tabState;

    return state.product?.name ?? state.shop?.name ?? state.listing?.keyword ?? state.route.keyword ?? state.route.key ?? 'shopee';
  }

  #render() {
    clearTimeout(this.#deferredRenderTimer);

    if (this.#isChoosingFromSelect()) {
      this.#deferredRenderTimer = setTimeout(() => this.#render(), SELECT_INTERACTION_GRACE_MS);

      return;
    }

    const focus = captureFocus(this.#root);

    tooltip.hide();
    chartRegistry.clear();

    replaceContent(this.#root, this.#buildContent());
    restoreFocus(this.#root, focus);
  }

  #buildContent() {
    const reloadTab = () => chrome.tabs.reload(this.#tabId);

    switch (this.#status) {
      case PanelStatus.NOT_SHOPEE:
        return notShopeeView();

      case PanelStatus.DETECTING:
        return detectingView({ routeKind: this.#tabState.route.kind, onReload: reloadTab });

      case PanelStatus.UNREACHABLE:
        return unreachableView({ onReload: reloadTab });

      case PanelStatus.READY:
        return this.#buildDashboard();

      default:
        return loadingView();
    }
  }

  #buildDashboard() {
    const state = this.#tabState;
    const routeKind = state.route.kind;
    const views = ROUTE_VIEWS[routeKind].map((key) => ({ key, label: VIEW_LABELS[key] }));
    const preferred = this.#preferences.views[routeKind];
    const activeView = views.some((view) => view.key === preferred) ? preferred : views[0].key;

    return [
      entityHeader(this.#headerModel()),
      collectionPanel({
        mode: COLLECTION_MODES[routeKind] ?? CollectionMode.LISTING,
        productCount: state.items.length,
        shopCount: this.#report.shopRanking.shopCount,
        reviewCount: state.ratings.length,
        reviewTotal: this.#report.reviews?.total ?? null,
        walk: state.walk,
        pages: this.#walkPages(),
        details: state.details,
        detailTargetCount: state.items.filter(needsDetails).length,
        detailCount: this.#preferences.detailCount,
        actions: this.#actions,
      }),
      viewTabs({
        views,
        active: activeView,
        onSelect: (view) => this.#updatePreferences({ views: { ...this.#preferences.views, [routeKind]: view } }),
      }),
      h(
        'div',
        { class: 'view', id: 'view-panel', role: 'tabpanel', 'aria-labelledby': `tab-${activeView}` },
        this.#buildActiveView(activeView),
      ),
      footer(state.collection),
    ];
  }

  #headerModel() {
    const state = this.#tabState;
    const { route, region, listing } = state;
    const entity = this.#currentEntity();
    const trackedEntry = entity ? this.#entities.find((entry) => entry.entityKey === entityKeyOf(entity.kind, entity.key)) : null;
    const tracking = entity ? { tracked: Boolean(trackedEntry?.tracked), onToggle: () => this.#setTracked(entity, !trackedEntry?.tracked) } : null;
    const results = listing?.totalCount != null ? `${formatFullCount(listing.totalCount)} results` : null;

    switch (route.kind) {
      case RouteKind.SEARCH:
        return {
          title: `“${route.keyword}”`,
          meta: [ROUTE_KIND_LABELS[route.kind], results, sortLabel(listing.sort), listing.filtered ? 'Filtered' : null, region.country],
          tracking,
        };

      case RouteKind.CATEGORY:
        return {
          title: new Map(state.categories).get(route.key) ?? ROUTE_KIND_LABELS[route.kind],
          meta: [ROUTE_KIND_LABELS[route.kind], results, sortLabel(listing.sort), region.country],
          tracking: null,
        };

      case RouteKind.SHOP:
        return {
          title: state.shop.name ?? state.shop.username,
          meta: [
            state.shop.isMall ? 'Mall shop' : ROUTE_KIND_LABELS[route.kind],
            state.shop.location,
            state.shop.followers != null ? `${formatCount(state.shop.followers)} followers` : null,
            region.country,
          ],
          imageUrl: imageUrl(region, state.shop.portrait),
          tracking,
        };

      case RouteKind.PRODUCT:
        return {
          title: state.product.name,
          meta: [
            state.shop?.name ?? state.product.shopName,
            formatMoneyRange(state.product.priceMin ?? state.product.price, state.product.priceMax, state.product.currency ?? region.currency, { compact: true }),
            region.country,
          ],
          imageUrl: imageUrl(region, state.product.image),
          tracking,
        };

      default:
        return { title: 'Shopee', meta: ['Products seen in this tab', region.country], tracking: null };
    }
  }

  #viewContext() {
    const state = this.#tabState;

    return {
      region: state.region,
      shopsById: new Map(state.shops.map((shop) => [shop.shopId, shop])),
      categories: new Map(state.categories),
      now: Date.now(),
    };
  }

  #buildActiveView(view) {
    const report = this.#report;
    const state = this.#tabState;
    const context = this.#viewContext();

    switch (view) {
      case ViewKey.PRODUCTS:
        return productsView({ report, query: this.#productsQuery, onQueryChange: (patch) => this.#updateQuery(ViewKey.PRODUCTS, patch), context });

      case ViewKey.KEYWORDS:
        return keywordsView({
          report,
          tabState: state,
          history: this.#currentHistory(),
          rankQuery: this.#rankQuery,
          onRankQueryChange: (query) => {
            this.#rankQuery = query;
            this.#render();
          },
          onExplore: (seed) => this.#openKeywordFinder(seed),
          context,
        });

      case ViewKey.SHOPS:
        return shopsView({ report, query: this.#shopsQuery, onQueryChange: (patch) => this.#updateQuery(ViewKey.SHOPS, patch), context });

      case ViewKey.PRODUCT:
        return productView({ report, tabState: state, history: this.#currentHistory(), context });

      case ViewKey.REVIEWS:
        return reviewsView({ report, ratings: state.ratings, query: this.#reviewsQuery, onQueryChange: (patch) => this.#updateQuery(ViewKey.REVIEWS, patch) });

      case ViewKey.SHOP:
        return shopView({ report, tabState: state, history: this.#currentHistory(), categories: context.categories, context });

      case ViewKey.TRACKING:
        return trackingView({
          entities: this.#entities,
          histories: this.#histories,
          query: this.#trackingQuery,
          onQueryChange: (patch) => this.#updateQuery(ViewKey.TRACKING, patch),
          onToggleExpanded: (entityKey) => this.#toggleHistory(entityKey),
          onToggleTracked: (entity, tracked) => this.#setTracked(entity, tracked),
          region: state.region,
        });

      case ViewKey.TOOLS:
        return toolsView({
          tabState: state,
          report,
          tools: this.#tools,
          profit: this.#preferences.profit,
          onToolsChange: (patch) => {
            this.#tools = { ...this.#tools, ...patch };
            this.#render();
          },
          onProfitChange: (patch) => this.#updatePreferences({ profit: { ...this.#preferences.profit, ...patch } }),
          actions: this.#actions,
          context,
        });

      default:
        return overviewView({ report, totalCount: state.listing?.totalCount ?? null, context });
    }
  }

  #trackSelectInteractions() {
    const markInteraction = (event) => {
      if (event.target instanceof HTMLSelectElement) {
        this.#selectInteractionAt = Date.now();
      }
    };

    this.#root.addEventListener('pointerdown', markInteraction);
    this.#root.addEventListener('keydown', markInteraction);
    this.#root.addEventListener('change', () => {
      this.#selectInteractionAt = 0;
    });
  }

  #isChoosingFromSelect() {
    const active = document.activeElement;

    return active instanceof HTMLSelectElement
      && this.#root.contains(active)
      && Date.now() - this.#selectInteractionAt < SELECT_INTERACTION_GRACE_MS;
  }
}

function isContextReady(tabState) {
  switch (tabState.route.kind) {
    case RouteKind.SEARCH:
    case RouteKind.CATEGORY:
      return tabState.listing !== null;

    case RouteKind.SHOP:
      return tabState.shop !== null;

    case RouteKind.PRODUCT:
      return tabState.product !== null;

    default:
      return true;
  }
}
