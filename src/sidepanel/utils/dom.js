const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

export function h(tag, props, ...children) {
  const element = document.createElement(tag);

  applyProps(element, props);
  appendChildren(element, children);

  return element;
}

export function s(tag, props, ...children) {
  const element = document.createElementNS(SVG_NAMESPACE, tag);

  applyProps(element, props);
  appendChildren(element, children);

  return element;
}

export function replaceContent(parent, ...children) {
  parent.replaceChildren();
  appendChildren(parent, children);
}

export function captureFocus(root) {
  const active = document.activeElement;

  if (!active || !root.contains(active) || !active.dataset.focusKey) {
    return null;
  }

  return {
    key: active.dataset.focusKey,
    selectionStart: active.selectionStart ?? null,
    selectionEnd: active.selectionEnd ?? null,
  };
}

export function restoreFocus(root, snapshot) {
  if (!snapshot) {
    return;
  }

  const target = root.querySelector(`[data-focus-key="${CSS.escape(snapshot.key)}"]`);

  if (!target) {
    return;
  }

  target.focus({ preventScroll: true });

  if (snapshot.selectionStart !== null && typeof target.setSelectionRange === 'function') {
    target.setSelectionRange(snapshot.selectionStart, snapshot.selectionEnd);
  }
}

function applyProps(element, props) {
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) {
      continue;
    }

    if (key === 'class') {
      element.setAttribute('class', value);
    } else if (key === 'dataset') {
      Object.assign(element.dataset, value);
    } else if (key === 'style') {
      Object.entries(value).forEach(([property, styleValue]) => element.style.setProperty(property, styleValue));
    } else if (key.startsWith('on') && typeof value === 'function') {
      element.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'value' && 'value' in element) {
      element.value = value;
    } else {
      element.setAttribute(key, value === true ? '' : String(value));
    }
  }
}

function appendChildren(parent, children) {
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) {
      continue;
    }

    parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}
