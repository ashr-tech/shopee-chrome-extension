export function needsDetails(item) {
  return item.detailedAt == null;
}

export function selectDetailTargets(items, limit) {
  return items
    .filter(needsDetails)
    .slice(0, limit)
    .map((item) => ({ itemKey: item.key, shopId: item.shopId, itemId: item.itemId }));
}

export function detailLookupPath(target, timezoneOffsetMinutes) {
  const params = new URLSearchParams({
    item_id: target.itemId,
    shop_id: target.shopId,
    tz_offset_minutes: String(timezoneOffsetMinutes),
    detail_level: '0',
  });

  return `/api/v4/pdp/get_pc?${params}`;
}
