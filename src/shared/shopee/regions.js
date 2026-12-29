const SHOPEE_REGIONS = Object.freeze([
  { host: 'shopee.co.id', country: 'Indonesia', currency: 'IDR', imageRegion: 'id' },
  { host: 'shopee.sg', country: 'Singapore', currency: 'SGD', imageRegion: 'sg' },
  { host: 'shopee.com.my', country: 'Malaysia', currency: 'MYR', imageRegion: 'my' },
  { host: 'shopee.ph', country: 'Philippines', currency: 'PHP', imageRegion: 'ph' },
  { host: 'shopee.co.th', country: 'Thailand', currency: 'THB', imageRegion: 'th' },
  { host: 'shopee.vn', country: 'Vietnam', currency: 'VND', imageRegion: 'vn' },
  { host: 'shopee.tw', country: 'Taiwan', currency: 'TWD', imageRegion: 'tw' },
  { host: 'shopee.com.br', country: 'Brazil', currency: 'BRL', imageRegion: 'br' },
  { host: 'shopee.com.mx', country: 'Mexico', currency: 'MXN', imageRegion: 'mx' },
  { host: 'shopee.com.co', country: 'Colombia', currency: 'COP', imageRegion: 'co' },
  { host: 'shopee.cl', country: 'Chile', currency: 'CLP', imageRegion: 'cl' },
]);

const SHOPEE_HOSTS = Object.freeze(SHOPEE_REGIONS.map((region) => region.host));

export const SHOPEE_URL_PATTERNS = Object.freeze(SHOPEE_HOSTS.map((host) => `https://${host}/*`));

export function regionForHost(hostname) {
  const host = String(hostname ?? '').replace(/^www\./, '');

  return SHOPEE_REGIONS.find((region) => region.host === host) ?? null;
}

export function isShopeeUrl(href) {
  try {
    return regionForHost(new URL(href).hostname) !== null;
  } catch {
    return false;
  }
}
