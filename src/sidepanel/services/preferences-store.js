import { DEFAULT_PROFIT_INPUTS } from '../../shared/analytics/profit.js';
import { DETAIL_RUN_COUNTS, LISTING_PAGE_COUNTS, REVIEW_PAGE_COUNTS } from '../../shared/constants.js';

const PREFERENCES_KEY = 'preferences';

export const ViewKey = Object.freeze({
  OVERVIEW: 'overview',
  PRODUCTS: 'products',
  KEYWORDS: 'keywords',
  SHOPS: 'shops',
  PRODUCT: 'product',
  REVIEWS: 'reviews',
  SHOP: 'shop',
  TRACKING: 'tracking',
  TOOLS: 'tools',
});

const DEFAULT_PREFERENCES = Object.freeze({
  listingPages: LISTING_PAGE_COUNTS[1],
  reviewPages: REVIEW_PAGE_COUNTS[1],
  detailCount: DETAIL_RUN_COUNTS[1],
  views: {},
  profit: DEFAULT_PROFIT_INPUTS,
});

export class PreferencesStore {
  async load() {
    const stored = await chrome.storage.local.get(PREFERENCES_KEY);
    const preferences = stored[PREFERENCES_KEY] ?? {};

    return {
      ...DEFAULT_PREFERENCES,
      ...preferences,
      profit: { ...DEFAULT_PROFIT_INPUTS, ...preferences.profit },
    };
  }

  async save(preferences) {
    await chrome.storage.local.set({ [PREFERENCES_KEY]: preferences });
  }
}
