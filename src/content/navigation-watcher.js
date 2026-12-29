const POLL_INTERVAL_MS = 750;

export class NavigationWatcher {
  #onChange;
  #href = location.href;
  #timer = null;

  #check = () => {
    if (location.href === this.#href) {
      return;
    }

    this.#href = location.href;
    this.#onChange(this.#href);
  };

  constructor(onChange) {
    this.#onChange = onChange;
  }

  start() {
    this.#timer = setInterval(this.#check, POLL_INTERVAL_MS);
  }

  stop() {
    clearInterval(this.#timer);
  }
}
