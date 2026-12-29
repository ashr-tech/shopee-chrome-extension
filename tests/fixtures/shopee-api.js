export const HOST = 'shopee.co.id';
const ORIGIN = `https://${HOST}`;

const PRICE_SCALE = 100_000;
const DEFAULT_CTIME = 1_700_000_000;

export function itemBasic({
  itemId,
  shopId,
  name,
  price,
  priceMax = price,
  priceBeforeDiscount = null,
  sold = 0,
  historicalSold = 0,
  rating = 4.8,
  ratingCounts = [100, 1, 1, 3, 10, 85],
  ctime = DEFAULT_CTIME,
  isMall = false,
  isPreferred = false,
  location = 'KOTA JAKARTA BARAT',
  brand = '',
  shopName = null,
  likes = 10,
  stock = 50,
  images = 5,
  freeShipping = true,
  categoryId = 100001,
}) {
  return {
    itemid: Number(itemId),
    shopid: Number(shopId),
    name,
    currency: 'IDR',
    price: price * PRICE_SCALE,
    price_min: price * PRICE_SCALE,
    price_max: priceMax * PRICE_SCALE,
    price_before_discount: priceBeforeDiscount ? priceBeforeDiscount * PRICE_SCALE : 0,
    raw_discount: priceBeforeDiscount ? Math.round((1 - price / priceBeforeDiscount) * 100) : 0,
    sold,
    historical_sold: historicalSold,
    item_rating: { rating_star: rating, rating_count: ratingCounts, rcount_with_context: 40, rcount_with_image: 12 },
    cmt_count: ratingCounts[0],
    ctime,
    is_official_shop: isMall,
    is_preferred_plus_seller: isPreferred,
    shop_location: location,
    brand,
    shop_name: shopName,
    liked_count: likes,
    stock,
    images: Array.from({ length: images }, (_, index) => `image-${itemId}-${index}`),
    image: `image-${itemId}-0`,
    video_info_list: [],
    show_free_shipping: freeShipping,
    catid: categoryId,
  };
}

export function searchItemsFrame({ keyword, offset = 0, items, ads = [], totalCount = 1234, by = 'relevancy', extraParams = '' }) {
  const query = `by=${by}&keyword=${encodeURIComponent(keyword)}&limit=60&newest=${offset}&order=desc&page_type=search&scenario=PAGE_GLOBAL_SEARCH&version=2${extraParams}`;

  return {
    request: { url: `${ORIGIN}/api/v4/search/search_items?${query}`, method: 'GET', body: null },
    text: JSON.stringify({
      total_count: totalCount,
      nomore: false,
      items: items.map((item, index) => ({
        itemid: item.itemid,
        shopid: item.shopid,
        adsid: ads.includes(index) ? 7000 + index : null,
        item_basic: item,
      })),
    }),
  };
}

export function shopItemsFrame({ shopId, offset = 0, items }) {
  return {
    request: { url: `${ORIGIN}/api/v4/shop/search_items?filter_sold_out=1&limit=30&offset=${offset}&order=desc&shopid=${shopId}&sort_by=pop`, method: 'GET', body: null },
    text: JSON.stringify({ error: 0, data: { total_count: items.length, items: items.map((item) => ({ item_basic: item })) } }),
  };
}

export function shopDetail({ shopId, username, name, followers = 25_000, products = 320 }) {
  return {
    shopid: Number(shopId),
    name,
    account: { username, portrait: `portrait-${shopId}` },
    follower_count: followers,
    item_count: products,
    rating_star: 4.9,
    rating_good: 9000,
    rating_normal: 600,
    rating_bad: 400,
    response_rate: 97,
    response_time: 1800,
    ctime: 1_600_000_000,
    shop_location: 'KOTA SURABAYA',
    is_official_shop: false,
    is_preferred_plus_seller: true,
    last_active_time: 1_700_000_500,
  };
}

export function shopDetailFrame(shop) {
  return {
    request: { url: `${ORIGIN}/api/v4/shop/get_shop_detail?sort_sold_out=0&username=${shop.account.username}`, method: 'GET', body: null },
    text: JSON.stringify({ error: 0, data: shop }),
  };
}

export function productDetailFrame({ itemId, shopId, title, price, priceBeforeDiscount, shop, models = [], attributes = [], description = '' }) {
  return {
    request: { url: `${ORIGIN}/api/v4/pdp/get_pc?item_id=${itemId}&shop_id=${shopId}`, method: 'GET', body: null },
    text: JSON.stringify({
      data: {
        item: {
          item_id: Number(itemId),
          shop_id: Number(shopId),
          title,
          currency: 'IDR',
          ctime: DEFAULT_CTIME,
          stock: 120,
          brand: 'Acme',
          description,
          attributes,
          models,
          tier_variations: [{ name: 'Size', options: ['S', 'M', 'L'] }],
          categories: [{ catid: 100001, display_name: 'Pakaian Pria' }, { catid: 100002, display_name: 'Kemeja' }],
        },
        product_price: {
          price: { single_value: price * PRICE_SCALE },
          price_before_discount: { single_value: priceBeforeDiscount * PRICE_SCALE },
          discount: Math.round((1 - price / priceBeforeDiscount) * 100),
        },
        product_review: {
          rating_star: 4.7,
          rating_count: [200, 4, 6, 10, 30, 150],
          total_rating_count: 200,
          historical_sold: 1500,
          liked_count: 340,
        },
        product_images: { images: ['a', 'b', 'c', 'd', 'e', 'f'], video: { video_id: 'v1' } },
        shop_detailed: shop,
      },
    }),
  };
}

export function rating({ id, itemId, shopId, stars, comment = '', ctime = DEFAULT_CTIME, author = 'buyer1', variation = null, images = 0, likes = 0, reply = null, tags = [] }) {
  return {
    cmtid: Number(id),
    itemid: Number(itemId),
    shopid: Number(shopId),
    rating_star: stars,
    comment,
    ctime,
    author_username: author,
    anonymous: false,
    images: Array.from({ length: images }, (_, index) => `photo-${index}`),
    videos: [],
    like_count: likes,
    product_items: [{ itemid: Number(itemId), shopid: Number(shopId), name: 'Product', model_name: variation }],
    tags,
    ItemRatingReply: reply ? { comment: reply, ctime: ctime + 3600 } : null,
  };
}

export function ratingsFrame({ itemId, shopId, ratings, offset = 0, summary = null }) {
  return {
    request: { url: `${ORIGIN}/api/v2/item/get_ratings?filter=0&flag=1&itemid=${itemId}&limit=6&offset=${offset}&shopid=${shopId}&type=0`, method: 'GET', body: null },
    text: JSON.stringify({ error: 0, data: { ratings, item_rating_summary: summary } }),
  };
}

export function hintFrame(prefix, keywords) {
  return {
    request: { url: `${ORIGIN}/api/v4/search/search_hint?keyword=${encodeURIComponent(prefix)}&search_type=0&version=1`, method: 'GET', body: null },
    text: JSON.stringify({ keywords: keywords.map((keyword) => ({ keyword })) }),
  };
}
