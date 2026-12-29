import { keywordsToCsv } from '../../shared/export/keywords-csv.js';
import { productsToCsv } from '../../shared/export/products-csv.js';
import { reviewsToCsv } from '../../shared/export/reviews-csv.js';
import { shopsToCsv } from '../../shared/export/shops-csv.js';

const UTF8_BOM = '\uFEFF';
const CSV_TYPE = 'text/csv;charset=utf-8';
const FALLBACK_NAME = 'shopee';
const MAX_NAME_LENGTH = 40;

export function exportProductsCsv({ name, host, rows, shops }) {
  const shopNames = new Map(shops.map((shop) => [shop.shopId, shop.name]));
  const csv = productsToCsv(rows.map((row) => ({ ...row, shopName: shopNames.get(row.item.shopId) ?? null })), { host });

  downloadFile(exportFileName(name, 'products', 'csv'), `${UTF8_BOM}${csv}`, CSV_TYPE);
}

export function exportShopsCsv({ name, host, ranking }) {
  downloadFile(exportFileName(name, 'shops', 'csv'), `${UTF8_BOM}${shopsToCsv(ranking.rows, { host })}`, CSV_TYPE);
}

export function exportReviewsCsv({ name, ratings }) {
  downloadFile(exportFileName(name, 'reviews', 'csv'), `${UTF8_BOM}${reviewsToCsv(ratings)}`, CSV_TYPE);
}

export function exportKeywordsCsv({ name, host, suggestions }) {
  downloadFile(exportFileName(name, 'keywords', 'csv'), `${UTF8_BOM}${keywordsToCsv(suggestions, { host })}`, CSV_TYPE);
}

export function exportReportJson({ name, tabState, report }) {
  const listing = tabState.listing;
  const keyword = report.keyword;

  const exportDocument = {
    generatedAt: new Date().toISOString(),
    sourceUrl: tabState.url,
    country: tabState.region?.country ?? null,
    route: tabState.route,
    listing: listing
      ? { kind: listing.kind, key: listing.key, keyword: listing.keyword, sort: listing.sort, filtered: listing.filtered, totalCount: listing.totalCount }
      : null,
    results: listing?.entries ?? [],
    product: tabState.product,
    shop: tabState.shop,
    market: report.market,
    keyword: keyword
      ? {
        keyword: keyword.keyword,
        totalCount: keyword.totalCount,
        firstPage: keyword.firstPage,
        difficulty: keyword.difficulty,
        opportunity: keyword.opportunity,
        titleTerms: keyword.titleTerms,
        adKeywords: keyword.adKeywords,
      }
      : null,
    titleTerms: report.titleTerms,
    shops: report.shopRanking.rows,
    productQuality: report.product?.quality ?? null,
    productDescription: report.product?.description ?? null,
    reviews: report.reviews,
    items: tabState.items,
    ratings: tabState.ratings,
  };

  downloadFile(exportFileName(name, 'report', 'json'), JSON.stringify(exportDocument, null, 2), 'application/json');
}

function exportFileName(name, contents, extension) {
  const base = String(name ?? FALLBACK_NAME)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_NAME_LENGTH)
    .replace(/-+$/g, '') || FALLBACK_NAME;

  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    '-',
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
  ].join('');

  return `shopee-analytics-${base}-${contents}-${stamp}.${extension}`;
}

function downloadFile(fileName, content, mimeType) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const anchor = Object.assign(document.createElement('a'), { href: url, download: fileName });

  document.body.append(anchor);
  anchor.click();
  anchor.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
