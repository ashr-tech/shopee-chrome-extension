import { shopUrl } from '../shopee/urls.js';
import { toCsv } from './csv.js';

export function shopsToCsv(rows, { host }) {
  const columns = [
    { header: 'rank', read: (row) => row.rank },
    { header: 'shop_id', read: (row) => row.shopId },
    { header: 'username', read: (row) => row.username },
    { header: 'name', read: (row) => row.name },
    { header: 'url', read: (row) => shopUrl(host, row) },
    { header: 'mall', read: (row) => (row.isMall ? 1 : 0) },
    { header: 'location', read: (row) => row.location },
    { header: 'products', read: (row) => row.products },
    { header: 'monthly_sold', read: (row) => row.monthlySold },
    { header: 'est_monthly_revenue', read: (row) => row.revenue },
    { header: 'sales_share_percent', read: (row) => roundTo(row.salesShare, 2) },
    { header: 'revenue_share_percent', read: (row) => roundTo(row.revenueShare, 2) },
    { header: 'average_price', read: (row) => roundTo(row.averagePrice, 2) },
    { header: 'best_position', read: (row) => row.bestPosition },
    { header: 'followers', read: (row) => row.followers },
    { header: 'shop_rating', read: (row) => row.rating },
  ];

  return toCsv(columns, rows.map((row, index) => ({ ...row, rank: index + 1 })));
}

function roundTo(value, digits) {
  return value == null ? null : Number(value.toFixed(digits));
}
