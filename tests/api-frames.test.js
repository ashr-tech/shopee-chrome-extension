import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isVerificationPath, isVerificationReply, readReplyFrame, readResponseFrame } from '../src/shared/shopee/api-frames.js';

describe('api frames', () => {
  it('reads response and reply frames', () => {
    const response = readResponseFrame(`${JSON.stringify({ url: 'https://shopee.co.id/api/v4/pdp/get_pc', method: 'get' })}\n{"error":0}`);
    const reply = readReplyFrame(`${JSON.stringify({ id: 7, status: 200 })}\n{"data":1}`);

    assert.deepEqual(response, { request: { url: 'https://shopee.co.id/api/v4/pdp/get_pc', method: 'GET', body: null }, text: '{"error":0}' });
    assert.deepEqual(reply, { id: '7', status: 200, text: '{"data":1}' });
    assert.equal(readResponseFrame('no separator'), null);
  });

  it('treats refusal statuses, bot-check error codes and verify pages as verification', () => {
    assert.equal(isVerificationReply(403, null), true);
    assert.equal(isVerificationReply(200, { error: 90309999 }), true);
    assert.equal(isVerificationReply(200, { error: 0 }), false);
    assert.equal(isVerificationReply(200, { error: 4 }), false);
    assert.equal(isVerificationPath('/verify/captcha'), true);
    assert.equal(isVerificationPath('/search'), false);
  });
});
