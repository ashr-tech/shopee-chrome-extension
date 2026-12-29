import { MessageType, PANEL_PORT_NAME } from '../../shared/constants.js';

class TabUnreachableError extends Error {
  name = 'TabUnreachableError';
}

export class TabBridge {
  #port = null;
  #onStateChanged;

  constructor(onStateChanged) {
    this.#onStateChanged = onStateChanged;
  }

  get isConnected() {
    return this.#port !== null;
  }

  connect(tabId) {
    this.disconnect();

    try {
      const port = chrome.tabs.connect(tabId, { name: PANEL_PORT_NAME });

      port.onMessage.addListener((message) => {
        if (message?.type === MessageType.TAB_STATE_CHANGED) {
          this.#onStateChanged(message.revision);
        }
      });

      port.onDisconnect.addListener(() => {
        void chrome.runtime.lastError;

        if (this.#port === port) {
          this.#port = null;
        }
      });

      this.#port = port;
    } catch {
      this.#port = null;
    }
  }

  disconnect() {
    this.#port?.disconnect();
    this.#port = null;
  }

  async request(tabId, message) {
    try {
      const response = await chrome.tabs.sendMessage(tabId, message);

      if (response === undefined) {
        throw new Error('The tab did not answer.');
      }

      return response;
    } catch (error) {
      throw new TabUnreachableError(error.message);
    }
  }
}
