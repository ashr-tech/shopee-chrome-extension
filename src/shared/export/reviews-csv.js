import { toCsv } from './csv.js';

const COLUMNS = Object.freeze([
  { header: 'review_id', read: (rating) => rating.id },
  { header: 'item_key', read: (rating) => rating.itemKey },
  { header: 'created_at', read: (rating) => (rating.createdAt != null ? new Date(rating.createdAt).toISOString() : null) },
  { header: 'stars', read: (rating) => rating.stars },
  { header: 'author', read: (rating) => rating.author },
  { header: 'variation', read: (rating) => rating.variation },
  { header: 'likes', read: (rating) => rating.likes },
  { header: 'media_count', read: (rating) => rating.mediaCount },
  { header: 'tags', read: (rating) => rating.tags.join('; ') },
  { header: 'seller_reply', read: (rating) => rating.reply },
  { header: 'text', read: (rating) => rating.text },
]);

export function reviewsToCsv(ratings) {
  return toCsv(COLUMNS, ratings);
}
