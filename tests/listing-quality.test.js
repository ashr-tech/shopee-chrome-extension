import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CheckKey, CheckStatus, analyzeTitle, assessListing, scoreChecks } from '../src/shared/analytics/listing-quality.js';

function statusOf(checks, key) {
  return checks.find((check) => check.key === key)?.status;
}

describe('analyzeTitle', () => {
  it('passes a clear title that uses the keyword and popular words', () => {
    const checks = analyzeTitle('Kemeja Flanel Pria Lengan Panjang Premium Katun Slim Fit', {
      brand: null,
      keywordTokens: ['kemeja', 'flanel'],
      popularTerms: ['premium', 'katun', 'oversize'],
    });

    assert.equal(statusOf(checks, CheckKey.TITLE_LENGTH), CheckStatus.PASS);
    assert.equal(statusOf(checks, CheckKey.TITLE_REPEATS), CheckStatus.PASS);
    assert.equal(statusOf(checks, CheckKey.TITLE_CAPS), CheckStatus.PASS);
    assert.equal(statusOf(checks, CheckKey.BRAND), CheckStatus.UNKNOWN);
    assert.equal(statusOf(checks, CheckKey.KEYWORD), CheckStatus.PASS);
    assert.equal(statusOf(checks, CheckKey.POPULAR_TERMS), CheckStatus.PASS);
  });

  it('flags capitals, repeated words, symbols and a missing keyword', () => {
    const checks = analyzeTitle('KEMEJA MURAH MURAH MURAH MURAH 🔥🔥🔥🔥🔥🔥 TERLARIS', { keywordTokens: ['flanel', 'pria'] });
    const repeats = checks.find((check) => check.key === CheckKey.TITLE_REPEATS);

    assert.equal(statusOf(checks, CheckKey.TITLE_CAPS), CheckStatus.FAIL);
    assert.equal(repeats.status, CheckStatus.FAIL);
    assert.deepEqual(repeats.detail, { word: 'murah', times: 4 });
    assert.equal(statusOf(checks, CheckKey.TITLE_SYMBOLS), CheckStatus.FAIL);
    assert.equal(statusOf(checks, CheckKey.KEYWORD), CheckStatus.FAIL);
  });
});

describe('assessListing', () => {
  it('scores only the checks it has information for', () => {
    const item = {
      name: 'Kemeja Flanel Pria Lengan Panjang Bahan Katun Premium',
      brand: 'Acme',
      imageCount: 9,
      hasVideo: true,
      descriptionLength: null,
      attributes: null,
      variations: [{ name: 'Size', options: ['S', 'M'] }],
      rating: 4.9,
      ratingCount: 120,
      stock: 0,
      discountPercent: 10,
      freeShipping: null,
    };

    const { score, checks } = assessListing(item);

    assert.equal(statusOf(checks, CheckKey.BRAND), CheckStatus.WARN);
    assert.equal(statusOf(checks, CheckKey.DESCRIPTION), CheckStatus.UNKNOWN);
    assert.equal(statusOf(checks, CheckKey.STOCK), CheckStatus.FAIL);
    assert.equal(statusOf(checks, CheckKey.FREE_SHIPPING), CheckStatus.UNKNOWN);
    assert.equal(score, scoreChecks(checks));
    assert.ok(score > 70 && score < 100);
  });

  it('returns no score when nothing can be checked', () => {
    assert.equal(scoreChecks([{ key: CheckKey.VIDEO, status: CheckStatus.UNKNOWN }]), null);
  });
});
