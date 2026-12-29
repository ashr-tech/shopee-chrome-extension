import { findAll } from './json-walker.js';
import { isObject, readId, readText } from './values.js';

export function parseCategories(payload) {
  return findAll(payload, (value) => isObject(value) && readId(value, ['catid', 'cat_id']) !== null && readCategoryName(value) !== null)
    .map((value) => ({
      id: readId(value, ['catid', 'cat_id']),
      name: readCategoryName(value),
      parentId: readId(value, ['parent_catid', 'parent_cat_id']),
    }));
}

function readCategoryName(value) {
  return readText(value.display_name) ?? readText(value.name);
}
