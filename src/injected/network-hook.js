(() => {
  // Runs in the page's MAIN world. Keep the event names in sync with src/shared/constants.js.
  const RESPONSE_EVENT = 'spa:api-response';
  const REQUEST_EVENT = 'spa:api-request';
  const REPLY_EVENT = 'spa:api-reply';
  const INSTALLED_FLAG = Symbol.for('spa.networkHook');
  const MAX_BODY_LENGTH = 4096;

  const CAPTURED_PATHS = [
    /^\/api\/v4\/search\/search_(items|hint)/,
    /^\/api\/v4\/(pdp|item|product)\//,
    /^\/api\/v4\/shop\//,
    /^\/api\/v4\/recommend\//,
    /^\/api\/v4\/pages\/get_category_tree/,
    /^\/api\/v2\/item\/get_ratings/,
  ];

  const REQUESTABLE_PATHS = ['/api/v4/search/search_hint', '/api/v4/pdp/get_pc'];
  const REQUEST_TIMEOUT_MS = 15000;

  if (window[INSTALLED_FLAG]) {
    return;
  }

  Object.defineProperty(window, INSTALLED_FLAG, { value: true });

  const requests = new WeakMap();

  const toUrl = (value) => {
    try {
      return new URL(String(value), location.href);
    } catch {
      return null;
    }
  };

  const isCaptured = (url) => url !== null && url.origin === location.origin && CAPTURED_PATHS.some((pattern) => pattern.test(url.pathname));

  const describe = (url, method, body) => ({
    url: url.href,
    method: String(method ?? 'GET').toUpperCase(),
    body: typeof body === 'string' && body.length <= MAX_BODY_LENGTH ? body : null,
  });

  const emit = (request, text) => {
    if (typeof text === 'string' && text.startsWith('{')) {
      document.dispatchEvent(new CustomEvent(RESPONSE_EVENT, { detail: `${JSON.stringify(request)}\n${text}` }));
    }
  };

  const nativeOpen = XMLHttpRequest.prototype.open;
  const nativeSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function open(method, url, ...rest) {
    requests.set(this, { method, url: toUrl(url) });

    return nativeOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function send(body) {
    const pending = requests.get(this);

    if (pending && isCaptured(pending.url)) {
      const request = describe(pending.url, pending.method, body);

      this.addEventListener('load', () => {
        if (this.responseType === '' || this.responseType === 'text') {
          emit(request, this.responseText);
        } else if (this.responseType === 'json' && this.response) {
          emit(request, JSON.stringify(this.response));
        }
      });
    }

    return nativeSend.call(this, body);
  };

  const nativeFetch = window.fetch;

  window.fetch = function fetch(input, init) {
    const response = nativeFetch.call(this, input, init);
    const url = toUrl(typeof input === 'string' || input instanceof URL ? input : input?.url);

    if (isCaptured(url)) {
      const request = describe(url, init?.method ?? input?.method, init?.body);

      response
        .then((result) => result.clone().text())
        .then((text) => emit(request, text))
        .catch(() => {});
    }

    return response;
  };

  const reply = (id, status, text) => {
    document.dispatchEvent(new CustomEvent(REPLY_EVENT, { detail: `${JSON.stringify({ id, status })}\n${text}` }));
  };

  const readRequest = (detail) => {
    try {
      const value = JSON.parse(detail);
      const url = toUrl(value?.path);

      if (value?.id == null || !url || url.origin !== location.origin || !REQUESTABLE_PATHS.includes(url.pathname)) {
        return null;
      }

      return { id: String(value.id), path: `${url.pathname}${url.search}` };
    } catch {
      return null;
    }
  };

  document.addEventListener(REQUEST_EVENT, (event) => {
    const request = typeof event.detail === 'string' ? readRequest(event.detail) : null;

    if (!request) {
      return;
    }

    // XMLHttpRequest goes through the same request layer as Shopee's own calls, so the page adds its usual headers.
    const xhr = new XMLHttpRequest();

    xhr.open('GET', request.path, true);
    xhr.withCredentials = true;
    xhr.timeout = REQUEST_TIMEOUT_MS;
    xhr.setRequestHeader('accept', 'application/json');
    xhr.setRequestHeader('x-api-source', 'pc');
    xhr.setRequestHeader('x-requested-with', 'XMLHttpRequest');
    xhr.addEventListener('load', () => reply(request.id, xhr.status, xhr.responseText));
    xhr.addEventListener('error', () => reply(request.id, 0, ''));
    xhr.addEventListener('timeout', () => reply(request.id, 0, ''));
    xhr.send();
  });
})();
