import { DetailRunMode, DetailRunStopReason, LookupResult } from '../shared/constants.js';

const BLOCKED_AFTER_FAILURES = 3;
const DEFAULT_PACE = Object.freeze({ minDelayMs: 2500, maxDelayMs: 4500 });

const IDLE_STATUS = Object.freeze({
  running: false,
  mode: null,
  total: 0,
  done: 0,
  loaded: 0,
  failed: 0,
  stopReason: null,
});

export class DetailCollector {
  #lookup;
  #startBackground;
  #cancelBackground;
  #onChange;
  #pace;
  #status = IDLE_STATUS;
  #runId = 0;

  constructor({ lookup, startBackground, cancelBackground, onChange, pace = DEFAULT_PACE }) {
    this.#lookup = lookup;
    this.#startBackground = startBackground;
    this.#cancelBackground = cancelBackground;
    this.#onChange = onChange;
    this.#pace = pace;
  }

  status() {
    return { ...this.#status };
  }

  start(targets) {
    if (this.#status.running || targets.length === 0) {
      return false;
    }

    const runId = ++this.#runId;

    this.#status = { running: true, mode: DetailRunMode.PAGE, total: targets.length, done: 0, loaded: 0, failed: 0, stopReason: null };
    this.#onChange();
    this.#runInPage(runId, targets);

    return true;
  }

  stop() {
    if (!this.#status.running) {
      return;
    }

    this.#runId += 1;

    if (this.#status.mode === DetailRunMode.BACKGROUND) {
      this.#cancelBackground();
    }

    this.#finish(DetailRunStopReason.STOPPED);
  }

  applyBackgroundResult({ loaded }) {
    if (!this.#status.running || this.#status.mode !== DetailRunMode.BACKGROUND) {
      return;
    }

    this.#count(loaded);
    this.#onChange();
  }

  finishBackground(stopReason) {
    if (this.#status.running && this.#status.mode === DetailRunMode.BACKGROUND) {
      this.#finish(stopReason);
    }
  }

  async #runInPage(runId, targets) {
    for (const target of targets) {
      const result = await this.#lookup(target);

      if (runId !== this.#runId) {
        return;
      }

      if (result === LookupResult.VERIFICATION) {
        this.#finish(DetailRunStopReason.VERIFICATION);

        return;
      }

      this.#count(result === LookupResult.LOADED);

      if (this.#status.loaded === 0 && this.#status.failed >= BLOCKED_AFTER_FAILURES) {
        await this.#switchToBackground(runId, targets);

        return;
      }

      this.#onChange();
      await delay(randomBetween(this.#pace.minDelayMs, this.#pace.maxDelayMs));

      if (runId !== this.#runId) {
        return;
      }
    }

    this.#finish(DetailRunStopReason.COMPLETED);
  }

  async #switchToBackground(runId, targets) {
    this.#status = { ...this.#status, mode: DetailRunMode.BACKGROUND, done: 0, loaded: 0, failed: 0 };
    this.#onChange();

    const started = await this.#startBackground(targets);

    if (runId === this.#runId && !started) {
      this.#finish(DetailRunStopReason.BLOCKED);
    }
  }

  #count(loaded) {
    this.#status = {
      ...this.#status,
      done: this.#status.done + 1,
      loaded: this.#status.loaded + (loaded ? 1 : 0),
      failed: this.#status.failed + (loaded ? 0 : 1),
    };
  }

  #finish(reason) {
    this.#status = { ...this.#status, running: false, stopReason: reason };
    this.#onChange();
  }
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
