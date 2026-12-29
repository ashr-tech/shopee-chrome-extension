import { API_REPLY_EVENT, API_REQUEST_EVENT } from '../shared/constants.js';
import { readReplyFrame } from '../shared/shopee/api-frames.js';

const REQUEST_TIMEOUT_MS = 20_000;
const FAILED_REPLY = Object.freeze({ status: 0, text: '' });

export class ApiClient {
  #pending = new Map();
  #nextId = 1;

  #listener = (event) => {
    const frame = readReplyFrame(event.detail);
    const settle = frame ? this.#pending.get(frame.id) : null;

    if (settle) {
      settle({ status: frame.status, text: frame.text });
    }
  };

  connect() {
    document.addEventListener(API_REPLY_EVENT, this.#listener);
  }

  disconnect() {
    document.removeEventListener(API_REPLY_EVENT, this.#listener);
    [...this.#pending.values()].forEach((settle) => settle(FAILED_REPLY));
  }

  request(path) {
    const id = `${Date.now()}-${this.#nextId++}`;

    return new Promise((resolve) => {
      let timer = null;

      const settle = (reply) => {
        clearTimeout(timer);
        this.#pending.delete(id);
        resolve(reply);
      };

      timer = setTimeout(() => settle(FAILED_REPLY), REQUEST_TIMEOUT_MS);
      this.#pending.set(id, settle);
      document.dispatchEvent(new CustomEvent(API_REQUEST_EVENT, { detail: JSON.stringify({ id, path }) }));
    });
  }
}
