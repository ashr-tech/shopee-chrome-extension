const IMAGE_HOST_TEMPLATE = 'img.susercontent.com';
const THUMBNAIL_SUFFIX = '_tn';

export function productUrl(host, item) {
  return `https://${host}/product/${item.shopId}/${item.itemId}`;
}

export function shopUrl(host, shop) {
  return shop.username ? `https://${host}/${encodeURIComponent(shop.username)}` : `https://${host}/shop/${shop.shopId}`;
}

export function searchUrl(host, keyword) {
  return `https://${host}/search?keyword=${encodeURIComponent(keyword)}`;
}

export function imageUrl(region, hash, { thumbnail = true } = {}) {
  if (!region || !hash) {
    return null;
  }

  if (/^https?:\/\//.test(hash)) {
    return hash;
  }

  return `https://down-${region.imageRegion}.${IMAGE_HOST_TEMPLATE}/file/${hash}${thumbnail ? THUMBNAIL_SUFFIX : ''}`;
}
