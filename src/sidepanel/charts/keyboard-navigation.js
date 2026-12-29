export function attachIndexNavigation(element, { count, columns = 0, onActivate, onDeactivate }) {
  let index = -1;

  element.addEventListener('keydown', (event) => {
    const next = nextIndex(event.key, index, count, columns);

    if (next === null) {
      return;
    }

    event.preventDefault();
    index = next;
    onActivate(index);
  });

  element.addEventListener('blur', () => {
    index = -1;
    onDeactivate();
  });
}

function nextIndex(key, index, count, columns) {
  const current = index < 0 ? 0 : index;

  switch (key) {
    case 'ArrowRight':
      return index < 0 ? 0 : Math.min(count - 1, current + 1);

    case 'ArrowLeft':
      return index < 0 ? 0 : Math.max(0, current - 1);

    case 'ArrowDown':
      return columns > 0 ? Math.min(count - 1, index < 0 ? 0 : current + columns) : null;

    case 'ArrowUp':
      return columns > 0 ? Math.max(0, index < 0 ? 0 : current - columns) : null;

    case 'Home':
      return 0;

    case 'End':
      return count - 1;

    default:
      return null;
  }
}
