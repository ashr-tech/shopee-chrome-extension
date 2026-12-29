import { ExploreStopReason, LookupResult } from '../shared/constants.js';
import { normalizeKeyword } from '../shared/shopee/route-parser.js';

const MIN_LOOKUP_DELAY_MS = 1200;
const MAX_LOOKUP_DELAY_MS = 2000;
const BLOCKED_AFTER_FAILURES = 3;
const MAX_SEED_LENGTH = 80;
const SUFFIXES = Object.freeze([...'abcdefghijklmnopqrstuvwxyz0123456789']);

const IDLE_STATUS = Object.freeze({
  running: false,
  seed: null,
  prefixes: [],
  done: 0,
  failed: 0,
  stopReason: null,
});

function explorePrefixes(seed) {
  return [seed, ...SUFFIXES.map((suffix) => `${seed} ${suffix}`)];
}

export class KeywordExplorer {
  #lookup;
  #onChange;
  #status = IDLE_STATUS;
  #runId = 0;

  constructor({ lookup, onChange }) {
    this.#lookup = lookup;
    this.#onChange = onChange;
  }

  status() {
    return { ...this.#status };
  }

  start(rawSeed) {
    const seed = normalizeKeyword(rawSeed).slice(0, MAX_SEED_LENGTH).trim();

    if (!seed) {
      return false;
    }

    const runId = ++this.#runId;
    const prefixes = explorePrefixes(seed);

    this.#status = { running: true, seed, prefixes, done: 0, failed: 0, stopReason: null };
    this.#onChange();
    this.#run(runId, prefixes);

    return true;
  }

  stop() {
    if (!this.#status.running) {
      return;
    }

    this.#runId += 1;
    this.#finish(ExploreStopReason.STOPPED);
  }

  async #run(runId, prefixes) {
    for (const prefix of prefixes) {
      const result = await this.#lookup(prefix);

      if (runId !== this.#runId) {
        return;
      }

      if (result === LookupResult.VERIFICATION) {
        this.#finish(ExploreStopReason.VERIFICATION);

        return;
      }

      const done = this.#status.done + 1;
      const failed = this.#status.failed + (result === LookupResult.LOADED ? 0 : 1);

      this.#status = { ...this.#status, done, failed };

      if (failed >= BLOCKED_AFTER_FAILURES && failed === done) {
        this.#finish(ExploreStopReason.BLOCKED);

        return;
      }

      this.#onChange();
      await delay(MIN_LOOKUP_DELAY_MS + Math.random() * (MAX_LOOKUP_DELAY_MS - MIN_LOOKUP_DELAY_MS));

      if (runId !== this.#runId) {
        return;
      }
    }

    this.#finish(ExploreStopReason.COMPLETED);
  }

  #finish(reason) {
    this.#status = { ...this.#status, running: false, stopReason: reason };
    this.#onChange();
  }
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
