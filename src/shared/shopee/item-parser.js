import {
  firstCount,
  firstNumber,
  firstPrice,
  isObject,
  itemKeyOf,
  readCount,
  readFlag,
  readId,
  readPrice,
  readText,
  readTimestamp,
} from './values.js';

export const ITEM_ID_KEYS = Object.freeze(['itemid', 'item_id']);
export const SHOP_ID_KEYS = Object.freeze(['shopid', 'shop_id']);

const NESTED_ITEM_KEYS = Object.freeze(['item_basic', 'item_data', 'item_card_displayed_asset']);

const ITEM_SIGNAL_KEYS = Object.freeze([
  'price',
  'price_min',
  'item_rating',
  'historical_sold',
  'sold',
  'item_card_display_price',
  'item_basic',
  'item_data',
]);

const NO_BRAND = /^(0|-|no ?brand|non ?brand|tidak ada merek|tanpa merek|sem marca|sin marca|không thương hiệu)$/i;
const SellerFlag = Object.freeze({
  OFFICIAL_SHOP: 'OFFICIAL_SHOP',
  PREFERRED: 'PREFERRED',
  PREFERRED_PLUS: 'PREFERRED_PLUS',
});
const MAX_MODELS = 200;
const MAX_ATTRIBUTES = 40;
const MAX_DESCRIPTION_LENGTH = 10_000;

export function flattenItemSource(source) {
  if (!isObject(source)) {
    return null;
  }

  const nested = NESTED_ITEM_KEYS.map((key) => source[key]).filter(isObject);
  const merged = Object.assign({}, source, ...nested);

  return {
    ...merged,
    displayPrice: source.item_card_display_price ?? merged.item_card_display_price ?? null,
    soldCount: source.item_card_display_sold_count ?? merged.item_card_display_sold_count ?? null,
    shopData: source.shop_data ?? source.shop_info ?? merged.shop_data ?? null,
  };
}

export function itemKeyFromSource(source) {
  const item = flattenItemSource(source);
  const itemId = readId(item, ITEM_ID_KEYS);
  const shopId = readId(item, SHOP_ID_KEYS);

  return itemId && shopId ? itemKeyOf(shopId, itemId) : null;
}

export function isItemLike(value) {
  if (!isObject(value) || !ITEM_SIGNAL_KEYS.some((key) => key in value)) {
    return false;
  }

  const item = flattenItemSource(value);

  return readId(item, ITEM_ID_KEYS) !== null
    && readId(item, SHOP_ID_KEYS) !== null
    && (readText(item.name) ?? readText(item.title)) !== null;
}

export function isDetailContainer(value) {
  return isObject(value)
    && isObject(value.item)
    && readId(value.item, ITEM_ID_KEYS) !== null
    && (isObject(value.product_review) || isObject(value.product_price) || isObject(value.shop_detailed));
}

export function detailItemSource(container) {
  const item = container.item;
  const review = isObject(container.product_review) ? container.product_review : {};
  const pricing = isObject(container.product_price) ? container.product_price : {};
  const media = isObject(container.product_images) ? container.product_images : {};
  const price = isObject(pricing.price) ? pricing.price : {};
  const before = isObject(pricing.price_before_discount) ? pricing.price_before_discount : {};

  return {
    ...item,
    price: item.price ?? price.single_value ?? price.range_min,
    price_min: item.price_min ?? price.range_min ?? price.single_value,
    price_max: item.price_max ?? price.range_max ?? price.single_value,
    price_before_discount: item.price_before_discount ?? before.single_value ?? before.range_min,
    raw_discount: item.raw_discount ?? pricing.discount,
    historical_sold: item.historical_sold ?? review.historical_sold,
    cmt_count: item.cmt_count ?? review.total_rating_count,
    liked_count: item.liked_count ?? review.liked_count,
    item_rating: item.item_rating ?? {
      rating_star: review.rating_star,
      rating_count: review.rating_count,
      rcount_with_context: review.rcount_with_context,
      rcount_with_image: review.rcount_with_image,
    },
    images: item.images ?? media.images,
    video_info_list: item.video_info_list ?? (isObject(media.video) ? [media.video] : media.videos),
  };
}

