(() => {
  // Classic content scripts cannot be ES modules, so this loader buffers network events
  // until the module graph is ready. Keep EVENT_NAME in sync with src/shared/constants.js.
  const EVENT_NAME = 'spa:api-response';

  if (globalThis.__spaContentLoaded) {
    return;
  }

  globalThis.__spaContentLoaded = true;

  const bufferedFrames = [];

  const bufferFrame = (event) => {
    if (typeof event.detail === 'string') {
      bufferedFrames.push(event.detail);
    }
  };

  document.addEventListener(EVENT_NAME, bufferFrame);

  import(chrome.runtime.getURL('src/content/main.js'))
    .then(({ start }) => {
      document.removeEventListener(EVENT_NAME, bufferFrame);
      start({ bufferedFrames: bufferedFrames.splice(0) });
    })
    .catch((error) => {
      document.removeEventListener(EVENT_NAME, bufferFrame);
      console.error('[Shopee Analytics] Failed to start the content script.', error);
    });
})();
