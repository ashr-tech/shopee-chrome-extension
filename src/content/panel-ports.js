import { PANEL_PORT_NAME } from '../shared/constants.js';
import { isExtensionContextValid } from './extension-context.js';

export class PanelPorts {
  #ports = new Set();

  #handleConnect = (port) => {
    if (port.name !== PANEL_PORT_NAME) {
      return;
    }

    this.#ports.add(port);
    port.onDisconnect.addListener(() => this.#ports.delete(port));
  };

  listen() {
    chrome.runtime.onConnect.addListener(this.#handleConnect);
  }

  broadcast(message) {
    for (const port of this.#ports) {
      try {
        port.postMessage(message);
      } catch {
        this.#ports.delete(port);
      }
    }
  }

  close() {
    for (const port of this.#ports) {
      port.disconnect();
    }

    this.#ports.clear();

    if (isExtensionContextValid()) {
      chrome.runtime.onConnect.removeListener(this.#handleConnect);
    }
  }
}
