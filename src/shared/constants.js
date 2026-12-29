export const API_RESPONSE_EVENT = 'spa:api-response';
export const API_REQUEST_EVENT = 'spa:api-request';
export const API_REPLY_EVENT = 'spa:api-reply';

export const PANEL_PORT_NAME = 'spa/panel';

export const LISTING_PAGE_COUNTS = Object.freeze([1, 3, 5, 10]);

export const REVIEW_PAGE_COUNTS = Object.freeze([5, 10, 25, 50]);

export const DETAIL_RUN_COUNTS = Object.freeze([10, 20, 40, 60]);

export const MessageType = Object.freeze({
  GET_TAB_STATE: 'spa/get-tab-state',
  TAB_STATE_CHANGED: 'spa/tab-state-changed',
  START_PAGE_WALK: 'spa/start-page-walk',
  STOP_PAGE_WALK: 'spa/stop-page-walk',
  START_KEYWORD_EXPLORE: 'spa/start-keyword-explore',
  STOP_KEYWORD_EXPLORE: 'spa/stop-keyword-explore',
  RESET_COLLECTION: 'spa/reset-collection',
  RECORD_SNAPSHOT: 'spa/record-snapshot',
  SET_TRACKED: 'spa/set-tracked',
  START_DETAIL_RUN: 'spa/start-detail-run',
  STOP_DETAIL_RUN: 'spa/stop-detail-run',
  BEGIN_DETAIL_WORKER: 'spa/begin-detail-worker',
  CANCEL_DETAIL_WORKER: 'spa/cancel-detail-worker',
  CLAIM_DETAIL_TASK: 'spa/claim-detail-task',
  FINISH_DETAIL_TASK: 'spa/finish-detail-task',
  DETAIL_RESULT: 'spa/detail-result',
  DETAIL_WORKER_FINISHED: 'spa/detail-worker-finished',
});

export const RouteKind = Object.freeze({
  SEARCH: 'search',
  CATEGORY: 'category',
  SHOP: 'shop',
  PRODUCT: 'product',
  OTHER: 'other',
});

export const ListingKind = Object.freeze({
  SEARCH: 'search',
  CATEGORY: 'category',
  SHOP: 'shop',
  RECOMMENDATION: 'recommendation',
});

export const ListingSort = Object.freeze({
  RELEVANCE: 'relevancy',
  LATEST: 'ctime',
  SALES: 'sales',
  PRICE: 'price',
});

export const WalkTarget = Object.freeze({
  LISTING: 'listing',
  REVIEWS: 'reviews',
});

export const PageWalkStopReason = Object.freeze({
  TARGET_REACHED: 'target-reached',
  END_OF_PAGES: 'end-of-pages',
  NO_PAGER: 'no-pager',
  TIMEOUT: 'timeout',
  STOPPED: 'stopped',
  NAVIGATED: 'navigated',
});

export const ExploreStopReason = Object.freeze({
  COMPLETED: 'completed',
  STOPPED: 'stopped',
  BLOCKED: 'blocked',
  VERIFICATION: 'verification',
});

export const LookupResult = Object.freeze({
  LOADED: 'loaded',
  MISSING: 'missing',
  VERIFICATION: 'verification',
});

export const DetailRunMode = Object.freeze({
  PAGE: 'page',
  BACKGROUND: 'background',
});

export const DetailRunStopReason = Object.freeze({
  COMPLETED: 'completed',
  STOPPED: 'stopped',
  BLOCKED: 'blocked',
  VERIFICATION: 'verification',
  WINDOW_CLOSED: 'window-closed',
});

export const TrackedKind = Object.freeze({
  PRODUCT: 'product',
  SHOP: 'shop',
  KEYWORD: 'keyword',
});