export function parseItem(source, { capturedAt }) {
  const item = flattenItemSource(source);
  const itemId = readId(item, ITEM_ID_KEYS);
  const shopId = readId(item, SHOP_ID_KEYS);
  const name = readText(item?.name) ?? readText(item?.title);

  if (!itemId || !shopId || !name) {
    return null;
  }

  const display = isObject(item.displayPrice) ? item.displayPrice : {};
  const sold = isObject(item.soldCount) ? item.soldCount : {};
  const shop = isObject(item.shopData) ? item.shopData : {};
  const rating = isObject(item.item_rating) ? item.item_rating : {};
  const ratingCounts = Array.isArray(rating.rating_count) ? rating.rating_count.map(readCount) : null;

  const price = firstPrice(item.price, display.price, item.price_min);
  const before = firstPrice(item.price_before_discount, item.price_min_before_discount, display.strikethrough_price);
  const priceBeforeDiscount = before !== null && price !== null && before > price ? before : null;
  const ratingValue = firstNumber(rating.rating_star, item.rating_star);
  const sellerFlag = readSellerFlag(item);

  return {
    key: itemKeyOf(shopId, itemId),
    itemId,
    shopId,
    name,
    currency: readText(item.currency),
    price,
    priceMin: firstPrice(item.price_min, item.price),
    priceMax: firstPrice(item.price_max, item.price),
    priceBeforeDiscount,
    discountPercent: readDiscount(item, display, price, priceBeforeDiscount),
    monthlySold: firstCount(item.sold, sold.monthly_sold_count, item.monthly_sold),
    historicalSold: firstCount(item.historical_sold, sold.historical_sold_count, item.historical_sold_count),
    rating: ratingValue !== null && ratingValue > 0 ? ratingValue : null,
    ratingCount: firstCount(ratingCounts?.[0], item.cmt_count),
    ratingBreakdown: ratingCounts && ratingCounts.length >= 6 ? ratingCounts.slice(1, 6).map((count) => count ?? 0) : null,
    ratingsWithText: readCount(rating.rcount_with_context),
    ratingsWithMedia: firstCount(rating.rcount_with_image, rating.rcount_with_media),
    likes: firstCount(item.liked_count, item.like_count),
    stock: firstCount(item.stock, item.normal_stock),
    createdAt: readTimestamp(item.ctime),
    categoryId: readId(item, ['catid', 'cat_id']),
    categoryPath: readCategoryPath(item),
    brand: readBrand(item.brand),
    location: readText(item.shop_location) ?? readText(shop.shop_location),
    shopName: readText(item.shop_name) ?? readText(shop.shop_name),
    isMall: readFlag(item, ['is_official_shop', 'is_mall']) ?? readFlag(shop, ['is_official_shop', 'is_mall']) ?? sellerFlag.isMall,
    isPreferred: sellerFlag.isPreferred ?? readFlag(item, ['is_preferred_plus_seller', 'shopee_verified', 'is_shopee_verified']),
    freeShipping: readFlag(item, ['show_free_shipping', 'is_free_shipping']),
    image: readText(item.image),
    imageCount: Array.isArray(item.images) ? item.images.length : null,
    hasVideo: readVideo(item),
    variations: readVariations(item.tier_variations),
    models: readModels(item.models),
    attributes: readAttributes(item.attributes),
    description: readDescription(item),
    capturedAt,
  };
}

function readDiscount(item, display, price, priceBeforeDiscount) {
  const raw = firstNumber(item.raw_discount, display.discount);

  if (raw !== null && raw > 0 && raw < 100) {
    return raw;
  }

  const text = typeof item.discount === 'string' ? Number.parseFloat(item.discount) : null;

  if (text > 0 && text < 100) {
    return text;
  }

  if (price !== null && priceBeforeDiscount !== null) {
    return Math.round((1 - price / priceBeforeDiscount) * 100);
  }

  return null;
}

function readVideo(item) {
  const videos = Array.isArray(item.video_info_list) ? item.video_info_list : null;

  if (videos?.length > 0) {
    return true;
  }

  return readFlag(item, ['item_has_video']) ?? (videos ? false : null);
}

function readSellerFlag(item) {
  if (!('seller_flag' in item)) {
    return { isMall: null, isPreferred: null };
  }

  const flag = readText(item.seller_flag?.name);

  return {
    isMall: flag === SellerFlag.OFFICIAL_SHOP,
    isPreferred: flag === SellerFlag.PREFERRED || flag === SellerFlag.PREFERRED_PLUS,
  };
}

function readDescription(item) {
  const plain = typeof item.description === 'string' ? item.description.trim() : '';

  if (plain) {
    return plain.slice(0, MAX_DESCRIPTION_LENGTH);
  }

  const paragraphs = item.rich_text_description?.paragraph_list;

  if (!Array.isArray(paragraphs)) {
    return null;
  }

  const text = paragraphs.map((paragraph) => readText(paragraph?.text)).filter(Boolean).join('\n');

  return text ? text.slice(0, MAX_DESCRIPTION_LENGTH) : null;
}

function readBrand(value) {
  const brand = readText(value);

  return brand && !NO_BRAND.test(brand) ? brand : null;
}

function readCategoryPath(item) {
  const source = Array.isArray(item.categories) ? item.categories : Array.isArray(item.fe_categories) ? item.fe_categories : null;

  if (!source) {
    return null;
  }

  const path = source
    .map((category) => ({ id: readId(category, ['catid', 'cat_id']), name: readText(category?.display_name) ?? readText(category?.name) }))
    .filter((category) => category.id && category.name);

  return path.length > 0 ? path : null;
}

function readVariations(value) {
  if (!Array.isArray(value)) {
    return null;
  }

  return value
    .filter(isObject)
    .map((tier) => ({
      name: readText(tier.name) ?? '',
      options: Array.isArray(tier.options) ? tier.options.map(readText).filter(Boolean) : [],
    }))
    .filter((tier) => tier.options.length > 0);
}

function readModels(value) {
  if (!Array.isArray(value)) {
    return null;
  }

  return value
    .slice(0, MAX_MODELS)
    .filter(isObject)
    .map((model) => ({
      id: readId(model, ['modelid', 'model_id']),
      name: readText(model.name) ?? '',
      price: readPrice(model.price),
      stock: firstCount(model.stock, model.normal_stock),
      sold: readCount(model.sold),
    }))
    .filter((model) => model.name || model.price !== null);
}

function readAttributes(value) {
  if (!Array.isArray(value)) {
    return null;
  }

  return value
    .slice(0, MAX_ATTRIBUTES)
    .filter(isObject)
    .map((attribute) => ({ name: readText(attribute.name), value: readText(attribute.value) }))
    .filter((attribute) => attribute.name && attribute.value);
}
