import { API_RESPONSE_EVENT } from '../shared/constants.js';

export class NetworkBridge {
  #onFrame;

  #listener = (event) => {
    if (typeof event.detail === 'string') {
      this.#onFrame(event.detail);
    }
  };

  constructor(onFrame) {
    this.#onFrame = onFrame;
  }

  connect() {
    document.addEventListener(API_RESPONSE_EVENT, this.#listener);
  }

  disconnect() {
    document.removeEventListener(API_RESPONSE_EVENT, this.#listener);
  }
}
