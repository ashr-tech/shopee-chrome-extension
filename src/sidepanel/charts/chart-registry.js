class ChartRegistry {
  #drawers = new Map();

  #observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      this.#draw(entry.target, entry.contentRect.width);
    }
  });

  mount(container, draw) {
    this.#drawers.set(container, { draw, width: 0 });
    this.#observer.observe(container);

    return container;
  }

  clear() {
    this.#observer.disconnect();
    this.#drawers.clear();
  }

  #draw(container, width) {
    const entry = this.#drawers.get(container);
    const roundedWidth = Math.floor(width);

    if (!entry || roundedWidth <= 0 || roundedWidth === entry.width) {
      return;
    }

    entry.width = roundedWidth;
    container.replaceChildren(entry.draw(roundedWidth));
  }
}

export const chartRegistry = new ChartRegistry();
