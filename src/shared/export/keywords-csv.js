import { searchUrl } from '../shopee/urls.js';
import { toCsv } from './csv.js';

export function keywordsToCsv(suggestions, { host }) {
  const columns = [
    { header: 'keyword', read: (suggestion) => suggestion.text },
    { header: 'words', read: (suggestion) => suggestion.words },
    { header: 'found_with', read: (suggestion) => suggestion.prefix },
    { header: 'contains_seed', read: (suggestion) => (suggestion.containsSeed ? 1 : 0) },
    { header: 'search_url', read: (suggestion) => searchUrl(host, suggestion.text) },
  ];

  return toCsv(columns, suggestions);
}
