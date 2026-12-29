import { h, replaceContent } from '../utils/dom.js';

const POINTER_OFFSET = 12;
const VIEWPORT_MARGIN = 8;

class Tooltip {
  #element = null;

  show(anchor, { value, label, details = [] }) {
    const element = this.#resolveElement();

    replaceContent(
      element,
      h('span', { class: 'tooltip-value' }, value),
      label ? h('span', { class: 'tooltip-label' }, label) : null,
      details.map((detail) => h('span', { class: 'tooltip-detail' }, detail)),
    );

    element.hidden = false;
    this.#position(element, anchor);
  }

  hide() {
    if (this.#element) {
      this.#element.hidden = true;
    }
  }

  #resolveElement() {
    this.#element ??= document.getElementById('tooltip');

    return this.#element;
  }

  #position(element, anchor) {
    const { width, height } = element.getBoundingClientRect();
    const fitsRight = anchor.x + POINTER_OFFSET + width <= window.innerWidth - VIEWPORT_MARGIN;
    const left = fitsRight ? anchor.x + POINTER_OFFSET : anchor.x - POINTER_OFFSET - width;
    const top = Math.min(anchor.y + POINTER_OFFSET, window.innerHeight - height - VIEWPORT_MARGIN);

    element.style.left = `${Math.max(VIEWPORT_MARGIN, left)}px`;
    element.style.top = `${Math.max(VIEWPORT_MARGIN, top)}px`;
  }
}

export const tooltip = new Tooltip();

export function anchorOf(element) {
  const rect = element.getBoundingClientRect();

  return { x: rect.left + rect.width / 2, y: rect.top + Math.min(rect.height / 2, 24) };
}

export function anchorOfPointer(event) {
  return { x: event.clientX, y: event.clientY };
}
