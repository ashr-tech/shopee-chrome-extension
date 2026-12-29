import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { analyzeDescription, contactCount } from '../src/shared/analytics/description-report.js';
import { CheckKey, CheckStatus, analyzeDescriptionChecks, assessListing } from '../src/shared/analytics/listing-quality.js';

const DESCRIPTION = [
  'Kemeja flanel pria bahan katun premium, adem dan nyaman dipakai 🔥',
  '',
  'Ukuran: M lebar dada 52 cm, panjang 72 cm. Berat 250 gr.',
  'Kemeja ini cocok untuk kerja maupun santai.',
  '#kemejaflanel #kemejapria #KemejaPria',
].join('\n');

function statusOf(checks, key) {
  return checks.find((check) => check.key === key)?.status;
}

describe('analyzeDescription', () => {
  const analysis = analyzeDescription(DESCRIPTION, {
    title: 'Kemeja Flanel Pria Slim Fit',
    keywordTokens: ['kemeja', 'flanel'],
    popularTerms: ['katun', 'oversize', 'kemeja'],
  });

  it('measures the text', () => {
    assert.equal(analysis.lines, 4);
    assert.equal(analysis.emoji, 1);
    assert.equal(analysis.measurements, 3);
    assert.deepEqual(analysis.hashtags, ['#kemejaflanel', '#kemejapria']);
    assert.equal(analysis.text, DESCRIPTION);
  });

  it('counts the most used words and their share of all words', () => {
    const kemeja = analysis.topTerms.find((term) => term.term === 'kemeja');

    assert.equal(analysis.topTerms[0].term, 'kemeja');
    assert.equal(kemeja.count, 2);
    assert.equal(kemeja.density, (2 / analysis.words) * 100);
    assert.deepEqual(analysis.overused, []);
  });

  it('checks which keyword, title and popular words appear', () => {
    assert.deepEqual(analysis.keyword, { total: 2, used: ['kemeja', 'flanel'], missing: [] });
    assert.deepEqual(analysis.titleTerms.missing, ['slim', 'fit']);
    assert.deepEqual(analysis.popularTerms, { total: 2, used: ['katun'], missing: ['oversize'] });
  });

  it('finds contact details but not Shopee links', () => {
    const contacts = analyzeDescription('Order via WhatsApp 0812-3456-7890 atau www.tokoku.com, katalog di shopee.co.id/tokoku');

    assert.deepEqual(contacts.contacts, { phones: 1, links: 1, messaging: 1 });
    assert.equal(contactCount(contacts), 3);
    assert.equal(contactCount(analysis), 0);
  });

  it('flags words repeated far too often', () => {
    const stuffed = analyzeDescription('murah '.repeat(8) + 'kemeja bagus');

    assert.deepEqual(stuffed.overused, ['murah']);
  });

  it('returns nothing for an empty description', () => {
    assert.equal(analyzeDescription('   '), null);
    assert.equal(analyzeDescription(null), null);
  });
});

describe('description checks', () => {
  it('passes a complete description and fails one with contact details', () => {
    const good = analyzeDescriptionChecks(analyzeDescription(`${DESCRIPTION}\n${'Detail bahan dan jahitan rapi. '.repeat(8)}`, { keywordTokens: ['kemeja', 'flanel'] }), { keywordTokens: ['kemeja', 'flanel'] });
    const bad = analyzeDescriptionChecks(analyzeDescription('Hubungi 081234567890'), {});

    assert.equal(statusOf(good, CheckKey.DESCRIPTION), CheckStatus.PASS);
    assert.equal(statusOf(good, CheckKey.DESCRIPTION_KEYWORD), CheckStatus.PASS);
    assert.equal(statusOf(good, CheckKey.DESCRIPTION_HASHTAGS), CheckStatus.PASS);
    assert.equal(statusOf(good, CheckKey.DESCRIPTION_MEASUREMENTS), CheckStatus.PASS);
    assert.equal(statusOf(good, CheckKey.DESCRIPTION_CONTACTS), CheckStatus.PASS);
    assert.equal(statusOf(bad, CheckKey.DESCRIPTION), CheckStatus.FAIL);
    assert.equal(statusOf(bad, CheckKey.DESCRIPTION_KEYWORD), undefined);
    assert.equal(statusOf(bad, CheckKey.DESCRIPTION_HASHTAGS), CheckStatus.WARN);
    assert.equal(statusOf(bad, CheckKey.DESCRIPTION_CONTACTS), CheckStatus.FAIL);
  });

  it('skips description checks when the description is unknown', () => {
    const { checks } = assessListing({ name: 'Kemeja Flanel Pria Lengan Panjang Katun' });

    assert.deepEqual(checks.filter((check) => check.key.startsWith('description')).map((check) => check.status), [CheckStatus.UNKNOWN]);
  });
});
