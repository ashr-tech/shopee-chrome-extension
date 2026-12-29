const MAX_DEPTH = 400;
const NO_SKIPPED_KEYS = new Set();

export function findFirst(root, predicate, { skipKeys = NO_SKIPPED_KEYS } = {}) {
  for (const value of walkObjects(root, skipKeys)) {
    if (predicate(value)) {
      return value;
    }
  }

  return undefined;
}

export function findAll(root, predicate, { skipKeys = NO_SKIPPED_KEYS } = {}) {
  const matches = [];

  for (const value of walkObjects(root, skipKeys)) {
    if (predicate(value)) {
      matches.push(value);
    }
  }

  return matches;
}

function* walkObjects(root, skipKeys) {
  if (root == null || typeof root !== 'object') {
    return;
  }

  const stack = [{ value: root, depth: 0 }];

  while (stack.length > 0) {
    const { value, depth } = stack.pop();

    if (value == null || typeof value !== 'object' || depth > MAX_DEPTH) {
      continue;
    }

    if (Array.isArray(value)) {
      for (let index = value.length - 1; index >= 0; index -= 1) {
        stack.push({ value: value[index], depth: depth + 1 });
      }

      continue;
    }

    yield value;

    const keys = Object.keys(value);

    for (let index = keys.length - 1; index >= 0; index -= 1) {
      if (!skipKeys.has(keys[index])) {
        stack.push({ value: value[keys[index]], depth: depth + 1 });
      }
    }
  }
}
