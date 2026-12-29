export class IngestQueue {
  #items = [];
  #scheduled = false;
  #paused = false;
  #idleWaiters = [];
  #process;

  constructor(process) {
    this.#process = process;
  }

  push(text) {
    this.#items.push(text);
    this.#schedule();
  }

  clear() {
    this.#items.length = 0;
    this.#notifyIdle();
  }

  pause() {
    this.#paused = true;
  }

  resume() {
    this.#paused = false;
    this.#schedule();
  }

  whenIdle() {
    if (this.#items.length === 0) {
      return Promise.resolve();
    }

    return new Promise((resolve) => this.#idleWaiters.push(resolve));
  }

  #schedule() {
    if (this.#scheduled || this.#paused || this.#items.length === 0) {
      return;
    }

    this.#scheduled = true;
    setTimeout(() => this.#drainOne(), 0);
  }

  #drainOne() {
    this.#scheduled = false;

    if (this.#paused) {
      return;
    }

    const text = this.#items.shift();

    if (text !== undefined) {
      try {
        this.#process(text);
      } catch (error) {
        console.warn('[Shopee Analytics] Skipped a response that could not be parsed.', error);
      }
    }

    if (this.#items.length > 0) {
      this.#schedule();
    } else {
      this.#notifyIdle();
    }
  }

  #notifyIdle() {
    this.#idleWaiters.splice(0).forEach((resolve) => resolve());
  }
}
