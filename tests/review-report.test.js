import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { StarSource, buildReviewReport } from '../src/shared/analytics/review-report.js';

const JAN = new Date(2026, 0, 15).getTime();
const FEB = new Date(2026, 1, 10).getTime();

function review(id, stars, overrides = {}) {
  return { id: String(id), itemKey: '5.55', stars, text: '', createdAt: JAN, author: 'buyer', variation: null, mediaCount: 0, likes: 0, tags: [], reply: null, ...overrides };
}

describe('buildReviewReport', () => {
  const ratings = [
    review(1, 5, { text: 'Bahan adem dan jahitan rapi', variation: 'Hitam, L', mediaCount: 2, tags: ['Kualitas bagus'] }),
    review(2, 5, { text: 'Bahan adem, ukuran pas', variation: 'Hitam, L', reply: 'Terima kasih' }),
    review(3, 4, { variation: 'Putih, M', createdAt: FEB, tags: ['Kualitas bagus'] }),
    review(4, 1, { text: 'Jahitan lepas, bahan tipis', variation: 'Putih, M', createdAt: FEB }),
    review(5, 2, { text: 'Bahan tipis sekali', createdAt: FEB }),
  ];

  it('uses Shopee’s star counts when they are known', () => {
    const report = buildReviewReport({ ratings, summary: { total: 900, counts: [10, 20, 30, 140, 700] } });

    assert.equal(report.collected, 5);
    assert.equal(report.total, 900);
    assert.equal(report.starSource, StarSource.SHOPEE);
    assert.deepEqual(report.starCounts, [10, 20, 30, 140, 700]);
    assert.deepEqual(report.collectedStarCounts, [1, 1, 0, 1, 2]);
  });

  it('falls back to the collected reviews and measures their shares', () => {
    const report = buildReviewReport({ ratings });

    assert.equal(report.starSource, StarSource.COLLECTED);
    assert.equal(report.averageStars, 3.4);
    assert.equal(report.shares.withText, 80);
    assert.equal(report.shares.withMedia, 20);
    assert.equal(report.shares.withReply, 20);
    assert.equal(report.shares.negative, 40);
  });

  it('groups reviews by month, variation, word and tag', () => {
    const report = buildReviewReport({ ratings });

    assert.deepEqual(report.monthly.map((month) => month.reviews), [2, 3]);
    assert.deepEqual(report.variations.map((variation) => [variation.name, variation.reviews]), [['Hitam, L', 2], ['Putih, M', 2]]);
    assert.equal(report.words.find((word) => word.term === 'bahan').reviews, 4);
    assert.equal(report.negativeWords.find((word) => word.term === 'tipis').reviews, 2);
    assert.deepEqual(report.tags, [{ tag: 'Kualitas bagus', reviews: 2 }]);
    assert.equal(report.oldestAt, JAN);
    assert.equal(report.newestAt, FEB);
  });
});
