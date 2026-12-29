const FRAME_SEPARATOR = '\n';
const VERIFICATION_STATUSES = new Set([403, 418, 429]);
const BOT_CHECK_ERROR_FLOOR = 90_000_000;
const VERIFICATION_PATH = /^\/verify\//;

export function readResponseFrame(detail) {
  const parts = splitFrame(detail);
  const head = parts ? tryParse(parts.head) : null;

  if (!head || typeof head.url !== 'string') {
    return null;
  }

  return {
    request: {
      url: head.url,
      method: typeof head.method === 'string' ? head.method.toUpperCase() : 'GET',
      body: typeof head.body === 'string' ? head.body : null,
    },
    text: parts.body,
  };
}

export function readReplyFrame(detail) {
  const parts = splitFrame(detail);
  const head = parts ? tryParse(parts.head) : null;

  if (!head || head.id == null) {
    return null;
  }

  return { id: String(head.id), status: Number(head.status) || 0, text: parts.body };
}

export function parseJsonPayload(text) {
  if (typeof text !== 'string' || !text.startsWith('{')) {
    return null;
  }

  const payload = tryParse(text);

  return payload && typeof payload === 'object' ? payload : null;
}

export function isSuccessfulPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return false;
  }

  const error = Number(payload.error ?? 0);

  return !(error > 0);
}

export function isVerificationReply(status, payload) {
  return VERIFICATION_STATUSES.has(status) || Number(payload?.error ?? 0) >= BOT_CHECK_ERROR_FLOOR;
}

export function isVerificationPath(pathname) {
  return VERIFICATION_PATH.test(pathname);
}

export function requestPath(request) {
  try {
    return new URL(request.url).pathname;
  } catch {
    return '';
  }
}

export function requestParams(request) {
  const params = {};

  try {
    new URL(request.url).searchParams.forEach((value, key) => {
      params[key] = value;
    });
  } catch {
    return params;
  }

  const body = request.body ? tryParse(request.body) : null;

  if (body && typeof body === 'object' && !Array.isArray(body)) {
    for (const [key, value] of Object.entries(body)) {
      if (['string', 'number', 'boolean'].includes(typeof value) && !(key in params)) {
        params[key] = String(value);
      }
    }
  }

  return params;
}

function splitFrame(detail) {
  if (typeof detail !== 'string') {
    return null;
  }

  const index = detail.indexOf(FRAME_SEPARATOR);

  if (index < 0) {
    return null;
  }

  return { head: detail.slice(0, index), body: detail.slice(index + 1) };
}

function tryParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
